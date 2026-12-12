use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};

use crate::combat::{
    aoe_tiles, effective_range, preview_hit, ActionOutcome, CombatPreview, HitOutcome,
};
use crate::grid::{GridCoord, TacticalGrid};
use crate::pathfinding::{find_path, reachable_tiles};
use crate::units::{AbilityTarget, Team, Unit, UnitId};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MoveOutcome {
    pub unit_id: UnitId,
    pub path: Vec<GridCoord>,
    pub ap_spent: u8,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum GameError {
    GameAlreadyOver,
    UnitNotFound(UnitId),
    UnitDead(UnitId),
    WrongTeam,
    UnitStunned,
    InsufficientAp { required: u8, available: u8 },
    InvalidAbilityIndex(usize),
    InvalidDestination(GridCoord),
    InvalidTarget(GridCoord),
}

impl std::fmt::Display for GameError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            GameError::GameAlreadyOver => write!(f, "Match is already over"),
            GameError::UnitNotFound(id) => write!(f, "Unit {:?} not found", id),
            GameError::UnitDead(id) => write!(f, "Unit {:?} is incapacitated", id),
            GameError::WrongTeam => write!(f, "Unit does not belong to active team"),
            GameError::UnitStunned => write!(f, "Unit is Stunned and cannot act"),
            GameError::InsufficientAp {
                required,
                available,
            } => write!(
                f,
                "Insufficient AP: requires {}, has {}",
                required, available
            ),
            GameError::InvalidAbilityIndex(idx) => write!(f, "Invalid ability index {}", idx),
            GameError::InvalidDestination(pos) => {
                write!(f, "Destination ({}, {}) is unreachable", pos.x, pos.y)
            }
            GameError::InvalidTarget(pos) => {
                write!(f, "Target ({}, {}) is invalid or out of range", pos.x, pos.y)
            }
        }
    }
}

impl std::error::Error for GameError {}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GameState {
    pub scenario_id: String,
    pub scenario_name: String,
    pub grid: TacticalGrid,
    pub units: Vec<Unit>,
    pub round: u32,
    pub active_team: Team,
    pub winner: Option<Team>,
    pub combat_log: Vec<String>,
}

impl GameState {
    pub fn new(
        scenario_id: String,
        scenario_name: String,
        grid: TacticalGrid,
        mut units: Vec<Unit>,
    ) -> Self {
        for unit in &mut units {
            if unit.team == Team::Runners {
                unit.start_team_phase();
            } else {
                unit.ap = 0;
            }
        }
        let mut state = Self {
            scenario_id,
            scenario_name: scenario_name.clone(),
            grid,
            units,
            round: 1,
            active_team: Team::Runners,
            winner: None,
            combat_log: vec![format!(
                "OPERATION START: {} — Round 1 (RUNNERS PHASE)",
                scenario_name
            )],
        };
        state.update_victory();
        state
    }

    pub fn push_log(&mut self, entry: impl Into<String>) {
        self.combat_log.push(entry.into());
        if self.combat_log.len() > 64 {
            let overflow = self.combat_log.len() - 64;
            self.combat_log.drain(0..overflow);
        }
    }

    pub fn unit(&self, id: UnitId) -> Option<&Unit> {
        self.units.iter().find(|u| u.id == id)
    }

    pub fn unit_mut(&mut self, id: UnitId) -> Option<&mut Unit> {
        self.units.iter_mut().find(|u| u.id == id)
    }

    pub fn unit_at(&self, pos: GridCoord) -> Option<&Unit> {
        self.units.iter().find(|u| u.is_alive() && u.pos == pos)
    }

    pub fn occupied_positions(&self, exclude: Option<UnitId>) -> HashSet<GridCoord> {
        self.units
            .iter()
            .filter(|u| u.is_alive() && Some(u.id) != exclude)
            .map(|u| u.pos)
            .collect()
    }

    pub fn living_units(&self, team: Team) -> impl Iterator<Item = &Unit> {
        self.units
            .iter()
            .filter(move |u| u.is_alive() && u.team == team)
    }

    pub fn any_unit_can_act(&self, team: Team) -> bool {
        self.units
            .iter()
            .any(|u| u.team == team && u.can_act())
    }

