# ROADMAP.md — Neon Grid: Sprawl & Squad

Living checklist of upcoming work and open decisions. Pick one item per conversation, keep changes lightweight and zero-build for rapid iteration, update this file when done, and log design changes in `variance.md`.

## Decisions Needed

- [ ] **Cloud saves**: Decide whether to add lightweight Firebase Auth + Firestore cloud saves alongside the current `localStorage` autosave (`public/js/systems/persistence.js`), or stick with local saves + JSON export/import while gameplay is still moving fast.

## Next Up (Gameplay & UX)

- [ ] **UX refinement pass (screen-by-screen declutter & readability)**:
  - [x] **0. Day-1 Character Creation → Starting Home Base flow (`#charcreate-modal` → `#homebase-modal`)**
  - [x] **1. Sprawl Management (`mpanel-district`: flavor-only Plot, hover discovered-synergy preview, Plot/Discoveries only, runner-free global header/nav)**
  - [x] **2. Squad Management Overview (`#squad-overview-layer`: Roster + Recruitment panes with flat `DMG` instead of `DPS` → owned Runner & read-only applicant inspection)**
  - [x] **2a. Runner — Skills & Training (`#rpanel-overview` & `#rpanel-training`: 5-cell flat `DAMAGE` stat strip without `DPS`, hover totals-only modifier tooltips, click-to-open `#stat-math-modal` transparent calculation layer, dedicated `SKILLS` tab with inline stances & passives, and dedicated `TRAINING` tab showing only unlocked training drills)**
  - [ ] **2b. Runner — License Board (`#rpanel-licenses`)**
  - [ ] **2c. Runner — Gear & Armory (`#rpanel-gear`)**
  - [ ] **3. Fixer Gigs (`mpanel-gigs`)**
  - [ ] **4. Active Combat HUD & Modals (`mode-combat` + `<dialog>` overlays)**
- [ ] **Playtest & balance pass**: Play through Days 1–10 across all 4 starter Home Bases (`Neon Tavern`, `Ripperdoc Clinic`, `Synth-Gym`, `Neon Noodle Shop`) and tune Nuyen/Shard/Core curves, early Gig difficulty, and Repair costs.
- [ ] **Save export / import**: Add JSON save string export/import buttons next to Save/Reset in `public/js/systems/persistence.js` so playtesters can back up or share runs.
- [ ] **Mobile / narrow-viewport touch polish**: Follow up on the `< 1024px` split-panel layout fix with touch pinch-zoom / pan gestures on the Sprawl grid and 8×8 License Board at mobile widths.

## Engineering & Tooling (Keep Lightweight)

- [ ] **Firebase Hosting preview deploy**: Configure `FIREBASE_TOKEN` in environment settings and test `firebase hosting:channel:deploy playtest --expires 7d` for sharing builds with playtesters.

## Completed Milestones

- [x] **Phase 1**: Rust + Bevy 0.15.3 isometric 3D tactics prototype (retired in Phase 7 cleanup; preserved in git history).
- [x] **Phase 2–5**: Browser prototype pivot, 7×5 Sprawl management hub, 3-range-band belt combat, black-boxed synergies & Megacorps, Fixer Rep economy, 4 starter Home Bases.
- [x] **Phase 6**: 3 individual 8×8 Class License Boards (192 tiles), per-Runner Shards/Cores, Cross-Board Neural Surgery with slot degradation, `localStorage` autosave, light/dark theme toggle.
- [x] **Phase 7**: Pushed repo to `sonicblastoise/Variance-game`, split `public/index.html` into `public/css/` + 27 focused `public/js/` modules, added `AGENTS.md` + `ROADMAP.md`, and removed all legacy Rust/Bevy prototype files to keep the repo lightweight for rapid web iteration.
- [x] **Phase 8**: Full **Neo-Arcade Sprawl** UI overhaul across all 5 management tabs, modals (`<dialog>` + anchored System `[popover]`), and Combat HUD; removed external Tailwind CDN for 100% self-contained CSS; removed Supply Crate mechanic; fixed HiDPI canvas sizing & Reset Sprawl `beforeunload` race; completed **License Board UX polish** (filter/search, hover peek, zoom, shortcuts) and **Combat readability** (range-band lane pills, color-coded status badges, degraded-gear warnings).
