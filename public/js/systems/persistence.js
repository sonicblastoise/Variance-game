// js/systems/persistence.js - localStorage autosave + theme toggle
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// =========================================================================
// 19. STANDALONE PERSISTENCE (localStorage Autosave + Theme Toggle)
// =========================================================================
const SAVE_KEY = "neon_grid_sprawl_save_v1";
const THEME_KEY = "neon_grid_sprawl_theme_v1";

function serializeRunner(r) {
  return {
    ...r,
    unlockedBoards: [...r.unlockedBoards],
    freeStartNodes: [...r.freeStartNodes],
    unlockedNodes: [...r.unlockedNodes],
    degradedSlots: [...r.degradedSlots],
  };
}

function deserializeRunner(raw) {
  return {
    ...raw,
    unlockedBoards: new Set(raw.unlockedBoards || [raw.primaryBoard || "arcane"]),
    freeStartNodes: new Set(raw.freeStartNodes || [raw.startNodeId]),
    unlockedNodes: new Set(raw.unlockedNodes || [raw.startNodeId]),
    degradedSlots: new Set(raw.degradedSlots || []),
    animLunge: 0, castGlow: 0, dmgDealtWindow: 0, dps: 0, velX: 0,
    activeSkillRange: null, activeSkillTimer: 0, pendingMeleeSkill: null,
  };
}

function saveGame(silent = true) {
  if (!game.started) return false;
  try {
    const payload = {
      v: 1,
      nextItemId,
      nextRunnerUid,
      homeBaseId: game.homeBase ? game.homeBase.id : null,
      day: game.day,
      nuyen: game.nuyen,
      fixerRep: game.fixerRep,
      starRank: game.starRank,
      awardedStarCores: [...game.awardedStarCores],
      highestWave: game.highestWave,
      speed: game.speed,
      selectedPlot: game.selectedPlot,
      selectedRunnerId: game.selectedRunnerId,
      boardRunnerId: game.boardRunnerId,
      selectedNodeId: game.selectedNodeId,
      slotFilter: game.slotFilter,
      autoSalvageCommon: game.autoSalvageCommon,
      discoveredSynergies: [...game.discoveredSynergies],
      evolvedMegacorps: [...game.evolvedMegacorps],
      recruitedVeterans: [...game.recruitedVeterans],
      announcedVeterans: [...game.announcedVeterans],
      clearedGigs: [...game.clearedGigs],
      takedownProgress: game.takedownProgress,
      dynamicGigs: game.dynamicGigs,
      tavernPool: game.tavernPool,
      hubGrid: game.hubGrid,
      roster: game.roster.map(serializeRunner),
      activeIds: game.activeIds,
      inventory: game.inventory,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    if (!silent) showToast("PROGRESS SAVED TO BROWSER", "#24ff8a");
    return true;
  } catch (e) {
    if (!silent) showToast("SAVE FAILED (STORAGE UNAVAILABLE)", "#ff4d6d");
    return false;
  }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (!d || !d.homeBaseId || !Array.isArray(d.roster) || !d.roster.length) return false;
    const hb = HOME_BASES.find(h => h.id === d.homeBaseId);
    if (!hb) return false;

    nextItemId = Math.max(nextItemId, d.nextItemId || 100);
    nextRunnerUid = Math.max(nextRunnerUid, d.nextRunnerUid || 10);
    game.homeBase = hb;
    game.started = true;
    game.mode = "management";
    game.day = d.day || 1;
    game.nuyen = d.nuyen ?? hb.startNuyen;
    game.fixerRep = { valkyrie: 0, ironjaw: 0, chrome: 0, zerobyte: 0, ...(d.fixerRep || {}) };
    game.starRank = d.starRank || 1;
    game.awardedStarCores = new Set(d.awardedStarCores || []);
    game.highestWave = d.highestWave || 1;
    game.speed = d.speed || 1;
    game.selectedPlot = d.selectedPlot || { x: 2, y: 2 };
    game.selectedRunnerId = d.selectedRunnerId || d.roster[0].id;
    game.boardRunnerId = d.boardRunnerId || d.roster[0].id;
    game.selectedNodeId = d.selectedNodeId || "a_nr_breach";
    game.slotFilter = d.slotFilter || "all";
    game.autoSalvageCommon = !!d.autoSalvageCommon;
    game.discoveredSynergies = new Set(d.discoveredSynergies || []);
    game.evolvedMegacorps = new Set(d.evolvedMegacorps || []);
    game.recruitedVeterans = new Set(d.recruitedVeterans || []);
    game.announcedVeterans = new Set(d.announcedVeterans || []);
    game.clearedGigs = new Set(d.clearedGigs || []);
    game.takedownProgress = { arasaka_tower: 0, omnigrid_singularity: 0, ...(d.takedownProgress || {}) };
    game.dynamicGigs = Array.isArray(d.dynamicGigs) && d.dynamicGigs.length ? d.dynamicGigs : generateDynamicGigs();
    game.tavernPool = Array.isArray(d.tavernPool) ? d.tavernPool : [];
    if (Array.isArray(d.hubGrid) && d.hubGrid.length === HUB_ROWS) {
      for (let y = 0; y < HUB_ROWS; y++) for (let x = 0; x < HUB_COLS; x++) game.hubGrid[y][x] = d.hubGrid[y][x] || null;
    }
    game.roster = d.roster.map(deserializeRunner);
    game.activeIds = (d.activeIds || [game.roster[0].id]).filter(id => game.roster.some(r => r.id === id));
    if (!game.activeIds.length) game.activeIds = [game.roster[0].id];
    game.inventory = Array.isArray(d.inventory) ? d.inventory : [];
    game.hubVisitors = [];
    syncHubVisitors();

    document.getElementById("homebase-modal").classList.add("hidden");
    document.getElementById("hub-base-label").textContent = `Home Base: ${hb.name}`;
    document.getElementById("chk-auto-salvage").checked = game.autoSalvageCommon;
    document.getElementById("btn-speed").textContent = `${game.speed}×`;
    return true;
  } catch (e) {
    return false;
  }
}

document.getElementById("btn-save-now").addEventListener("click", () => saveGame(false));
document.getElementById("btn-reset-save").addEventListener("click", () => {
  if (typeof confirm === "function" && !confirm("Reset all Sprawl & Squad progress and start a new Day 1 run?")) return;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  if (typeof location !== "undefined" && location.reload) location.reload();
});
document.getElementById("btn-theme-toggle").addEventListener("click", () => {
  const isLight = document.documentElement.classList.toggle("light");
  try { localStorage.setItem(THEME_KEY, isLight ? "light" : "dark"); } catch (e) {}
  window.dispatchEvent(new Event("themechange"));
});
try {
  if (localStorage.getItem(THEME_KEY) === "light") document.documentElement.classList.add("light");
} catch (e) {}

let autoSaveTimer = 0;
setInterval(() => { if (game.started && game.mode === "management") saveGame(true); }, 10000);
window.addEventListener("beforeunload", () => { if (game.started) saveGame(true); });
