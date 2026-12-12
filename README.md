# Neon Grid Tactics (`neon-grid-tactics-rs`)

A Shadowrun-inspired 3/4 isometric 3D grid-based turn-based tactical strategy game built with **Rust** and **Bevy 0.15.3** (Native + WebAssembly WebGL2).

## Workspace Layout

- **`crates/tactics_core`** (pure Rust + `serde`, `serde_json`, `ron` — zero Bevy dependency)
  - 12×12 multi-level elevation grid (`0..=3`) with directional **Half** (`-20%`) and **Full** (`-40%`) cover.
  - BFS reachability and A* shortest-path pathfinding respecting per-unit `max_climb_height`.
  - Team-phase 2-AP turn system (`Runners` vs `CorpSec`).
  - Elevation & combat rules:
    - **High Ground**: `+20%` damage, `+1` ranged ability range.
    - **Low Ground**: `-15%` damage.
    - **Armor mitigation** & armor-pierce.
    - **Status effects**: `Exposed` (+30% dmg taken, ignores cover), `Stunned` (0 AP next phase), `Fortified` (+4 Armor), `Overclocked` (+1 AP, +15% dmg).
    - **Knockback physics**: **Ledge-fall** (`8` damage per level dropped) + **Wall-slam** (`+10` damage on obstacle, higher ledge, occupied tile, or arena edge).
  - **Runners**:
    - **Vesper** (*Tech-Mage*, Climb 1): `Arc Bolt`, `EMP Nova` (3×3 AoE Stun), `Nano-Mend` (Heal + Overclocked).
    - **Cipher** (*Sniper-Hacker*, Climb 2): `Rail Shot`, `Neural Spike` (Exposed), `System Lock` (Stun).
    - **Kodiak** (*Brute-Vanguard*, Climb 2): `Pneumatic Slam` (Knockback 2), `Riot Shotgun` (Knockback 1), `Aegis Protocol` (Fortified).
  - **CorpSec** with tactical AI: **Corp Enforcer**, **Sec-Sniper Drone**, **Black-ICE Decker**.
  - Data-driven RON/JSON `ScenarioDefinition` loader with two 12×12 maps in `assets/maps/`:
    - `assets/maps/sector_7_skybridge.ron`
    - `assets/maps/corp_helipad_ambush.ron`
- **`crates/tactics_game`** (Bevy 0.15.3, Native + `wasm32-unknown-unknown` WebGL2)
  - 3/4 isometric orthographic camera with HDR Bloom (`WASD` / Right-Drag pan, `Q`/`E` 90° snap orbit, scroll wheel zoom).
  - 3D stepped elevation blocks, emissive neon trims, Half/Full cover props, dynamic tile overlays, 3D AABB ray picking, A* path gizmos with climb arcs, live `[N]` map switcher, and Bevy UI HUD.
  - Procedural 3D silhouettes per archetype + automatic `.glb` override in `assets/models/` wired to Bevy 0.15 `AnimationGraph` + `AnimationTransitions` for Mixamo clips (`idle`, `run`, `attack`, `hit`, `death`).
  - Optional `wayland` Cargo feature (`--features wayland`).
- **`web/index.html`** + **`scripts/build-wasm.sh`**: WebAssembly WebGL2 build and browser shell.

## Controls

| Input | Action |
| --- | --- |
| `Left Click` | Select Runner / Move along A* path / Fire armed ability |
| `1` / `2` / `3` | Arm ability 1, 2, or 3 |
| `M` / `Esc` | Return to Move mode |
| `Tab` | Cycle active Runners |
| `Space` / `Enter` | End Runners Phase (runs CorpSec AI) |
| `N` | Live-switch between Sector 7 Skybridge & Corp Helipad Ambush |
| `R` | Restart current scenario |
| `WASD` / `Arrows` / `Right-Drag` | Pan isometric camera |
| `Q` / `E` | Snap-orbit camera 90° |
| `Scroll Wheel` | Zoom in/out |

## Building & Verification

```bash
# Run pure-Rust core logic & RON/JSON scenario unit tests
cargo test -p tactics_core

# Check full native workspace
cargo check --workspace

# Optional Wayland support on Linux
cargo check -p tactics_game --features wayland

# Check WebAssembly WebGL2 target
cargo check -p tactics_game --target wasm32-unknown-unknown

# Run natively
cargo run -p tactics_game

# Build WebAssembly bundle (outputs to web/pkg)
./scripts/build-wasm.sh
```
