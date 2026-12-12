use serde::{Deserialize, Serialize};

/// Standard board dimension (12x12 isometric tactical grid).
pub const GRID_SIZE: usize = 12;
/// Maximum allowed terrain elevation level (0..=3).
pub const MAX_ELEVATION: u8 = 3;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
pub struct GridCoord {
    pub x: i32,
    pub y: i32,
}

impl GridCoord {
    pub const fn new(x: i32, y: i32) -> Self {
        Self { x, y }
    }

    pub fn manhattan(self, other: Self) -> u32 {
        self.x.abs_diff(other.x) + self.y.abs_diff(other.y)
    }

    pub fn chebyshev(self, other: Self) -> u32 {
        self.x.abs_diff(other.x).max(self.y.abs_diff(other.y))
    }

    pub fn step(self, dir: CardinalDir) -> Self {
        let (dx, dy) = dir.delta();
        Self::new(self.x + dx, self.y + dy)
    }

    pub fn cardinal_neighbors(self) -> [Self; 4] {
        [
            self.step(CardinalDir::North),
            self.step(CardinalDir::East),
            self.step(CardinalDir::South),
            self.step(CardinalDir::West),
        ]
    }

    /// Dominant cardinal direction from `self` toward `other`.
    /// Returns `None` if `self == other`.
    pub fn primary_direction_to(self, other: Self) -> Option<CardinalDir> {
        let dx = other.x - self.x;
        let dy = other.y - self.y;
        if dx == 0 && dy == 0 {
            return None;
        }
        if dx.abs() >= dy.abs() {
            if dx > 0 {
                Some(CardinalDir::East)
            } else {
                Some(CardinalDir::West)
            }
        } else if dy > 0 {
            Some(CardinalDir::South)
        } else {
            Some(CardinalDir::North)
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum CardinalDir {
    /// -Y
    North,
    /// +X
    East,
    /// +Y
    South,
    /// -X
    West,
}

impl CardinalDir {
    pub const ALL: [CardinalDir; 4] = [
        CardinalDir::North,
        CardinalDir::East,
        CardinalDir::South,
        CardinalDir::West,
    ];

    pub const fn delta(self) -> (i32, i32) {
        match self {
            CardinalDir::North => (0, -1),
            CardinalDir::East => (1, 0),
            CardinalDir::South => (0, 1),
            CardinalDir::West => (-1, 0),
        }
    }

    pub const fn opposite(self) -> Self {
        match self {
            CardinalDir::North => CardinalDir::South,
            CardinalDir::East => CardinalDir::West,
            CardinalDir::South => CardinalDir::North,
            CardinalDir::West => CardinalDir::East,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Default, Serialize, Deserialize)]
pub enum CoverLevel {
    #[default]
    None,
    Half,
    Full,
}

impl CoverLevel {
    /// Incoming damage multiplier when protected by this cover level.
    pub const fn damage_multiplier(self) -> f32 {
        match self {
            CoverLevel::None => 1.0,
            CoverLevel::Half => 0.80,
            CoverLevel::Full => 0.60,
        }
    }

    pub const fn label(self) -> &'static str {
        match self {
            CoverLevel::None => "No Cover",
            CoverLevel::Half => "Half Cover (-20%)",
            CoverLevel::Full => "Full Cover (-40%)",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub struct DirectionalCover {
    pub north: CoverLevel,
    pub east: CoverLevel,
    pub south: CoverLevel,
    pub west: CoverLevel,
}

impl DirectionalCover {
    pub const fn get(self, dir: CardinalDir) -> CoverLevel {
        match dir {
            CardinalDir::North => self.north,
            CardinalDir::East => self.east,
            CardinalDir::South => self.south,
            CardinalDir::West => self.west,
        }
    }

    pub fn set(&mut self, dir: CardinalDir, level: CoverLevel) {
        match dir {
            CardinalDir::North => self.north = level,
            CardinalDir::East => self.east = level,
            CardinalDir::South => self.south = level,
            CardinalDir::West => self.west = level,
        }
    }

    pub fn highest(self) -> CoverLevel {
        self.north
            .max(self.east)
            .max(self.south)
            .max(self.west)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub enum TileKind {
    #[default]
    Street,
    Skybridge,
    Helipad,
    NeonDeck,
    Pillar,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Tile {
    pub elevation: u8,
    pub blocked: bool,
    pub kind: TileKind,
    pub cover: DirectionalCover,
}

impl Default for Tile {
    fn default() -> Self {
        Self {
            elevation: 0,
            blocked: false,
            kind: TileKind::Street,
            cover: DirectionalCover::default(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TacticalGrid {
    pub width: usize,
    pub height: usize,
    tiles: Vec<Tile>,
}

impl TacticalGrid {
    pub fn new(width: usize, height: usize) -> Self {
        Self {
            width,
            height,
            tiles: vec![Tile::default(); width * height],
        }
    }

    pub fn new_standard() -> Self {
        Self::new(GRID_SIZE, GRID_SIZE)
    }

    pub fn in_bounds(&self, coord: GridCoord) -> bool {
        coord.x >= 0
            && coord.y >= 0
            && (coord.x as usize) < self.width
            && (coord.y as usize) < self.height
    }

    fn index(&self, coord: GridCoord) -> Option<usize> {
        if self.in_bounds(coord) {
            Some((coord.y as usize) * self.width + (coord.x as usize))
        } else {
            None
        }
    }

    pub fn get(&self, coord: GridCoord) -> Option<&Tile> {
        self.index(coord).map(|i| &self.tiles[i])
    }

    pub fn get_mut(&mut self, coord: GridCoord) -> Option<&mut Tile> {
        self.index(coord).map(|i| &mut self.tiles[i])
    }

    pub fn set_elevation(&mut self, coord: GridCoord, elevation: u8) {
        if let Some(tile) = self.get_mut(coord) {
            tile.elevation = elevation.min(MAX_ELEVATION);
        }
    }

    pub fn set_blocked(&mut self, coord: GridCoord, blocked: bool) {
        if let Some(tile) = self.get_mut(coord) {
            tile.blocked = blocked;
        }
    }

    pub fn set_cover(&mut self, coord: GridCoord, dir: CardinalDir, level: CoverLevel) {
        if let Some(tile) = self.get_mut(coord) {
            tile.cover.set(dir, level);
        }
    }

    /// Sets symmetric cover on an edge between `coord` and its neighbor in `dir`.
    pub fn set_cover_edge(&mut self, coord: GridCoord, dir: CardinalDir, level: CoverLevel) {
        self.set_cover(coord, dir, level);
        let neighbor = coord.step(dir);
        if self.in_bounds(neighbor) {
            let elev_a = self.elevation(coord);
            let elev_b = self.elevation(neighbor);
            if elev_a == elev_b {
                self.set_cover(neighbor, dir.opposite(), level);
            }
        }
    }

    pub fn elevation(&self, coord: GridCoord) -> u8 {
        self.get(coord).map(|t| t.elevation).unwrap_or(0)
    }

    pub fn is_walkable(&self, coord: GridCoord) -> bool {
        self.get(coord).map(|t| !t.blocked).unwrap_or(false)
    }

    pub fn iter_tiles(&self) -> impl Iterator<Item = (GridCoord, &Tile)> {
        self.tiles.iter().enumerate().map(|(idx, tile)| {
            let x = (idx % self.width) as i32;
            let y = (idx / self.width) as i32;
            (GridCoord::new(x, y), tile)
        })
    }

    /// Evaluates the directional cover protecting `defender` against an attack from `attacker`.
    ///
    /// Cover applies along the incoming vector directions (horizontal and vertical components).
    /// Adjacent flanking or standing at strictly higher elevation reduces cover effectiveness:
    /// - If `attacker` is at elevation >= `defender + 2`, Half cover is negated and Full becomes Half.
    /// - Direct adjacent tiles on the same side as the cover still get cover; otherwise flanked.
    pub fn cover_between(&self, attacker: GridCoord, defender: GridCoord) -> CoverLevel {
        let Some(def_tile) = self.get(defender) else {
            return CoverLevel::None;
        };
        let dx = attacker.x - defender.x;
        let dy = attacker.y - defender.y;
        if dx == 0 && dy == 0 {
            return CoverLevel::None;
        }

        let mut best = CoverLevel::None;
        if dx > 0 {
            best = best.max(def_tile.cover.get(CardinalDir::East));
        } else if dx < 0 {
            best = best.max(def_tile.cover.get(CardinalDir::West));
        }
        if dy > 0 {
            best = best.max(def_tile.cover.get(CardinalDir::South));
        } else if dy < 0 {
            best = best.max(def_tile.cover.get(CardinalDir::North));
        }

        // Also treat adjacent blocked pillars or walls strictly higher than defender as Full cover
        // along the incoming edge.
        let check_dirs = [
            if dx > 0 {
                Some(CardinalDir::East)
            } else if dx < 0 {
                Some(CardinalDir::West)
            } else {
                None
            },
            if dy > 0 {
                Some(CardinalDir::South)
            } else if dy < 0 {
                Some(CardinalDir::North)
            } else {
                None
            },
        ];

        for dir in check_dirs.into_iter().flatten() {
            let adj = defender.step(dir);
            if adj == attacker {
                continue;
            }
            if let Some(adj_tile) = self.get(adj) {
                if adj_tile.blocked && adj_tile.elevation >= def_tile.elevation {
                    best = best.max(CoverLevel::Full);
                } else if adj_tile.elevation > def_tile.elevation {
                    best = best.max(CoverLevel::Half);
                }
            }
        }

        // High-ground vantage (2+ levels higher) degrades cover by one step.
        let atk_elev = self.elevation(attacker);
        if atk_elev >= def_tile.elevation.saturating_add(2) {
            best = match best {
                CoverLevel::Full => CoverLevel::Half,
                CoverLevel::Half | CoverLevel::None => CoverLevel::None,
            };
        }

        best
    }
}
