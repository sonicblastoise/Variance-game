// js/main.js - Boot + main loop (must load last)
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// Boot: restore saved run if present, else show Home Base selector
renderHomeBaseModal();
const restored = loadGame();
syncModeDom();
setHubSideTab("build");
setManagementTab("district");
if (restored) showToast(`LOADED SAVED RUN (DAY ${game.day})`, "var(--success)");
else openModalDialog("homebase-modal");

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.toastTimer > 0) {
    game.toastTimer -= dt;
    if (game.toastTimer <= 0) document.getElementById("global-toast").classList.add("hidden");
  }
  if (game.mode === "management") {
    stepHubMode(dt);
    drawHubScene(now);
    drawSkillBoard();
  } else {
    stepCombatMode(dt);
    drawCombatScene(now);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
