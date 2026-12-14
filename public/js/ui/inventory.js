// js/ui/inventory.js - UI renderers: Layered Squad Management (Overview Roster + Recruitment -> Runner Management & Gear)
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

const RARITY_TOKEN = {
  common: "var(--rar-common)",
  rare: "var(--rar-rare)",
  epic: "var(--rar-epic)",
  prototype: "var(--rar-prototype)",
};

const RANGE_TOKEN = {
  melee: "var(--range-melee)",
  firearm: "var(--range-firearm)",
  arcane: "var(--range-arcane)",
};

const SLOT_ICONS = {
  weapon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/></svg>`,
  rig: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3m6-3v3M9 20v3m6-3v3M20 9h3m-3 5h3M1 9h3m-3 5h3"/></svg>`,
  armor: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
};

const RANGE_ICONS = {
  melee: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/></svg>`,
  firearm: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>`,
  arcane: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z"/></svg>`,
};

function rarityColorVar(rarityIdx) {
  const rar = RARITIES[rarityIdx] || RARITIES[0];
  return RARITY_TOKEN[rar.id] || "var(--rar-common)";
}

function rangeColorVar(rangeId) {
  return RANGE_TOKEN[rangeId] || "var(--primary)";
}

// Simple stylized cyberpunk bust portrait tinted per Runner & Class Board
function renderRunnerPortrait(r, lg = false) {
  const cls = runnerClassInfo(r);
  const acc = r.accent || cls.accent || "#1cf2ff";
  const bg = r.body || cls.body || "#1d2c44";
  const visor = cls.board === "melee"
    ? `<rect x="11" y="13.5" width="14" height="3.2" rx="1.4" fill="${acc}"/>`
    : cls.board === "firearm"
      ? `<rect x="10.5" y="13" width="8" height="4" rx="1.5" fill="${acc}"/><circle cx="22.5" cy="15" r="2.2" fill="${acc}"/>`
      : `<path d="M11 14h14l-2 3.5H13z" fill="${acc}"/><circle cx="18" cy="10.2" r="1.3" fill="${acc}"/>`;
  return `<span class="runner-portrait ${lg ? "runner-portrait--lg" : ""}" style="--runner-accent:${acc};--runner-body:${bg}" aria-hidden="true">
    <svg viewBox="0 0 36 36" fill="none">
      <rect width="36" height="36" rx="8" fill="${bg}"/>
      <path d="M7 34c1.2-6.2 5.4-9.5 11-9.5s9.8 3.3 11 9.5" fill="rgba(255,255,255,0.12)" stroke="${acc}" stroke-width="1.5"/>
      <rect x="10" y="7.5" width="16" height="14.5" rx="6" fill="rgba(10,14,26,0.72)" stroke="${acc}" stroke-width="1.5"/>
      ${visor}
    </svg>
  </span>`;
}

function renderItemStatChips(it) {
  const chips = [];
  if (it.stats.dmg) chips.push(["DMG", `+${it.stats.dmg}`]);
  if (it.stats.hp) chips.push(["HP", `+${it.stats.hp}`]);
  if (it.stats.armor) chips.push(["ARM", `+${it.stats.armor}`]);
  if (it.stats.crit) chips.push(["CRIT", `+${it.stats.crit}%`]);
  if (it.stats.haste) chips.push(["HASTE", `+${it.stats.haste}%`]);
  if (it.stats.skill) chips.push(["SKILL", `+${it.stats.skill}%`]);
  return `<div class="stat-chip-row">${chips.map(([k, v]) =>
    `<span class="stat-chip"><span class="stat-chip-k">${k}</span><span class="stat-chip-v">${v}</span></span>`
  ).join("")}</div>`;
}

function selectInitialBoardNodeFor(r) {
  r.viewingBoard = r.primaryBoard;
  const bTiles = BOARD_TILES[r.viewingBoard] || [];
  const t0 = bTiles.find(t => !r.unlockedNodes.has(t.id) && isTileAdjacentToRunner(r, t)) || TILE_BY_ID[r.startNodeId] || bTiles[0];
  if (t0) game.selectedNodeId = t0.id;
}

function openOwnedRunner(runnerId, initialTab = null) {
  const r = game.roster.find(x => x.id === runnerId);
  if (!r) return;
  game.inspectPreviewSpec = null;
  game.inspectPreviewRunner = null;
  game.selectedRunnerId = r.id;
  game.boardRunnerId = r.id;
  game.squadView = "runner";
  if (initialTab) game.runnerTab = initialTab;
  selectInitialBoardNodeFor(r);
  refreshAllUi();
  if (game.runnerTab === "licenses") requestAnimationFrame(fitClassBoard);
}

