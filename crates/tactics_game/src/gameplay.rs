use bevy::prelude::*;
use tactics_core::{
    choose_next_ai_action, ActionOutcome, AiAction, GameState, Team, UnitId,
};

use crate::board::{grid_to_world_top, spawn_board, BoardEntity, HoveredTile};
use crate::maps::MapCatalog;
use crate::units_visual::{queue_unit_path, spawn_unit_actors, UnitActor, UnitAnimState};

pub struct GameFlowPlugin;

impl Plugin for GameFlowPlugin {
    fn build(&self, app: &mut App) {
        app.init_resource::<MapCatalog>()
            .add_event::<UiActionEvent>()
            .add_systems(Startup, init_session_on_startup)
            .add_systems(
                Update,
                (
                    handle_hotkeys_and_ui_events,
                    handle_board_clicks,
                    step_corpsec_ai_phase,
                    tick_vfx,
                    rebuild_scene_if_requested,
                )
                    .chain(),
            );
    }
}

#[derive(Event, Debug, Clone, Copy)]
pub enum UiActionEvent {
    SelectMoveMode,
    SelectAbility(usize),
    EndTurn,
    NextMap,
    RestartMap,
    CycleUnit,
}

#[derive(Debug, Clone)]
pub struct CombatVfx {
    pub from: Vec3,
    pub to: Vec3,
    pub color: Color,
    pub aoe_radius: u32,
    pub remaining: f32,
    pub duration: f32,
}

#[derive(Resource)]
pub struct TacticsSession {
    pub state: GameState,
    pub selected_unit: Option<UnitId>,
    pub selected_ability: Option<usize>,
    pub ai_timer: Timer,
    pub needs_scene_rebuild: bool,
    pub active_vfx: Vec<CombatVfx>,
}

impl TacticsSession {
    pub fn from_state(state: GameState) -> Self {
        let first_runner = state
            .living_units(Team::Runners)
            .next()
            .map(|u| u.id);
        Self {
            state,
            selected_unit: first_runner,
            selected_ability: None,
            ai_timer: Timer::from_seconds(0.65, TimerMode::Repeating),
            needs_scene_rebuild: true,
            active_vfx: Vec::new(),
        }
    }

    pub fn auto_select_available_runner(&mut self) {
        if let Some(sel) = self.selected_unit {
            if let Some(u) = self.state.unit(sel) {
                if u.team == Team::Runners && u.can_act() {
                    return;
                }
            }
        }
        self.selected_unit = self
            .state
            .units
            .iter()
            .find(|u| u.team == Team::Runners && u.can_act())
            .or_else(|| self.state.living_units(Team::Runners).next())
            .map(|u| u.id);
        self.selected_ability = None;
    }

    pub fn cycle_runner(&mut self) {
        let runners: Vec<UnitId> = self.state.living_units(Team::Runners).map(|u| u.id).collect();
        if runners.is_empty() {
            self.selected_unit = None;
            return;
        }
        let next = match self.selected_unit.and_then(|id| runners.iter().position(|&r| r == id)) {
            Some(idx) => runners[(idx + 1) % runners.len()],
            None => runners[0],
        };
        self.selected_unit = Some(next);
        self.selected_ability = None;
    }
}

fn init_session_on_startup(mut commands: Commands, catalog: Res<MapCatalog>) {
    let state = catalog.load_current_state();
    commands.insert_resource(TacticsSession::from_state(state));
}

fn rebuild_scene_if_requested(
    mut commands: Commands,
    asset_server: Res<AssetServer>,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<StandardMaterial>>,
    mut session: ResMut<TacticsSession>,
    existing_board: Query<Entity, With<BoardEntity>>,
) {
    if !session.needs_scene_rebuild {
        return;
    }
    session.needs_scene_rebuild = false;

    for entity in &existing_board {
        commands.entity(entity).despawn_recursive();
    }

    spawn_board(&mut commands, &mut meshes, &mut materials, &session.state.grid);
    spawn_unit_actors(
        &mut commands,
        &asset_server,
        &mut meshes,
        &mut materials,
        &session.state.grid,
        &session.state.units,
    );
}

