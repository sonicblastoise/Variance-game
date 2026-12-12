use std::collections::HashSet;
use std::f32::consts::FRAC_PI_2;

use bevy::prelude::*;
use bevy::window::PrimaryWindow;
use tactics_core::{
    aoe_tiles, CardinalDir, CoverLevel, GridCoord, TacticalGrid, TileKind, GRID_SIZE,
};

use crate::camera::IsoCameraRig;
use crate::gameplay::TacticsSession;

pub const TILE_SIZE: f32 = 1.6;
pub const ELEV_STEP: f32 = 0.65;
pub const BASE_BLOCK_HEIGHT: f32 = 0.45;

pub struct BoardPlugin;

impl Plugin for BoardPlugin {
    fn build(&self, app: &mut App) {
        app.init_resource::<HoveredTile>().add_systems(
            Update,
            (
                update_hovered_tile_aabb,
                update_tile_overlay_materials,
                draw_tactical_gizmos,
            )
                .chain(),
        );
    }
}

#[derive(Resource, Default, Debug, Clone, Copy)]
pub struct HoveredTile(pub Option<GridCoord>);

/// Marker on all spawned board geometry so map switching can despawn cleanly.
#[derive(Component)]
pub struct BoardEntity;

/// Dynamic overlay tile rendered flush above each walkable tile top.
#[derive(Component)]
pub struct TileOverlay {
    pub coord: GridCoord,
}

#[derive(Resource, Clone)]
pub struct OverlayPalette {
    pub hidden: Handle<StandardMaterial>,
    pub hovered: Handle<StandardMaterial>,
    pub selected: Handle<StandardMaterial>,
    pub reachable: Handle<StandardMaterial>,
    pub target_enemy: Handle<StandardMaterial>,
    pub target_ally: Handle<StandardMaterial>,
    pub aoe_preview: Handle<StandardMaterial>,
}

pub fn board_center_world() -> Vec3 {
    let half = (GRID_SIZE as f32 - 1.0) * 0.5 * TILE_SIZE;
    Vec3::new(half, 0.8, half)
}

pub fn tile_top_y(elevation: u8) -> f32 {
    BASE_BLOCK_HEIGHT + (elevation as f32) * ELEV_STEP
}

pub fn grid_to_world_top(coord: GridCoord, elevation: u8) -> Vec3 {
    Vec3::new(
        coord.x as f32 * TILE_SIZE,
        tile_top_y(elevation),
        coord.y as f32 * TILE_SIZE,
    )
}

/// Computes the 3D Axis-Aligned Bounding Box (min, max) for a stepped grid tile column.
pub fn tile_aabb(coord: GridCoord, elevation: u8) -> (Vec3, Vec3) {
    let half = TILE_SIZE * 0.5;
    let cx = coord.x as f32 * TILE_SIZE;
    let cz = coord.y as f32 * TILE_SIZE;
    let top = tile_top_y(elevation);
    (
        Vec3::new(cx - half, 0.0, cz - half),
        Vec3::new(cx + half, top, cz + half),
    )
}

/// Ray-AABB slab intersection returning nearest positive hit distance `t`.
fn ray_intersects_aabb(origin: Vec3, dir: Vec3, min: Vec3, max: Vec3) -> Option<f32> {
    let mut tmin = f32::NEG_INFINITY;
    let mut tmax = f32::INFINITY;

    for axis in 0..3 {
        let o = origin[axis];
        let d = dir[axis];
        if d.abs() < 1e-6 {
            if o < min[axis] || o > max[axis] {
                return None;
            }
        } else {
            let inv = 1.0 / d;
            let mut t1 = (min[axis] - o) * inv;
            let mut t2 = (max[axis] - o) * inv;
            if t1 > t2 {
                std::mem::swap(&mut t1, &mut t2);
            }
            tmin = tmin.max(t1);
            tmax = tmax.min(t2);
            if tmin > tmax {
                return None;
            }
        }
    }

    if tmax < 0.0 {
        None
    } else if tmin >= 0.0 {
        Some(tmin)
    } else {
        Some(tmax)
    }
}