function openPreviewRecruit(kind, id) {
  let preview = null, costNuyen = 0;
  if (kind === "vet") {
    const v = UNIQUE_VETERANS.find(x => x.id === id);
    if (!v || game.recruitedVeterans.has(v.id)) return;
    preview = buildVeteranRunnerFromDef(v, true);
    costNuyen = v.costNuyen;
  } else {
    const c = game.tavernPool.find(x => x.uid === id);
    if (!c) return;
    preview = buildNeophyteRunnerFromCandidate(c, true);
    costNuyen = c.costNuyen;
  }
  game.inspectPreviewSpec = { kind, id, costNuyen };
  game.inspectPreviewRunner = preview;
  game.squadView = "runner";
  selectInitialBoardNodeFor(preview);
  refreshAllUi();
  if (game.runnerTab === "licenses") requestAnimationFrame(fitClassBoard);
}

function closeRunnerDetail() {
  game.inspectPreviewSpec = null;
  game.inspectPreviewRunner = null;
  game.squadView = "overview";
  refreshAllUi();
}

function setRunnerTab(rtab) {
  const valid = ["overview", "licenses", "gear"].includes(rtab) ? rtab : "overview";
  game.runnerTab = valid;
  renderSquadScreen();
  if (valid === "licenses") requestAnimationFrame(fitClassBoard);
}

function renderRunnerSummaryRow(r, bm, opts = {}) {
  const cls = runnerClassInfo(r);
  const st = computeRunnerStats(r, bm);
  const dps = computeRunnerDisplayDps(r, st);
  return `
    <div ${opts.selectAttr} class="squad-runner-row" style="--runner-accent:${r.accent}">
      ${renderRunnerPortrait(r, false)}
      <div class="min-w-0 flex-1 space-y-1">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="font-display text-sm font-bold tracking-wide truncate">${opts.star ? "★ " : ""}${r.name}</span>
          <span class="arcade-badge" style="color:color-mix(in srgb, ${cls.accent} var(--accent-mix), var(--foreground));border-color:color-mix(in srgb, ${cls.accent} 48%, var(--border));">${cls.name.toUpperCase()}</span>
          ${opts.extraBadge || ""}
        </div>
        <div class="squad-core-stats">
          <span class="core-stat"><span class="core-stat-k">ROLE</span><span class="core-stat-v">${r.role}</span></span>
          <span class="core-stat"><span class="core-stat-k">HP</span><span class="core-stat-v tabular-nums">${st.maxHp}</span></span>
          <span class="core-stat"><span class="core-stat-k">DPS</span><span class="core-stat-v tabular-nums">${dps}</span></span>
          <span class="core-stat"><span class="core-stat-k">SKILL</span><span class="core-stat-v">${r.signature}</span></span>
        </div>
      </div>
      <div class="shrink-0 flex items-center gap-1.5">
        ${opts.actionHtml || ""}
      </div>
    </div>`;
}

