# ROADMAP.md — Neon Grid: Sprawl & Squad

Living checklist of upcoming work and open decisions. Pick one item per conversation, update this file when done, and log design changes in `variance.md`.

## Decisions Needed

- [ ] **Platform direction**: Decide whether `public/` (HTML/Canvas/JS) is the long-term shipping game or a design sandbox to eventually port into the Rust/Bevy workspace (`crates/`). Hold off on heavy backend or build-tooling investments until this is decided.
- [ ] **Cloud saves**: Decide whether to add Firebase Auth + Firestore cloud saves alongside the current `localStorage` autosave (`public/js/systems/persistence.js`).

## Next Up (Gameplay & UX)

- [ ] **Playtest & balance pass**: Play through Days 1–10 across all 4 starter Home Bases (`Neon Tavern`, `Ripperdoc Clinic`, `Synth-Gym`, `Neon Noodle Shop`) and tune Nuyen/Shard/Core curves, early Gig difficulty, and Repair costs.
- [ ] **License Board UX polish**: Add board search/filter (e.g., highlight affordable tiles, weapon proficiencies, or elemental nodes) and keyboard shortcuts for panning/zooming in `public/js/render/board-canvas.js`.
- [ ] **Save export / import**: Add JSON save string export/import buttons next to Save/Reset in `public/js/systems/persistence.js` so playtesters can back up or share runs before cloud saves exist.
- [ ] **Combat readability**: Improve range-band indicators, status effect icons (`Stagger`, `Cripple`, `Suppress`, `Exposed`, `Sunder`, DoTs), and degraded-gear durability warnings in `public/js/render/combat-canvas.js` and `public/js/ui/combat-ui.js`.
- [ ] **Mobile / narrow-viewport pass**: Audit layout and touch panning/zooming on the Sprawl grid and 8×8 License Board at tablet/mobile widths.

## Engineering & Tooling

- [ ] **Automated smoke test**: Add a lightweight headless check script (syntax check + load `public/index.html` + verify zero console errors + save/load round-trip) so every PR can verify with one command.
- [ ] **Optional ES Modules migration**: Once the module boundaries stabilize, consider converting classic `<script>` tags to `<script type="module">` with explicit imports/exports (still zero-build for Firebase Hosting).
- [ ] **Firebase Hosting preview deploy**: Configure `FIREBASE_TOKEN` in environment settings and test `firebase hosting:channel:deploy playtest --expires 7d` for sharing builds with playtesters.

## Completed Milestones

- [x] **Phase 1**: Rust + Bevy 0.15.3 isometric 3D tactics prototype (`crates/tactics_core`, `crates/tactics_game`).
- [x] **Phase 2–5**: Browser prototype pivot, 7×5 Sprawl management hub, 3-range-band belt combat, black-boxed synergies & Megacorps, Fixer Rep economy, 4 starter Home Bases.
- [x] **Phase 6**: 3 individual 8×8 Class License Boards (192 tiles), per-Runner Shards/Cores, Cross-Board Neural Surgery with slot degradation, `localStorage` autosave, light/dark theme toggle.
- [x] **Phase 7**: Pushed repo to `sonicblastoise/Variance-game`, split `public/index.html` (3,825 lines) into `public/css/` + 27 focused `public/js/` modules, and added `AGENTS.md` + `ROADMAP.md`.
