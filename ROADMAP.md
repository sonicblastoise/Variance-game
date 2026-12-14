# ROADMAP.md — Neon Grid: Sprawl & Squad

Living checklist of upcoming work and open decisions. Pick one item per conversation, keep changes lightweight and zero-build for rapid iteration, update this file when done, and log design changes in `variance.md`.

## Decisions Needed

- [ ] **Cloud saves**: Decide whether to add lightweight Firebase Auth + Firestore cloud saves alongside the current `localStorage` autosave (`public/js/systems/persistence.js`), or stick with local saves + JSON export/import while gameplay is still moving fast.

## Next Up (Gameplay & UX)

- [ ] **Playtest & balance pass**: Play through Days 1–10 across all 4 starter Home Bases (`Neon Tavern`, `Ripperdoc Clinic`, `Synth-Gym`, `Neon Noodle Shop`) and tune Nuyen/Shard/Core curves, early Gig difficulty, and Repair costs.
- [ ] **License Board UX polish**: Add board search/filter (e.g., highlight affordable tiles, weapon proficiencies, or elemental nodes) and keyboard shortcuts for panning/zooming in `public/js/render/board-canvas.js`.
- [ ] **Save export / import**: Add JSON save string export/import buttons next to Save/Reset in `public/js/systems/persistence.js` so playtesters can back up or share runs.
- [ ] **Combat readability**: Improve range-band indicators, status effect icons (`Stagger`, `Cripple`, `Suppress`, `Exposed`, `Sunder`, DoTs), and degraded-gear durability warnings in `public/js/render/combat-canvas.js` and `public/js/ui/combat-ui.js`.
- [ ] **Mobile / narrow-viewport pass**: Audit layout and touch panning/zooming on the Sprawl grid and 8×8 License Board at tablet/mobile widths.

## Engineering & Tooling (Keep Lightweight)

- [ ] **Firebase Hosting preview deploy**: Configure `FIREBASE_TOKEN` in environment settings and test `firebase hosting:channel:deploy playtest --expires 7d` for sharing builds with playtesters.

## Completed Milestones

- [x] **Phase 1**: Rust + Bevy 0.15.3 isometric 3D tactics prototype (retired in Phase 7 cleanup; preserved in git history).
- [x] **Phase 2–5**: Browser prototype pivot, 7×5 Sprawl management hub, 3-range-band belt combat, black-boxed synergies & Megacorps, Fixer Rep economy, 4 starter Home Bases.
- [x] **Phase 6**: 3 individual 8×8 Class License Boards (192 tiles), per-Runner Shards/Cores, Cross-Board Neural Surgery with slot degradation, `localStorage` autosave, light/dark theme toggle.
- [x] **Phase 7**: Pushed repo to `sonicblastoise/Variance-game`, split `public/index.html` into `public/css/` + 27 focused `public/js/` modules, added `AGENTS.md` + `ROADMAP.md`, and removed all legacy Rust/Bevy prototype files to keep the repo lightweight for rapid web iteration.