    /// Returns all reachable movement tiles for `unit_id` (requires >= 1 AP and not Stunned).
    pub fn reachable_for(&self, unit_id: UnitId) -> HashMap<GridCoord, u32> {
        let Some(unit) = self.unit(unit_id) else {
            return HashMap::new();
        };
        if !unit.can_act() || unit.team != self.active_team || self.winner.is_some() {
            return HashMap::new();
        }
        let occupied = self.occupied_positions(Some(unit_id));
        reachable_tiles(
            &self.grid,
            &occupied,
            unit.pos,
            unit.move_range,
            unit.max_climb_height,
        )
    }

    /// Computes A* movement path for `unit_id` to `goal` if within `unit.move_range`.
    pub fn path_for(&self, unit_id: UnitId, goal: GridCoord) -> Option<Vec<GridCoord>> {
        let unit = self.unit(unit_id)?;
        let occupied = self.occupied_positions(Some(unit_id));
        let path = find_path(&self.grid, &occupied, unit.pos, goal, unit.max_climb_height)?;
        if path.len().saturating_sub(1) as u32 <= unit.move_range {
            Some(path)
        } else {
            None
        }
    }

    /// Moves `unit_id` along an A* path to `goal`, spending 1 AP.
    pub fn move_unit(&mut self, unit_id: UnitId, goal: GridCoord) -> Result<MoveOutcome, GameError> {
        if self.winner.is_some() {
            return Err(GameError::GameAlreadyOver);
        }
        let unit = self
            .unit(unit_id)
            .ok_or(GameError::UnitNotFound(unit_id))?;
        if !unit.is_alive() {
            return Err(GameError::UnitDead(unit_id));
        }
        if unit.team != self.active_team {
            return Err(GameError::WrongTeam);
        }
        if unit.has_status(crate::units::StatusKind::Stunned) {
            return Err(GameError::UnitStunned);
        }
        if unit.ap < 1 {
            return Err(GameError::InsufficientAp {
                required: 1,
                available: unit.ap,
            });
        }

        let path = self
            .path_for(unit_id, goal)
            .ok_or(GameError::InvalidDestination(goal))?;
        if path.len() < 2 {
            return Err(GameError::InvalidDestination(goal));
        }

        let last_step_from = path[path.len() - 2];
        let new_facing = last_step_from.primary_direction_to(goal);
        let unit_name = unit.name.clone();
        let elev = self.grid.elevation(goal);

        if let Some(u) = self.unit_mut(unit_id) {
            u.pos = goal;
            if let Some(dir) = new_facing {
                u.facing = dir;
            }
            u.ap = u.ap.saturating_sub(1);
        }

        self.push_log(format!(
            "{} moved to ({}, {}) [Elev {}]",
            unit_name, goal.x, goal.y, elev
        ));

        Ok(MoveOutcome {
            unit_id,
            path,
            ap_spent: 1,
        })
    }

    /// Returns all valid target coordinates for `unit_id`'s ability `ability_idx`.
    pub fn valid_ability_targets(&self, unit_id: UnitId, ability_idx: usize) -> Vec<GridCoord> {
        let Some(unit) = self.unit(unit_id) else {
            return Vec::new();
        };
        if !unit.can_act() || unit.team != self.active_team || self.winner.is_some() {
            return Vec::new();
        }
        let Some(ability) = unit.abilities.get(ability_idx) else {
            return Vec::new();
        };
        if unit.ap < ability.ap_cost {
            return Vec::new();
        }

        match ability.target_mode {
            AbilityTarget::SelfOnly => vec![unit.pos],
            AbilityTarget::AllyOrSelf => self
                .units
                .iter()
                .filter(|other| other.is_alive() && other.team == unit.team)
                .filter(|other| {
                    let max_r = effective_range(&self.grid, ability, unit.pos, other.pos);
                    unit.pos.manhattan(other.pos) <= max_r
                })
                .map(|other| other.pos)
                .collect(),
            AbilityTarget::Enemy => self
                .units
                .iter()
                .filter(|other| other.is_alive() && other.team != unit.team)
                .filter(|other| {
                    let max_r = effective_range(&self.grid, ability, unit.pos, other.pos);
                    unit.pos.manhattan(other.pos) <= max_r
                })
                .map(|other| other.pos)
                .collect(),
            AbilityTarget::TileAoe => self
                .grid
                .iter_tiles()
                .filter(|(coord, _)| {
                    let max_r = effective_range(&self.grid, ability, unit.pos, *coord);
                    unit.pos.manhattan(*coord) <= max_r
                })
                .map(|(coord, _)| coord)
                .collect(),
        }
    }

