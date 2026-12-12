use std::collections::HashSet;
use std::path::PathBuf;

use tactics_core::{
    choose_next_ai_action, compute_damage, effective_range, execute_ai_phase, find_path,
    reachable_tiles, simulate_knockback, Archetype, CardinalDir, CoverLevel, ElevationRelation,
    GameState, GridCoord, ScenarioDefinition, StatusKind, TacticalGrid, Team, Unit, UnitId,
    BASE_AP, LEDGE_FALL_DAMAGE_PER_LEVEL, WALL_SLAM_DAMAGE,
};

fn maps_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("..")
        .join("assets")
        .join("maps")
}

#[test]
fn test_pathfinding_respects_max_climb_height() {
    let mut grid = TacticalGrid::new_standard();
    // Create an elevation-2 wall across x = 3, with a single elevation-1 ramp at (3, 5)
    for y in 0..12 {
        grid.set_elevation(GridCoord::new(3, y), 2);
    }
    grid.set_elevation(GridCoord::new(3, 5), 1);

    let occupied = HashSet::new();
    let start = GridCoord::new(2, 2);
    let goal = GridCoord::new(4, 2);

    // Climb 1 unit (Vesper) cannot climb 0 -> 2 directly; must detour around ramp at y=5
    //Wait: (4,2) is elev 0, (3,5) is elev 1 -> from (3,5) can step to (4,5) elev 0 then up to (4,2)
    let path_climb_1 = find_path(&grid, &occupied, start, goal, 1).expect("Climb-1 detour path");
    assert!(
        path_climb_1.contains(&GridCoord::new(3, 5)),
        "Climb-1 path must route via the elevation-1 ramp: {:?}",
        path_climb_1
    );

    // Climb 2 unit (Cipher / Kodiak) climbs straight over the elevation-2 ridge at (3, 2)
    let path_climb_2 = find_path(&grid, &occupied, start, goal, 2).expect("Climb-2 direct path");
    assert_eq!(path_climb_2.len(), 3);
    assert_eq!(path_climb_2[1], GridCoord::new(3, 2));

    // BFS reachability confirms (3, 2) is unreachable in 1 step for Climb 1, reachable for Climb 2
    let reach_1 = reachable_tiles(&grid, &occupied, start, 1, 1);
    assert!(!reach_1.contains_key(&GridCoord::new(3, 2)));
    let reach_2 = reachable_tiles(&grid, &occupied, start, 1, 2);
    assert!(reach_2.contains_key(&GridCoord::new(3, 2)));
}

#[test]
fn test_high_ground_and_low_ground_modifiers() {
    let mut grid = TacticalGrid::new_standard();
    let high_pos = GridCoord::new(2, 2);
    let low_pos = GridCoord::new(2, 8); // Manhattan dist = 6
    grid.set_elevation(high_pos, 3);
    grid.set_elevation(low_pos, 0);

    // Vesper's Arc Bolt has base range 5, base damage 18, armor_pierce 2
    let vesper_high = Unit::spawn(
        UnitId(1),
        Archetype::Vesper,
        None,
        Some(Team::Runners),
        high_pos,
        CardinalDir::South,
    );
    let enforcer_low = Unit::spawn(
        UnitId(2),
        Archetype::CorpEnforcer,
        None,
        Some(Team::CorpSec),
        low_pos,
        CardinalDir::North,
    );
    let arc_bolt = &vesper_high.abilities[0];

    // High ground grants +1 range (5 + 1 = 6)
    assert_eq!(effective_range(&grid, arc_bolt, high_pos, low_pos), 6);
    assert_eq!(effective_range(&grid, arc_bolt, low_pos, high_pos), 5);

    // High ground grants +20% damage: 18 * 1.20 = 21.6 -> 22; Enforcer armor 4 - pierce 2 = 2 => 20 dmg
    let high_dmg = compute_damage(&grid, &vesper_high, &enforcer_low, arc_bolt);
    assert_eq!(high_dmg.elevation_relation, ElevationRelation::HighGround);
    assert_eq!(high_dmg.direct_damage, 20);

    // Low ground applies -15% damage: 18 * 0.85 = 15.3 -> 15; armor 4 - pierce 2 = 2 => 13 dmg
    let mut vesper_low = vesper_high.clone();
    vesper_low.pos = low_pos;
    let mut enforcer_high = enforcer_low.clone();
    enforcer_high.pos = high_pos;
    let low_dmg = compute_damage(&grid, &vesper_low, &enforcer_high, arc_bolt);
    assert_eq!(low_dmg.elevation_relation, ElevationRelation::LowGround);
    assert_eq!(low_dmg.direct_damage, 13);
}

