// js/systems/persistence.js - localStorage autosave + 3-state color-scheme theme controller
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// =========================================================================
// 19. STANDALONE PERSISTENCE (localStorage Autosave + Theme Controller)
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
  const unlockedBoards = new Set(raw.unlockedBoards || [raw.primaryBoard || "arcane"]);
  const freeStartNodes = new Set(raw.freeStartNodes || [raw.startNodeId]);
  for (const b of unlockedBoards) {
    if (b !== raw.primaryBoard && BOARD_ENTRY_TILE[b]) freeStartNodes.add(BOARD_ENTRY_TILE[b]);
  }
  return {
    ...raw,
    isFounder: raw.isFounder !== undefined ? !!raw.isFounder : raw.id === "vesper",
    classId: raw.classId || null,
    unlockedBoards,
    freeStartNodes,
    unlockedNodes: new Set(raw.unlockedNodes || [raw.startNodeId]),
    degradedSlots: new Set(raw.degradedSlots || []),
    animLunge: 0, castGlow: 0, dmgDealtWindow: 0, dps: 0, velX: 0,
    activeSkillRange: null, activeSkillTimer: 0, pendingMeleeSkill: null,
  };
}

function updateSaveStatusLabel(text) {
  const lbl = document.getElementById("save-status-label");
  if (lbl) lbl.textContent = text;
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
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    updateSaveStatusLabel(`Saved ${hh}:${mm}`);
    if (!silent) showToast("PROGRESS SAVED TO BROWSER", "var(--success)");
    return true;
  } catch (e) {
    if (!silent) showToast("SAVE FAILED (STORAGE UNAVAILABLE)", "var(--error)");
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

    closeModalDialog("charcreate-modal");
    closeModalDialog("homebase-modal");
    document.getElementById("chk-auto-salvage").checked = game.autoSalvageCommon;
    document.getElementById("btn-speed").textContent = `${game.speed}×`;
    updateSaveStatusLabel(`Loaded Day ${game.day}`);
    return true;
  } catch (e) {
    return false;
  }
}

// -------------------------------------------------------------------------
// 3-State Theme Controller ("system" | "dark" | "light")
// -------------------------------------------------------------------------
const prefersLightMedia = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;

function getStoredThemePref() {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (val === "light" || val === "dark") return val;
  } catch (e) {}
  return "system";
}

function applyThemePref(pref, persist = false) {
  const mode = (pref === "light" || pref === "dark") ? pref : "system";
  if (persist) {
    try {
      if (mode === "system") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, mode);
    } catch (e) {}
  }

  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.content = mode === "system" ? "light dark" : mode;

  const sysIsLight = prefersLightMedia ? prefersLightMedia.matches : false;
  const resolvedLight = mode === "light" || (mode === "system" && sysIsLight);
  document.documentElement.classList.toggle("light", resolvedLight);

  document.querySelectorAll("[data-theme-choice]").forEach(btn => {
    btn.setAttribute("aria-pressed", String(btn.dataset.themeChoice === mode));
  });
  const hint = document.getElementById("theme-system-hint");
  if (hint) {
    hint.textContent = mode === "system" ? `OS: ${sysIsLight ? "Light" : "Dark"}` : `Pinned ${mode === "light" ? "Light" : "Dark"}`;
  }

  window.dispatchEvent(new Event("themechange"));
}

// Wire System Popover & Reset Confirmation Dialog
function hideSystemPopover() {
  const pop = document.getElementById("system-popover");
  if (pop && typeof pop.hidePopover === "function") {
    try { pop.hidePopover(); } catch (e) {}
  }
}

document.getElementById("btn-save-now").addEventListener("click", () => {
  saveGame(false);
  hideSystemPopover();
});

document.getElementById("btn-reset-save").addEventListener("click", () => {
  hideSystemPopover();
  openModalDialog("reset-modal");
});

document.getElementById("btn-reset-confirm").addEventListener("click", () => {
  game.started = false;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  if (typeof location !== "undefined" && location.reload) location.reload();
});

document.querySelectorAll("[data-theme-choice]").forEach(btn => {
  btn.addEventListener("click", () => applyThemePref(btn.dataset.themeChoice, true));
});

if (prefersLightMedia) {
  prefersLightMedia.addEventListener("change", () => {
    if (getStoredThemePref() === "system") applyThemePref("system", false);
  });
}

window.addEventListener("storage", e => {
  if (e.key === THEME_KEY) applyThemePref(getStoredThemePref(), false);
});

applyThemePref(getStoredThemePref(), false);

let autoSaveTimer = 0;
setInterval(() => { if (game.started && game.mode === "management") saveGame(true); }, 10000);
window.addEventListener("beforeunload", () => { if (game.started) saveGame(true); });
