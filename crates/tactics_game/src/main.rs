mod board;
mod camera;
mod gameplay;
mod hud;
mod maps;
mod units_visual;

use bevy::asset::AssetMetaCheck;
use bevy::prelude::*;
use bevy::window::WindowResolution;

use board::BoardPlugin;
use camera::CameraPlugin;
use gameplay::GameFlowPlugin;
use hud::HudPlugin;
use units_visual::UnitsVisualPlugin;

fn resolve_asset_folder() -> String {
    #[cfg(not(target_arch = "wasm32"))]
    {
        if std::path::Path::new("assets").exists() {
            return "assets".to_string();
        }
        if std::path::Path::new("../../assets").exists() {
            return "../../assets".to_string();
        }
    }
    "assets".to_string()
}

fn main() {
    #[cfg(target_arch = "wasm32")]
    console_error_panic_hook::set_once();

    App::new()
        .add_plugins(
            DefaultPlugins
                .set(WindowPlugin {
                    primary_window: Some(Window {
                        title: "Neon Grid Tactics".into(),
                        resolution: WindowResolution::new(1280.0, 800.0),
                        canvas: Some("#neon-grid-canvas".into()),
                        fit_canvas_to_parent: true,
                        prevent_default_event_handling: false,
                        ..default()
                    }),
                    ..default()
                })
                .set(AssetPlugin {
                    file_path: resolve_asset_folder(),
                    meta_check: AssetMetaCheck::Never,
                    ..default()
                }),
        )
        .add_plugins((
            CameraPlugin,
            BoardPlugin,
            UnitsVisualPlugin,
            GameFlowPlugin,
            HudPlugin,
        ))
        .run();
}
