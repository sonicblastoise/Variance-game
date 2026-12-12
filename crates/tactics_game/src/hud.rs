use bevy::prelude::*;
use tactics_core::Team;

use crate::board::HoveredTile;
use crate::gameplay::{TacticsSession, UiActionEvent};

pub struct HudPlugin;

impl Plugin for HudPlugin {
    fn build(&self, app: &mut App) {
        app.add_systems(Startup, spawn_hud)
            .add_systems(Update, (handle_hud_button_clicks, refresh_hud_texts));
    }
}

#[derive(Component)]
struct TopTitleText;

#[derive(Component)]
struct UnitInfoText;

#[derive(Component)]
struct PreviewAndLogText;

#[derive(Component)]
struct AbilityButtonTag(usize);

#[derive(Component)]
struct AbilityButtonText(usize);

#[derive(Component)]
struct MoveButtonTag;

#[derive(Component)]
struct EndTurnButtonTag;

#[derive(Component)]
struct NextMapButtonTag;

#[derive(Component)]
struct RestartButtonTag;

#[derive(Component)]
struct VictoryBannerRoot;

#[derive(Component)]
struct VictoryBannerText;

const PANEL_BG: Color = Color::srgba(0.03, 0.05, 0.10, 0.88);
const PANEL_BORDER: Color = Color::srgba(0.12, 0.82, 0.96, 0.65);
const BTN_IDLE: Color = Color::srgba(0.07, 0.11, 0.19, 0.94);
const BTN_ACTIVE: Color = Color::srgba(0.10, 0.42, 0.56, 0.98);
const BTN_HOVER: Color = Color::srgba(0.14, 0.24, 0.38, 0.96);

