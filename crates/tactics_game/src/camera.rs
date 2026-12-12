use std::f32::consts::{FRAC_PI_2, FRAC_PI_4};

use bevy::core_pipeline::bloom::Bloom;
use bevy::core_pipeline::tonemapping::Tonemapping;
use bevy::input::mouse::{MouseMotion, MouseWheel};
use bevy::prelude::*;
use bevy::render::camera::ScalingMode;

use crate::board::board_center_world;

pub struct CameraPlugin;

impl Plugin for CameraPlugin {
    fn build(&self, app: &mut App) {
        app.add_systems(Startup, setup_camera_and_lighting)
            .add_systems(Update, control_isometric_camera);
    }
}

#[derive(Component)]
pub struct IsoCameraRig {
    pub focus: Vec3,
    pub target_focus: Vec3,
    pub yaw_index: i32,
    pub current_yaw: f32,
    pub zoom: f32,
    pub target_zoom: f32,
    pub pitch_rad: f32,
    pub orbit_distance: f32,
}

impl Default for IsoCameraRig {
    fn default() -> Self {
        let center = board_center_world();
        Self {
            focus: center,
            target_focus: center,
            yaw_index: 0,
            current_yaw: FRAC_PI_4,
            zoom: 1.0,
            target_zoom: 1.0,
            // Classic 3/4 isometric pitch (~36 degrees)
            pitch_rad: 36.0_f32.to_radians(),
            orbit_distance: 36.0,
        }
    }
}

fn setup_camera_and_lighting(mut commands: Commands) {
    let rig = IsoCameraRig::default();
    let transform = compute_camera_transform(&rig);

    let mut cam_cmd = commands.spawn((
        Name::new("IsoTacticalCamera"),
        Camera3d::default(),
        Camera {
            hdr: true,
            clear_color: ClearColorConfig::Custom(Color::srgb(0.02, 0.025, 0.055)),
            ..default()
        },
        Tonemapping::TonyMcMapface,
        Bloom {
            intensity: 0.26,
            low_frequency_boost: 0.6,
            high_pass_frequency: 1.0,
            ..Bloom::NATURAL
        },
        Projection::Orthographic(OrthographicProjection {
            scaling_mode: ScalingMode::FixedVertical {
                viewport_height: 18.0,
            },
            scale: rig.zoom,
            near: -80.0,
            far: 200.0,
            ..OrthographicProjection::default_3d()
        }),
        transform,
        rig,
    ));

    #[cfg(target_arch = "wasm32")]
    cam_cmd.insert(Msaa::Off);
    #[cfg(not(target_arch = "wasm32"))]
    let _ = cam_cmd;

    // Cool neon-night ambient fill
    commands.insert_resource(AmbientLight {
        color: Color::srgb(0.42, 0.52, 0.78),
        brightness: 420.0,
    });

    // Primary overhead moonlight directional light
    commands.spawn((
        Name::new("NeonMoonLight"),
        DirectionalLight {
            color: Color::srgb(0.78, 0.88, 1.0),
            illuminance: 6500.0,
            shadows_enabled: cfg!(not(target_arch = "wasm32")),
            ..default()
        },
        Transform::from_xyz(16.0, 28.0, 14.0).looking_at(board_center_world(), Vec3::Y),
    ));

    // Accent cyberpunk rim lights (cyan + magenta)
    let center = board_center_world();
    commands.spawn((
        Name::new("CyanRimLight"),
        PointLight {
            color: Color::srgb(0.1, 0.85, 1.0),
            intensity: 180_000.0,
            range: 42.0,
            shadows_enabled: false,
            ..default()
        },
        Transform::from_translation(center + Vec3::new(-12.0, 10.0, 12.0)),
    ));

    commands.spawn((
        Name::new("MagentaRimLight"),
        PointLight {
            color: Color::srgb(1.0, 0.15, 0.65),
            intensity: 160_000.0,
            range: 42.0,
            shadows_enabled: false,
            ..default()
        },
        Transform::from_translation(center + Vec3::new(12.0, 10.0, -12.0)),
    ));
}