fn handle_hotkeys_and_ui_events(
    keys: Res<ButtonInput<KeyCode>>,
    mut ui_events: EventReader<UiActionEvent>,
    mut catalog: ResMut<MapCatalog>,
    mut session: ResMut<TacticsSession>,
) {
    let mut actions: Vec<UiActionEvent> = ui_events.read().copied().collect();

    if keys.just_pressed(KeyCode::KeyN) {
        actions.push(UiActionEvent::NextMap);
    }
    if keys.just_pressed(KeyCode::KeyR) {
        actions.push(UiActionEvent::RestartMap);
    }
    if keys.just_pressed(KeyCode::Tab) {
        actions.push(UiActionEvent::CycleUnit);
    }
    if keys.just_pressed(KeyCode::Escape) || keys.just_pressed(KeyCode::KeyM) {
        actions.push(UiActionEvent::SelectMoveMode);
    }
    if keys.just_pressed(KeyCode::Digit1) {
        actions.push(UiActionEvent::SelectAbility(0));
    }
    if keys.just_pressed(KeyCode::Digit2) {
        actions.push(UiActionEvent::SelectAbility(1));
    }
    if keys.just_pressed(KeyCode::Digit3) {
        actions.push(UiActionEvent::SelectAbility(2));
    }
    if keys.just_pressed(KeyCode::Space) || keys.just_pressed(KeyCode::Enter) {
        actions.push(UiActionEvent::EndTurn);
    }

    for action in actions {
        match action {
            UiActionEvent::NextMap => {
                catalog.advance();
                let next_state = catalog.load_current_state();
                *session = TacticsSession::from_state(next_state);
            }
            UiActionEvent::RestartMap => {
                let fresh_state = catalog.load_current_state();
                *session = TacticsSession::from_state(fresh_state);
            }
            UiActionEvent::CycleUnit => {
                if session.state.active_team == Team::Runners {
                    session.cycle_runner();
                }
            }
            UiActionEvent::SelectMoveMode => {
                session.selected_ability = None;
            }
            UiActionEvent::SelectAbility(idx) => {
                if session.state.active_team != Team::Runners || session.state.winner.is_some() {
                    continue;
                }
                if let Some(unit_id) = session.selected_unit {
                    if let Some(unit) = session.state.unit(unit_id) {
                        if let Some(ability) = unit.abilities.get(idx) {
                            if unit.can_act() && unit.ap >= ability.ap_cost {
                                if session.selected_ability == Some(idx) {
                                    session.selected_ability = None;
                                } else {
                                    session.selected_ability = Some(idx);
                                }
                            }
                        }
                    }
                }
            }
            UiActionEvent::EndTurn => {
                if session.state.active_team == Team::Runners && session.state.winner.is_some() {
                    continue;
                }
                if session.state.active_team == Team::Runners {
                    session.selected_ability = None;
                    session.state.end_team_phase();
                    session.ai_timer.reset();
                }
            }
        }
    }
}

fn handle_board_clicks(
    mouse_buttons: Res<ButtonInput<MouseButton>>,
    hovered: Res<HoveredTile>,
    ui_interactions: Query<&Interaction, With<Button>>,
    mut session: ResMut<TacticsSession>,
    mut actors_q: Query<&mut UnitActor>,
) {
    if !mouse_buttons.just_pressed(MouseButton::Left) {
        return;
    }

    // Do not click through HUD buttons onto the 3D board
    if ui_interactions
        .iter()
        .any(|i| matches!(i, Interaction::Pressed | Interaction::Hovered))
    {
        return;
    }

    if session.state.active_team != Team::Runners || session.state.winner.is_some() {
        return;
    }

    let Some(clicked) = hovered.0 else {
        return;
    };

    // 1. If an ability is armed and clicked tile is a valid target, fire the ability!
    if let (Some(unit_id), Some(ability_idx)) = (session.selected_unit, session.selected_ability) {
        let valid = session.state.valid_ability_targets(unit_id, ability_idx);
        if valid.contains(&clicked) {
            let aoe_radius = session
                .state
                .unit(unit_id)
                .and_then(|u| u.abilities.get(ability_idx))
                .map(|a| a.aoe_radius)
                .unwrap_or(0);
            let actor_pos = session.state.unit(unit_id).map(|u| u.pos);

            if let Ok(outcome) = session.state.use_ability(unit_id, ability_idx, clicked) {
                trigger_ability_visuals(
                    &mut session,
                    &mut actors_q,
                    actor_pos,
                    aoe_radius,
                    &outcome,
                    Color::srgb(0.15, 0.98, 1.0),
                );
                session.selected_ability = None;
                if session
                    .state
                    .unit(unit_id)
                    .map(|u| !u.can_act())
                    .unwrap_or(true)
                {
                    session.auto_select_available_runner();
                }
            }
            return;
        }
    }

    // 2. Clicking a friendly living Runner selects it
    if let Some(clicked_unit) = session.state.unit_at(clicked) {
        if clicked_unit.team == Team::Runners {
            session.selected_unit = Some(clicked_unit.id);
            session.selected_ability = None;
            return;
        }
    }

    // 3. Otherwise, try moving the selected Runner along its A* path
    if let Some(unit_id) = session.selected_unit {
        if let Ok(move_out) = session.state.move_unit(unit_id, clicked) {
            for mut actor in &mut actors_q {
                if actor.unit_id == unit_id {
                    queue_unit_path(&mut actor, &session.state.grid, &move_out.path);
                    break;
                }
            }
            session.selected_ability = None;
            if session
                .state
                .unit(unit_id)
                .map(|u| !u.can_act())
                .unwrap_or(true)
            {
                session.auto_select_available_runner();
            }
        }
    }
}

