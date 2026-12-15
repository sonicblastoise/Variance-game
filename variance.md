# Neon Grid — Project Variance & Evolution Log (`variance.md`)

## 1. Git Repository & Access Information

| Field | Value |
| --- | --- |
| **GitHub Repository** | `https://github.com/sonicblastoise/Variance-game` |
| **Default Branch** | `main` |
| **Access Credentials** | **Not stored in this file for security.** Managed via GitHub integration / local OS credential helper. |

### Committed Git History Highlights
- `4ab3788` — Initial commit: Neon Grid Tactics (Rust + Bevy 0.15.3)
- `b42cb67` — Configure WebGL2 `Msaa::Off` for HDR Bloom and add `--dev` flag to `build-wasm.sh`
- `6982149` — Optimize WebGL2 shadow pass on `wasm32` and add inline SVG favicon
- `f9b01ac` — Add standalone Firebase Hosting prototype bundle (`public/index.html` + autosave) and `variance.md`
- `fac7e86` — Configure `.firebaserc` for `variance-game` Firebase project

---

## 2. High-Level Variance Summary (Original Spec vs. Current Prototype)

The project began as a **Rust + Bevy 0.15.3 isometric 3D turn-based tactical grid game**, then pivoted through rapid interactive browser prototyping (`neon_grid_idler.html`) into a **cyberpunk squad idler + *Beastie Bay*-style Sprawl management RPG with individual FFXII-inspired 8×8 Cartesian Class License Boards**.

> [!IMPORTANT]
> The Rust workspace at `/home/antigravity/neon-grid-tactics-rs` still contains the **Phase 1 isometric tactics implementation** and has not yet been ported to the evolved Phase 2–6 squad idler / management / License Board architecture.

---

## 3. Chronological Change & Design Evolution Log

### Phase 1 — Rust + Bevy 0.15.3 Isometric Tactics Workspace (`neon-grid-tactics-rs`)
- Built a two-crate Rust workspace:
  - `crates/tactics_core`: 12×12 multi-level elevation grid (`0–3`), directional Half/Full cover, BFS/A* pathfinding with `max_climb_height`, team-phase 2-AP turns, High/Low Ground modifiers, armor mitigation, status effects (`Exposed`, `Stunned`, `Fortified`, `Overclocked`), ledge-fall & wall-slam knockback physics, Runner vs. CorpSec rosters with tactical AI, RON/JSON scenario loader (`sector_7_skybridge.ron`, `corp_helipad_ambush.ron`), and 6 passing unit tests.
  - `crates/tactics_game`: Bevy 0.15.3 native + `wasm32-unknown-unknown` (WebGL2) frontend with 3/4 isometric orthographic camera + HDR Bloom, stepped elevation blocks, cover props, 3D AABB ray picking, A* path gizmos, live `[N]` map switcher, procedural silhouettes + `.glb` AnimationGraph override hookup, optional `wayland` Cargo feature, and `web/index.html` + `scripts/build-wasm.sh`.
- Verified with `cargo test -p tactics_core`, `cargo check --workspace`, `cargo check -p tactics_game --target wasm32-unknown-unknown`, and `cargo check -p tactics_game --features wayland`.

### Phase 2 — Pivot to Playable Standalone Browser Prototype (`neon_grid_idler.html`)
- Moved away from the isometric tactics loop after evaluating it as underwhelming in favor of a fast-iterating, self-contained HTML5 browser prototype focused on **squad inventory, skill growth, and build expression**.
- Replaced remote `localhost` serving with a self-contained HTML artifact so it loads reliably directly in the client preview.

