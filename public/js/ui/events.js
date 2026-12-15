// js/ui/events.js - DOM event wiring
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// Event Wiring
document.getElementById("btn-discovery-ok").addEventListener("click", () => { closeModalDialog("discovery-modal"); });
document.getElementById("discovery-modal").addEventListener("close", () => { showNextDiscovery(); });
document.querySelectorAll(".mtab-btn").forEach(b => b.addEventListener("click", () => setManagementTab(b.dataset.mtab)));
document.querySelectorAll(".hubside-btn").forEach(b => b.addEventListener("click", () => setHubSideTab(b.dataset.hubside)));
document.querySelectorAll(".slotfilter-btn").forEach(b => b.addEventListener("click", () => { game.slotFilter = b.dataset.slotfilter; renderInventoryTab(); }));
document.getElementById("btn-focus-runner").addEventListener("click", fitClassBoard);
document.getElementById("cur-runner-wallet").addEventListener("click", () => {
  if (game.mode === "management") setManagementTab("boards");
});

document.getElementById("btn-header-gigs").addEventListener("click", () => setManagementTab("gigs"));
document.getElementById("btn-speed").addEventListener("click", () => { const sp = [1, 2, 4]; game.speed = sp[(sp.indexOf(game.speed) + 1) % sp.length]; document.getElementById("btn-speed").textContent = `${game.speed}×`; });
document.getElementById("btn-extract").addEventListener("click", () => finishGig("extracted"));
document.getElementById("btn-debrief-hub").addEventListener("click", returnToHub);
document.getElementById("btn-debrief-redeploy").addEventListener("click", () => {
  if (!game.gigRun) return;
  const def = game.gigRun.def;
  startGig(def, def.category === "takedown" ? Math.min(def.waves, (game.takedownProgress[def.id] || 0) + 1) : 1);
});
document.getElementById("btn-tactical-surge").addEventListener("click", () => {
  if (!game.gigRun || game.gigRun.surgeCharge < 100 || game.gigRun.surgeTimer > 0) return;
  game.gigRun.surgeCharge = 0; game.gigRun.surgeTimer = 7.0;
  showToast("⚡ TACTICAL OVERDRIVE: +55% DMG, +35% HASTE (7s)!", "#ffaa1c"); refreshCombatUi();
});
document.getElementById("btn-respec-branches").addEventListener("click", () => {
  const cur = boardRunner(); if (!cur) return;
  const bTiles = BOARD_TILES[cur.viewingBoard] || [];
  let refS = 0, refC = 0, removed = 0;
  for (const t of bTiles) {
    if (!cur.unlockedNodes.has(t.id) || cur.freeStartNodes.has(t.id) || t.id === BOARD_ENTRY_TILE[cur.viewingBoard]) continue;
    cur.unlockedNodes.delete(t.id);
    refS += t.costShards; refC += t.costCores; removed++;
    if (t.type === "element" && cur.committedElement === t.element) cur.committedElement = null;
  }
  for (const slot of ["weapon", "rig", "armor"]) {
    if (cur.equip[slot] && !canRunnerEquip(cur, cur.equip[slot])) { game.inventory.unshift(cur.equip[slot]); cur.equip[slot] = null; }
  }
  if (removed > 0) {
    cur.shards += refS; cur.cores += refC;
    showToast(`RESPECCED ${cur.name.toUpperCase()}'S ${CLASS_BOARDS[cur.viewingBoard].short} BOARD (+${refS}S${refC ? `, +${refC}C` : ""})`, "#ffaa1c");
    refreshAllUi();
  } else showToast(`NO SPENT LICENSES ON THIS BOARD TO RESPEC`, "#ffaa1c");
});
document.getElementById("btn-auto-equip-all").addEventListener("click", () => {
  let n = 0;
  for (const r of activeRunners()) {
    for (const slot of ["weapon", "rig", "armor"]) {
      const cands = game.inventory.filter(i => i.slot === slot && canRunnerEquip(r, i)).sort((a, b) => itemPowerScore(b) - itemPowerScore(a));
      if (cands.length && itemPowerScore(cands[0]) > itemPowerScore(r.equip[slot])) {
        const idx = game.inventory.findIndex(i => i.id === cands[0].id);
        const item = game.inventory.splice(idx, 1)[0], prev = r.equip[slot];
        r.equip[slot] = item; if (prev) game.inventory.unshift(prev); n++;
      }
    }
  }
  showToast(n ? `AUTO-EQUIPPED ${n} LICENSED UPGRADE(S)` : "ACTIVE SQUAD ALREADY OPTIMIZED", "#24ff8a"); refreshAllUi();
});
document.getElementById("btn-salvage-junk").addEventListener("click", () => {
  if (!game.inventory.length) return;
  const sel = game.roster.find(r => r.id === game.selectedRunnerId) || game.roster[0];
  let ny = 0, sh = 0, cnt = game.inventory.length;
  for (const it of game.inventory) {
    const rw = scrapItemToEconomy(it, sel);
    if (rw.currency === "shards") sh += rw.amount; else ny += rw.amount;
  }
  game.inventory = [];
  const parts = [];
  if (ny > 0) parts.push(`+元${ny} Chips`);
  if (sh > 0) parts.push(`+${sh} DD (${sel.name})`);
  showToast(`SCRAPPED ${cnt} ITEMS → ${parts.join(" & ")}`, "#ffbe2e"); refreshAllUi();
});
document.getElementById("chk-auto-salvage").addEventListener("change", e => { game.autoSalvageCommon = e.target.checked; });
document.getElementById("btn-filter-licensed").addEventListener("click", () => {
  game.armoryOnlyLicensed = !game.armoryOnlyLicensed;
  renderInventoryTab();
});
document.getElementById("btn-filter-upgrades").addEventListener("click", () => {
  game.armoryOnlyUpgrades = !game.armoryOnlyUpgrades;
  renderInventoryTab();
});
document.getElementById("sel-armory-sort").addEventListener("change", e => {
  game.armorySort = e.target.value;
  renderInventoryTab();
});

window.addEventListener("themechange", () => { drawHubScene(performance.now()); drawSkillBoard(); });