/// Spawns all 3D stepped elevation blocks, neon trims, cover props, and tile overlays for `grid`.
pub fn spawn_board(
    commands: &mut Commands,
    meshes: &mut Assets<Mesh>,
    materials: &mut Assets<StandardMaterial>,
    grid: &TacticalGrid,
) {
    let palette = OverlayPalette {
        hidden: materials.add(StandardMaterial {
            base_color: Color::srgba(0.0, 0.0, 0.0, 0.0),
            alpha_mode: AlphaMode::Blend,
            unlit: true,
            ..default()
        }),
        hovered: materials.add(StandardMaterial {
            base_color: Color::srgba(0.95, 0.98, 1.0, 0.32),
            emissive: LinearRgba::rgb(0.8, 1.1, 1.4),
            alpha_mode: AlphaMode::Blend,
            unlit: true,
            ..default()
        }),
        selected: materials.add(StandardMaterial {
            base_color: Color::srgba(0.1, 0.95, 1.0, 0.42),
            emissive: LinearRgba::rgb(0.15, 2.2, 2.6),
            alpha_mode: AlphaMode::Blend,
            unlit: true,
            ..default()
        }),
        reachable: materials.add(StandardMaterial {
            base_color: Color::srgba(0.08, 0.72, 0.95, 0.28),
            emissive: LinearRgba::rgb(0.05, 0.85, 1.25),
            alpha_mode: AlphaMode::Blend,
            unlit: true,
            ..default()
        }),
        target_enemy: materials.add(StandardMaterial {
            base_color: Color::srgba(1.0, 0.16, 0.34, 0.44),
            emissive: LinearRgba::rgb(2.4, 0.25, 0.5),
            alpha_mode: AlphaMode::Blend,
            unlit: true,
            ..default()
        }),
        target_ally: materials.add(StandardMaterial {
            base_color: Color::srgba(0.15, 1.0, 0.55, 0.40),
            emissive: LinearRgba::rgb(0.2, 2.0, 0.9),
            alpha_mode: AlphaMode::Blend,
            unlit: true,
            ..default()
        }),
        aoe_preview: materials.add(StandardMaterial {
            base_color: Color::srgba(1.0, 0.52, 0.12, 0.46),
            emissive: LinearRgba::rgb(2.5, 1.0, 0.15),
            alpha_mode: AlphaMode::Blend,
            unlit: true,
            ..default()
        }),
    };
    commands.insert_resource(palette.clone());

    // Terrain materials by elevation + kind
    let elev_materials = [
        materials.add(StandardMaterial {
            base_color: Color::srgb(0.08, 0.09, 0.13),
            perceptual_roughness: 0.78,
            metallic: 0.25,
            ..default()
        }),
        materials.add(StandardMaterial {
            base_color: Color::srgb(0.12, 0.14, 0.20),
            perceptual_roughness: 0.68,
            metallic: 0.35,
            ..default()
        }),
        materials.add(StandardMaterial {
            base_color: Color::srgb(0.16, 0.19, 0.27),
            perceptual_roughness: 0.58,
            metallic: 0.45,
            ..default()
        }),
        materials.add(StandardMaterial {
            base_color: Color::srgb(0.21, 0.24, 0.34),
            perceptual_roughness: 0.50,
            metallic: 0.55,
            ..default()
        }),
    ];

    let skybridge_top_mat = materials.add(StandardMaterial {
        base_color: Color::srgb(0.14, 0.21, 0.30),
        perceptual_roughness: 0.42,
        metallic: 0.65,
        ..default()
    });
    let helipad_top_mat = materials.add(StandardMaterial {
        base_color: Color::srgb(0.18, 0.16, 0.22),
        perceptual_roughness: 0.48,
        metallic: 0.55,
        ..default()
    });
    let pillar_mat = materials.add(StandardMaterial {
        base_color: Color::srgb(0.11, 0.11, 0.16),
        perceptual_roughness: 0.55,
        metallic: 0.7,
        ..default()
    });

    // Emissive neon trims that bloom under HDR
    let cyan_neon = materials.add(StandardMaterial {
        base_color: Color::srgb(0.1, 0.9, 1.0),
        emissive: LinearRgba::rgb(0.3, 3.2, 4.2),
        unlit: true,
        ..default()
    });
    let magenta_neon = materials.add(StandardMaterial {
        base_color: Color::srgb(1.0, 0.18, 0.68),
        emissive: LinearRgba::rgb(3.6, 0.35, 2.2),
        unlit: true,
        ..default()
    });
    let amber_neon = materials.add(StandardMaterial {
        base_color: Color::srgb(1.0, 0.65, 0.12),
        emissive: LinearRgba::rgb(3.8, 1.9, 0.2),
        unlit: true,
        ..default()
    });

    // Cover barrier materials
    let half_cover_mat = materials.add(StandardMaterial {
        base_color: Color::srgb(0.22, 0.24, 0.30),
        perceptual_roughness: 0.5,
        metallic: 0.6,
        ..default()
    });
    let full_cover_mat = materials.add(StandardMaterial {
        base_color: Color::srgb(0.15, 0.18, 0.26),
        perceptual_roughness: 0.42,
        metallic: 0.75,
        ..default()
    });

    // Reusable meshes
    let block_meshes: Vec<Handle<Mesh>> = (0..=3)
        .map(|elev| {
            let h = tile_top_y(elev);
            meshes.add(Cuboid::new(TILE_SIZE - 0.05, h, TILE_SIZE - 0.05))
        })
        .collect();
    let cap_mesh = meshes.add(Cuboid::new(TILE_SIZE - 0.14, 0.05, TILE_SIZE - 0.14));
    let overlay_mesh = meshes.add(Cuboid::new(TILE_SIZE - 0.16, 0.02, TILE_SIZE - 0.16));
    let pillar_mesh = meshes.add(Cuboid::new(TILE_SIZE * 0.72, 1.55, TILE_SIZE * 0.72));
    let pillar_band_mesh = meshes.add(Cuboid::new(TILE_SIZE * 0.76, 0.08, TILE_SIZE * 0.76));

    let trim_ns_mesh = meshes.add(Cuboid::new(TILE_SIZE - 0.06, 0.05, 0.06));
    let trim_ew_mesh = meshes.add(Cuboid::new(0.06, 0.05, TILE_SIZE - 0.06));

    let half_cover_ns_mesh = meshes.add(Cuboid::new(TILE_SIZE * 0.78, 0.46, 0.18));
    let half_cover_ew_mesh = meshes.add(Cuboid::new(0.18, 0.46, TILE_SIZE * 0.78));
    let half_strip_ns_mesh = meshes.add(Cuboid::new(TILE_SIZE * 0.74, 0.06, 0.20));
    let half_strip_ew_mesh = meshes.add(Cuboid::new(0.20, 0.06, TILE_SIZE * 0.74));

    let full_cover_ns_mesh = meshes.add(Cuboid::new(TILE_SIZE * 0.82, 1.05, 0.22));
    let full_cover_ew_mesh = meshes.add(Cuboid::new(0.22, 1.05, TILE_SIZE * 0.82));
    let full_strip_ns_mesh = meshes.add(Cuboid::new(TILE_SIZE * 0.78, 0.08, 0.24));
    let full_strip_ew_mesh = meshes.add(Cuboid::new(0.24, 0.08, TILE_SIZE * 0.78));

    // Under-city abyss deck beneath the 12x12 grid
    let abyss_mesh = meshes.add(Plane3d::default().mesh().size(80.0, 80.0));
    let abyss_mat = materials.add(StandardMaterial {
        base_color: Color::srgb(0.015, 0.02, 0.04),
        perceptual_roughness: 0.9,
        ..default()
    });
    let center = board_center_world();
    commands.spawn((
        BoardEntity,
        Mesh3d(abyss_mesh),
        MeshMaterial3d(abyss_mat),
        Transform::from_xyz(center.x, -0.15, center.z),
    ));

    // Track deduplicated shared cover edges so we spawn each cover prop once.
    let mut spawned_edges: HashSet<(i32, i32, i32, i32)> = HashSet::new();

    for (coord, tile) in grid.iter_tiles() {
        let elev = tile.elevation.min(3);
        let top_y = tile_top_y(elev);
        let wx = coord.x as f32 * TILE_SIZE;
        let wz = coord.y as f32 * TILE_SIZE;

        // 1. Stepped 3D elevation column
        commands.spawn((
            BoardEntity,
            Mesh3d(block_meshes[elev as usize].clone()),
            MeshMaterial3d(elev_materials[elev as usize].clone()),
            Transform::from_xyz(wx, top_y * 0.5, wz),
        ));

        // 2. Specialty deck plate cap (Skybridge / Helipad / NeonDeck)
        match tile.kind {
            TileKind::Skybridge => {
                commands.spawn((
                    BoardEntity,
                    Mesh3d(cap_mesh.clone()),
                    MeshMaterial3d(skybridge_top_mat.clone()),
                    Transform::from_xyz(wx, top_y + 0.01, wz),
                ));
            }
            TileKind::Helipad => {
                commands.spawn((
                    BoardEntity,
                    Mesh3d(cap_mesh.clone()),
                    MeshMaterial3d(helipad_top_mat.clone()),
                    Transform::from_xyz(wx, top_y + 0.01, wz),
                ));
            }
            TileKind::NeonDeck => {
                commands.spawn((
                    BoardEntity,
                    Mesh3d(cap_mesh.clone()),
                    MeshMaterial3d(skybridge_top_mat.clone()),
                    Transform::from_xyz(wx, top_y + 0.01, wz),
                ));
            }
            TileKind::Street | TileKind::Pillar => {}
        }

        // 3. Emissive neon edge trims wherever there's a drop-off ledge or high platform
        for dir in CardinalDir::ALL {
            let neighbor = coord.step(dir);
            let neighbor_elev = if grid.in_bounds(neighbor) {
                grid.elevation(neighbor)
            } else {
                0
            };
            let is_drop = elev > neighbor_elev || (!grid.in_bounds(neighbor) && elev > 0);
            let is_helipad_border = tile.kind == TileKind::Helipad
                && grid
                    .get(neighbor)
                    .map(|n| n.kind != TileKind::Helipad)
                    .unwrap_or(true);

            if is_drop || is_helipad_border {
                let half = TILE_SIZE * 0.5 - 0.04;
                let (ox, oz, mesh) = match dir {
                    CardinalDir::North => (0.0, -half, trim_ns_mesh.clone()),
                    CardinalDir::South => (0.0, half, trim_ns_mesh.clone()),
                    CardinalDir::East => (half, 0.0, trim_ew_mesh.clone()),
                    CardinalDir::West => (-half, 0.0, trim_ew_mesh.clone()),
                };
                let trim_mat = if is_helipad_border {
                    amber_neon.clone()
                } else if elev >= 3 {
                    magenta_neon.clone()
                } else {
                    cyan_neon.clone()
                };
                commands.spawn((
                    BoardEntity,
                    Mesh3d(mesh),
                    MeshMaterial3d(trim_mat),
                    Transform::from_xyz(wx + ox, top_y + 0.02, wz + oz),
                ));
            }
        }

        // 4. Blocked structural pillar prop
        if tile.blocked {
            commands.spawn((
                BoardEntity,
                Mesh3d(pillar_mesh.clone()),
                MeshMaterial3d(pillar_mat.clone()),
                Transform::from_xyz(wx, top_y + 0.775, wz),
            ));
            commands.spawn((
                BoardEntity,
                Mesh3d(pillar_band_mesh.clone()),
                MeshMaterial3d(magenta_neon.clone()),
                Transform::from_xyz(wx, top_y + 1.35, wz),
            ));
        } else {
            // 5. Interactive tile overlay mesh
            commands.spawn((
                BoardEntity,
                TileOverlay { coord },
                Mesh3d(overlay_mesh.clone()),
                MeshMaterial3d(palette.hidden.clone()),
                Transform::from_xyz(wx, top_y + 0.045, wz),
            ));
        }

        // 6. Directional Half / Full cover props
        for dir in CardinalDir::ALL {
            let level = tile.cover.get(dir);
            if level == CoverLevel::None {
                continue;
            }
            let neighbor = coord.step(dir);
            let edge_key = if (coord.x, coord.y) <= (neighbor.x, neighbor.y) {
                (coord.x, coord.y, neighbor.x, neighbor.y)
            } else {
                (neighbor.x, neighbor.y, coord.x, coord.y)
            };
            if !spawned_edges.insert(edge_key) {
                continue;
            }

            let half = TILE_SIZE * 0.5 - 0.07;
            let (ox, oz, ns) = match dir {
                CardinalDir::North => (0.0, -half, true),
                CardinalDir::South => (0.0, half, true),
                CardinalDir::East => (half, 0.0, false),
                CardinalDir::West => (-half, 0.0, false),
            };

            match level {
                CoverLevel::Half => {
                    let body = if ns {
                        half_cover_ns_mesh.clone()
                    } else {
                        half_cover_ew_mesh.clone()
                    };
                    let strip = if ns {
                        half_strip_ns_mesh.clone()
                    } else {
                        half_strip_ew_mesh.clone()
                    };
                    commands.spawn((
                        BoardEntity,
                        Mesh3d(body),
                        MeshMaterial3d(half_cover_mat.clone()),
                        Transform::from_xyz(wx + ox, top_y + 0.23, wz + oz),
                    ));
                    commands.spawn((
                        BoardEntity,
                        Mesh3d(strip),
                        MeshMaterial3d(amber_neon.clone()),
                        Transform::from_xyz(wx + ox, top_y + 0.44, wz + oz),
                    ));
                }
                CoverLevel::Full => {
                    let body = if ns {
                        full_cover_ns_mesh.clone()
                    } else {
                        full_cover_ew_mesh.clone()
                    };
                    let strip = if ns {
                        full_strip_ns_mesh.clone()
                    } else {
                        full_strip_ew_mesh.clone()
                    };
                    commands.spawn((
                        BoardEntity,
                        Mesh3d(body),
                        MeshMaterial3d(full_cover_mat.clone()),
                        Transform::from_xyz(wx + ox, top_y + 0.525, wz + oz),
                    ));
                    commands.spawn((
                        BoardEntity,
                        Mesh3d(strip),
                        MeshMaterial3d(cyan_neon.clone()),
                        Transform::from_xyz(wx + ox, top_y + 0.96, wz + oz),
                    ));
                }
                CoverLevel::None => {}
            }
        }
    }
}