fn spawn_hud(mut commands: Commands) {
    // Root fullscreen HUD overlay
    commands
        .spawn((
            Name::new("HudRoot"),
            Node {
                width: Val::Percent(100.0),
                height: Val::Percent(100.0),
                flex_direction: FlexDirection::Column,
                justify_content: JustifyContent::SpaceBetween,
                padding: UiRect::all(Val::Px(12.0)),
                ..default()
            },
        ))
        .with_children(|root| {
            // === TOP BAR ===
            root.spawn((
                Node {
                    width: Val::Percent(100.0),
                    flex_direction: FlexDirection::Row,
                    justify_content: JustifyContent::SpaceBetween,
                    align_items: AlignItems::Center,
                    padding: UiRect::axes(Val::Px(14.0), Val::Px(8.0)),
                    border: UiRect::all(Val::Px(1.5)),
                    ..default()
                },
                BackgroundColor(PANEL_BG),
                BorderColor(PANEL_BORDER),
            ))
            .with_children(|bar| {
                bar.spawn((
                    TopTitleText,
                    Text::new("NEON GRID TACTICS"),
                    TextFont {
                        font_size: 16.0,
                        ..default()
                    },
                    TextColor(Color::srgb(0.25, 0.95, 1.0)),
                ));

                bar.spawn(Node {
                    flex_direction: FlexDirection::Row,
                    column_gap: Val::Px(8.0),
                    align_items: AlignItems::Center,
                    ..default()
                })
                .with_children(|controls| {
                    controls.spawn((
                        Text::new("WASD/RMB Pan | Q/E Orbit | Wheel Zoom | Tab Unit"),
                        TextFont {
                            font_size: 12.0,
                            ..default()
                        },
                        TextColor(Color::srgb(0.68, 0.78, 0.88)),
                    ));

                    spawn_action_button(
                        controls,
                        NextMapButtonTag,
                        "[N] Next Map",
                        Color::srgb(0.95, 0.72, 0.22),
                    );
                    spawn_action_button(
                        controls,
                        RestartButtonTag,
                        "[R] Reset",
                        Color::srgb(0.75, 0.85, 0.95),
                    );
                    spawn_action_button(
                        controls,
                        EndTurnButtonTag,
                        "[Space] End Turn",
                        Color::srgb(1.0, 0.35, 0.50),
                    );
                });
            });

            // === BOTTOM HUD ROW ===
            root.spawn(Node {
                width: Val::Percent(100.0),
                flex_direction: FlexDirection::Row,
                justify_content: JustifyContent::SpaceBetween,
                align_items: AlignItems::FlexEnd,
                column_gap: Val::Px(10.0),
                ..default()
            })
            .with_children(|bottom| {
                // Bottom-Left: Selected Unit Card
                bottom
                    .spawn((
                        Node {
                            width: Val::Px(295.0),
                            min_height: Val::Px(135.0),
                            padding: UiRect::all(Val::Px(10.0)),
                            border: UiRect::all(Val::Px(1.5)),
                            ..default()
                        },
                        BackgroundColor(PANEL_BG),
                        BorderColor(PANEL_BORDER),
                    ))
                    .with_children(|panel| {
                        panel.spawn((
                            UnitInfoText,
                            Text::new("Select a Runner"),
                            TextFont {
                                font_size: 13.5,
                                ..default()
                            },
                            TextColor(Color::srgb(0.88, 0.95, 1.0)),
                        ));
                    });

                // Bottom-Center: Ability Action Bar
                bottom
                    .spawn((
                        Node {
                            flex_direction: FlexDirection::Row,
                            column_gap: Val::Px(6.0),
                            padding: UiRect::all(Val::Px(8.0)),
                            border: UiRect::all(Val::Px(1.5)),
                            ..default()
                        },
                        BackgroundColor(PANEL_BG),
                        BorderColor(PANEL_BORDER),
                    ))
                    .with_children(|bar| {
                        bar.spawn((
                            MoveButtonTag,
                            Button,
                            Node {
                                padding: UiRect::axes(Val::Px(10.0), Val::Px(8.0)),
                                border: UiRect::all(Val::Px(1.0)),
                                ..default()
                            },
                            BackgroundColor(BTN_IDLE),
                            BorderColor(Color::srgb(0.2, 0.85, 1.0)),
                        ))
                        .with_children(|b| {
                            b.spawn((
                                Text::new("[M] Move\n1 AP"),
                                TextFont {
                                    font_size: 13.0,
                                    ..default()
                                },
                                TextColor(Color::srgb(0.25, 0.95, 1.0)),
                            ));
                        });

                        for idx in 0..3 {
                            bar.spawn((
                                AbilityButtonTag(idx),
                                Button,
                                Node {
                                    min_width: Val::Px(132.0),
                                    padding: UiRect::axes(Val::Px(10.0), Val::Px(8.0)),
                                    border: UiRect::all(Val::Px(1.0)),
                                    ..default()
                                },
                                BackgroundColor(BTN_IDLE),
                                BorderColor(Color::srgb(0.35, 0.55, 0.72)),
                            ))
                            .with_children(|b| {
                                b.spawn((
                                    AbilityButtonText(idx),
                                    Text::new(format!("[{}] ---", idx + 1)),
                                    TextFont {
                                        font_size: 13.0,
                                        ..default()
                                    },
                                    TextColor(Color::srgb(0.92, 0.96, 1.0)),
                                ));
                            });
                        }
                    });

                // Bottom-Right: Combat Preview & Tactical Log
                bottom
                    .spawn((
                        Node {
                            width: Val::Px(360.0),
                            min_height: Val::Px(135.0),
                            padding: UiRect::all(Val::Px(10.0)),
                            border: UiRect::all(Val::Px(1.5)),
                            ..default()
                        },
                        BackgroundColor(PANEL_BG),
                        BorderColor(PANEL_BORDER),
                    ))
                    .with_children(|panel| {
                        panel.spawn((
                            PreviewAndLogText,
                            Text::new("Tactical Feed Online"),
                            TextFont {
                                font_size: 12.5,
                                ..default()
                            },
                            TextColor(Color::srgb(0.84, 0.90, 0.96)),
                        ));
                    });
            });
        });

    // Centered Victory / Defeat overlay banner (hidden during active play)
    commands
        .spawn((
            VictoryBannerRoot,
            Node {
                position_type: PositionType::Absolute,
                left: Val::Percent(28.0),
                right: Val::Percent(28.0),
                top: Val::Percent(34.0),
                padding: UiRect::all(Val::Px(22.0)),
                border: UiRect::all(Val::Px(2.0)),
                justify_content: JustifyContent::Center,
                align_items: AlignItems::Center,
                display: Display::None,
                ..default()
            },
            BackgroundColor(Color::srgba(0.02, 0.04, 0.09, 0.95)),
            BorderColor(Color::srgb(0.15, 0.95, 1.0)),
        ))
        .with_children(|banner| {
            banner.spawn((
                VictoryBannerText,
                Text::new(""),
                TextFont {
                    font_size: 24.0,
                    ..default()
                },
                TextColor(Color::srgb(0.2, 1.0, 0.85)),
            ));
        });
}

