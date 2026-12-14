// js/systems/sprawl.js - Discovery popups, recruitment & sprawl engine
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// 12. DISCOVERY POPUPS, RECRUITMENT & SPRAWL ENGINE
// =========================================================================
function queueDiscovery(kicker, title, desc, effect, color) {
  game.discoveryQueue.push({ kicker, title, desc, effect, color });
  showNextDiscovery();
}
function showNextDiscovery() {
  const modal = document.getElementById("discovery-modal");
  if (!modal || modal.open || !game.discoveryQueue.length) return;
  const d = game.discoveryQueue.shift();
  modal.style.setProperty("--dialog-accent", d.color || "var(--primary)");
  const k = document.getElementById("discovery-kicker"); k.textContent = d.kicker; k.style.color = d.color;
  const t = document.getElementById("discovery-title"); t.textContent = d.title;
  document.getElementById("discovery-desc").textContent = d.desc;
  document.getElementById("discovery-effect").textContent = d.effect;
  openModalDialog("discovery-modal");
}
function showToast(msg, color = "var(--primary)") {
  const el = document.getElementById("global-toast");
  el.textContent = msg;
  el.style.setProperty("--toast-accent", color);
  el.classList.remove("hidden");
  game.toastTimer = 3.0;
}

function maxBuildingLevel(type) {
  let best = 0;
  for (let y = 0; y < HUB_ROWS; y++) for (let x = 0; x < HUB_COLS; x++) {
    const c = game.hubGrid[y][x];
    if (c && c.type === type) best = Math.max(best, c.level);
  }
  return best;
}