/// Performs 3D AABB ray picking from cursor through the orthographic camera against all 12x12 tile columns.
fn update_hovered_tile_aabb(
    windows: Query<&Window, With<PrimaryWindow>>,
    camera_q: Query<(&Camera, &GlobalTransform), With<IsoCameraRig>>,
    session: Option<Res<TacticsSession>>,
    mut hovered: ResMut<HoveredTile>,
) {
    hovered.0 = None;
    let Some(session) = session else {
        return;
    };
    let Ok(window) = windows.get_single() else {
        return;
    };
    let Some(cursor_pos) = window.cursor_position() else {
        return;
    };
    let Ok((camera, cam_transform)) = camera_q.get_single() else {
        return;
    };
    let Ok(ray) = camera.viewport_to_world(cam_transform, cursor_pos) else {
        return;
    };

    let origin = ray.origin;
    let dir = ray.direction.as_vec3();

    let mut closest: Option<(f32, GridCoord)> = None;
    for (coord, tile) in session.state.grid.iter_tiles() {
        let (min, max) = tile_aabb(coord, tile.elevation);
        if let Some(t) = ray_intersects_aabb(origin, dir, min, max) {
            if closest.map(|(best_t, _)| t < best_t).unwrap_or(true) {
                closest = Some((t, coord));
            }
        }
    }

    hovered.0 = closest.map(|(_, c)| c);
}

