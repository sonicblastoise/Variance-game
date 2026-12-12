use std::cmp::Ordering;
use std::collections::{BinaryHeap, HashMap, HashSet, VecDeque};

use crate::grid::{GridCoord, TacticalGrid};

/// Checks if a unit with `max_climb_height` can step between two adjacent tiles.
pub fn can_traverse_step(
    grid: &TacticalGrid,
    occupied: &HashSet<GridCoord>,
    from: GridCoord,
    to: GridCoord,
    max_climb_height: u8,
) -> bool {
    if !grid.is_walkable(to) || occupied.contains(&to) {
        return false;
    }
    let from_elev = grid.elevation(from);
    let to_elev = grid.elevation(to);
    from_elev.abs_diff(to_elev) <= max_climb_height
}

/// BFS returning all tiles reachable from `start` within `max_steps`,
/// respecting blocked tiles, occupied tiles, and `max_climb_height`.
/// The returned map maps each reachable tile to its shortest step distance.
pub fn reachable_tiles(
    grid: &TacticalGrid,
    occupied: &HashSet<GridCoord>,
    start: GridCoord,
    max_steps: u32,
    max_climb_height: u8,
) -> HashMap<GridCoord, u32> {
    let mut visited = HashMap::new();
    if !grid.in_bounds(start) {
        return visited;
    }

    let mut queue = VecDeque::new();
    visited.insert(start, 0);
    queue.push_back((start, 0u32));

    while let Some((current, dist)) = queue.pop_front() {
        if dist >= max_steps {
            continue;
        }
        for neighbor in current.cardinal_neighbors() {
            if visited.contains_key(&neighbor) {
                continue;
            }
            if can_traverse_step(grid, occupied, current, neighbor, max_climb_height) {
                let next_dist = dist + 1;
                visited.insert(neighbor, next_dist);
                queue.push_back((neighbor, next_dist));
            }
        }
    }

    visited.remove(&start);
    visited
}

#[derive(Copy, Clone, Eq, PartialEq)]
struct AStarNode {
    f_score: u32,
    g_score: u32,
    coord: GridCoord,
}

impl Ord for AStarNode {
    fn cmp(&self, other: &Self) -> Ordering {
        other
            .f_score
            .cmp(&self.f_score)
            .then_with(|| other.g_score.cmp(&self.g_score))
            .then_with(|| self.coord.cmp(&other.coord))
    }
}

impl PartialOrd for AStarNode {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

/// A* shortest path from `start` to `goal` respecting `max_climb_height`,
/// blocked tiles, and occupied tiles.
/// Returns `Some(path)` inclusive of `start` and `goal`, or `None` if unreachable.
pub fn find_path(
    grid: &TacticalGrid,
    occupied: &HashSet<GridCoord>,
    start: GridCoord,
    goal: GridCoord,
    max_climb_height: u8,
) -> Option<Vec<GridCoord>> {
    if !grid.in_bounds(start) || !grid.in_bounds(goal) {
        return None;
    }
    if start == goal {
        return Some(vec![start]);
    }
    if !grid.is_walkable(goal) || occupied.contains(&goal) {
        return None;
    }

    let mut open = BinaryHeap::new();
    let mut g_scores: HashMap<GridCoord, u32> = HashMap::new();
    let mut came_from: HashMap<GridCoord, GridCoord> = HashMap::new();

    g_scores.insert(start, 0);
    open.push(AStarNode {
        f_score: start.manhattan(goal),
        g_score: 0,
        coord: start,
    });

    while let Some(AStarNode {
        g_score, coord, ..
    }) = open.pop()
    {
        if coord == goal {
            let mut path = vec![goal];
            let mut cur = goal;
            while let Some(&prev) = came_from.get(&cur) {
                path.push(prev);
                cur = prev;
            }
            path.reverse();
            return Some(path);
        }

        if let Some(&best_g) = g_scores.get(&coord) {
            if g_score > best_g {
                continue;
            }
        }

        for neighbor in coord.cardinal_neighbors() {
            if !can_traverse_step(grid, occupied, coord, neighbor, max_climb_height) {
                continue;
            }
            let tentative_g = g_score + 1;
            let is_better = g_scores
                .get(&neighbor)
                .map(|&existing| tentative_g < existing)
                .unwrap_or(true);

            if is_better {
                came_from.insert(neighbor, coord);
                g_scores.insert(neighbor, tentative_g);
                let f_score = tentative_g + neighbor.manhattan(goal);
                open.push(AStarNode {
                    f_score,
                    g_score: tentative_g,
                    coord: neighbor,
                });
            }
        }
    }

    None
}