### Phase 3 — *Beastie Bay* Management Layer & 3-Range-Band Belt Combat
- Split the game cleanly into two dedicated gameplay modes:
  - **SPRAWL HUB (Management Mode — combat paused)**: 7×5 Kairosoft/*Beastie Bay*-style district grid with wandering Runners/visitors, venue placement, and *Punch Club*-style active training drills & combat stances.
  - **ACTIVE GIG (Combat Mode)**: Scrolling-belt auto-combat with **3 explicit range bands**:
    - **Melee** (Close): Up close and personal; **only melee weapons/skills trigger a Runner to close distance**.
    - **Firearms** (Mid): Midrange positioning.
    - **Hacking / Magic** (Long): Backline long-range positioning.
- Added **Static Gigs** (10–15 waves), **Dynamic Fixer Contracts** (procedural mutators), and **1,000-wave Endgame Corp Takedowns** (splittable into 100-wave Wings with automatic Breach Checkpoints every 10 waves).

### Phase 4 — Black-Boxed Organic Synergies, Anti-Idle Creep & Building-Tied Recruitment
- **Black-Boxed Synergies & Megacorps**: Removed all pre-placement combo recipes and spoilers; concrete upgrades stay transparent while adjacency synergies and spontaneous Megacorp evolutions trigger as surprise discoveries (opening hidden Gigs and 1,000-wave Corp Takedowns) and log to a **DISCOVERIES** ledger.
- **No Idle Permanent Stat Creep**: Removed any permanent stat growth from idling in the Sprawl.
- **Starter Home Base Choice**: Added initial Home Base selection anchoring plot `(3,2)` with distinct starting perks.
- **Building-Tied Recruitment + Safehouse Bench**:
  - Extra **Neophyte Runners** require building a **Neon Tavern**.
  - Upgrading specialty venues (`Arms Dealer`, `VR Training Dojo`, `Netrunner Cafe`, `Ripperdoc Clinic`, `Black-ICE Server Farm`) to **Lv.3+** attracts partially developed **Unique Veterans** (`Kodiak`, `Nyx`, `Cipher`, `Sable`, `Zero-Cool`) with pre-trained stats, starter gear, and unique traits.
  - Added **Active Squad (max 5) + Safehouse Bench** swapping.

### Phase 5 — FFX Sphere Grid → FFXII License Board & Economy Overhaul
- Explored an FFX-style shared Sphere Grid with distinct class starting origins and cross-class locks, then refactored toward an **FFXII-style License Board** and tightened the Sprawl economy:
  - **Weapon Subtype Proficiencies & License-Gated Gear**:
    - Firearms: `Sidearm` (starter) → `Rifle`, `Shotgun`, higher-tier `Payload`.
    - Melee: `Blades`, `Blunt`, `Fist` (starters) → higher-tier `Two-Hand` and `Dual Wield`.
    - Mage/Tech: `Cyberdeck` or `Relic`, each branching into Offensive, Defensive, and Support pipelines.
  - **Zero Passive Sprawl Income or Energy**: Removed passive Nuyen generation and passive Energy regeneration from the Sprawl Hub. Runner Energy now refreshes when advancing to a **New Day** after returning from a Gig.
  - **Gear Scrap Economy**: Scrapping **Tier 1–3 gear** yields **¥ Nuyen**; scrapping **Tier 4+ gear** yields **Data Shards**.
  - **Fixer Rep & Starter Building Unlocks**:
    - Only **Neon Tavern**, **Holo-Billboard**, and **Neon Noodle Shop** are buildable from start.
    - Specialized venues unlock via Reputation with 4 named Fixers (**Valkyrie**, **Iron-Jaw**, **Dr. Chrome**, **Zero-Byte**) earned from their respective Gigs.
    - Building upgrades require **¥ Nuyen + Data Shards + respective Fixer Rep**.
  - **4 Starter Home Bases Furnishing Basic Training**:
    - **Neon Tavern**: Generalist drills, Tavern built Day 1, `+25%` Fixer Rep rewards.
    - **Ripperdoc Clinic**: Sub-Dermal / Neural drills + early Day-1 Gear Mod Splicer access.
    - **Synth-Gym**: Iron / Agility / Endurance drills + **1 Free Training Session per Day** for every recruit.
    - **Neon Noodle Shop**: Stamina / Reflex drills + boosted starting stats for basic Neophyte recruits + **2×+ Random Street Event** opportunities.

### Phase 6 — 3 Dedicated 8×8 Cartesian Class License Boards, Individual Resources & Cross-Board Surgery
- **Removed Shared Board → Individual Per-Character Progression**:
  - **¥ Nuyen** remains a shared squad pool; **Data Shards (LP)** and **Black-ICE Cores** are earned and spent **individually by each Runner**.
- **3 Complex 8×8 Cartesian License Boards (64 tiles each / 192 tiles total)** covering weapons, accessories, and armor:
  - **Melee Board** (`Vanguard`, `Ninja`, `Shield`, `Juggernaut`): Physical & Energy damage; 3 pillars of **Physical Stagger/Stun CC**, **Single-Target Burst**, and **Damage Mitigation & Threat/Taunt Management**.
  - **Firearm / Ranged Board** (`Marksman`, `Ranger`, `Saboteur`, `Field Operative`): Physical ranged gear; 2 wells of **Physical Status Impairment** (`Cripple`, `Suppress/Jam`, `Armor Sunder`, `Exposed`, `Stun`, `Bleed`) and **High Single-Target / Low Rate-of-Fire** heavy shots.
  - **Cyberdeck / Relic Board** (`Mage`, `Priest`, `Netrunner`, `Sandevistan`): Non-physical gear; enforces **mandatory Single-Element Commitment** (`Volt`, `Pyro`, `Cryo`, or `Void`) for full utility alongside **Damage Augmentation**, **Healing & Regen**, **Effect-over-Time DoTs**, and **Multi-Target Effects**.
- **Costly Cross-Board Neural Surgery**:
  - Crossing a Runner onto another Class Board requires **1 open Mod Slot**, **¥600 shared Nuyen**, **180 personal Shards**, **2 personal Cores**, and **6 Days** of benched recovery.
  - Permanently applies **Equipment Slot Degradation** to one random slot (`Weapon`, `Accessory`, or `Armor`) on that character—equipped gear in degraded slots decays in Durability each combat wave (reducing effective stats) and requires **¥ Nuyen Field Repair**.

### Phase 7 — Modularization, Agent Workflow & Repo Cleanup
- Published repository to `sonicblastoise/Variance-game` (`main`).
- Split monolithic `public/index.html` (3,825 lines / 259 KB) into `public/index.html` (319 lines), `public/css/style.css`, and 27 focused classic-script files under `public/js/{data,systems,render,ui}/` plus `public/js/main.js` — keeping it zero-build and directly compatible with Firebase Hosting.
- Added `AGENTS.md` (persistent project rules, file map, architecture conventions, and design invariants) and `ROADMAP.md` (open decisions and prioritized next tasks) so short, focused conversations can iterate without context bloat.
- Removed all legacy Phase 1 Rust/Bevy prototype files (`Cargo.toml`, `Cargo.lock`, `crates/`, `assets/`, `scripts/`, `web/`) so the repository stays lean and optimized for rapid zero-build web iteration (full Rust history remains preserved in git).
- Verified split build end-to-end in headless Chrome (home base selection, all 5 management tabs, 3 canvases, Gig launch/combat/extraction, theme toggle, `localStorage` save/restore on reload, zero console errors, zero 404s).

### Phase 8 (Current State) — Neo-Arcade Sprawl UI Overhaul & Zero-CDN Hardening
- **Self-Contained Zero-CDN Design System (`public/css/style.css`)**:
  - Removed the external Tailwind v4 browser CDN script (`cdn.jsdelivr.net`) and moved all layout/spacing utilities into a self-contained `@layer base, components, utilities` sheet in `public/css/style.css` so the game renders identically offline and inside CSP-restricted HTML previews.
  - Established the **Neo-Arcade Sprawl** visual language (`Chakra Petch` + `Space Grotesk` + `JetBrains Mono`), full semantic `light-dark()` tokens (`Midnight Arcade` dark & `Sunlit Cartridge` light with `--accent-mix` and `--warning-foreground` AA+ contrast), tactile hard-shadow buttons, glossy progress meters, and bottom-center toasts.
- **App Shell, System Deck Popover & Native `<dialog>` Overlays**:
  - Streamlined the top header separating Shared Squad `¥` Nuyen from the selected Runner's Personal `S`/`C` Wallet (clicking jumps to License Boards).
  - Moved Display Theme (`System` / `Dark` / `Light` 3-state selector), Save Progress, and Reset Sprawl into an anchored native `[popover]` System Deck (`#system-popover`).
  - Migrated Day-1 Home Base, Discovery, Street Event, Gig Debrief, and a new safe Reset Confirmation modal to native `<dialog>` elements; fixed a pre-existing `beforeunload` autosave race in `persistence.js` that prevented Reset Sprawl from clearing saves.
- **Full 5-Tab + Combat HUD Polish & Gameplay Cleanup**:
  - **Squad & Gear**: Removed the `Buy Crate (¥110)` gacha mechanic and all crate UI/copy so gear drops stay tied to Fixer Gigs & Street Events; rebuilt roster cards, loadout slots with degraded durability meters, rarity-accented Armory cards with `▲`/`▼` power deltas, and live slot filter counts.
  - **Sprawl District**: Fixed `< 1024px` split-panel stacking clipping across District, License Boards, and Squad tabs; added Dark & Light palettes, awning stripes, level pips, and dark-pill activity popups to `hub-canvas.js`; rebuilt Plot & Build, Recruits, and Discoveries panels with custom SVG venue icons.
  - **Training & Skills**: Upgraded Runner training modules with Energy meters, live 5-stat chips, visible drill stat gains, and a 3-way segmented Combat Stance selector with inline effect readout.
  - **License Boards**: Overhauled readability on `board-canvas.js` (`128×68` tiles, true `measureText()` 2-line wrapping, Dark/Light palettes, glowing unlocked bridges, floating Hover Peek card, `ALL / READY NOW / LICENSES / SKILLS / ELEMENT & CORES` spotlight filters, live search, explicit zoom controls, and `WASD`/`+−`/`0`/`Enter` keyboard shortcuts) and `node-inspector.js` (Hero Tile Inspector, Element `Find` shortcut, clickable Quadrant Progress meters, structured Cross-Board Surgery cost chips).
  - **Fixer Gigs & Combat HUD**: Rebuilt Static/Dynamic/1,000-Wave Takedown mission cards with pre-deploy degraded-gear warnings; upgraded Combat HUD with a live wave progress bar, `.haul-pill` badges, glossy HP/Charge squad dock with degraded-gear warnings, crisp 3-range-band floor pill lanes, and color-coded enemy status effect pills (`STUN`, `SLOW`, `JAM`, `EXP`, `BLEED`, `SHRED`).
- **HiDPI / Retina Canvas Fix**: Updated all 3 canvas renderers (`hub-canvas.js`, `board-canvas.js`, `combat-canvas.js`) to size from their parent wrapper (clamped `<= 4096px`, `dpr <= 2`) with CSS `width: 100%; height: 100%`, eliminating Retina infinite canvas expansion crashes.

### Phase 9 (In Progress) — Character Creation & Screen-by-Screen UX Declutter Pass
- **Day-1 Character Creation → Starting Home Base Flow (`public/index.html`, `js/data/runners.js`, `js/data/license-boards.js`, `js/data/home-bases.js`, `js/systems/state.js`, `js/systems/stats.js`, `js/systems/persistence.js`, `js/ui/shell.js`, `js/main.js`, `css/style.css`)**:
  - **2-Step Day-1 Onboarding (`#charcreate-modal` → `#homebase-modal`)**: Replaced the hardcoded starter Vesper with a player-created **Founder Runner** (Callsign + Randomizer, Class, and Class-restricted Starting Weapon Proficiency) that hands off cleanly to the Starting Home Base choice with a `← Edit Character` back button and decluttered Step 2 header.
  - **12 Quadrant Classes & Restricted Tier-1 Weapon Proficiencies**: Mapped all 12 License Board quadrants (`Vanguard`, `Ninja`, `Shield`, `Juggernaut`, `Marksman`, `Ranger`, `Saboteur`, `Field Operative`, `Mage`, `Priest`, `Netrunner`, `Sandevistan`) to their board-inferred Tier-1 weapon proficiencies (`Fist`, `Blades`, `Blunt`, `Sidearm`, `Rifle`, `Shotgun`, `Cyberdeck`, `Relic`), keeping `Dual Wield`, `Two-Hand`, and `Payload` as mid-board unlocks and setting non-chosen Tier-1 weapon licenses on the boards to `35S` so starting proficiency matters.
  - **Guaranteed Quadrant Board Entry & Save Compatibility**: Pre-unlocks the chosen weapon license (plus the quadrant's entry tile whenever the chosen license isn't already inside/adjacent to that quadrant), equips a matching starter weapon + 2 off-board spare Armory weapons, and preserves 100% save compatibility with legacy Vesper saves.
- **Screen 1 — App Header/Nav & Sprawl Management (`public/index.html`, `js/data/buildings.js`, `js/ui/shell.js`, `js/ui/hub-sidebar.js`, `js/render/hub-canvas.js`, `js/systems/sprawl.js`, `js/systems/ticks.js`, `css/style.css`)**:
  - **Runner-Free Global Chrome & 3-Screen Primary Nav**: Removed runner-specific Shards/Cores from the global header and consolidated top-level navigation to **Sprawl**, **Squad**, and **Fixer Gigs**; merged Day, Star Rank, and District Cred progress into a single header `.progress-chip`.
  - **Flavor-Only `PLOT` & Non-Spoiler Hover Synergy Preview**: Removed the `RECRUITS` subtab from Sprawl (leaving `PLOT` and `DISCOVERIES`); replaced exact stat/bonus readouts and veteran spoilers on venue cards with effect-relevant `flavor` copy; hovering a proposed building previews a ghost tile and highlights adjacent synergies **only if already discovered** in the Discoveries ledger (showing nothing for undiscovered pairs or Megacorp/Veteran triggers).
  - **Expanded District Canvas & Protected Labels**: Replaced stacked district toolbars with one slim `REP` strip, widened the 7×5 map to `8/12` columns on `xl` viewports, and rendered venue labels in a masked final pass clear of visitors and popups.
- **Screen 2 — Layered Squad & Runner Management (`public/index.html`, `js/data/runners.js`, `js/systems/state.js`, `js/systems/stats.js`, `js/systems/sprawl.js`, `js/ui/inventory.js`, `js/ui/hub-sidebar.js`, `js/ui/node-inspector.js`, `js/render/board-canvas.js`, `css/style.css`)**:
  - **Level 1 Squad Overview (Roster + Recruitment Panes)**: Unified runner summary rows featuring a stylized class-tinted SVG portrait, 12-quadrant Class Type badge, and core combat telemetry (`Role`, `HP`, flat `DMG`, `Current Active Skill` — removing `DPS` from runner stat cards), with all Veteran & Tavern Neophyte recruitment consolidated into the right-hand Recruitment pane and hiring straight to the **Safehouse Bench**.
  - **Level 2 Runner Management & Read-Only Applicant Deep Inspection**: Clicking an owned runner opens dedicated Runner Management (`← Squad`, personal `S`/`C` wallet, Bench/Squad toggle, and 4 sub-layers: **Skills**, **Training**, **License Board**, and **Gear & Armory**); clicking any un-owned applicant opens the exact same 4 sub-layers in **Read-Only Preview Mode** (`Recruit to Bench` unlocks all mutations in place).
  - **Sub-Layers 2A & 2B — Dedicated Skills & Training Tabs (`public/index.html`, `js/data/runners.js`, `js/data/home-bases.js`, `js/systems/state.js`, `js/systems/stats.js`, `js/systems/combat.js`, `js/ui/hub-sidebar.js`, `js/ui/inventory.js`, `css/style.css`)**:
    - Removed `DPS` from runner stat cards in management mode, leaving a 5-cell **Core Stats** strip (`HP`, `DAMAGE`, `ARMOR`, `CRIT`, `SPEED` with `+trained` deltas) where `DAMAGE` reflects flat damage modified only by direct damage modifiers (`dmgPct`, `energyDmgPct`, scoping temporary `waveFrenzyStacks` strictly to active combat).
    - Split **Skills** (`#rpanel-overview`) and **Training** (`#rpanel-training`) into separate runner sub-tabs: **Skills** houses Active Skill, `[aria-pressed]` inline-effect Stance cards, and dynamic Passives (Traits, committed Elements, unlocked board `⚡ Skill` tiles); **Training** displays Energy + live `drillMult`-scaled training drills via `availableTrainingDrills()`, keeping unbuilt venue drills (`Ripperdoc`, `Synth-Gym`, `Noodle Shop`, `VR Dojo`) completely hidden until unlocked in the Sprawl.
    - Added two-tier stat inspection via `computeRunnerStatBreakdown` (`stats.js`): hovering/focusing any stat card (or `SKILL PWR`) reveals a floating **totals-only** modifier tooltip (`#stat-hover-tip`: Base, Trained, Gear, and aggregate Modifiers without per-skill clutter), while clicking opens a separate `<dialog id="stat-math-modal">` layer with the exact live formula, quick stat-switcher tabs, and every itemized Base/Training/Gear/License Board/Sprawl/Synergy/Megacorp contributor.

---

## 4. Key Workspace & Prototype Files
- **Agent Instructions & Roadmap**: `AGENTS.md`, `ROADMAP.md`, `README.md`, `variance.md`
- **Active Web Game (Phase 8–9, Modularized & Zero-CDN)**: `public/index.html`, `public/css/style.css`, `public/js/{data,systems,render,ui}/*.js`, `public/js/main.js`
- **Firebase Hosting Config**: `firebase.json`, `.firebaserc`, `.firebaserc.example`
