use std::collections::HashSet;

use serde::{Deserialize, Serialize};

use crate::grid::{CoverLevel, GridCoord, TacticalGrid};
use crate::units::{AbilityDef, StatusKind, Unit, UnitId};

/// High Ground damage bonus (+20%).
pub const HIGH_GROUND_DMG_MULT: f32 = 1.20;
/// High Ground range bonus (+1 tile for ranged abilities).
pub const HIGH_GROUND_RANGE_BONUS: u32 = 1;
/// Low Ground damage penalty (-15%).
pub const LOW_GROUND_DMG_MULT: f32 = 0.85;
/// Knockback ledge-fall damage per elevation level dropped.
pub const LEDGE_FALL_DAMAGE_PER_LEVEL: i32 = 8;
/// Knockback wall/obstacle/boundary slam bonus damage.
pub const WALL_SLAM_DAMAGE: i32 = 10;
/// Exposed incoming damage multiplier (+30%).
pub const EXPOSED_DMG_MULT: f32 = 1.30;
/// Overclocked outgoing damage multiplier (+15%).
pub const OVERCLOCKED_DMG_MULT: f32 = 1.15;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ElevationRelation {
    HighGround,
    Level,
    LowGround,
}

impl ElevationRelation {
    pub const fn damage_multiplier(self) -> f32 {
        match self {
            ElevationRelation::HighGround => HIGH_GROUND_DMG_MULT,
            ElevationRelation::Level => 1.0,
            ElevationRelation::LowGround => LOW_GROUND_DMG_MULT,
        }
    }

    pub const fn label(self) -> &'static str {
        match self {
            ElevationRelation::HighGround => "High Ground (+20% DMG, +1 RNG)",
            ElevationRelation::Level => "Level Ground",
            ElevationRelation::LowGround => "Low Ground (-15% DMG)",
        }
    }
}

pub fn evaluate_elevation(attacker_elev: u8, target_elev: u8) -> ElevationRelation {
    if attacker_elev > target_elev {
        ElevationRelation::HighGround
    } else if attacker_elev < target_elev {
        ElevationRelation::LowGround
    } else {
        ElevationRelation::Level
    }
}

