use std::path::Path;

use serde::{Deserialize, Serialize};

use crate::grid::{CardinalDir, CoverLevel, GridCoord, TacticalGrid, TileKind, MAX_ELEVATION};
use crate::state::GameState;
use crate::units::{Archetype, Team, Unit, UnitId};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CoverEdgeDef {
    pub x: i32,
    pub y: i32,
    pub dir: CardinalDir,
    pub level: CoverLevel,
    #[serde(default = "default_true")]
    pub symmetric: bool,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TileOverrideDef {
    pub x: i32,
    pub y: i32,
    pub kind: TileKind,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UnitSpawnDef {
    pub archetype: Archetype,
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub team: Option<Team>,
    pub x: i32,
    pub y: i32,
    #[serde(default = "default_facing")]
    pub facing: CardinalDir,
}

fn default_facing() -> CardinalDir {
    CardinalDir::North
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScenarioDefinition {
    pub id: String,
    pub name: String,
    pub description: String,
    pub grid_width: usize,
    pub grid_height: usize,
    /// Row-major `grid_height` x `grid_width` matrix of elevations (0..=3).
    pub elevation_rows: Vec<Vec<u8>>,
    #[serde(default)]
    pub default_tile_kind: TileKind,
    #[serde(default)]
    pub blocked_tiles: Vec<GridCoord>,
    #[serde(default)]
    pub tile_overrides: Vec<TileOverrideDef>,
    #[serde(default)]
    pub cover_edges: Vec<CoverEdgeDef>,
    pub spawns: Vec<UnitSpawnDef>,
}

#[derive(Debug)]
pub enum ScenarioError {
    Io(std::io::Error),
    Ron(ron::error::SpannedError),
    Json(serde_json::Error),
    Validation(String),
}

impl std::fmt::Display for ScenarioError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ScenarioError::Io(e) => write!(f, "IO error loading scenario: {}", e),
            ScenarioError::Ron(e) => write!(f, "RON parse error: {}", e),
            ScenarioError::Json(e) => write!(f, "JSON parse error: {}", e),
            ScenarioError::Validation(msg) => write!(f, "Scenario validation error: {}", msg),
        }
    }
}

impl std::error::Error for ScenarioError {}

impl From<std::io::Error> for ScenarioError {
    fn from(value: std::io::Error) -> Self {
        ScenarioError::Io(value)
    }
}

impl From<ron::error::SpannedError> for ScenarioError {
    fn from(value: ron::error::SpannedError) -> Self {
        ScenarioError::Ron(value)
    }
}

impl From<serde_json::Error> for ScenarioError {
    fn from(value: serde_json::Error) -> Self {
        ScenarioError::Json(value)
    }
}

impl ScenarioDefinition {
    pub fn from_ron_str(raw: &str) -> Result<Self, ScenarioError> {
        let def: Self = ron::from_str(raw)?;
        def.validate()?;
        Ok(def)
    }

    pub fn from_json_str(raw: &str) -> Result<Self, ScenarioError> {
        let def: Self = serde_json::from_str(raw)?;
        def.validate()?;
        Ok(def)
    }

    pub fn to_ron_pretty(&self) -> Result<String, ron::Error> {
        ron::ser::to_string_pretty(self, ron::ser::PrettyConfig::default())
    }

    pub fn to_json_pretty(&self) -> Result<String, serde_json::Error> {
        serde_json::to_string_pretty(self)
    }

    pub fn load_from_path(path: &Path) -> Result<Self, ScenarioError> {
        let raw = std::fs::read_to_string(path)?;
        match path.extension().and_then(|e| e.to_str()) {
            Some("json") => Self::from_json_str(&raw),
            _ => Self::from_ron_str(&raw),
        }
    }

    pub fn validate(&self) -> Result<(), ScenarioError> {
        if self.grid_width == 0 || self.grid_height == 0 {
            return Err(ScenarioError::Validation(
                "Grid dimensions must be non-zero".into(),
            ));
        }
        if self.elevation_rows.len() != self.grid_height {
            return Err(ScenarioError::Validation(format!(
                "Expected {} elevation rows, found {}",
                self.grid_height,
                self.elevation_rows.len()
            )));
        }
        for (y, row) in self.elevation_rows.iter().enumerate() {
            if row.len() != self.grid_width {
                return Err(ScenarioError::Validation(format!(
                    "Row {} has {} columns, expected {}",
                    y,
                    row.len(),
                    self.grid_width
                )));
            }
            for (x, &elev) in row.iter().enumerate() {
                if elev > MAX_ELEVATION {
                    return Err(ScenarioError::Validation(format!(
                        "Tile ({}, {}) elevation {} exceeds MAX_ELEVATION ({})",
                        x, y, elev, MAX_ELEVATION
                    )));
                }
            }
        }
        if self.spawns.is_empty() {
            return Err(ScenarioError::Validation(
                "Scenario must define at least one unit spawn".into(),
            ));
        }
        Ok(())
    }

    pub fn build_game_state(&self) -> Result<GameState, ScenarioError> {
        self.validate()?;
        let mut grid = TacticalGrid::new(self.grid_width, self.grid_height);

        for (y, row) in self.elevation_rows.iter().enumerate() {
            for (x, &elev) in row.iter().enumerate() {
                let coord = GridCoord::new(x as i32, y as i32);
                if let Some(tile) = grid.get_mut(coord) {
                    tile.elevation = elev;
                    tile.kind = self.default_tile_kind;
                }
            }
        }

        for override_def in &self.tile_overrides {
            let coord = GridCoord::new(override_def.x, override_def.y);
            if let Some(tile) = grid.get_mut(coord) {
                tile.kind = override_def.kind;
            }
        }

        for &blocked in &self.blocked_tiles {
            grid.set_blocked(blocked, true);
            if let Some(tile) = grid.get_mut(blocked) {
                tile.kind = TileKind::Pillar;
            }
        }

        for edge in &self.cover_edges {
            let coord = GridCoord::new(edge.x, edge.y);
            if edge.symmetric {
                grid.set_cover_edge(coord, edge.dir, edge.level);
            } else {
                grid.set_cover(coord, edge.dir, edge.level);
            }
        }

        let mut units = Vec::with_capacity(self.spawns.len());
        for (i, spawn) in self.spawns.iter().enumerate() {
            let pos = GridCoord::new(spawn.x, spawn.y);
            if !grid.in_bounds(pos) || !grid.is_walkable(pos) {
                return Err(ScenarioError::Validation(format!(
                    "Unit spawn {} at ({}, {}) is out of bounds or blocked",
                    i, pos.x, pos.y
                )));
            }
            units.push(Unit::spawn(
                UnitId((i + 1) as u32),
                spawn.archetype,
                spawn.name.clone(),
                spawn.team,
                pos,
                spawn.facing,
            ));
        }

        Ok(GameState::new(
            self.id.clone(),
            self.name.clone(),
            grid,
            units,
        ))
    }
}
