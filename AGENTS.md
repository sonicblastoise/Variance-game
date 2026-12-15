# AGENTS.md — Neon Grid: Sprawl & Squad (`Variance-game`)

Read this file at the start of every session, along with `ROADMAP.md` and the latest phase in `variance.md`. Treat this repository as the project's shared memory—do not rely on prior chat transcripts.

## 1. Project Overview

- **Game (`public/`)**: **Neon Grid: Sprawl & Squad** — a cyberpunk squad idler + *Beastie Bay*-style Sprawl management RPG with 3-range-band belt combat and individual FFXII-inspired 8×8 Class License Boards. Served directly as a static site via Firebase Hosting (`firebase.json` → `public/`).
- **Guiding principle — keep it lightweight for rapid iteration**: No bundlers, no transpilers, no heavy frameworks, no `package.json` / `node_modules` bloat. Prefer small, plain HTML/CSS/vanilla JS edits that refresh instantaneously in the browser. (The old Phase 1 Rust/Bevy prototype was retired and removed; it remains in git history if ever needed.)

## 2. File Layout (`public/`)

Only open the specific files relevant to your task instead of reading the whole `public/js/` tree.

| Path | Responsibility |
| --- | --- |
| `public/index.html` | HTML shell, modals, header, panels, and ordered `<script>` tags |
| `public/css/style.css` | Neo-Arcade Sprawl design system (`light-dark()` tokens, `@layer base/components/utilities` — 100% self-contained, zero external CSS/Tailwind CDN) |
| **Data (`public/js/data/`)** | Static tables & catalogs (no DOM manipulation) |
| `js/data/fixers.js` | 4 named Fixers (`FIXERS`) & reputation config |
| `js/data/home-bases.js` | 4 starter Home Bases (`HOME_BASES`) & basic drills |
| `js/data/buildings.js` | Sprawl venues (`FACILITIES`), synergies, spontaneous Megacorps |
| `js/data/equipment.js` | Weapon, accessory, and armor subtypes (`ITEM_SUBTYPES`) |
| `js/data/license-boards.js` | 3 dedicated 8×8 Class License Boards (192 tiles: Melee, Firearm, Cyberdeck/Relic) |
| `js/data/runners.js` | Tavern neophyte pools & Lv.3+ unique veteran definitions |
| `js/data/gigs.js` | Static Gigs, Dynamic Fixer Contracts, 1,000-wave Corp Takedowns |
| `js/data/street-events.js` | Random Sprawl street events |
| **Systems (`public/js/systems/`)** | Game state, simulation, economy, and persistence |
| `js/systems/loot.js` | Loot generation, license gating, durability degradation, scrap economy |
| `js/systems/state.js` | Core `game` state object, runner creation, roster/bench helpers |
| `js/systems/surgery.js` | Cross-Board Neural Surgery & permanent slot degradation |
| `js/systems/sprawl.js` | Discovery popups, recruitment, building placement/upgrades, adjacency/Megacorp checks |
| `js/systems/stats.js` | Per-runner License Board stat & elemental modifier engine |
| `js/systems/combat.js` | Gig combat engine (3 range bands, threat, status effects, kills, signature skills, day advance) |
| `js/systems/ticks.js` | `stepHubMode(dt)` and `stepCombatMode(dt)` simulation loops |
| `js/systems/persistence.js` | `localStorage` autosave/load (`neon_grid_sprawl_save_v1`) & theme toggle |
| **Canvases (`public/js/render/`)** | HTML5 2D canvas renderers & canvas pointer handlers |
| `js/render/combat-canvas.js` | Scrolling combat belt renderer (`drawCombatScene`) |
| `js/render/hub-canvas.js` | 7×5 Sprawl district renderer (`drawHubScene`) + pointer events |
| `js/render/board-canvas.js` | 8×8 Cartesian License Board renderer (`drawSkillBoard`) + pan/zoom/unlock input |
| **UI (`public/js/ui/`)** | DOM panel renderers & button event wiring |
| `js/ui/shell.js` | Home Base modal, `syncModeDom`, header bar, hub side tabs |
| `js/ui/hub-sidebar.js` | Sprawl build/inspect/roster sidebar + Training tab |
| `js/ui/gig-board.js` | Gig board renderer |
| `js/ui/node-inspector.js` | License Board tile inspector & runner switcher |
| `js/ui/inventory.js` | Squad inventory, equip/salvage/repair UI |
| `js/ui/combat-ui.js` | Live combat HUD, item stat formatting, tab switching, `refreshAllUi` |
| `js/ui/events.js` | Top-level DOM button/filter event listeners |
| `js/main.js` | Boot sequence (load save / show Home Base modal) & `requestAnimationFrame` loop |