function renderSquadOverviewLayer() {
  const bm = computeTotalMods();
  const active = activeRunners(), benched = benchedRunners();

  const activePill = document.getElementById("squad-active-pill");
  if (activePill) activePill.textContent = `ACTIVE ${active.length} / 5`;

  // 1. Active Squad List
  const rosterEl = document.getElementById("squad-roster-list");
  rosterEl.innerHTML = active.map(r => {
    const degBadge = r.degradedSlots.size
      ? `<span class="arcade-badge arcade-badge--error" title="Degraded equipment slot">⚠ DEG</span>`
      : "";
    const actionHtml = active.length > 1
      ? `<button type="button" data-bench="${r.id}" class="arcade-btn arcade-btn-sm" title="Move to Safehouse Bench">Bench</button>`
      : `<span class="arcade-badge">ACTIVE</span>`;
    return renderRunnerSummaryRow(r, bm, {
      selectAttr: `data-openrunner="${r.id}"`,
      extraBadge: degBadge,
      actionHtml,
    });
  }).join("");

  // 2. Safehouse Bench List
  const bWrap = document.getElementById("bench-roster-wrap");
  const bList = document.getElementById("bench-roster-list");
  const bPill = document.getElementById("squad-bench-pill");
  if (benched.length) {
    bWrap.classList.remove("hidden");
    if (bPill) bPill.textContent = `${benched.length} benched`;
    bList.innerHTML = benched.map(r => {
      const canDeploy = !r.crossBoardJob && active.length < 5;
      const surgBadge = r.crossBoardJob
        ? `<span class="arcade-badge arcade-badge--cores">SURGERY ${r.crossBoardJob.daysLeft}d</span>`
        : "";
      const actionHtml = `<button type="button" data-activate="${r.id}" ${canDeploy ? "" : "disabled"} class="arcade-btn arcade-btn-sm ${canDeploy ? "arcade-btn-primary" : ""}">
        ${r.crossBoardJob ? "Recovering" : canDeploy ? "Deploy" : "Squad Full"}
      </button>`;
      return renderRunnerSummaryRow(r, bm, {
        selectAttr: `data-openrunner="${r.id}"`,
        extraBadge: surgBadge,
        actionHtml,
      });
    }).join("");
  } else {
    bWrap.classList.add("hidden");
    bList.innerHTML = "";
  }

  document.querySelectorAll("[data-openrunner]").forEach(row => row.addEventListener("click", () => {
    openOwnedRunner(row.dataset.openrunner);
  }));
  rosterEl.querySelectorAll("[data-bench]").forEach(btn => btn.addEventListener("click", e => {
    e.stopPropagation();
    if (game.activeIds.length <= 1) return;
    game.activeIds = game.activeIds.filter(id => id !== btn.dataset.bench);
    refreshAllUi();
  }));
  bList.querySelectorAll("[data-activate]").forEach(btn => btn.addEventListener("click", e => {
    e.stopPropagation();
    const r = game.roster.find(x => x.id === btn.dataset.activate);
    if (r && !r.crossBoardJob && game.activeIds.length < 5) {
      game.activeIds.push(r.id);
      refreshAllUi();
    }
  }));

  // 3. Recruitment Pane (Veterans + Tavern Neophytes; clickable for read-only Deep Inspection!)
  const recEl = document.getElementById("squad-recruitment-pane");
  const tavernLvl = maxBuildingLevel("tavern");
  const vets = availableUniqueVeterans();
  const noodleBoost = game.homeBase && game.homeBase.bonus && game.homeBase.bonus.recruitBoost;

  const vetSection = vets.length ? `
    <div class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="side-head text-cores">VETERAN CONTACTS</span>
        <span class="font-mono text-xs text-[var(--muted-foreground)]">Click to inspect</span>
      </div>
      <div class="space-y-2">
        ${vets.map(v => {
          const pv = buildVeteranRunnerFromDef(v, true);
          const canHire = game.nuyen >= v.costNuyen;
          return renderRunnerSummaryRow(pv, bm, {
            isRecruit: true,
            star: true,
            selectAttr: `data-inspectvet="${v.id}"`,
            actionHtml: `<button type="button" data-hirevet="${v.id}" ${canHire ? "" : "disabled"} class="arcade-btn arcade-btn-sm tabular-nums ${canHire ? "arcade-btn-primary" : ""}">Recruit ¥${v.costNuyen}</button>`,
          });
        }).join("")}
      </div>
    </div>` : "";

  let tavernSection = "";
  if (tavernLvl <= 0) {
    tavernSection = `
      <div class="space-y-2">
        <span class="side-head">RECRUITMENT</span>
        <div class="side-empty">Build a <strong>Neon Tavern</strong> in the Sprawl to attract street applicants.</div>
      </div>`;
  } else {
    if (!game.tavernPool.length) rollTavernNeophytes();
    tavernSection = `
      <div class="space-y-2 ${vets.length ? "pt-2.5 border-t border-[var(--border)]" : ""}">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5">
            <span class="side-head text-warning">RECRUITMENT · TAVERN</span>
            <span class="arcade-badge tabular-nums">Lv.${tavernLvl}</span>
            ${noodleBoost ? `<span class="arcade-badge arcade-badge--nuyen">★ BOOST</span>` : ""}
          </div>
          <button id="btn-reroll-tavern" type="button" ${game.nuyen >= 25 ? "" : "disabled"} class="arcade-btn arcade-btn-sm tabular-nums">Refresh ¥25</button>
        </div>
        <div class="space-y-2">
          ${game.tavernPool.length ? game.tavernPool.map(c => {
            const pv = buildNeophyteRunnerFromCandidate(c, true);
            const canHire = game.nuyen >= c.costNuyen;
            return renderRunnerSummaryRow(pv, bm, {
              isRecruit: true,
              selectAttr: `data-inspectneo="${c.uid}"`,
              actionHtml: `<button type="button" data-hireneo="${c.uid}" ${canHire ? "" : "disabled"} class="arcade-btn arcade-btn-sm tabular-nums ${canHire ? "arcade-btn-primary" : ""}">Recruit ¥${c.costNuyen}</button>`,
            });
          }).join("") : `<div class="side-empty">Applicant pool empty — refresh or complete a Gig for new arrivals.</div>`}
        </div>
      </div>`;
  }

  recEl.innerHTML = vetSection + tavernSection;

  recEl.querySelectorAll("[data-inspectvet]").forEach(row => row.addEventListener("click", () => openPreviewRecruit("vet", row.dataset.inspectvet)));
  recEl.querySelectorAll("[data-inspectneo]").forEach(row => row.addEventListener("click", () => openPreviewRecruit("neo", row.dataset.inspectneo)));
  recEl.querySelectorAll("[data-hirevet]").forEach(btn => btn.addEventListener("click", e => {
    e.stopPropagation();
    hireUniqueVeteran(btn.dataset.hirevet);
  }));
  recEl.querySelectorAll("[data-hireneo]").forEach(btn => btn.addEventListener("click", e => {
    e.stopPropagation();
    hireNeophyte(btn.dataset.hireneo);
  }));
  const rr = document.getElementById("btn-reroll-tavern");
  if (rr) rr.addEventListener("click", () => {
    if (game.nuyen < 25) return;
    game.nuyen -= 25;
    rollTavernNeophytes();
    refreshAllUi();
  });
}