fn spawn_action_button<T: Component>(
    parent: &mut ChildBuilder,
    marker: T,
    label: &str,
    text_color: Color,
) {
    parent
        .spawn((
            marker,
            Button,
            Node {
                padding: UiRect::axes(Val::Px(10.0), Val::Px(6.0)),
                border: UiRect::all(Val::Px(1.0)),
                ..default()
            },
            BackgroundColor(BTN_IDLE),
            BorderColor(Color::srgba(0.3, 0.65, 0.85, 0.8)),
        ))
        .with_children(|b| {
            b.spawn((
                Text::new(label),
                TextFont {
                    font_size: 12.5,
                    ..default()
                },
                TextColor(text_color),
            ));
        });
}

fn handle_hud_button_clicks(
    mut events: EventWriter<UiActionEvent>,
    move_q: Query<&Interaction, (Changed<Interaction>, With<MoveButtonTag>)>,
    end_q: Query<&Interaction, (Changed<Interaction>, With<EndTurnButtonTag>)>,
    next_q: Query<&Interaction, (Changed<Interaction>, With<NextMapButtonTag>)>,
    reset_q: Query<&Interaction, (Changed<Interaction>, With<RestartButtonTag>)>,
    ability_q: Query<(&Interaction, &AbilityButtonTag), Changed<Interaction>>,
) {
    if move_q.iter().any(|i| *i == Interaction::Pressed) {
        events.send(UiActionEvent::SelectMoveMode);
    }
    if end_q.iter().any(|i| *i == Interaction::Pressed) {
        events.send(UiActionEvent::EndTurn);
    }
    if next_q.iter().any(|i| *i == Interaction::Pressed) {
        events.send(UiActionEvent::NextMap);
    }
    if reset_q.iter().any(|i| *i == Interaction::Pressed) {
        events.send(UiActionEvent::RestartMap);
    }
    for (interaction, tag) in &ability_q {
        if *interaction == Interaction::Pressed {
            events.send(UiActionEvent::SelectAbility(tag.0));
        }
    }
}