    /// Previews all affected units if `unit_id` casts `ability_idx` at `target_tile`.
    pub fn preview_ability(
        &self,
        unit_id: UnitId,
        ability_idx: usize,
        target_tile: GridCoord,
    ) -> Vec<CombatPreview> {
        let Some(actor) = self.unit(unit_id) else {
            return Vec::new();
        };
        let Some(ability) = actor.abilities.get(ability_idx) else {
            return Vec::new();
        };

        let affected_ids = self.collect_affected_unit_ids(actor, ability, target_tile);
        affected_ids
            .into_iter()
            .filter_map(|tid| self.unit(tid))
            .map(|target| preview_hit(&self.grid, &self.units, actor, target, ability))
            .collect()
    }

    fn collect_affected_unit_ids(
        &self,
        actor: &Unit,
        ability: &crate::units::AbilityDef,
        target_tile: GridCoord,
    ) -> Vec<UnitId> {
        match ability.target_mode {
            AbilityTarget::SelfOnly => vec![actor.id],
            AbilityTarget::AllyOrSelf => self
                .unit_at(target_tile)
                .filter(|u| u.team == actor.team)
                .map(|u| vec![u.id])
                .unwrap_or_default(),
            AbilityTarget::Enemy => self
                .unit_at(target_tile)
                .filter(|u| u.team != actor.team)
                .map(|u| vec![u.id])
                .unwrap_or_default(),
            AbilityTarget::TileAoe => {
                let tiles: HashSet<GridCoord> =
                    aoe_tiles(&self.grid, target_tile, ability.aoe_radius)
                        .into_iter()
                        .collect();
                self.units
                    .iter()
                    .filter(|u| u.is_alive() && u.team != actor.team && tiles.contains(&u.pos))
                    .map(|u| u.id)
                    .collect()
            }
        }
    }

