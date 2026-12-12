use std::f32::consts::{FRAC_PI_2, PI};
use std::time::Duration;

use bevy::gltf::Gltf;
use bevy::prelude::*;
use tactics_core::{Archetype, CardinalDir, GridCoord, Team, Unit, UnitId};

use crate::board::{grid_to_world_top, BoardEntity};
use crate::gameplay::TacticsSession;

pub struct UnitsVisualPlugin;

impl Plugin for UnitsVisualPlugin {
    fn build(&self, app: &mut App) {
        app.add_systems(
            Update,
            (
                bind_glb_animation_graphs,
                drive_unit_visual_motion_and_anims,
            ),
        );
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum UnitAnimState {
    Idle,
    Run,
    Attack,
    Hit,
    Death,
}

#[derive(Component)]
pub struct UnitActor {
    pub unit_id: UnitId,
    pub archetype: Archetype,
    pub anim_state: UnitAnimState,
    pub last_applied_anim: Option<UnitAnimState>,
    pub state_timer: f32,
    pub waypoints: Vec<Vec3>,
    pub waypoint_index: usize,
    pub using_glb: bool,
}

/// Marker on the procedural body child so idle/run/attack/hit/death motion animates cleanly.
#[derive(Component)]
pub struct ProceduralRig {
    pub base_y: f32,
    pub phase_offset: f32,
}

/// Attached to a spawned `.glb` unit actor until its `Gltf` asset finishes loading
/// and its internal `AnimationPlayer` is wired to a Bevy 0.15 `AnimationGraph` + `AnimationTransitions`.
#[derive(Component)]
pub struct PendingGlbAnimation {
    pub gltf_handle: Handle<Gltf>,
}

/// Holds the Bevy 0.15 `AnimationGraph` node indices for Mixamo clips (`idle`, `run`, `attack`, `hit`, `death`).
#[derive(Component, Clone)]
pub struct MixamoAnimController {
    pub player_entity: Entity,
    pub idle: AnimationNodeIndex,
    pub run: AnimationNodeIndex,
    pub attack: AnimationNodeIndex,
    pub hit: AnimationNodeIndex,
    pub death: AnimationNodeIndex,
}

impl MixamoAnimController {
    pub fn node_for(&self, state: UnitAnimState) -> AnimationNodeIndex {
        match state {
            UnitAnimState::Idle => self.idle,
            UnitAnimState::Run => self.run,
            UnitAnimState::Attack => self.attack,
            UnitAnimState::Hit => self.hit,
            UnitAnimState::Death => self.death,
        }
    }
}

pub fn facing_to_yaw(dir: CardinalDir) -> f32 {
    match dir {
        CardinalDir::South => 0.0,
        CardinalDir::East => FRAC_PI_2,
        CardinalDir::North => PI,
        CardinalDir::West => -FRAC_PI_2,
    }
}

/// Checks if an automatic `.glb` override exists at `assets/models/<archetype_slug>.glb`.
fn glb_override_asset_path(_archetype: Archetype) -> Option<String> {
    #[cfg(not(target_arch = "wasm32"))]
    {
        let rel = format!("models/{}.glb", _archetype.model_slug());
        let candidates = [
            std::path::PathBuf::from("assets").join(&rel),
            std::path::PathBuf::from("../..").join("assets").join(&rel),
        ];
        if candidates.iter().any(|p| p.exists()) {
            return Some(rel);
        }
    }
    None
}

/// Spawns visual actors for every unit in `units`.
/// Automatically uses `assets/models/<archetype>.glb` with Bevy 0.15 `AnimationGraph` + `AnimationTransitions`
/// when present, or builds a distinct Shadowrun procedural 3D silhouette per archetype otherwise.
pub fn spawn_unit_actors(
    commands: &mut Commands,
    asset_server: &AssetServer,
    meshes: &mut Assets<Mesh>,
    materials: &mut Assets<StandardMaterial>,
    grid: &tactics_core::TacticalGrid,
    units: &[Unit],
) {
    let runner_ring_mat = materials.add(StandardMaterial {
        base_color: Color::srgb(0.1, 0.95, 1.0),
        emissive: LinearRgba::rgb(0.25, 3.0, 3.6),
        unlit: true,
        ..default()
    });
    let corp_ring_mat = materials.add(StandardMaterial {
        base_color: Color::srgb(1.0, 0.18, 0.28),
        emissive: LinearRgba::rgb(3.4, 0.35, 0.55),
        unlit: true,
        ..default()
    });
    let ring_mesh = meshes.add(Torus::new(0.04, 0.52));

    for (idx, unit) in units.iter().enumerate() {
        let elev = grid.elevation(unit.pos);
        let world_pos = grid_to_world_top(unit.pos, elev);
        let yaw = facing_to_yaw(unit.facing);
        let ring_mat = match unit.team {
            Team::Runners => runner_ring_mat.clone(),
            Team::CorpSec => corp_ring_mat.clone(),
        };

        let glb_override = glb_override_asset_path(unit.archetype);
        let using_glb = glb_override.is_some();

        let mut actor_cmd = commands.spawn((
            BoardEntity,
            Name::new(format!("UnitActor_{}", unit.name)),
            UnitActor {
                unit_id: unit.id,
                archetype: unit.archetype,
                anim_state: if unit.is_alive() {
                    UnitAnimState::Idle
                } else {
                    UnitAnimState::Death
                },
                last_applied_anim: None,
                state_timer: 0.0,
                waypoints: Vec::new(),
                waypoint_index: 0,
                using_glb,
            },
            Transform::from_translation(world_pos).with_rotation(Quat::from_rotation_y(yaw)),
            Visibility::default(),
        ));

        if let Some(asset_rel) = glb_override {
            let gltf_handle: Handle<Gltf> = asset_server.load(asset_rel.clone());
            let scene_handle: Handle<Scene> =
                asset_server.load(GltfAssetLabel::Scene(0).from_asset(asset_rel));
            actor_cmd.insert(PendingGlbAnimation { gltf_handle });
            actor_cmd.with_children(|parent| {
                // Glowing team ring at feet
                parent.spawn((
                    Mesh3d(ring_mesh.clone()),
                    MeshMaterial3d(ring_mat.clone()),
                    Transform::from_xyz(0.0, 0.06, 0.0),
                ));
                // glTF Scene root (scaled for Mixamo 1.8m humanoid proportions)
                parent.spawn((
                    SceneRoot(scene_handle),
                    Transform::from_scale(Vec3::splat(0.85)),
                ));
            });
        } else {
            actor_cmd.with_children(|parent| {
                // Glowing team ring at feet
                parent.spawn((
                    Mesh3d(ring_mesh.clone()),
                    MeshMaterial3d(ring_mat.clone()),
                    Transform::from_xyz(0.0, 0.06, 0.0),
                ));

                // Procedural 3D silhouette root
                let base_y = if unit.archetype == Archetype::SecSniperDrone {
                    0.95
                } else {
                    0.0
                };
                parent
                    .spawn((
                        ProceduralRig {
                            base_y,
                            phase_offset: idx as f32 * 1.15,
                        },
                        Transform::from_xyz(0.0, base_y, 0.0),
                        Visibility::default(),
                    ))
                    .with_children(|rig| {
                        build_procedural_silhouette(rig, meshes, materials, unit.archetype);
                    });
            });
        }
    }
}

/// Builds a distinctive 3D cyberpunk silhouette for each Runner and CorpSec archetype.
fn build_procedural_silhouette(
    parent: &mut ChildBuilder,
    meshes: &mut Assets<Mesh>,
    materials: &mut Assets<StandardMaterial>,
    archetype: Archetype,
) {
    let dark_suit = materials.add(StandardMaterial {
        base_color: Color::srgb(0.11, 0.13, 0.18),
        perceptual_roughness: 0.52,
        metallic: 0.6,
        ..default()
    });
    let gunmetal = materials.add(StandardMaterial {
        base_color: Color::srgb(0.24, 0.27, 0.34),
        perceptual_roughness: 0.38,
        metallic: 0.85,
        ..default()
    });

    match archetype {
        Archetype::Vesper => {
            // Tech-Mage: trenchcoat silhouette + floating cyan halo ring + arc conduit staff
            let coat = materials.add(StandardMaterial {
                base_color: Color::srgb(0.10, 0.16, 0.28),
                perceptual_roughness: 0.45,
                metallic: 0.4,
                ..default()
            });
            let arc_cyan = materials.add(StandardMaterial {
                base_color: Color::srgb(0.15, 0.95, 1.0),
                emissive: LinearRgba::rgb(0.4, 3.8, 4.8),
                unlit: true,
                ..default()
            });
            // Lower coat flare
            parent.spawn((
                Mesh3d(meshes.add(Cylinder::new(0.28, 0.62))),
                MeshMaterial3d(coat.clone()),
                Transform::from_xyz(0.0, 0.36, 0.0),
            ));
            // Torso
            parent.spawn((
                Mesh3d(meshes.add(Capsule3d::new(0.21, 0.42))),
                MeshMaterial3d(coat),
                Transform::from_xyz(0.0, 0.88, 0.0),
            ));
            // Head + glowing visor
            parent.spawn((
                Mesh3d(meshes.add(Sphere::new(0.17))),
                MeshMaterial3d(dark_suit),
                Transform::from_xyz(0.0, 1.34, 0.0),
            ));
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.24, 0.07, 0.12))),
                MeshMaterial3d(arc_cyan.clone()),
                Transform::from_xyz(0.0, 1.36, 0.12),
            ));
            // Floating holographic tech-mage collar ring
            parent.spawn((
                Mesh3d(meshes.add(Torus::new(0.03, 0.38))),
                MeshMaterial3d(arc_cyan.clone()),
                Transform::from_xyz(0.0, 1.15, -0.04).with_rotation(Quat::from_rotation_x(0.32)),
            ));
            // Arc staff in right hand
            parent.spawn((
                Mesh3d(meshes.add(Cylinder::new(0.035, 1.35))),
                MeshMaterial3d(gunmetal),
                Transform::from_xyz(0.34, 0.80, 0.18),
            ));
            parent.spawn((
                Mesh3d(meshes.add(Sphere::new(0.09))),
                MeshMaterial3d(arc_cyan),
                Transform::from_xyz(0.34, 1.50, 0.18),
            ));
        }
        Archetype::Cipher => {
            // Sniper-Hacker: lean hooded silhouette + emerald optic + long Gauss railgun
            let stealth_mat = materials.add(StandardMaterial {
                base_color: Color::srgb(0.09, 0.15, 0.14),
                perceptual_roughness: 0.48,
                metallic: 0.55,
                ..default()
            });
            let neon_green = materials.add(StandardMaterial {
                base_color: Color::srgb(0.15, 1.0, 0.55),
                emissive: LinearRgba::rgb(0.3, 4.0, 1.6),
                unlit: true,
                ..default()
            });
            // Legs
            for sx in [-0.12, 0.12] {
                parent.spawn((
                    Mesh3d(meshes.add(Capsule3d::new(0.08, 0.42))),
                    MeshMaterial3d(dark_suit.clone()),
                    Transform::from_xyz(sx, 0.30, 0.0),
                ));
            }
            // Lean torso + high cyber-collar
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.38, 0.56, 0.24))),
                MeshMaterial3d(stealth_mat.clone()),
                Transform::from_xyz(0.0, 0.85, 0.0),
            ));
            parent.spawn((
                Mesh3d(meshes.add(Cylinder::new(0.19, 0.26))),
                MeshMaterial3d(stealth_mat),
                Transform::from_xyz(0.0, 1.28, -0.02),
            ));
            // Glowing sniper monocle
            parent.spawn((
                Mesh3d(meshes.add(Sphere::new(0.06))),
                MeshMaterial3d(neon_green.clone()),
                Transform::from_xyz(0.07, 1.31, 0.17),
            ));
            // Long Gauss railgun
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.08, 0.10, 1.25))),
                MeshMaterial3d(gunmetal),
                Transform::from_xyz(0.24, 0.96, 0.48),
            ));
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.09, 0.03, 0.95))),
                MeshMaterial3d(neon_green),
                Transform::from_xyz(0.24, 1.01, 0.54),
            ));
        }
        Archetype::Kodiak => {
            // Brute-Vanguard: massive exo-armor frame + glowing amber pneumatic gauntlets
            let armor_mat = materials.add(StandardMaterial {
                base_color: Color::srgb(0.20, 0.22, 0.28),
                perceptual_roughness: 0.35,
                metallic: 0.82,
                ..default()
            });
            let amber_glow = materials.add(StandardMaterial {
                base_color: Color::srgb(1.0, 0.65, 0.1),
                emissive: LinearRgba::rgb(4.2, 2.0, 0.2),
                unlit: true,
                ..default()
            });
            // Heavy armored legs
            for sx in [-0.18, 0.18] {
                parent.spawn((
                    Mesh3d(meshes.add(Cuboid::new(0.20, 0.56, 0.24))),
                    MeshMaterial3d(armor_mat.clone()),
                    Transform::from_xyz(sx, 0.30, 0.0),
                ));
            }
            // Broad exo torso + pauldrons
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.68, 0.66, 0.44))),
                MeshMaterial3d(armor_mat.clone()),
                Transform::from_xyz(0.0, 0.92, 0.0),
            ));
            for sx in [-0.46, 0.46] {
                parent.spawn((
                    Mesh3d(meshes.add(Cuboid::new(0.26, 0.32, 0.34))),
                    MeshMaterial3d(gunmetal.clone()),
                    Transform::from_xyz(sx, 1.08, 0.0),
                ));
                // Oversized Pneumatic Slam gauntlets
                parent.spawn((
                    Mesh3d(meshes.add(Cuboid::new(0.24, 0.36, 0.32))),
                    MeshMaterial3d(armor_mat.clone()),
                    Transform::from_xyz(sx * 1.05, 0.68, 0.18),
                ));
                parent.spawn((
                    Mesh3d(meshes.add(Cuboid::new(0.26, 0.08, 0.34))),
                    MeshMaterial3d(amber_glow.clone()),
                    Transform::from_xyz(sx * 1.05, 0.62, 0.22),
                ));
            }
            // Helmet + amber visor slit
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.28, 0.26, 0.28))),
                MeshMaterial3d(dark_suit),
                Transform::from_xyz(0.0, 1.38, 0.02),
            ));
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.24, 0.06, 0.08))),
                MeshMaterial3d(amber_glow),
                Transform::from_xyz(0.0, 1.40, 0.15),
            ));
        }
        Archetype::CorpEnforcer => {
            // CorpSec Shock Trooper: tactical armor + crimson visor + forearm riot shield + carbine
            let corp_armor = materials.add(StandardMaterial {
                base_color: Color::srgb(0.26, 0.12, 0.15),
                perceptual_roughness: 0.4,
                metallic: 0.72,
                ..default()
            });
            let red_visor = materials.add(StandardMaterial {
                base_color: Color::srgb(1.0, 0.15, 0.22),
                emissive: LinearRgba::rgb(4.2, 0.3, 0.45),
                unlit: true,
                ..default()
            });
            for sx in [-0.14, 0.14] {
                parent.spawn((
                    Mesh3d(meshes.add(Cuboid::new(0.15, 0.50, 0.18))),
                    MeshMaterial3d(dark_suit.clone()),
                    Transform::from_xyz(sx, 0.28, 0.0),
                ));
            }
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.48, 0.58, 0.32))),
                MeshMaterial3d(corp_armor),
                Transform::from_xyz(0.0, 0.84, 0.0),
            ));
            parent.spawn((
                Mesh3d(meshes.add(Sphere::new(0.18))),
                MeshMaterial3d(dark_suit),
                Transform::from_xyz(0.0, 1.30, 0.0),
            ));
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.26, 0.07, 0.12))),
                MeshMaterial3d(red_visor.clone()),
                Transform::from_xyz(0.0, 1.31, 0.13),
            ));
            // Riot shield on left arm
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.10, 0.78, 0.46))),
                MeshMaterial3d(gunmetal.clone()),
                Transform::from_xyz(-0.34, 0.82, 0.16),
            ));
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.12, 0.08, 0.42))),
                MeshMaterial3d(red_visor),
                Transform::from_xyz(-0.34, 1.02, 0.16),
            ));
            // Pulse carbine on right arm
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.09, 0.12, 0.65))),
                MeshMaterial3d(gunmetal),
                Transform::from_xyz(0.30, 0.86, 0.32),
            ));
        }
        Archetype::SecSniperDrone => {
            // Hovering Recon Drone: sleek central pod + twin side thruster nacelles + red laser eye
            let chassis = materials.add(StandardMaterial {
                base_color: Color::srgb(0.18, 0.18, 0.24),
                perceptual_roughness: 0.32,
                metallic: 0.88,
                ..default()
            });
            let laser_red = materials.add(StandardMaterial {
                base_color: Color::srgb(1.0, 0.12, 0.25),
                emissive: LinearRgba::rgb(4.6, 0.2, 0.4),
                unlit: true,
                ..default()
            });
            let thruster_cyan = materials.add(StandardMaterial {
                base_color: Color::srgb(0.2, 0.85, 1.0),
                emissive: LinearRgba::rgb(0.4, 2.8, 3.8),
                unlit: true,
                ..default()
            });
            parent.spawn((
                Mesh3d(meshes.add(Sphere::new(0.30))),
                MeshMaterial3d(chassis.clone()),
                Transform::from_xyz(0.0, 0.15, 0.0),
            ));
            // Red targeting optic
            parent.spawn((
                Mesh3d(meshes.add(Sphere::new(0.10))),
                MeshMaterial3d(laser_red.clone()),
                Transform::from_xyz(0.0, 0.16, 0.26),
            ));
            // Side thruster wings
            for sx in [-0.44, 0.44] {
                parent.spawn((
                    Mesh3d(meshes.add(Cuboid::new(0.28, 0.10, 0.44))),
                    MeshMaterial3d(chassis.clone()),
                    Transform::from_xyz(sx, 0.20, -0.05),
                ));
                parent.spawn((
                    Mesh3d(meshes.add(Cylinder::new(0.11, 0.06))),
                    MeshMaterial3d(thruster_cyan.clone()),
                    Transform::from_xyz(sx, 0.12, -0.05),
                ));
            }
            // Underslung laser lance barrel
            parent.spawn((
                Mesh3d(meshes.add(Cylinder::new(0.04, 0.92))),
                MeshMaterial3d(gunmetal),
                Transform::from_xyz(0.0, -0.08, 0.36).with_rotation(Quat::from_rotation_x(FRAC_PI_2)),
            ));
            parent.spawn((
                Mesh3d(meshes.add(Sphere::new(0.055))),
                MeshMaterial3d(laser_red),
                Transform::from_xyz(0.0, -0.08, 0.82),
            ));
        }
        Archetype::BlackIceDecker => {
            // Black-ICE Decker: angular cyber-cloak + magenta visor + twin neural spire antennae
            let decker_mat = materials.add(StandardMaterial {
                base_color: Color::srgb(0.16, 0.08, 0.22),
                perceptual_roughness: 0.42,
                metallic: 0.62,
                ..default()
            });
            let ice_magenta = materials.add(StandardMaterial {
                base_color: Color::srgb(1.0, 0.15, 0.85),
                emissive: LinearRgba::rgb(4.4, 0.3, 3.6),
                unlit: true,
                ..default()
            });
            parent.spawn((
                Mesh3d(meshes.add(Cylinder::new(0.24, 0.58))),
                MeshMaterial3d(dark_suit.clone()),
                Transform::from_xyz(0.0, 0.32, 0.0),
            ));
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.42, 0.58, 0.28))),
                MeshMaterial3d(decker_mat),
                Transform::from_xyz(0.0, 0.86, 0.0),
            ));
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.24, 0.24, 0.24))),
                MeshMaterial3d(dark_suit),
                Transform::from_xyz(0.0, 1.32, 0.0),
            ));
            parent.spawn((
                Mesh3d(meshes.add(Cuboid::new(0.26, 0.08, 0.10))),
                MeshMaterial3d(ice_magenta.clone()),
                Transform::from_xyz(0.0, 1.34, 0.12),
            ));
            // Twin cyberdeck antenna spires on backpack
            for sx in [-0.18, 0.18] {
                parent.spawn((
                    Mesh3d(meshes.add(Cylinder::new(0.025, 0.62))),
                    MeshMaterial3d(gunmetal.clone()),
                    Transform::from_xyz(sx, 1.35, -0.18),
                ));
                parent.spawn((
                    Mesh3d(meshes.add(Sphere::new(0.055))),
                    MeshMaterial3d(ice_magenta.clone()),
                    Transform::from_xyz(sx, 1.67, -0.18),
                ));
            }
        }
    }
}