/// Colors every walkable tile overlay according to movement reachability, ability range, AoE preview, and hover.
fn update_tile_overlay_materials(
    session: Option<Res<TacticsSession>>,
    palette: Option<Res<OverlayPalette>>,
    hovered: Res<HoveredTile>,
    mut overlays: Query<(&TileOverlay, &mut MeshMaterial3d<StandardMaterial>)>,
) {
    let (Some(session), Some(palette)) = (session, palette) else {
        return;
    };

    let selected_pos = session
        .selected_unit
        .and_then(|id| session.state.unit(id))
        .filter(|u| u.is_alive())
        .map(|u| u.pos);

    let mut reachable_set = HashSet::new();
    let mut ability_target_set = HashSet::new();
    let mut aoe_preview_set = HashSet::new();
    let mut is_ally_ability = false;

    if let Some(unit_id) = session.selected_unit {
        if let Some(ability_idx) = session.selected_ability {
            if let Some(unit) = session.state.unit(unit_id) {
                if let Some(ab) = unit.abilities.get(ability_idx) {
                    is_ally_ability = matches!(
                        ab.target_mode,
                        tactics_core::AbilityTarget::AllyOrSelf
                            | tactics_core::AbilityTarget::SelfOnly
                    );
                    let valid = session.state.valid_ability_targets(unit_id, ability_idx);
                    for c in &valid {
                        ability_target_set.insert(*c);
                    }
                    if ab.aoe_radius > 0 {
                        if let Some(hov) = hovered.0 {
                            if ability_target_set.contains(&hov) {
                                for c in aoe_tiles(&session.state.grid, hov, ab.aoe_radius) {
                                    aoe_preview_set.insert(c);
                                }
                            }
                        }
                    }
                }
            }
        } else {
            for coord in session.state.reachable_for(unit_id).into_keys() {
                reachable_set.insert(coord);
            }
        }
    }

    for (overlay, mut mat) in &mut overlays {
        let coord = overlay.coord;
        let next = if aoe_preview_set.contains(&coord) {
            palette.aoe_preview.clone()
        } else if ability_target_set.contains(&coord) {
            if is_ally_ability {
                palette.target_ally.clone()
            } else {
                palette.target_enemy.clone()
            }
        } else if Some(coord) == selected_pos {
            palette.selected.clone()
        } else if Some(coord) == hovered.0 {
            palette.hovered.clone()
        } else if reachable_set.contains(&coord) {
            palette.reachable.clone()
        } else {
            palette.hidden.clone()
        };

        if mat.0 != next {
            mat.0 = next;
        }
    }
}

