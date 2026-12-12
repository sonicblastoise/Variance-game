use bevy::prelude::*;
use tactics_core::{GameState, ScenarioDefinition};

const SECTOR_7_SKYBRIDGE_RON: &str =
    include_str!("../../../assets/maps/sector_7_skybridge.ron");
const CORP_HELIPAD_AMBUSH_RON: &str =
    include_str!("../../../assets/maps/corp_helipad_ambush.ron");

pub struct MapEntry {
    #[cfg(not(target_arch = "wasm32"))]
    pub rel_path: &'static str,
    pub embedded_ron: &'static str,
}

pub const MAP_ENTRIES: &[MapEntry] = &[
    MapEntry {
        #[cfg(not(target_arch = "wasm32"))]
        rel_path: "assets/maps/sector_7_skybridge.ron",
        embedded_ron: SECTOR_7_SKYBRIDGE_RON,
    },
    MapEntry {
        #[cfg(not(target_arch = "wasm32"))]
        rel_path: "assets/maps/corp_helipad_ambush.ron",
        embedded_ron: CORP_HELIPAD_AMBUSH_RON,
    },
];

#[derive(Resource, Default)]
pub struct MapCatalog {
    pub current_index: usize,
}

impl MapCatalog {
    pub fn current(&self) -> &'static MapEntry {
        &MAP_ENTRIES[self.current_index % MAP_ENTRIES.len()]
    }

    pub fn advance(&mut self) -> &'static MapEntry {
        self.current_index = (self.current_index + 1) % MAP_ENTRIES.len();
        self.current()
    }

    /// Loads the current scenario. On native builds, prefers the file on disk if present
    /// so designers can edit `.ron` maps live; falls back to embedded RON (always used on WASM).
    pub fn load_current_state(&self) -> GameState {
        let entry = self.current();
        let scenario = load_entry(entry);
        scenario
            .build_game_state()
            .expect("Built-in RON scenario must produce a valid GameState")
    }
}

fn load_entry(entry: &MapEntry) -> ScenarioDefinition {
    #[cfg(not(target_arch = "wasm32"))]
    {
        let candidates = [
            std::path::PathBuf::from(entry.rel_path),
            std::path::PathBuf::from("../..").join(entry.rel_path),
        ];
        for path in candidates {
            if path.exists() {
                if let Ok(def) = ScenarioDefinition::load_from_path(&path) {
                    return def;
                }
            }
        }
    }
    ScenarioDefinition::from_ron_str(entry.embedded_ron)
        .expect("Embedded RON map must parse cleanly")
}
