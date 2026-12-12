use serde::{Deserialize, Serialize};

use crate::grid::{CoverLevel, GridCoord};
use crate::state::GameState;
use crate::units::{AbilityTarget, StatusKind, UnitId};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum AiAction {
    Move {
        unit_id: UnitId,
        destination: GridCoord,
        path: Vec<GridCoord>,
    },
    UseAbility {
        unit_id: UnitId,
        ability_index: usize,
        target_tile: GridCoord,
    },
    Wait {
        unit_id: UnitId,
    },
}

/// Evaluates the current `GameState` and chooses the next tactical action for
/// the active AI team (typically `Team::CorpSec`).
///
/// Returns `None` if no units on `state.active_team` can act or the match is over.
pub fn choose_next_ai_action(state: &GameState) -> Option<AiAction> {
    if state.winner.is_some() {
        return None;
    }

    let ai_team = state.active_team;
    let enemies: Vec<_> = state
        .units
        .iter()
        .filter(|u| u.is_alive() && u.team == ai_team.opponent())
        .collect();
    if enemies.is_empty() {
        return None;
    }

    // Pick the first active unit on the AI team that still has AP and is not Stunned.
    let actor = state
        .units
        .iter()
        .find(|u| u.team == ai_team && u.can_act())?;

    // 1. Score all immediately available abilities from the current position.
    let mut best_ability: Option<(i32, usize, GridCoord)> = None;
    for (idx, ability) in actor.abilities.iter().enumerate() {
        if actor.ap < ability.ap_cost {
            continue;
        }
        let targets = state.valid_ability_targets(actor.id, idx);
        for target_tile in targets {
            let score = score_ability_cast(state, actor.id, idx, target_tile);
            if score > 0
                && best_ability
                    .map(|(best_s, _, _)| score > best_s)
                    .unwrap_or(true)
            {
                best_ability = Some((score, idx, target_tile));
            }
        }
    }

    // 2. If we have a strong offensive/support action right now, or only 1 AP left
    //    and a valid attack, take it — unless moving to high ground / better cover
    //    first with 2 AP yields an even stronger follow-up!
    let immediate_threshold = if actor.ap >= 2 { 45 } else { 1 };
    if let Some((score, idx, target_tile)) = best_ability {
        if score >= immediate_threshold {
            return Some(AiAction::UseAbility {
                unit_id: actor.id,
                ability_index: idx,
                target_tile,
            });
        }
    }

    // 3. Evaluate reachable movement tiles (seeking High Ground, cover, and firing lanes).
    let reachable = state.reachable_for(actor.id);
    let mut best_move: Option<(i32, GridCoord)> = None;

    let current_tile_score = score_position(state, actor.id, actor.pos, &enemies);

    for &dest in reachable.keys() {
        let pos_score = score_position(state, actor.id, dest, &enemies);
        if best_move
            .map(|(best_s, _)| pos_score > best_s)
            .unwrap_or(true)
        {
            best_move = Some((pos_score, dest));
        }
    }

    if let Some((move_score, dest)) = best_move {
        // Move if it meaningfully improves tactical positioning or if we have no immediate shot.
        if best_ability.is_none() || move_score > current_tile_score + 8 {
            if let Some(path) = state.path_for(actor.id, dest) {
                return Some(AiAction::Move {
                    unit_id: actor.id,
                    destination: dest,
                    path,
                });
            }
        }
    }

    // 4. Fall back to the best immediate ability if any exists.
    if let Some((_, idx, target_tile)) = best_ability {
        return Some(AiAction::UseAbility {
            unit_id: actor.id,
            ability_index: idx,
            target_tile,
        });
    }

    Some(AiAction::Wait { unit_id: actor.id })
}