#[test]
fn test_directional_cover_and_exposed_status() {
    let mut grid = TacticalGrid::new_standard();
    let defender_pos = GridCoord::new(5, 5);
    let north_attacker = GridCoord::new(5, 2);
    let south_attacker = GridCoord::new(5, 8);

    grid.set_cover(defender_pos, CardinalDir::North, CoverLevel::Full);
    grid.set_cover(defender_pos, CardinalDir::East, CoverLevel::Half);

    assert_eq!(grid.cover_between(north_attacker, defender_pos), CoverLevel::Full);
    assert_eq!(grid.cover_between(south_attacker, defender_pos), CoverLevel::None);
    assert_eq!(
        grid.cover_between(GridCoord::new(8, 5), defender_pos),
        CoverLevel::Half
    );

    let attacker = Unit::spawn(
        UnitId(1),
        Archetype::Vesper,
        None,
        Some(Team::Runners),
        north_attacker,
        CardinalDir::South,
    );
    let mut defender = Unit::spawn(
        UnitId(2),
        Archetype::CorpEnforcer,
        None,
        Some(Team::CorpSec),
        defender_pos,
        CardinalDir::North,
    );
    let arc_bolt = &attacker.abilities[0];

    let full_cover_dmg = compute_damage(&grid, &attacker, &defender, arc_bolt);
    assert_eq!(full_cover_dmg.cover, CoverLevel::Full);

    // Exposed negates cover and adds +30% incoming damage
    defender.apply_status(StatusKind::Exposed, 2);
    let exposed_dmg = compute_damage(&grid, &attacker, &defender, arc_bolt);
    assert_eq!(exposed_dmg.cover, CoverLevel::None);
    assert!(exposed_dmg.direct_damage > full_cover_dmg.direct_damage);
}

#[test]
fn test_knockback_ledge_fall_and_wall_slam_physics() {
    let mut grid = TacticalGrid::new_standard();
    // Target stands at (5, 5) elev 3; (5, 4) is elev 1 (2-level drop = 16 fall dmg);
    // (5, 3) is blocked pillar -> triggers Wall Slam (+10 dmg)!
    grid.set_elevation(GridCoord::new(5, 6), 3);
    grid.set_elevation(GridCoord::new(5, 5), 3);
    grid.set_elevation(GridCoord::new(5, 4), 1);
    grid.set_blocked(GridCoord::new(5, 3), true);

    let kodiak = Unit::spawn(
        UnitId(1),
        Archetype::Kodiak,
        None,
        Some(Team::Runners),
        GridCoord::new(5, 6),
        CardinalDir::North,
    );
    let target = Unit::spawn(
        UnitId(2),
        Archetype::CorpEnforcer,
        None,
        Some(Team::CorpSec),
        GridCoord::new(5, 5),
        CardinalDir::South,
    );
    let units = vec![kodiak.clone(), target.clone()];

    // Pneumatic Slam pushes 2 tiles North
    let kb = simulate_knockback(&grid, &units, kodiak.pos, target.id, target.pos, 2);
    assert_eq!(kb.tiles_pushed, 1);
    assert_eq!(kb.final_pos, GridCoord::new(5, 4));
    assert_eq!(kb.levels_fallen, 2);
    assert_eq!(kb.fall_damage, 2 * LEDGE_FALL_DAMAGE_PER_LEVEL);
    assert!(kb.wall_slam);
    assert_eq!(kb.wall_slam_damage, WALL_SLAM_DAMAGE);
    assert_eq!(kb.total_hazard_damage(), 16 + 10);
}