## 3. Architecture & Technical Rules

- **Zero-build, lightweight static site**: `public/` must run directly from any static HTTP server or Firebase Hosting with zero build step. Do not introduce bundlers, TypeScript compilation, npm dependencies, or framework rewrites unless explicitly asked.
- **Classic scripts, strict load order**: All files under `public/js/` are classic `<script src="...">` files sharing one global scope, loaded in the order declared in `public/index.html` (`data` → `systems` → `render` → `ui` → `persistence` → `main`).
  - Do **not** reorder `<script>` tags in `public/index.html` without checking load-time dependencies.
  - Avoid top-level names that collide with `window` built-ins.
  - When adding a new file, add its `<script>` tag in `public/index.html` and update the table above.
- **Save compatibility**: Changes to `game` state or runner objects must remain backward-compatible with existing `neon_grid_sprawl_save_v1` saves in `js/systems/persistence.js` (provide defaults for newly added fields on deserialize).

## 4. Core Design Invariants (Do Not Regress)

These rules reflect explicit design decisions recorded in `variance.md`:
1. **No idle/passive creep in Sprawl Hub**: Zero passive Nuyen generation, zero passive Energy regeneration, and zero passive permanent stat growth while idling in management mode. Energy refreshes only on **New Day** after returning from a Gig.
2. **Black-boxed Mechanics**: Never spoil adjacency combo recipes or Megacorp evolution requirements before the player discovers them. Concrete building upgrades stay transparent; discoveries log to the Discoveries ledger once triggered. Exact formulas for combat mechanics should never be stated explicitly. Requirements and mechanics for unlocking upgrades or new features should remain hidden unless explicitly requested in the prompt.
3. **Economy split**: **元 Chips** is a shared squad pool; **DD Fragments** are earned and spent **individually per Runner**. **Certificates (CP)** are earned on runner level up. Scrapping Tier 1–4 gear yields ¥ Nuyen; Tier 5+ gear yields DD Fragments.
4. **3-Range-Band combat**: Melee (Close), Firearms (Mid), Hacking/Magic (Long). Only melee weapons/skills cause a Runner to close distance.
5. **Cross-Board Neural Surgery stays costly**: Crossing a Runner onto another Class Board requires an open Mod Slot, shared Nuyen, personal Fragments, 6 days benched recovery, and permanently degrades one random equipment slot over a random time horizon (4-12 days) (Weapon, Accessory, or Armor).

## 5. Session Workflow & Verification

1. **Before coding**: Check `ROADMAP.md` and `git status` / `git log -n 5`. For large or experimental changes, work on a feature branch and open a PR rather than pushing straight to `main`.
2. **Verify locally**:
   - Syntax-check modified scripts: `node --check public/js/<path>.js`
   - Serve `public/` locally (e.g., `python3 -m http.server 8080 --bind 127.0.0.1 --directory public`) and verify in a browser that there are **zero console errors**, **zero 404s**, and that the affected flow works (including save/reload if state changed).
3. **Before ending a session**:
   - Append a concise summary of meaningful changes to `variance.md` and check off / update `ROADMAP.md`.
   - Commit and push your branch (or `main`) so the next conversation starts with up-to-date state.
   - Never commit secrets, API keys, or Firebase tokens.