function renderRunnerDetailHeader(r) {
  const hdr = document.getElementById("runner-detail-header");
  const cls = runnerClassInfo(r);
  const rangeId = runnerWeaponRange(r), rc = RANGE_CLASSES[rangeId], rcCol = rangeColorVar(rangeId);
  const isPreview = !!r.isPreview;
  const isActive = !isPreview && game.activeIds.includes(r.id);

  let rightControls = "";
  if (isPreview && game.inspectPreviewSpec) {
    const cost = game.inspectPreviewSpec.costNuyen;
    const canHire = game.nuyen >= cost;
    rightControls = `
      <span class="arcade-badge arcade-badge--warning">UNRECRUITED · READ-ONLY</span>
      <button id="btn-detail-recruit" type="button" ${canHire ? "" : "disabled"} class="arcade-btn ${canHire ? "arcade-btn-primary" : ""} tabular-nums">
        Recruit to Bench (¥${cost})
      </button>`;
  } else {
    const canBench = isActive && game.activeIds.length > 1;
    const canDeploy = !isActive && !r.crossBoardJob && game.activeIds.length < 5;
    const lineupBtn = isActive
      ? (canBench
          ? `<button id="btn-detail-lineup" type="button" class="arcade-btn arcade-btn-sm">Move to Bench</button>`
          : `<span class="arcade-badge arcade-badge--success">ACTIVE SQUAD</span>`)
      : `<button id="btn-detail-lineup" type="button" ${canDeploy ? "" : "disabled"} class="arcade-btn arcade-btn-sm ${canDeploy ? "arcade-btn-primary" : ""}">
          ${r.crossBoardJob ? `In Surgery (${r.crossBoardJob.daysLeft}d)` : canDeploy ? "Deploy to Squad" : "Bench (Squad Full)"}
        </button>`;
    rightControls = `
      <div class="wallet-chip tabular-nums" title="${r.name}'s Personal Data Shards & Black-ICE Cores">
        <span class="font-bold text-shards">${r.shards}<span class="opacity-75 text-[0.68rem]">S</span></span>
        <span class="wallet-sep" aria-hidden="true"></span>
        <span class="font-bold text-cores">${r.cores}<span class="opacity-75 text-[0.68rem]">C</span></span>
      </div>
      ${lineupBtn}`;
  }

  hdr.innerHTML = `
    <div class="flex flex-wrap items-center gap-2.5 min-w-0">
      <button id="btn-back-squad" type="button" class="arcade-btn arcade-btn-sm">← Squad</button>
      ${renderRunnerPortrait(r, false)}
      <div class="min-w-0">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="font-display text-base font-bold tracking-wide">${r.name}</span>
          <span class="arcade-badge" style="color:color-mix(in srgb, ${cls.accent} var(--accent-mix), var(--foreground));border-color:color-mix(in srgb, ${cls.accent} 48%, var(--border));">${cls.name.toUpperCase()}</span>
          <span class="arcade-badge" style="color:${rcCol};border-color:color-mix(in srgb, ${rcCol} 45%, var(--border));">${RANGE_ICONS[rangeId] || ""}<span>${rc.short}</span></span>
          ${!isPreview ? `<span class="arcade-badge ${isActive ? "arcade-badge--success" : ""}">${isActive ? "ACTIVE" : "BENCH"}</span>` : ""}
        </div>
        <div class="text-xs font-mono text-[var(--muted-foreground)]">${r.role}</div>
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      ${rightControls}
    </div>`;

  document.getElementById("btn-back-squad").addEventListener("click", closeRunnerDetail);

  const recBtn = document.getElementById("btn-detail-recruit");
  if (recBtn && game.inspectPreviewSpec) {
    recBtn.addEventListener("click", () => {
      const spec = game.inspectPreviewSpec;
      const hired = spec.kind === "vet" ? hireUniqueVeteran(spec.id) : hireNeophyte(spec.id);
      if (hired) openOwnedRunner(hired.id, game.runnerTab);
    });
  }

  const linBtn = document.getElementById("btn-detail-lineup");
  if (linBtn && !isPreview) {
    linBtn.addEventListener("click", () => {
      if (isActive) {
        if (game.activeIds.length > 1) game.activeIds = game.activeIds.filter(id => id !== r.id);
      } else if (!r.crossBoardJob && game.activeIds.length < 5) {
        game.activeIds.push(r.id);
      }
      refreshAllUi();
    });
  }

  // Update Runner Subtab counts & active states
  const bTiles = BOARD_TILES[r.viewingBoard] || [];
  const unlockedCnt = bTiles.filter(t => r.unlockedNodes.has(t.id)).length;
  const nBadge = document.getElementById("rtab-nodes-count");
  if (nBadge) nBadge.textContent = `${unlockedCnt}/64`;
  const iBadge = document.getElementById("rtab-inv-count");
  if (iBadge) iBadge.textContent = game.inventory.length;

  document.querySelectorAll(".rtab-btn").forEach(btn => {
    const act = btn.dataset.rtab === game.runnerTab;
    btn.classList.toggle("is-active", act);
    btn.setAttribute("aria-selected", String(act));
  });
  for (const k of ["overview", "licenses", "gear"]) {
    document.getElementById(`rpanel-${k}`).classList.toggle("hidden", k !== game.runnerTab);
  }
}