/// Resolves loaded `.glb` overrides and attaches Bevy 0.15 `AnimationGraph` + `AnimationTransitions`
/// mapped to Mixamo clip names (`idle`, `run`, `attack`, `hit`, `death`).
fn bind_glb_animation_graphs(
    mut commands: Commands,
    gltf_assets: Res<Assets<Gltf>>,
    mut graphs: ResMut<Assets<AnimationGraph>>,
    pending_q: Query<(Entity, &PendingGlbAnimation)>,
    children_q: Query<&Children>,
    anim_players: Query<Entity, With<AnimationPlayer>>,
) {
    for (actor_entity, pending) in &pending_q {
        let Some(gltf) = gltf_assets.get(&pending.gltf_handle) else {
            continue;
        };
        let Some(player_entity) = find_descendant_player(actor_entity, &children_q, &anim_players)
        else {
            continue;
        };

        let pick_clip = |keyword: &str, fallback_idx: usize| -> Option<Handle<AnimationClip>> {
            for (name, clip) in &gltf.named_animations {
                if name.to_lowercase().contains(keyword) {
                    return Some(clip.clone());
                }
            }
            gltf.animations
                .get(fallback_idx)
                .or_else(|| gltf.animations.first())
                .cloned()
        };

        let Some(idle_clip) = pick_clip("idle", 0) else {
            commands.entity(actor_entity).remove::<PendingGlbAnimation>();
            continue;
        };
        let run_clip = pick_clip("run", 1).unwrap_or_else(|| idle_clip.clone());
        let attack_clip = pick_clip("attack", 2).unwrap_or_else(|| idle_clip.clone());
        let hit_clip = pick_clip("hit", 3).unwrap_or_else(|| idle_clip.clone());
        let death_clip = pick_clip("death", 4).unwrap_or_else(|| idle_clip.clone());

        let mut graph = AnimationGraph::new();
        let idle = graph.add_clip(idle_clip, 1.0, graph.root);
        let run = graph.add_clip(run_clip, 1.0, graph.root);
        let attack = graph.add_clip(attack_clip, 1.0, graph.root);
        let hit = graph.add_clip(hit_clip, 1.0, graph.root);
        let death = graph.add_clip(death_clip, 1.0, graph.root);

        let graph_handle = graphs.add(graph);

        commands.entity(player_entity).insert((
            AnimationGraphHandle(graph_handle),
            AnimationTransitions::new(),
        ));

        commands
            .entity(actor_entity)
            .remove::<PendingGlbAnimation>()
            .insert(MixamoAnimController {
                player_entity,
                idle,
                run,
                attack,
                hit,
                death,
            });
    }
}