fn compute_camera_transform(rig: &IsoCameraRig) -> Transform {
    let horiz = rig.orbit_distance * rig.pitch_rad.cos();
    let vert = rig.orbit_distance * rig.pitch_rad.sin();
    let offset = Vec3::new(
        rig.current_yaw.sin() * horiz,
        vert,
        rig.current_yaw.cos() * horiz,
    );
    Transform::from_translation(rig.focus + offset).looking_at(rig.focus, Vec3::Y)
}

fn control_isometric_camera(
    time: Res<Time>,
    keys: Res<ButtonInput<KeyCode>>,
    mouse_buttons: Res<ButtonInput<MouseButton>>,
    mut mouse_motion: EventReader<MouseMotion>,
    mut mouse_wheel: EventReader<MouseWheel>,
    mut query: Query<(&mut IsoCameraRig, &mut Transform, &mut Projection)>,
) {
    let Ok((mut rig, mut transform, mut projection)) = query.get_single_mut() else {
        return;
    };

    let dt = time.delta_secs();

    // 90-degree snap orbit with Q / E
    if keys.just_pressed(KeyCode::KeyQ) {
        rig.yaw_index -= 1;
    }
    if keys.just_pressed(KeyCode::KeyE) {
        rig.yaw_index += 1;
    }

    let target_yaw = FRAC_PI_4 + (rig.yaw_index as f32) * FRAC_PI_2;
    let yaw_lerp = (1.0 - (-10.0 * dt).exp()).clamp(0.0, 1.0);
    rig.current_yaw += (target_yaw - rig.current_yaw) * yaw_lerp;

    // Ground-plane basis vectors aligned to current camera yaw
    let forward_xz = Vec3::new(-rig.current_yaw.sin(), 0.0, -rig.current_yaw.cos()).normalize_or_zero();
    let right_xz = Vec3::new(rig.current_yaw.cos(), 0.0, -rig.current_yaw.sin()).normalize_or_zero();

    // WASD / Arrow pan
    let mut pan_dir = Vec3::ZERO;
    if keys.pressed(KeyCode::KeyW) || keys.pressed(KeyCode::ArrowUp) {
        pan_dir += forward_xz;
    }
    if keys.pressed(KeyCode::KeyS) || keys.pressed(KeyCode::ArrowDown) {
        pan_dir -= forward_xz;
    }
    if keys.pressed(KeyCode::KeyD) || keys.pressed(KeyCode::ArrowRight) {
        pan_dir += right_xz;
    }
    if keys.pressed(KeyCode::KeyA) || keys.pressed(KeyCode::ArrowLeft) {
        pan_dir -= right_xz;
    }
    if pan_dir.length_squared() > 0.0 {
        let pan_speed = 14.0 * rig.zoom;
        rig.target_focus += pan_dir.normalize() * pan_speed * dt;
    }

    // Right-mouse drag pan
    let mut drag_delta = Vec2::ZERO;
    for ev in mouse_motion.read() {
        drag_delta += ev.delta;
    }
    if mouse_buttons.pressed(MouseButton::Right) && drag_delta.length_squared() > 0.0 {
        let sensitivity = 0.022 * rig.zoom;
        rig.target_focus -= right_xz * drag_delta.x * sensitivity;
        rig.target_focus += forward_xz * drag_delta.y * sensitivity;
    }

    // Mouse wheel zoom
    let mut scroll_y = 0.0;
    for ev in mouse_wheel.read() {
        scroll_y += ev.y;
    }
    if scroll_y.abs() > 0.0 {
        rig.target_zoom = (rig.target_zoom - scroll_y * 0.08).clamp(0.55, 1.85);
    }

    // Clamp focus within comfortable margin around the 12x12 arena
    let center = board_center_world();
    let bound = 12.0;
    rig.target_focus.x = rig.target_focus.x.clamp(center.x - bound, center.x + bound);
    rig.target_focus.z = rig.target_focus.z.clamp(center.z - bound, center.z + bound);
    rig.target_focus.y = center.y;

    let smooth = (1.0 - (-12.0 * dt).exp()).clamp(0.0, 1.0);
    rig.focus = rig.focus.lerp(rig.target_focus, smooth);
    rig.zoom += (rig.target_zoom - rig.zoom) * smooth;

    if let Projection::Orthographic(ref mut ortho) = *projection {
        ortho.scale = rig.zoom;
    }

    *transform = compute_camera_transform(&rig);
}