#[test]
fn test_team_phase_ap_status_effects_and_runner_abilities() {
    let grid = TacticalGrid::new_standard();
    let vesper = Unit::spawn(
        UnitId(1),
        Archetype::Vesper,
        None,
        Some(Team::Runners),
        GridCoord::new(4, 6),
        CardinalDir::North,
    );
    let kodiak = Unit::spawn(
        UnitId(2),
        Archetype::Kodiak,
        None,
        Some(Team::Runners),
        GridCoord::new(5, 6),
        CardinalDir::North,
    );
    let enforcer_a = Unit::spawn(
        UnitId(3),
        Archetype::CorpEnforcer,
        None,
        Some(Team::CorpSec),
        GridCoord::new(4, 3),
        CardinalDir::South,
    );
    let enforcer_b = Unit::spawn(
        UnitId(4),
        Archetype::CorpEnforcer,
        None,
        Some(Team::CorpSec),
        GridCoord::new(5, 3),
        CardinalDir::South,
    );

    let mut state = GameState::new(
        "unit_test".into(),
        "Unit Test".into(),
        grid,
        vec![vesper, kodiak, enforcer_a, enforcer_b],
    );

    assert_eq!(state.unit(UnitId(1)).unwrap().ap, BASE_AP);

    // 1. Vesper uses EMP Nova (index 1, 2 AP, 3x3 AoE Stun) centered on (4, 3) -> hits both CorpSec
    let emp_outcome = state
        .use_ability(UnitId(1), 1, GridCoord::new(4, 3))
        .expect("EMP Nova should succeed");
    assert_eq!(emp_outcome.hits.len(), 2);
    assert!(state.unit(UnitId(3)).unwrap().has_status(StatusKind::Stunned));
    assert!(state.unit(UnitId(4)).unwrap().has_status(StatusKind::Stunned));
    assert_eq!(state.unit(UnitId(1)).unwrap().ap, 0);

    // 2. Kodiak uses Aegis Protocol (index 2, 1 AP, Self Fortified)
    state
        .use_ability(UnitId(2), 2, GridCoord::new(5, 6))
        .expect("Aegis Protocol should succeed");
    assert!(state.unit(UnitId(2)).unwrap().has_status(StatusKind::Fortified));
    assert_eq!(state.unit(UnitId(2)).unwrap().effective_armor(), 9); // 5 base + 4 Fortified

    // 3. End Runners phase -> CorpSec phase starts, both Stunned enforcers receive 0 AP!
    state.end_team_phase();
    assert_eq!(state.active_team, Team::CorpSec);
    assert_eq!(state.unit(UnitId(3)).unwrap().ap, 0);
    assert_eq!(state.unit(UnitId(4)).unwrap().ap, 0);

    // 4. End CorpSec phase -> Round 2 Runners phase; Vesper Nano-Mends Kodiak for Overclocked (+1 AP)
    state.end_team_phase();
    assert_eq!(state.round, 2);
    assert_eq!(state.active_team, Team::Runners);
    state
        .use_ability(UnitId(1), 2, GridCoord::new(5, 6))
        .expect("Nano-Mend should apply Overclocked");
    assert!(state.unit(UnitId(2)).unwrap().has_status(StatusKind::Overclocked));
    assert_eq!(state.unit(UnitId(2)).unwrap().ap, 3);
}

#[test]
fn test_load_both_ron_maps_and_json_roundtrip() {
    for filename in ["sector_7_skybridge.ron", "corp_helipad_ambush.ron"] {
        let path = maps_dir().join(filename);
        let scenario = ScenarioDefinition::load_from_path(&path)
            .unwrap_or_else(|e| panic!("Failed to load {}: {}", filename, e));
        assert_eq!(scenario.grid_width, 12);
        assert_eq!(scenario.grid_height, 12);

        // Verify JSON serialization + deserialization roundtrip
        let json = scenario.to_json_pretty().expect("Serialize to JSON");
        let parsed_json = ScenarioDefinition::from_json_str(&json).expect("Parse JSON");
        assert_eq!(parsed_json.id, scenario.id);
        assert_eq!(parsed_json.spawns.len(), scenario.spawns.len());

        // Build playable GameState and verify both teams spawned
        let mut state = parsed_json.build_game_state().expect("Build GameState");
        assert_eq!(state.living_units(Team::Runners).count(), 3);
        assert!(state.living_units(Team::CorpSec).count() >= 3);

        // Switch to CorpSec and ensure tactical AI produces valid actions and finishes phase
        state.end_team_phase();
        let first_action = choose_next_ai_action(&state);
        assert!(first_action.is_some(), "AI should pick an action on {}", filename);
        let actions = execute_ai_phase(&mut state);
        assert!(!actions.is_empty());
        assert_eq!(state.active_team, Team::Runners);
    }
}