fn score_ability_cast(
    state: &GameState,
    actor_id: UnitId,
    ability_idx: usize,
    target_tile: GridCoord,
) -> i32 {
    let Some(actor) = state.unit(actor_id) else {
        return 0;
    };
    let Some(ability) = actor.abilities.get(ability_idx) else {
        return 0;
    };

    let previews = state.preview_ability(actor_id, ability_idx, target_tile);
    if previews.is_empty() {
        return 0;
    }

    let mut score = 0;

    match ability.target_mode {
        AbilityTarget::Enemy | AbilityTarget::TileAoe => {
            for p in &previews {
                score += p.total_damage * 2;
                if p.will_kill {
                    score += 65;
                }
                if let Some(ref kb) = p.knockback {
                    score += kb.fall_damage * 2 + kb.wall_slam_damage * 2;
                }
                if let Some((status, _)) = p.applies_status {
                    score += match status {
                        StatusKind::Stunned => 32,
                        StatusKind::Exposed => 22,
                        _ => 10,
                    };
                }
            }
        }
        AbilityTarget::AllyOrSelf | AbilityTarget::SelfOnly => {
            for p in &previews {
                if let Some(target) = state.unit(p.target_id) {
                    let missing_hp = target.max_hp - target.hp;
                    if missing_hp >= 15 {
                        score += (missing_hp.min(ability.heal_amount)) * 2;
                    }
                    if let Some((status, _)) = ability.applies_status {
                        if !target.has_status(status) {
                            score += match status {
                                StatusKind::Fortified if target.hp < target.max_hp => 24,
                                StatusKind::Overclocked => 20,
                                _ => 6,
                            };
                        }
                    }
                }
            }
        }
    }

    score
}

fn score_position(
    state: &GameState,
    actor_id: UnitId,
    candidate: GridCoord,
    enemies: &[&crate::units::Unit],
) -> i32 {
    let Some(actor) = state.unit(actor_id) else {
        return i32::MIN;
    };

    let cand_elev = state.grid.elevation(candidate);
    let mut score = (cand_elev as i32) * 14;

    // Preferred engagement distance based on primary weapon range.
    let primary_range = actor
        .abilities
        .iter()
        .filter(|a| matches!(a.target_mode, AbilityTarget::Enemy | AbilityTarget::TileAoe))
        .map(|a| a.range)
        .max()
        .unwrap_or(1);

    let mut min_dist = u32::MAX;
    let mut enemies_in_range = 0i32;

    for enemy in enemies {
        let dist = candidate.manhattan(enemy.pos);
        min_dist = min_dist.min(dist);

        let high_bonus = if cand_elev > state.grid.elevation(enemy.pos) && primary_range >= 2 {
            1
        } else {
            0
        };
        if dist <= primary_range + high_bonus {
            enemies_in_range += 1;
            if cand_elev > state.grid.elevation(enemy.pos) {
                score += 12; // High Ground vantage over enemy
            }
        }

        // Value cover facing active enemies
        match state.grid.cover_between(enemy.pos, candidate) {
            CoverLevel::Full => score += 16,
            CoverLevel::Half => score += 9,
            CoverLevel::None => {}
        }
    }

    if enemies_in_range > 0 {
        score += 24 + enemies_in_range * 6;
        // Snipers prefer staying near max range rather than adjacent
        if primary_range >= 6 && min_dist <= 2 {
            score -= 18;
        }
    } else if min_dist < u32::MAX {
        // Close distance toward nearest enemy when nobody is in range
        score -= (min_dist as i32) * 7;
    }

    score
}

/// Convenience helper for headless simulation/tests: runs a full AI team phase
/// until all AI units have acted or waited, then ends the phase.
pub fn execute_ai_phase(state: &mut GameState) -> Vec<AiAction> {
    let mut performed = Vec::new();
    let starting_team = state.active_team;
    let max_steps = state.units.len() * 4;

    for _ in 0..max_steps {
        if state.winner.is_some() || state.active_team != starting_team {
            break;
        }
        let Some(action) = choose_next_ai_action(state) else {
            break;
        };

        match &action {
            AiAction::Move {
                unit_id,
                destination,
                ..
            } => {
                if state.move_unit(*unit_id, *destination).is_err() {
                    if let Some(u) = state.unit_mut(*unit_id) {
                        u.ap = 0;
                    }
                }
            }
            AiAction::UseAbility {
                unit_id,
                ability_index,
                target_tile,
            } => {
                if state
                    .use_ability(*unit_id, *ability_index, *target_tile)
                    .is_err()
                {
                    if let Some(u) = state.unit_mut(*unit_id) {
                        u.ap = 0;
                    }
                }
            }
            AiAction::Wait { unit_id } => {
                if let Some(u) = state.unit_mut(*unit_id) {
                    u.ap = 0;
                }
            }
        }

        performed.push(action);
    }

    if state.winner.is_none() && state.active_team == starting_team {
        state.end_team_phase();
    }

    performed
}