fn step_corpsec_ai_phase(
    time: Res<Time>,
    mut session: ResMut<TacticsSession>,
    mut actors_q: Query<&mut UnitActor>,
) {
    if session.state.active_team != Team::CorpSec || session.state.winner.is_some() {
        return;
    }

    // Wait while any actor is actively mid-stride along waypoints
    if actors_q.iter().any(|a| !a.waypoints.is_empty()) {
        return;
    }

    session.ai_timer.tick(time.delta());
    if !session.ai_timer.just_finished() {
        return;
    }

    match choose_next_ai_action(&session.state) {
        Some(AiAction::Move {
            unit_id,
            destination,
            ..
        }) => {
            if let Ok(move_out) = session.state.move_unit(unit_id, destination) {
                for mut actor in &mut actors_q {
                    if actor.unit_id == unit_id {
                        queue_unit_path(&mut actor, &session.state.grid, &move_out.path);
                        break;
                    }
                }
            } else if let Some(u) = session.state.unit_mut(unit_id) {
                u.ap = 0;
            }
        }
        Some(AiAction::UseAbility {
            unit_id,
            ability_index,
            target_tile,
        }) => {
            let aoe_radius = session
                .state
                .unit(unit_id)
                .and_then(|u| u.abilities.get(ability_index))
                .map(|a| a.aoe_radius)
                .unwrap_or(0);
            let actor_pos = session.state.unit(unit_id).map(|u| u.pos);

            if let Ok(outcome) = session
                .state
                .use_ability(unit_id, ability_index, target_tile)
            {
                trigger_ability_visuals(
                    &mut session,
                    &mut actors_q,
                    actor_pos,
                    aoe_radius,
                    &outcome,
                    Color::srgb(1.0, 0.2, 0.45),
                );
            } else if let Some(u) = session.state.unit_mut(unit_id) {
                u.ap = 0;
            }
        }
        Some(AiAction::Wait { unit_id }) => {
            if let Some(u) = session.state.unit_mut(unit_id) {
                u.ap = 0;
            }
        }
        None => {
            session.state.end_team_phase();
            session.auto_select_available_runner();
        }
    }
}

fn trigger_ability_visuals(
    session: &mut TacticsSession,
    actors_q: &mut Query<&mut UnitActor>,
    actor_pos: Option<tactics_core::GridCoord>,
    aoe_radius: u32,
    outcome: &ActionOutcome,
    beam_color: Color,
) {
    if let Some(from_grid) = actor_pos {
        let from = grid_to_world_top(from_grid, session.state.grid.elevation(from_grid))
            + Vec3::Y * 1.05;
        let to = grid_to_world_top(
            outcome.target_tile,
            session.state.grid.elevation(outcome.target_tile),
        ) + Vec3::Y * 0.85;
        session.active_vfx.push(CombatVfx {
            from,
            to,
            color: beam_color,
            aoe_radius,
            remaining: 0.42,
            duration: 0.42,
        });
    }

    for mut actor in actors_q.iter_mut() {
        if actor.unit_id == outcome.actor_id {
            actor.anim_state = UnitAnimState::Attack;
            actor.state_timer = 0.0;
        }
        for hit in &outcome.hits {
            if actor.unit_id == hit.target_id {
                if hit.killed {
                    actor.anim_state = UnitAnimState::Death;
                    actor.state_timer = 0.0;
                } else if hit.total_damage > 0 {
                    actor.anim_state = UnitAnimState::Hit;
                    actor.state_timer = 0.0;
                }
            }
        }
    }
}

fn tick_vfx(time: Res<Time>, mut session: ResMut<TacticsSession>) {
    let dt = time.delta_secs();
    for fx in &mut session.active_vfx {
        fx.remaining -= dt;
    }
    session.active_vfx.retain(|fx| fx.remaining > 0.0);
}