#[allow(clippy::too_many_arguments)]
fn refresh_hud_texts(
    session: Option<Res<TacticsSession>>,
    hovered: Res<HoveredTile>,
    mut top_q: Query<(&mut Text, &mut TextColor), With<TopTitleText>>,
    mut unit_q: Query<&mut Text, (With<UnitInfoText>, Without<TopTitleText>)>,
    mut log_q: Query<
        &mut Text,
        (
            With<PreviewAndLogText>,
            Without<TopTitleText>,
            Without<UnitInfoText>,
        ),
    >,
    mut ability_text_q: Query<
        (&AbilityButtonText, &mut Text),
        (
            Without<TopTitleText>,
            Without<UnitInfoText>,
            Without<PreviewAndLogText>,
        ),
    >,
    mut ability_bg_q: Query<
        (&AbilityButtonTag, &Interaction, &mut BackgroundColor),
        Without<MoveButtonTag>,
    >,
    mut move_bg_q: Query<(&Interaction, &mut BackgroundColor), With<MoveButtonTag>>,
    mut banner_root_q: Query<&mut Node, With<VictoryBannerRoot>>,
    mut banner_text_q: Query<
        (&mut Text, &mut TextColor),
        (
            With<VictoryBannerText>,
            Without<TopTitleText>,
            Without<UnitInfoText>,
            Without<PreviewAndLogText>,
            Without<AbilityButtonText>,
        ),
    >,
) {
    let Some(session) = session else {
        return;
    };

    // 1. Top bar
    if let Ok((mut text, mut color)) = top_q.get_single_mut() {
        let phase_str = session.state.active_team.label();
        text.0 = format!(
            "{}  |  ROUND {}  |  {} PHASE",
            session.state.scenario_name.to_uppercase(),
            session.state.round,
            phase_str
        );
        color.0 = match session.state.active_team {
            Team::Runners => Color::srgb(0.22, 0.96, 1.0),
            Team::CorpSec => Color::srgb(1.0, 0.28, 0.42),
        };
    }

    // 2. Selected unit card
    let selected_unit = session
        .selected_unit
        .and_then(|id| session.state.unit(id));

    if let Ok(mut text) = unit_q.get_single_mut() {
        if let Some(u) = selected_unit {
            let elev = session.state.grid.elevation(u.pos);
            let statuses = if u.statuses.is_empty() {
                "None".to_string()
            } else {
                u.statuses
                    .iter()
                    .map(|s| format!("{}({}T)", s.kind.label(), s.remaining_turns))
                    .collect::<Vec<_>>()
                    .join(", ")
            };
            text.0 = format!(
                "{} — {} [{}]\nHP: {}/{}   AP: {}/{}\nArmor: {}   Move: {}   Climb: {}   Elev: {}\nStatus: {}",
                u.name,
                u.archetype.role_title(),
                u.team.label(),
                u.hp,
                u.max_hp,
                u.ap,
                u.max_ap,
                u.effective_armor(),
                u.move_range,
                u.max_climb_height,
                elev,
                statuses
            );
        } else {
            text.0 = "Click a Runner to command.\n[Tab] cycles active Runners.".to_string();
        }
    }

    // 3. Ability buttons
    for (tag, mut text) in &mut ability_text_q {
        if let Some(u) = selected_unit {
            if let Some(ab) = u.abilities.get(tag.0) {
                text.0 = format!("[{}] {}\n{} AP | RNG {}", tag.0 + 1, ab.name, ab.ap_cost, ab.range);
            } else {
                text.0 = format!("[{}] ---", tag.0 + 1);
            }
        } else {
            text.0 = format!("[{}] ---", tag.0 + 1);
        }
    }

    for (tag, interaction, mut bg) in &mut ability_bg_q {
        if session.selected_ability == Some(tag.0) {
            bg.0 = BTN_ACTIVE;
        } else if *interaction == Interaction::Hovered {
            bg.0 = BTN_HOVER;
        } else {
            bg.0 = BTN_IDLE;
        }
    }

    if let Ok((interaction, mut bg)) = move_bg_q.get_single_mut() {
        if session.selected_ability.is_none() {
            bg.0 = BTN_ACTIVE;
        } else if *interaction == Interaction::Hovered {
            bg.0 = BTN_HOVER;
        } else {
            bg.0 = BTN_IDLE;
        }
    }

    // 4. Combat Preview + Tactical Log
    if let Ok(mut text) = log_q.get_single_mut() {
        let mut lines = Vec::new();

        if let (Some(unit_id), Some(ab_idx), Some(hov)) =
            (session.selected_unit, session.selected_ability, hovered.0)
        {
            let previews = session.state.preview_ability(unit_id, ab_idx, hov);
            if let Some(p) = previews.first() {
                lines.push(format!(
                    "PREVIEW -> {} ({} DMG{})",
                    p.target_name,
                    p.total_damage,
                    if p.will_kill { " LETHAL!" } else { "" }
                ));
                lines.push(format!(
                    "  {} | {}",
                    p.breakdown.elevation_relation.label(),
                    p.breakdown.cover.label()
                ));
                if let Some(ref kb) = p.knockback {
                    if kb.total_hazard_damage() > 0 {
                        lines.push(format!(
                            "  Knockback Hazard: Fall {} + Wall Slam {}",
                            kb.fall_damage, kb.wall_slam_damage
                        ));
                    }
                }
            }
        } else if let Some(hov) = hovered.0 {
            let elev = session.state.grid.elevation(hov);
            if let Some(u) = session.state.unit_at(hov) {
                lines.push(format!(
                    "HOVER ({}, {}) Elev {} — {} ({}/{} HP)",
                    hov.x, hov.y, elev, u.name, u.hp, u.max_hp
                ));
            } else {
                lines.push(format!("TILE ({}, {}) — Elevation {}", hov.x, hov.y, elev));
            }
        }

        let log_slice_start = session.state.combat_log.len().saturating_sub(4);
        for entry in &session.state.combat_log[log_slice_start..] {
            lines.push(format!("> {}", entry));
        }

        text.0 = lines.join("\n");
    }

    // 5. Victory / Defeat banner
    if let Ok(mut node) = banner_root_q.get_single_mut() {
        if let Some(winner) = session.state.winner {
            node.display = Display::Flex;
            if let Ok((mut text, mut color)) = banner_text_q.get_single_mut() {
                match winner {
                    Team::Runners => {
                        text.0 = "CORPSEC NEUTRALIZED — RUNNERS VICTORY!\nPress [N] Next Map or [R] Replay".into();
                        color.0 = Color::srgb(0.2, 1.0, 0.85);
                    }
                    Team::CorpSec => {
                        text.0 = "SQUAD FLATLINED — CORPSEC VICTORY\nPress [R] Retry or [N] Next Map".into();
                        color.0 = Color::srgb(1.0, 0.25, 0.42);
                    }
                }
            }
        } else {
            node.display = Display::None;
        }
    }
}