fn find_descendant_player(
    root: Entity,
    children_q: &Query<&Children>,
    players_q: &Query<Entity, With<AnimationPlayer>>,
) -> Option<Entity> {
    if players_q.get(root).is_ok() {
        return Some(root);
    }
    if let Ok(children) = children_q.get(root) {
        for &child in children {
            if let Some(found) = find_descendant_player(child, children_q, players_q) {
                return Some(found);
            }
        }
    }
    None
}

/// Triggers an animation state (and optional waypoint path) on a unit actor.
pub fn queue_unit_path(
    actor: &mut UnitActor,
    grid: &tactics_core::TacticalGrid,
    path: &[GridCoord],
) {
    actor.waypoints = path
        .iter()
        .map(|&c| grid_to_world_top(c, grid.elevation(c)))
        .collect();
    actor.waypoint_index = 1;
    actor.anim_state = UnitAnimState::Run;
    actor.state_timer = 0.0;
}

/// Drives smooth A* waypoint movement, knockback slides, Bevy 0.15 `AnimationTransitions`
/// for `.glb` models, and expressive procedural motion for silhouette meshes.
fn drive_unit_visual_motion_and_anims(
    time: Res<Time>,
    session: Option<Res<TacticsSession>>,
    mut actors_q: Query<(
        Entity,
        &mut UnitActor,
        &mut Transform,
        Option<&MixamoAnimController>,
    )>,
    children_q: Query<&Children>,
    mut rigs_q: Query<(&ProceduralRig, &mut Transform), Without<UnitActor>>,
    mut players_q: Query<(&mut AnimationPlayer, &mut AnimationTransitions)>,
) {
    let Some(session) = session else {
        return;
    };
    let dt = time.delta_secs();
    let elapsed = time.elapsed_secs();

    for (actor_entity, mut actor, mut transform, mixamo) in &mut actors_q {
        let Some(unit) = session.state.unit(actor.unit_id) else {
            continue;
        };

        // Sync death state automatically
        if !unit.is_alive() && actor.anim_state != UnitAnimState::Death {
            actor.anim_state = UnitAnimState::Death;
            actor.state_timer = 0.0;
            actor.waypoints.clear();
        }

        // 1. Follow A* waypoints or smoothly settle to unit's authoritative grid position
        if actor.waypoint_index < actor.waypoints.len() {
            let target = actor.waypoints[actor.waypoint_index];
            let delta = target - transform.translation;
            let dist = delta.length();
            let speed = 7.2;
            if dist <= speed * dt + 0.02 {
                transform.translation = target;
                actor.waypoint_index += 1;
                if actor.waypoint_index >= actor.waypoints.len() {
                    actor.waypoints.clear();
                    actor.waypoint_index = 0;
                    if actor.anim_state == UnitAnimState::Run {
                        actor.anim_state = UnitAnimState::Idle;
                    }
                }
            } else {
                let step = delta.normalize() * speed * dt;
                transform.translation += step;
                let flat_dir = Vec3::new(delta.x, 0.0, delta.z);
                if flat_dir.length_squared() > 0.001 {
                    let target_rot = Quat::from_rotation_y(flat_dir.x.atan2(flat_dir.z));
                    transform.rotation = transform.rotation.slerp(target_rot, (14.0 * dt).min(1.0));
                }
            }
        } else {
            let auth_pos = grid_to_world_top(unit.pos, session.state.grid.elevation(unit.pos));
            let lerp_t = (1.0 - (-10.0 * dt).exp()).clamp(0.0, 1.0);
            transform.translation = transform.translation.lerp(auth_pos, lerp_t);

            let target_rot = Quat::from_rotation_y(facing_to_yaw(unit.facing));
            transform.rotation = transform.rotation.slerp(target_rot, lerp_t);
        }

        // Advance timed one-shot animations (Attack / Hit) back to Idle
        actor.state_timer += dt;
        match actor.anim_state {
            UnitAnimState::Attack if actor.state_timer > 0.45 => {
                actor.anim_state = UnitAnimState::Idle;
                actor.state_timer = 0.0;
            }
            UnitAnimState::Hit if actor.state_timer > 0.35 => {
                actor.anim_state = UnitAnimState::Idle;
                actor.state_timer = 0.0;
            }
            _ => {}
        }

        // 2. Drive Bevy 0.15 AnimationGraph + AnimationTransitions for `.glb` Mixamo models
        if let Some(ctrl) = mixamo {
            if actor.last_applied_anim != Some(actor.anim_state) {
                if let Ok((mut player, mut transitions)) = players_q.get_mut(ctrl.player_entity) {
                    let node = ctrl.node_for(actor.anim_state);
                    let active = transitions.play(&mut player, node, Duration::from_millis(180));
                    match actor.anim_state {
                        UnitAnimState::Idle | UnitAnimState::Run => {
                            active.repeat();
                        }
                        UnitAnimState::Attack | UnitAnimState::Hit | UnitAnimState::Death => {}
                    }
                    actor.last_applied_anim = Some(actor.anim_state);
                }
            }
        }

        // 3. Drive expressive procedural silhouette animations
        if !actor.using_glb {
            if let Ok(children) = children_q.get(actor_entity) {
                for &child in children {
                    if let Ok((rig, mut rig_tf)) = rigs_q.get_mut(child) {
                        match actor.anim_state {
                            UnitAnimState::Idle => {
                                let bob_amp = if actor.archetype == Archetype::SecSniperDrone {
                                    0.12
                                } else {
                                    0.03
                                };
                                rig_tf.translation.y =
                                    rig.base_y + (elapsed * 3.0 + rig.phase_offset).sin() * bob_amp;
                                rig_tf.translation.z = 0.0;
                                rig_tf.rotation = Quat::IDENTITY;
                            }
                            UnitAnimState::Run => {
                                rig_tf.translation.y =
                                    rig.base_y + (elapsed * 16.0).sin().abs() * 0.12;
                                rig_tf.translation.z = 0.0;
                                rig_tf.rotation = Quat::from_rotation_x(0.14);
                            }
                            UnitAnimState::Attack => {
                                let t = (actor.state_timer / 0.45).clamp(0.0, 1.0);
                                let lunge = (t * PI).sin() * 0.34;
                                rig_tf.translation.y = rig.base_y + lunge * 0.15;
                                rig_tf.translation.z = lunge;
                                rig_tf.rotation = Quat::from_rotation_x(lunge * 0.45);
                            }
                            UnitAnimState::Hit => {
                                let t = (actor.state_timer / 0.35).clamp(0.0, 1.0);
                                let recoil = (t * PI).sin() * 0.25;
                                rig_tf.translation.y = rig.base_y;
                                rig_tf.translation.z = -recoil;
                                rig_tf.rotation = Quat::from_rotation_x(-recoil * 0.9);
                            }
                            UnitAnimState::Death => {
                                let t = (actor.state_timer / 0.5).clamp(0.0, 1.0);
                                rig_tf.translation.y = rig.base_y * (1.0 - t) + 0.12 * t;
                                rig_tf.translation.z = 0.0;
                                rig_tf.rotation = Quat::from_rotation_x(-FRAC_PI_2 * t);
                            }
                        }
                    }
                }
            }
        }
    }
}