/// Renders A* movement path gizmos (with climb elevation arcs) and active combat beam/AoE flashes.
fn draw_tactical_gizmos(
    mut gizmos: Gizmos,
    session: Option<Res<TacticsSession>>,
    hovered: Res<HoveredTile>,
) {
    let Some(session) = session else {
        return;
    };

    // 1. A* path gizmo when hovering a reachable tile in Move mode
    if let (Some(unit_id), None, Some(goal)) =
        (session.selected_unit, session.selected_ability, hovered.0)
    {
        if let Some(unit) = session.state.unit(unit_id) {
            if unit.can_act() && unit.team == session.state.active_team {
                if let Some(path) = session.state.path_for(unit_id, goal) {
                    if path.len() >= 2 {
                        let path_color = Color::srgb(0.15, 0.98, 1.0);
                        let climb_color = Color::srgb(1.0, 0.72, 0.15);

                        for segment in path.windows(2) {
                            let a = segment[0];
                            let b = segment[1];
                            let ea = session.state.grid.elevation(a);
                            let eb = session.state.grid.elevation(b);
                            let pa = grid_to_world_top(a, ea) + Vec3::Y * 0.20;
                            let pb = grid_to_world_top(b, eb) + Vec3::Y * 0.20;

                            if ea != eb {
                                // Elevation climb/drop arc
                                let mid = (pa + pb) * 0.5 + Vec3::Y * 0.45;
                                gizmos.line(pa, mid, climb_color);
                                gizmos.line(mid, pb, climb_color);
                            } else {
                                gizmos.line(pa, pb, path_color);
                            }
                        }

                        // Waypoint ring on destination tile
                        let goal_elev = session.state.grid.elevation(goal);
                        let goal_pos = grid_to_world_top(goal, goal_elev) + Vec3::Y * 0.14;
                        gizmos.circle(
                            Isometry3d::new(goal_pos, Quat::from_rotation_x(FRAC_PI_2)),
                            0.52,
                            path_color,
                        );
                    }
                }
            }
        }
    }

    // 2. Ability targeting trajectory + knockback arrow preview
    if let (Some(unit_id), Some(ability_idx), Some(target_tile)) =
        (session.selected_unit, session.selected_ability, hovered.0)
    {
        let valid = session.state.valid_ability_targets(unit_id, ability_idx);
        if valid.contains(&target_tile) {
            if let Some(actor) = session.state.unit(unit_id) {
                let start = grid_to_world_top(actor.pos, session.state.grid.elevation(actor.pos))
                    + Vec3::Y * 0.95;
                let end =
                    grid_to_world_top(target_tile, session.state.grid.elevation(target_tile))
                        + Vec3::Y * 0.75;
                gizmos.line(start, end, Color::srgb(1.0, 0.25, 0.48));

                for preview in session
                    .state
                    .preview_ability(unit_id, ability_idx, target_tile)
                {
                    if let Some(ref kb) = preview.knockback {
                        if kb.final_pos != kb.start_pos || kb.wall_slam {
                            let kb_a = grid_to_world_top(
                                kb.start_pos,
                                session.state.grid.elevation(kb.start_pos),
                            ) + Vec3::Y * 0.45;
                            let kb_b = grid_to_world_top(
                                kb.final_pos,
                                session.state.grid.elevation(kb.final_pos),
                            ) + Vec3::Y * 0.45;
                            gizmos.line(kb_a, kb_b, Color::srgb(1.0, 0.75, 0.1));
                            gizmos.circle(
                                Isometry3d::new(kb_b, Quat::from_rotation_x(FRAC_PI_2)),
                                0.45,
                                Color::srgb(1.0, 0.4, 0.1),
                            );
                        }
                    }
                }
            }
        }
    }

    // 3. Transient combat VFX flashes (beams / EMP rings)
    for fx in &session.active_vfx {
        if fx.aoe_radius > 0 {
            let radius = (fx.aoe_radius as f32 + 0.5) * TILE_SIZE;
            gizmos.circle(
                Isometry3d::new(fx.to + Vec3::Y * 0.2, Quat::from_rotation_x(FRAC_PI_2)),
                radius * (1.15 - fx.remaining / fx.duration * 0.4),
                fx.color,
            );
        }
        gizmos.line(fx.from, fx.to, fx.color);
    }
}