function rollTavernNeophytes() {
  const tLvl = maxBuildingLevel("tavern");
  if (tLvl <= 0) { game.tavernPool = []; return; }
  const count = Math.min(3, tLvl + 1);
  const usedNames = new Set(game.roster.map(r => r.name));
  const pool = [];
  for (let i = 0; i < count; i++) {
    const kit = NEOPHYTE_KITS[Math.floor(Math.random() * NEOPHYTE_KITS.length)];
    const avail = NEOPHYTE_HANDLES.filter(n => !usedNames.has(n));
    const handle = avail.length ? avail[Math.floor(Math.random() * avail.length)] : `Runner-${Math.floor(Math.random() * 90 + 10)}`;
    usedNames.add(handle);
    pool.push({
      uid: `cand_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
      name: handle,
      kit,
      costNuyen: 95 + game.roster.length * 40,
      starterWeapon: rollItem(1, 0, 0, "weapon", kit.subtype),
    });
  }
  game.tavernPool = pool;
}

function buildNeophyteRunnerFromCandidate(c, isPreview = false) {
  if (!c.starterWeapon) c.starterWeapon = rollItem(1, 0, 0, "weapon", c.kit.subtype);
  const k = c.kit;
  const noodleBoost = game.homeBase && game.homeBase.bonus && game.homeBase.bonus.recruitBoost;
  const runner = createRunner({
    id: isPreview ? `preview_${c.uid}` : undefined,
    name: c.name,
    role: k.role,
    classId: k.classId || null,
    isUnique: false,
    accent: k.accent,
    body: k.body,
    defaultRangeClass: k.range,
    sigRangeClass: k.range,
    sigKind: k.sigKind,
    primaryBoard: k.primaryBoard,
    startNodeId: k.startNodeId,
    startShards: 40,
    signature: k.signature,
    sigDesc: k.sigDesc,
    baseHp: noodleBoost ? Math.round(k.baseHp * 1.20) : k.baseHp,
    baseDmg: noodleBoost ? Math.round(k.baseDmg * 1.25) : k.baseDmg,
    baseAtkSpd: k.baseAtkSpd,
    baseCrit: noodleBoost ? +(k.baseCrit + 0.04).toFixed(3) : k.baseCrit,
    baseArmor: noodleBoost ? k.baseArmor + 2 : k.baseArmor,
  });
  runner.equip.weapon = c.starterWeapon;
  if (isPreview) runner.isPreview = true;
  return runner;
}

function ensureVeteranStarterItem(v) {
  if (!game.vetPreviewGear[v.id]) {
    const sg = rollItem(Math.max(2, game.highestWave), v.starterGear.rarityIdx, 0.2, v.starterGear.slot, v.starterGear.subtype);
    sg.name = v.starterGear.name;
    game.vetPreviewGear[v.id] = sg;
  }
  return game.vetPreviewGear[v.id];
}

function buildVeteranRunnerFromDef(v, isPreview = false) {
  const runner = createRunner({ ...v, id: isPreview ? `preview_${v.id}` : v.id, isUnique: true });
  const sg = ensureVeteranStarterItem(v);
  runner.equip[sg.slot] = sg;
  if (isPreview) runner.isPreview = true;
  return runner;
}

function availableUniqueVeterans() {
  return UNIQUE_VETERANS.filter(v => !game.recruitedVeterans.has(v.id) && maxBuildingLevel(v.reqBuilding) >= v.reqLevel);
}
function checkVeteranArrivals() {
  for (const v of availableUniqueVeterans()) {
    if (!game.announcedVeterans.has(v.id)) {
      game.announcedVeterans.add(v.id);
      const bName = FACILITIES[v.reqBuilding].name;
      queueDiscovery("VETERAN RUNNER CONTACT", `${v.name} (${v.role})`,
        `Your Lv.3+ ${bName} drew a seasoned Runner! Open SQUAD to inspect and recruit them.`,
        `Starts with ${v.preUnlocked.length} Licenses, ${v.startShards} Personal Shards & ${v.starterGear.name}`, v.accent);
    }
  }
}

function hireNeophyte(candUid) {
  const idx = game.tavernPool.findIndex(c => c.uid === candUid);
  if (idx < 0) return null;
  const c = game.tavernPool[idx];
  if (game.nuyen < c.costNuyen) return null;
  game.nuyen -= c.costNuyen;
  game.tavernPool.splice(idx, 1);

  const runner = buildNeophyteRunnerFromCandidate(c, false);
  game.roster.push(runner);
  syncHubVisitors();
  showToast(`RECRUITED ${runner.name.toUpperCase()} TO SAFEHOUSE BENCH`, runner.accent);
  refreshAllUi();
  return runner;
}

function hireUniqueVeteran(vetId) {
  const v = UNIQUE_VETERANS.find(x => x.id === vetId);
  if (!v || game.recruitedVeterans.has(v.id) || game.nuyen < v.costNuyen) return null;
  game.nuyen -= v.costNuyen;
  game.recruitedVeterans.add(v.id);

  const runner = buildVeteranRunnerFromDef(v, false);
  delete game.vetPreviewGear[v.id];
  game.roster.push(runner);
  syncHubVisitors();
  showToast(`RECRUITED VETERAN ${runner.name.toUpperCase()} TO SAFEHOUSE BENCH`, runner.accent);
  refreshAllUi();
  return runner;
}

function syncHubVisitors() {
  const ids = [...game.roster.map(r => r.id), "fixer_1", "fixer_2"];
  for (const vid of ids) {
    if (!game.hubVisitors.some(v => v.id === vid)) {
      const runner = game.roster.find(r => r.id === vid);
      game.hubVisitors.push({
        id: vid, isRunner: !!runner, name: runner ? runner.name : "Street Fixer",
        color: runner ? runner.accent : "#a8b8d0",
        x: 0.5 + Math.random() * (HUB_COLS - 1), y: 0.5 + Math.random() * (HUB_ROWS - 1),
        tx: 3.5, ty: 2.5, wait: 0.4 + Math.random() * 1.1, targetPlot: null,
      });
    }
  }
}

function getNeighbors(x, y) {
  return [[x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y]].filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < HUB_COLS && ny < HUB_ROWS);
}

// Returns ONLY already-discovered adjacent synergies for a proposed building at (x, y); never reveals undiscovered pairs!
function discoveredAdjacentSynergiesFor(x, y, facId) {
  if (!facId || !FACILITIES[facId] || game.hubGrid[y][x]) return [];
  const matches = [];
  for (const [nx, ny] of getNeighbors(x, y)) {
    const nb = game.hubGrid[ny][nx];
    if (!nb) continue;
    for (const syn of HIDDEN_SYNERGIES) {
      if (!game.discoveredSynergies.has(syn.id)) continue;
      if ((facId === syn.a && nb.type === syn.b) || (facId === syn.b && nb.type === syn.a)) {
        matches.push({ nx, ny, syn, neighborDef: FACILITIES[nb.type] });
      }
    }
  }
  return matches;
}

function facilityAppealMult(x, y) {
  let mult = 1.0;
  for (const [nx, ny] of getNeighbors(x, y)) {
    const nb = game.hubGrid[ny][nx];
    if (nb && nb.type === "billboard") mult += 0.35 * (1 + (nb.level - 1) * 0.25);
  }
  return mult;
}
function isFacilityUnlockedToBuild(facId) {
  const def = FACILITIES[facId];
  if (!def) return false;
  if (def.starterUnlocked) return true;
  if (game.homeBase && game.homeBase.facilityType === facId) return true;
  return (game.fixerRep[def.fixer] || 0) >= def.unlockRep;
}

function checkSpontaneousMegacorps() {
  for (let y = 0; y < HUB_ROWS; y++) {
    for (let x = 0; x < HUB_COLS; x++) {
      const cell = game.hubGrid[y][x];
      if (!cell || cell.megacorp) continue;
      const mc = HIDDEN_MEGACORPS.find(m => m.baseType === cell.type);
      if (!mc || game.evolvedMegacorps.has(mc.id)) continue;
      let touchingSynergy = false;
      for (const [nx, ny] of getNeighbors(x, y)) {
        const nb = game.hubGrid[ny][nx]; if (!nb) continue;
        for (const syn of HIDDEN_SYNERGIES) {
          if (!mc.reqSynergies.includes(syn.id)) continue;
          if ((cell.type === syn.a && nb.type === syn.b) || (cell.type === syn.b && nb.type === syn.a)) touchingSynergy = true;
        }
      }
      if (touchingSynergy && cell.level >= mc.reqLevel && cell.visits >= mc.reqVisits) {
        cell.megacorp = mc.id; game.evolvedMegacorps.add(mc.id);
        spawnHubPopup(x + 0.5, y + 0.2, `★ ${mc.short}!`, "#ff5cc5");
        queueDiscovery("CORPORATE EMERGENCE!", mc.name, mc.desc, mc.unlocksText, mc.color);
        refreshAllUi();
      }
    }
  }
}

function computeHubStats(triggerDiscoveries = false) {
  const b = {
    dmgPct: 0, hpPct: 0, hastePct: 0, critChance: 0, critDmg: 0,
    flatArmor: 0, skillPowerPct: 0, shardGainPct: 0, lootLuck: 0,
    lifesteal: 0, gigNuyenPct: 0, repMult: 0, trainBonus: 0, eventChanceBonus: 0, cred: 0,
    activeSynergies: [], comboLinks: [],
  };
  const activeSynIds = new Set();
  if (game.homeBase && game.homeBase.bonus) {
    for (const [k, v] of Object.entries(game.homeBase.bonus)) if (typeof v === "number") b[k] = (b[k] || 0) + v;
  }
  for (let y = 0; y < HUB_ROWS; y++) {
    for (let x = 0; x < HUB_COLS; x++) {
      const cell = game.hubGrid[y][x]; if (!cell) continue;
      const def = FACILITIES[cell.type], aMult = def.isScenery ? 1.0 : facilityAppealMult(x, y);
      b.cred += Math.round(def.appeal * (1 + (cell.level - 1) * 0.45) * aMult);
      const sb = def.squadBonus(cell.level, aMult);
      for (const [k, v] of Object.entries(sb)) if (typeof v === "number") b[k] = (b[k] || 0) + v;
      if (cell.megacorp && MEGACORP_BY_ID[cell.megacorp]) {
        for (const [mk, mv] of Object.entries(MEGACORP_BY_ID[cell.megacorp].bonus)) if (typeof mv === "number") b[mk] = (b[mk] || 0) + mv;
      }
      for (const [nx, ny] of [[x + 1, y], [x, y + 1]]) {
        if (nx >= HUB_COLS || ny >= HUB_ROWS) continue;
        const other = game.hubGrid[ny][nx]; if (!other) continue;
        for (const syn of HIDDEN_SYNERGIES) {
          if ((cell.type === syn.a && other.type === syn.b) || (cell.type === syn.b && other.type === syn.a)) {
            b.comboLinks.push({ x1: x, y1: y, x2: nx, y2: ny, color: syn.color, name: syn.name });
            if (!activeSynIds.has(syn.id)) {
              activeSynIds.add(syn.id); b.activeSynergies.push(syn);
              for (const [ck, cv] of Object.entries(syn.bonus)) if (typeof cv === "number") b[ck] = (b[ck] || 0) + cv;
              if (triggerDiscoveries && !game.discoveredSynergies.has(syn.id)) {
                game.discoveredSynergies.add(syn.id);
                queueDiscovery("UNEXPECTED SYNERGY!", syn.name, syn.desc, `+${syn.bonus.cred || 0} Street Cred & Permanent District Link Active`, syn.color);
              }
            }
          }
        }
      }
    }
  }

  let rank = 1;
  for (let i = 1; i < STAR_THRESHOLDS.length; i++) if (b.cred >= STAR_THRESHOLDS[i]) rank = i + 1;
  if (rank > game.starRank) {
    game.starRank = rank;
    if ((rank === 3 || rank === 5) && !game.awardedStarCores.has(rank)) {
      game.awardedStarCores.add(rank);
      for (const r of activeRunners()) r.cores += 1;
      showToast(`★${rank} SPRAWL! +1 PERSONAL CORE TO ACTIVE SQUAD!`, "#ff5cc5");
    } else showToast(`SPRAWL PROMOTED TO ★${rank}!`, "#ffbe2e");
  } else game.starRank = rank;

  if (triggerDiscoveries) checkSpontaneousMegacorps();
  return b;
}

function buildFacility(x, y, facId) {
  const def = FACILITIES[facId];
  if (!def || game.hubGrid[y][x] || !isFacilityUnlockedToBuild(facId) || game.nuyen < def.cost) return;
  game.nuyen -= def.cost;
  game.previewBuildFacId = null;
  game.hubGrid[y][x] = { type: facId, level: 1, visits: 0, megacorp: null, isHomeBase: false };
  spawnHubPopup(x + 0.5, y + 0.3, `BUILT ${def.short}`, def.color);
  if (facId === "tavern" && game.tavernPool.length === 0) rollTavernNeophytes();
  computeHubStats(true); refreshAllUi();
}

function upgradeFacility(x, y) {
  const cell = game.hubGrid[y][x];
  if (!cell || cell.level >= 5) return;
  const cost = facilityUpgradeCosts(cell);
  if (game.nuyen < cost.nuyen || totalSquadShards() < cost.shards || (game.fixerRep[cost.fixerId] || 0) < cost.rep) return;
  game.nuyen -= cost.nuyen;
  spendSquadShards(cost.shards);
  game.fixerRep[cost.fixerId] -= cost.rep;
  cell.level++;
  spawnHubPopup(x + 0.5, y + 0.3, `LV.${cell.level}!`, "#24ff8a");
  if (cell.type === "tavern") rollTavernNeophytes();
  computeHubStats(true); checkVeteranArrivals(); refreshAllUi();
}

function demolishFacility(x, y) {
  const cell = game.hubGrid[y][x];
  if (!cell || cell.isHomeBase || cell.megacorp) return;
  const refund = Math.round(FACILITIES[cell.type].cost * 0.5);
  game.nuyen += refund; game.hubGrid[y][x] = null;
  spawnHubPopup(x + 0.5, y + 0.3, `+¥${refund}`, "#ffbe2e"); refreshAllUi();
}

function spawnHubPopup(gx, gy, text, color) {
  if (game.hubPopups.length > 22) game.hubPopups.shift();
  game.hubPopups.push({ gx, gy, text, color, age: 0, dur: 1.25 });
}
