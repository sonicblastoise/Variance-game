pub mod ai;
pub mod combat;
pub mod grid;
pub mod pathfinding;
pub mod scenario;
pub mod state;
pub mod units;

pub use ai::{choose_next_ai_action, execute_ai_phase, AiAction};
pub use combat::{
    aoe_tiles, compute_damage, effective_range, evaluate_elevation, preview_hit,
    simulate_knockback, ActionOutcome, CombatPreview, DamageBreakdown, ElevationRelation,
    HitOutcome, KnockbackOutcome, EXPOSED_DMG_MULT, HIGH_GROUND_DMG_MULT, HIGH_GROUND_RANGE_BONUS,
    LEDGE_FALL_DAMAGE_PER_LEVEL, LOW_GROUND_DMG_MULT, OVERCLOCKED_DMG_MULT, WALL_SLAM_DAMAGE,
};
pub use grid::{
    CardinalDir, CoverLevel, DirectionalCover, GridCoord, TacticalGrid, Tile, TileKind, GRID_SIZE,
    MAX_ELEVATION,
};
pub use pathfinding::{can_traverse_step, find_path, reachable_tiles};
pub use scenario::{
    CoverEdgeDef, ScenarioDefinition, ScenarioError, TileOverrideDef, UnitSpawnDef,
};
pub use state::{GameError, GameState, MoveOutcome};
pub use units::{
    AbilityDef, AbilityId, AbilityTarget, Archetype, StatusEffect, StatusKind, Team, Unit, UnitId,
    BASE_AP, FORTIFIED_ARMOR_BONUS, OVERCLOCK_AP_BONUS,
};