function renderRunnerGearLayer() {
  if (game.mode !== "management" || game.mtab !== "squad" || game.squadView !== "runner" || game.runnerTab !== "gear") return;
  const sel = managedRunner();
  if (!sel) return;
  const isPreview = !!sel.isPreview;
  const modBenchUnlocked = hasModSplicerAccess();

  const capBadge = document.getElementById("inv-capacity-badge");
  if (capBadge) {
    capBadge.textContent = `${game.inventory.length} / 36`;
    capBadge.className = `arcade-badge tabular-nums ${game.inventory.length >= 32 ? "arcade-badge--warning" : ""}`;
  }

  const bulkWrap = document.getElementById("armory-bulk-controls");
  if (bulkWrap) bulkWrap.classList.toggle("hidden", isPreview);

  const salvBtn = document.getElementById("btn-salvage-junk");
  if (salvBtn) {
    salvBtn.disabled = isPreview || game.inventory.length === 0;
    salvBtn.textContent = game.inventory.length ? `Scrap All (${game.inventory.length})` : "Scrap Unused";
  }

  document.getElementById("scrap-economy-banner").innerHTML = isPreview
    ? `<span class="arcade-badge arcade-badge--warning">READ-ONLY PREVIEW · RECRUIT TO BENCH TO EQUIP OR MODIFY GEAR</span>`
    : `<span class="arcade-badge arcade-badge--nuyen">T1–3 SCRAP → SHARED ¥ NUYEN</span>
       <span class="arcade-badge arcade-badge--shards">T4+ SCRAP → PERSONAL SHARDS (${sel.name.toUpperCase()})</span>`;

  // 1. Equipped Loadout Panel
  const gearEl = document.getElementById("runner-gear-panel");
  gearEl.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
      <span class="side-head">${isPreview ? "STARTER LOADOUT" : "EQUIPPED LOADOUT"}</span>
      ${!isPreview && modBenchUnlocked
        ? `<span class="arcade-badge" style="color:var(--mod-accent);border-color:color-mix(in srgb, var(--mod-accent) 45%, var(--border));" title="Ripperdoc Mod Splicer active: ¥75 + 20S">⚡ SPLICER</span>`
        : ""}
    </div>

    <div class="space-y-2">
      ${["weapon", "rig", "armor"].map(slot => {
        const it = sel.equip[slot], lbl = slot === "rig" ? "ACCESSORY" : slot.toUpperCase();
        const isDeg = sel.degradedSlots.has(slot);
        if (!it) {
          return `<div class="p-2.5 rounded-lg bg-[var(--background)] border-2 border-dashed ${isDeg ? "border-[var(--error)]" : "border-[var(--border)]"} flex items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-2 text-[var(--muted-foreground)]">
              <span class="gear-slot-icon" aria-hidden="true">${SLOT_ICONS[slot]}</span>
              <span class="font-display font-bold tracking-wider">${lbl}: EMPTY</span>
            </div>
            ${isDeg ? `<span class="arcade-badge arcade-badge--error">⚠ DEGRADED SLOT</span>` : ""}
          </div>`;
        }
        const rarCol = rarityColorVar(it.rarityIdx);
        const upCost = itemUpgradeCost(it), canUp = !isPreview && sel.shards >= upCost;
        const sub = it.subtype ? EQUIP_SUBTYPES[it.subtype] : null;
        const canSplice = !isPreview && modBenchUnlocked && game.nuyen >= 75 && sel.shards >= 20;
        const needsRepair = !isPreview && isDeg && it.durability < 100;
        const repCost = Math.max(15, Math.round((100 - it.durability) * 1.2));
        const durCol = it.durability < 50 ? "var(--error)" : it.durability < 80 ? "var(--warning)" : "var(--success)";

        return `<div class="gear-slot-card ${isDeg ? "is-degraded" : ""}" style="--item-color:${rarCol}">
          <div class="flex items-start gap-2.5 min-w-0 flex-1">
            <span class="gear-slot-icon mt-0.5" aria-hidden="true">${SLOT_ICONS[slot]}</span>
            <div class="min-w-0 flex-1 space-y-1.5">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-display text-xs font-bold tracking-wide" style="color:${rarCol}">${it.name}</span>
                ${it.level > 1 ? `<span class="arcade-badge tabular-nums">+${it.level - 1}</span>` : ""}
                <span class="arcade-badge tabular-nums">T${it.waveTier}</span>
                ${sub ? `<span class="arcade-badge arcade-badge--nuyen">${sub.label}</span>` : ""}
              </div>

              ${renderItemStatChips(it)}
              ${it.mod ? `<div class="mod-chip" title="${it.mod.desc}">⚡ ${it.mod.label}</div>` : ""}

              ${isDeg ? `
                <div class="pt-1 space-y-1">
                  <div class="flex items-center justify-between text-[0.68rem] font-mono">
                    <span class="font-bold text-error">⚠ DEGRADED SLOT</span>
                    <span class="tabular-nums font-bold" style="color:${durCol}">DURABILITY ${it.durability}%</span>
                  </div>
                  <div class="arcade-meter" style="height:6px;">
                    <div class="arcade-meter-fill" style="width:${it.durability}%;--meter-color:${durCol};"></div>
                  </div>
                </div>` : ""}
            </div>
          </div>

          ${!isPreview ? `
            <div class="shrink-0 flex flex-col gap-1.5">
              <button type="button" data-upgrade="${slot}" ${canUp ? "" : "disabled"} class="arcade-btn arcade-btn-sm ${canUp ? "arcade-btn-primary" : ""}">
                +1 (${upCost}S)
              </button>
              ${needsRepair ? `
                <button type="button" data-repair="${slot}" ${game.nuyen >= repCost ? "" : "disabled"} class="arcade-btn arcade-btn-sm arcade-btn-warning">
                  Repair ¥${repCost}
                </button>` : ""}
              ${modBenchUnlocked ? `
                <button type="button" data-splice="${slot}" ${canSplice ? "" : "disabled"} class="arcade-btn arcade-btn-sm" style="${canSplice ? "color:var(--mod-accent);border-color:color-mix(in srgb, var(--mod-accent) 55%, var(--border));" : ""}">
                  ${it.mod ? "Re-Mod" : "+Mod"}
                </button>` : ""}
            </div>` : ""}
        </div>`;
      }).join("")}
    </div>`;

  if (!isPreview) {
    gearEl.querySelectorAll("[data-upgrade]").forEach(btn => btn.addEventListener("click", () => {
      const it = sel.equip[btn.dataset.upgrade]; if (!it) return;
      const cost = itemUpgradeCost(it); if (sel.shards < cost) return;
      sel.shards -= cost; it.level++;
      for (const k of Object.keys(it.stats)) if (it.stats[k] > 0) it.stats[k] = Math.max(it.stats[k] + 1, Math.round(it.stats[k] * 1.18));
      refreshAllUi();
    }));
    gearEl.querySelectorAll("[data-repair]").forEach(btn => btn.addEventListener("click", () => {
      const it = sel.equip[btn.dataset.repair]; if (!it) return;
      const repCost = Math.max(15, Math.round((100 - it.durability) * 1.2));
      if (game.nuyen < repCost) return;
      game.nuyen -= repCost; it.durability = 100;
      showToast(`REPAIRED ${it.name.toUpperCase()} TO 100%!`, "var(--success)"); refreshAllUi();
    }));
    gearEl.querySelectorAll("[data-splice]").forEach(btn => btn.addEventListener("click", () => {
      const it = sel.equip[btn.dataset.splice]; if (!it || !hasModSplicerAccess()) return;
      if (game.nuyen < 75 || sel.shards < 20) return;
      game.nuyen -= 75; sel.shards -= 20;
      const choices = ITEM_MODS.filter(m => !it.mod || m.key !== it.mod.key);
      it.mod = choices[Math.floor(Math.random() * choices.length)];
      showToast(`RIPPERDOC MOD SPLICED: ${it.mod.label.toUpperCase()}!`, "var(--mod-accent)"); refreshAllUi();
    }));
  }

  // 2. Slot Filter Tabs + Armory Vault
  const counts = {
    all: game.inventory.length,
    weapon: game.inventory.filter(i => i.slot === "weapon").length,
    rig: game.inventory.filter(i => i.slot === "rig").length,
    armor: game.inventory.filter(i => i.slot === "armor").length,
  };
  document.querySelectorAll(".slotfilter-btn").forEach(btn => {
    const f = btn.dataset.slotfilter;
    const act = f === game.slotFilter;
    btn.classList.toggle("is-active", act);
    btn.setAttribute("aria-pressed", String(act));
    const cEl = btn.querySelector("[data-slotcount]");
    if (cEl) cEl.textContent = counts[f] ?? 0;
  });

  const filtered = game.inventory.filter(it => game.slotFilter === "all" || it.slot === game.slotFilter);
  const invEl = document.getElementById("inventory-grid");
  invEl.innerHTML = filtered.length ? filtered.map(it => {
    const rar = RARITIES[it.rarityIdx], rarCol = rarityColorVar(it.rarityIdx);
    const sub = it.subtype ? EQUIP_SUBTYPES[it.subtype] : null;
    const licensed = canRunnerEquip(sel, it);
    const delta = itemPowerScore(it) - itemPowerScore(sel.equip[it.slot]);
    const deltaPill = delta > 0
      ? `<span class="pwr-delta pwr-delta--up">▲ +${delta}</span>`
      : delta < 0
        ? `<span class="pwr-delta pwr-delta--down">▼ ${delta}</span>`
        : `<span class="pwr-delta pwr-delta--even">= 0</span>`;
    const scrap = itemScrapReward(it);
    const isShardScrap = scrap.currency === "shards";
    const scrapLbl = isShardScrap ? `Scrap +${scrap.amount}S` : `Scrap +¥${scrap.amount}`;
    const slotLabel = it.slot === "rig" ? "ACCESSORY" : it.slot.toUpperCase();
    const canEqNow = !isPreview && licensed;

    return `<article class="gear-card ${licensed ? "" : "is-locked"}" style="--item-color:${rarCol}">
      <div class="space-y-2">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="gear-slot-icon" aria-hidden="true">${SLOT_ICONS[it.slot]}</span>
            <div class="min-w-0">
              <div class="font-display text-sm font-bold leading-tight truncate" style="color:${rarCol}">${it.name}${it.level > 1 ? ` +${it.level - 1}` : ""}</div>
              <div class="font-mono text-[0.68rem] text-[var(--muted-foreground)] mt-0.5">${rar.name.toUpperCase()} ${slotLabel} · <strong>TIER ${it.waveTier}</strong></div>
            </div>
          </div>
          ${deltaPill}
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          ${sub ? `<span class="arcade-badge ${licensed ? "arcade-badge--success" : "arcade-badge--error"}">${licensed ? `✓ ${sub.label}` : `🔒 Needs ${sub.label}`}</span>` : ""}
          ${it.rangeClass ? `<span class="arcade-badge" style="color:${rangeColorVar(it.rangeClass)};border-color:color-mix(in srgb, ${rangeColorVar(it.rangeClass)} 40%, var(--border));">${RANGE_ICONS[it.rangeClass] || ""}<span>${RANGE_CLASSES[it.rangeClass].short}</span></span>` : ""}
        </div>

        ${renderItemStatChips(it)}
        ${it.mod ? `<div class="mod-chip" title="${it.mod.desc}">⚡ ${it.mod.label}</div>` : ""}
      </div>

      <div class="flex items-center gap-1.5 pt-2 border-t border-[var(--border)]">
        <button type="button" data-equip="${it.id}" ${canEqNow ? "" : "disabled"} class="arcade-btn arcade-btn-sm flex-1 ${canEqNow && delta > 0 ? "arcade-btn-primary" : ""}">
          ${isPreview ? "Recruit to Equip" : licensed ? `Equip` : `License Required`}
        </button>
        ${!isPreview ? `<button type="button" data-salvage="${it.id}" class="arcade-btn arcade-btn-sm tabular-nums ${isShardScrap ? "text-shards" : "text-nuyen"}">${scrapLbl}</button>` : ""}
      </div>
    </article>`;
  }).join("") : `
    <div class="col-span-full arcade-card p-6 text-center space-y-2">
      <div class="font-display text-sm font-bold tracking-wider">
        ${game.inventory.length ? `NO ${({ weapon: "WEAPONS", rig: "ACCESSORIES", armor: "ARMOR" }[game.slotFilter] || "ITEMS")} IN ARMORY` : "ARMORY VAULT EMPTY"}
      </div>
      ${game.inventory.length ? `<button type="button" id="btn-inv-show-all" class="arcade-btn arcade-btn-sm mt-1">Show All (${game.inventory.length})</button>` : ""}
    </div>`;

  const showAllBtn = document.getElementById("btn-inv-show-all");
  if (showAllBtn) showAllBtn.addEventListener("click", () => { game.slotFilter = "all"; renderRunnerGearLayer(); });

  if (!isPreview) {
    invEl.querySelectorAll("[data-equip]").forEach(btn => btn.addEventListener("click", () => {
      const idx = game.inventory.findIndex(i => i.id === Number(btn.dataset.equip)); if (idx < 0) return;
      const item = game.inventory[idx];
      if (!canRunnerEquip(sel, item)) return;
      game.inventory.splice(idx, 1);
      const prev = sel.equip[item.slot]; sel.equip[item.slot] = item; if (prev) game.inventory.unshift(prev);
      refreshAllUi();
    }));
    invEl.querySelectorAll("[data-salvage]").forEach(btn => btn.addEventListener("click", () => {
      const idx = game.inventory.findIndex(i => i.id === Number(btn.dataset.salvage)); if (idx < 0) return;
      const it = game.inventory.splice(idx, 1)[0], rw = scrapItemToEconomy(it, sel);
      showToast(`SCRAPPED T${it.waveTier} ${it.name} → ${rw.currency === "shards" ? `+${rw.amount} SHARDS TO ${sel.name.toUpperCase()}` : `+¥${rw.amount}`}`, rw.currency === "shards" ? "var(--shards)" : "var(--nuyen)");
      refreshAllUi();
    }));
  }
}

function renderInventoryTab() { renderRunnerGearLayer(); }

function renderSquadScreen() {
  if (game.mode !== "management" || game.mtab !== "squad") return;
  const inRunner = game.squadView === "runner";
  document.getElementById("squad-overview-layer").classList.toggle("hidden", inRunner);
  document.getElementById("runner-manage-layer").classList.toggle("hidden", !inRunner);

  if (!inRunner) {
    renderSquadOverviewLayer();
    return;
  }

  const r = managedRunner();
  if (!r) { closeRunnerDetail(); return; }
  renderRunnerDetailHeader(r);
  if (game.runnerTab === "overview") renderRunnerOverviewLayer();
  else if (game.runnerTab === "licenses") renderNodeInspector();
  else if (game.runnerTab === "gear") renderRunnerGearLayer();
}