/// Computes effective range of an ability from `attacker_pos` to `target_pos`.
/// Ranged abilities (`base_range >= 2`) gain +1 range when attacking from High Ground.
pub fn effective_range(
    grid: &TacticalGrid,
    ability: &AbilityDef,
    attacker_pos: GridCoord,
    target_pos: GridCoord,
) -> u32 {
    if ability.range <= 1 {
        return ability.range;
    }
    let atk_elev = grid.elevation(attacker_pos);
    let tgt_elev = grid.elevation(target_pos);
    if atk_elev > tgt_elev {
        ability.range + HIGH_GROUND_RANGE_BONUS
    } else {
        ability.range
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct KnockbackOutcome {
    pub start_pos: GridCoord,
    pub final_pos: GridCoord,
    pub tiles_pushed: u8,
    pub wall_slam: bool,
    pub wall_slam_damage: i32,
    pub levels_fallen: u8,
    pub fall_damage: i32,
    pub collided_unit: Option<UnitId>,
}

impl KnockbackOutcome {
    pub fn total_hazard_damage(&self) -> i32 {
        self.wall_slam_damage + self.fall_damage
    }
}

/// Simulates knockback physics for `target_pos` pushed `distance` tiles away from `attacker_pos`.
///
/// Rules:
/// - Steps tile-by-tile along the dominant cardinal direction from `attacker_pos` to `target_pos`.
/// - Hitting map bounds, a blocked tile, a higher elevation wall (`next_elev > cur_elev`),
///   or an occupied tile triggers a **Wall Slam (+10 damage)** and stops movement.
/// - Stepping onto a lower elevation tile (`next_elev < cur_elev`) triggers a **Ledge Fall**,
///   dealing **8 damage per level dropped**.
pub fn simulate_knockback(
    grid: &TacticalGrid,
    units: &[Unit],
    attacker_pos: GridCoord,
    target_id: UnitId,
    target_pos: GridCoord,
    distance: u8,
) -> KnockbackOutcome {
    let mut outcome = KnockbackOutcome {
        start_pos: target_pos,
        final_pos: target_pos,
        tiles_pushed: 0,
        wall_slam: false,
        wall_slam_damage: 0,
        levels_fallen: 0,
        fall_damage: 0,
        collided_unit: None,
    };

    if distance == 0 {
        return outcome;
    }

    let Some(dir) = attacker_pos.primary_direction_to(target_pos) else {
        return outcome;
    };

    let occupied: HashSet<GridCoord> = units
        .iter()
        .filter(|u| u.is_alive() && u.id != target_id)
        .map(|u| u.pos)
        .collect();

    let mut cur = target_pos;
    for _ in 0..distance {
        let next = cur.step(dir);
        let cur_elev = grid.elevation(cur);

        if !grid.in_bounds(next) || !grid.is_walkable(next) {
            outcome.wall_slam = true;
            outcome.wall_slam_damage = WALL_SLAM_DAMAGE;
            break;
        }

        let next_elev = grid.elevation(next);
        if next_elev > cur_elev {
            outcome.wall_slam = true;
            outcome.wall_slam_damage = WALL_SLAM_DAMAGE;
            break;
        }

        if occupied.contains(&next) {
            outcome.wall_slam = true;
            outcome.wall_slam_damage = WALL_SLAM_DAMAGE;
            outcome.collided_unit = units
                .iter()
                .find(|u| u.is_alive() && u.id != target_id && u.pos == next)
                .map(|u| u.id);
            break;
        }

        // Valid push onto `next`
        outcome.tiles_pushed += 1;
        if next_elev < cur_elev {
            let drop = cur_elev - next_elev;
            outcome.levels_fallen = outcome.levels_fallen.saturating_add(drop);
            outcome.fall_damage += (drop as i32) * LEDGE_FALL_DAMAGE_PER_LEVEL;
        }
        cur = next;
        outcome.final_pos = cur;
    }

    outcome
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DamageBreakdown {
    pub base_damage: i32,
    pub elevation_relation: ElevationRelation,
    pub cover: CoverLevel,
    pub effective_armor: i32,
    pub direct_damage: i32,
}

/// Deterministic damage formula combining:
/// - Base ability damage
/// - High Ground (+20%) / Low Ground (-15%)
/// - Overclocked attacker (+15%)
/// - Directional Cover (Half -20%, Full -40%) unless target is `Exposed` or ability is AoE
/// - Exposed target (+30% incoming)
/// - Armor mitigation (`max(0, defender.effective_armor() - ability.armor_pierce)`)
pub fn compute_damage(
    grid: &TacticalGrid,
    attacker: &Unit,
    defender: &Unit,
    ability: &AbilityDef,
) -> DamageBreakdown {
    let atk_elev = grid.elevation(attacker.pos);
    let def_elev = grid.elevation(defender.pos);
    let elevation_relation = evaluate_elevation(atk_elev, def_elev);

    if ability.base_damage <= 0 {
        return DamageBreakdown {
            base_damage: 0,
            elevation_relation,
            cover: CoverLevel::None,
            effective_armor: 0,
            direct_damage: 0,
        };
    }

    let raw_cover = if ability.aoe_radius > 0 || defender.has_status(StatusKind::Exposed) {
        CoverLevel::None
    } else {
        grid.cover_between(attacker.pos, defender.pos)
    };

    let mut scaled = ability.base_damage as f32;
    scaled *= elevation_relation.damage_multiplier();

    if attacker.has_status(StatusKind::Overclocked) {
        scaled *= OVERCLOCKED_DMG_MULT;
    }

    scaled *= raw_cover.damage_multiplier();

    if defender.has_status(StatusKind::Exposed) {
        scaled *= EXPOSED_DMG_MULT;
    }

    let effective_armor = (defender.effective_armor() - ability.armor_pierce).max(0);
    let direct_damage = (scaled.round() as i32 - effective_armor).max(1);

    DamageBreakdown {
        base_damage: ability.base_damage,
        elevation_relation,
        cover: raw_cover,
        effective_armor,
        direct_damage,
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CombatPreview {
    pub target_id: UnitId,
    pub target_name: String,
    pub breakdown: DamageBreakdown,
    pub heal_amount: i32,
    pub knockback: Option<KnockbackOutcome>,
    pub total_damage: i32,
    pub applies_status: Option<(StatusKind, u8)>,
    pub will_kill: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct HitOutcome {
    pub target_id: UnitId,
    pub target_name: String,
    pub direct_damage: i32,
    pub hazard_damage: i32,
    pub total_damage: i32,
    pub heal_applied: i32,
    pub knockback: Option<KnockbackOutcome>,
    pub status_applied: Option<(StatusKind, u8)>,
    pub killed: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ActionOutcome {
    pub actor_id: UnitId,
    pub actor_name: String,
    pub ability_name: String,
    pub target_tile: GridCoord,
    pub hits: Vec<HitOutcome>,
    pub summary: String,
}

/// Computes the 3x3 (or radius `r`) square of in-bounds tiles around `center`.
pub fn aoe_tiles(grid: &TacticalGrid, center: GridCoord, radius: u32) -> Vec<GridCoord> {
    let r = radius as i32;
    let mut tiles = Vec::new();
    for dy in -r..=r {
        for dx in -r..=r {
            let c = GridCoord::new(center.x + dx, center.y + dy);
            if grid.in_bounds(c) {
                tiles.push(c);
            }
        }
    }
    tiles
}

/// Builds a preview of what an ability will do to a specific target unit.
pub fn preview_hit(
    grid: &TacticalGrid,
    units: &[Unit],
    attacker: &Unit,
    target: &Unit,
    ability: &AbilityDef,
) -> CombatPreview {
    let breakdown = compute_damage(grid, attacker, target, ability);
    let knockback = if ability.knockback > 0 && ability.base_damage > 0 {
        Some(simulate_knockback(
            grid,
            units,
            attacker.pos,
            target.id,
            target.pos,
            ability.knockback,
        ))
    } else {
        None
    };

    let hazard_dmg = knockback
        .as_ref()
        .map(KnockbackOutcome::total_hazard_damage)
        .unwrap_or(0);
    let total_damage = breakdown.direct_damage + hazard_dmg;
    let will_kill = total_damage > 0 && target.hp <= total_damage;

    CombatPreview {
        target_id: target.id,
        target_name: target.name.clone(),
        breakdown,
        heal_amount: ability.heal_amount,
        knockback,
        total_damage,
        applies_status: ability.applies_status,
        will_kill,
    }
}
