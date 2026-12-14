# Neon Grid: Sprawl & Squad

A cyberpunk squad idler + *Beastie Bay*-style Sprawl management RPG with 3-range-band belt combat and individual FFXII-inspired 8×8 Class License Boards.

Built as a **zero-build static web app** (`public/`) for instant local iteration and direct deployment to Firebase Hosting.

## Running Locally

Serve `public/` with any static file server (no build step or `npm install` required):

```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory public
```

Then open `http://127.0.0.1:8080` in your browser.

## Project Structure

- `public/index.html` — HTML shell, panels, modals, and ordered script loader
- `public/css/style.css` — Dark/light theme variables and custom styles (Tailwind v4 browser CDN handles utilities)
- `public/js/data/` — Static catalogs (Fixers, Home Bases, Buildings, Equipment, 3× 8×8 Class License Boards, Runners, Gigs, Street Events)
- `public/js/systems/` — State, loot/scrap economy, Neural Surgery, Sprawl simulation, stat engine, belt combat, ticks, `localStorage` autosave
- `public/js/render/` — HTML5 2D canvas renderers (Sprawl district, 8×8 License Board, combat belt)
- `public/js/ui/` — Sidebar, gig board, node inspector, inventory, combat HUD, and DOM events
- `public/js/main.js` — Boot sequence and `requestAnimationFrame` loop
- `firebase.json` / `.firebaserc` — Firebase Hosting config serving `public/`

## Docs

- `AGENTS.md` — Architecture rules, file map, core design invariants, and workflow
- `ROADMAP.md` — Upcoming features, balance passes, and open decisions
- `variance.md` — Chronological design evolution log