    /// Executes `ability_idx` for `unit_id` targeting `target_tile`.
    pub fn use_ability(
        &mut self,
        unit_id: UnitId,
        ability_idx: usize,
        target_tile: GridCoord,
    ) -> Result<ActionOutcome, GameError> {
        if self.winner.is_some() {
            return Err(GameError::GameAlreadyOver);
        }
        let actor = self
            .unit(unit_id)
            .ok_or(GameError::UnitNotFound(unit_id))?
            .clone();
        if !actor.is_alive() {
            return Err(GameError::UnitDead(unit_id));
        }
        if actor.team != self.active_team {
            return Err(GameError::WrongTeam);
        }
        if actor.has_status(crate::units::StatusKind::Stunned) {
            return Err(GameError::UnitStunned);
        }

        let ability = actor
            .abilities
            .get(ability_idx)
            .ok_or(GameError::InvalidAbilityIndex(ability_idx))?
            .clone();

        if actor.ap < ability.ap_cost {
            return Err(GameError::InsufficientAp {
                required: ability.ap_cost,
                available: actor.ap,
            });
        }

        let valid_targets = self.valid_ability_targets(unit_id, ability_idx);
        if !valid_targets.contains(&target_tile) {
            return Err(GameError::InvalidTarget(target_tile));
        }

        // Spend AP and orient actor toward target.
        if let Some(u) = self.unit_mut(unit_id) {
            u.ap = u.ap.saturating_sub(ability.ap_cost);
            if let Some(dir) = actor.pos.primary_direction_to(target_tile) {
                u.facing = dir;
            }
        }

        let affected_ids = self.collect_affected_unit_ids(&actor, &ability, target_tile);
        let mut hits = Vec::new();
        let mut summary_parts = Vec::new();

        for target_id in affected_ids {
            let Some(target_snapshot) = self.unit(target_id).cloned() else {
                continue;
            };
            let preview = preview_hit(&self.grid, &self.units, &actor, &target_snapshot, &ability);

            let mut heal_applied = 0;
            let mut killed = false;
            let hazard_damage = preview
                .knockback
                .as_ref()
                .map(|kb| kb.total_hazard_damage())
                .unwrap_or(0);

            if let Some(target_mut) = self.unit_mut(target_id) {
                if preview.total_damage > 0 {
                    target_mut.hp = (target_mut.hp - preview.total_damage).max(0);
                    killed = target_mut.hp == 0;
                }
                if ability.heal_amount > 0 && target_mut.is_alive() {
                    let before = target_mut.hp;
                    target_mut.hp = (target_mut.hp + ability.heal_amount).min(target_mut.max_hp);
                    heal_applied = target_mut.hp - before;
                }
                if let Some(ref kb) = preview.knockback {
                    target_mut.pos = kb.final_pos;
                }
                if let Some((status_kind, dur)) = ability.applies_status {
                    if target_mut.is_alive() {
                        target_mut.apply_status(status_kind, dur);
                    }
                }
            }

            let mut detail = format!("{}", target_snapshot.name);
            if preview.total_damage > 0 {
                detail.push_str(&format!(" -{} HP", preview.total_damage));
                if let Some(ref kb) = preview.knockback {
                    if kb.fall_damage > 0 {
                        detail.push_str(&format!(
                            " (Fall {}L: -{})",
                            kb.levels_fallen, kb.fall_damage
                        ));
                    }
                    if kb.wall_slam {
                        detail.push_str(&format!(" (Wall Slam: -{})", kb.wall_slam_damage));
                    }
                }
            }
            if heal_applied > 0 {
                detail.push_str(&format!(" +{} HP", heal_applied));
            }
            if let Some((status, dur)) = ability.applies_status {
                if !killed {
                    detail.push_str(&format!(" [{} {}T]", status.label(), dur));
                }
            }
            if killed {
                detail.push_str(" [FLATLINED]");
            }
            summary_parts.push(detail);

            hits.push(HitOutcome {
                target_id,
                target_name: target_snapshot.name,
                direct_damage: preview.breakdown.direct_damage,
                hazard_damage,
                total_damage: preview.total_damage,
                heal_applied,
                knockback: preview.knockback,
                status_applied: if killed { None } else { ability.applies_status },
                killed,
            });
        }

        let summary = if summary_parts.is_empty() {
            format!("{} used {} (no targets hit)", actor.name, ability.name)
        } else {
            format!(
                "{} used {} -> {}",
                actor.name,
                ability.name,
                summary_parts.join(", ")
            )
        };

        self.push_log(summary.clone());
        self.update_victory();

        Ok(ActionOutcome {
            actor_id: unit_id,
            actor_name: actor.name,
            ability_name: ability.name,
            target_tile,
            hits,
            summary,
        })
    }

    /// Ends the current team's phase, ticks statuses for the finishing team,
    /// switches active team, and grants fresh AP to the next team.
    pub fn end_team_phase(&mut self) {
        if self.winner.is_some() {
            return;
        }
        let finishing_team = self.active_team;
        for unit in &mut self.units {
            if unit.team == finishing_team && unit.is_alive() {
                unit.ap = 0;
                unit.tick_statuses_end_of_phase();
            }
        }

        let next_team = finishing_team.opponent();
        self.active_team = next_team;
        if next_team == Team::Runners {
            self.round += 1;
        }

        for unit in &mut self.units {
            if unit.team == next_team {
                unit.start_team_phase();
            }
        }

        self.push_log(format!(
            "--- Round {} : {} PHASE ---",
            self.round,
            next_team.label()
        ));
        self.update_victory();
    }

    pub fn update_victory(&mut self) {
        let runners_alive = self.living_units(Team::Runners).count();
        let corp_alive = self.living_units(Team::CorpSec).count();

        if corp_alive == 0 {
            self.winner = Some(Team::Runners);
        } else if runners_alive == 0 {
            self.winner = Some(Team::CorpSec);
        } else {
            self.winner = None;
        }
    }
}
