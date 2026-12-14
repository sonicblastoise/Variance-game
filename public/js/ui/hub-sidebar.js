// js/ui/hub-sidebar.js - UI renderers: hub sidebar + training tab
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

const FACILITY_ICONS = {
  tavern: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 11h1a3 3 0 0 1 0 6h-1"/><path d="M5 8h12v9a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V8z"/><path d="M8 3v2m4-2v2m4-2v2"/></svg>`,
  noodle: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16a8 8 0 0 1-16 0z"/><path d="M8 19h8"/><path d="M9 4l2 8M15 4l-1 8"/></svg>`,
  billboard: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="11" rx="2"/><path d="M8 20h8M12 15v5M7 9h4m3 0h3"/></svg>`,
  ripperdoc: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>`,
  gym: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/></svg>`,
  armory: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>`,
  cafe: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 20h10M12 16v4"/><path d="M8 9l2 2-2 2m4 0h4"/></svg>`,
  dojo: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z"/></svg>`,
  server: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><circle cx="7" cy="7" r="1" fill="currentColor"/><circle cx="7" cy="17" r="1" fill="currentColor"/></svg>`,
};

function renderLevelPips(level, max = 5) {
  return `<span class="lvl-pips" aria-label="Level ${level} of ${max}">${Array.from({ length: max }, (_, i) =>
    `<span class="lvl-pip ${i < level ? "is-filled" : ""}"></span>`
  ).join("")}</span>`;
}

function boardBadge(bd) {
  return `<span class="arcade-badge shrink-0" style="color:color-mix(in srgb, ${bd.color} 78%, var(--foreground));border-color:color-mix(in srgb, ${bd.color} 45%, var(--border));">${bd.short}</span>`;
}

function renderHubSidebar() {
  if (game.mode !== "management" || game.mtab !== "district") return;
  const hubStats = computeHubStats(false);

  if (game.hubSideTab === "build") {
    const el = document.getElementById("hub-side-build");
    const { x, y } = game.selectedPlot, cell = game.hubGrid[y][x];
    if (cell) {
      const def = FACILITIES[cell.type], mc = cell.megacorp ? MEGACORP_BY_ID[cell.megacorp] : null;
      const col = mc ? mc.color : def.color;
      const aMult = def.isScenery ? 1 : facilityAppealMult(x, y);
      const up = facilityUpgradeCosts(cell), sqShards = totalSquadShards();
      const upFx = FIXERS[up.fixerId] || FIXERS[def.fixer];
      const isMax = cell.level >= 5;
      const hasNuyen = game.nuyen >= up.nuyen;
      const hasShards = sqShards >= up.shards;
      const hasRep = (game.fixerRep[up.fixerId] || 0) >= up.rep;
      const canUp = !isMax && hasNuyen && hasShards && hasRep;
      const canDemo = !(cell.isHomeBase || mc);
      const activeLinks = hubStats.comboLinks.filter(l => (l.x1 === x && l.y1 === y) || (l.x2 === x && l.y2 === y));
      const nextVet = mc ? null : UNIQUE_VETERANS.find(v => v.reqBuilding === cell.type && cell.level < v.reqLevel && !game.recruitedVeterans.has(v.id));
      const pill = (ok, text, title = "") => `<span class="req-pill ${ok ? "req-pill--met" : "req-pill--miss"}"${title ? ` title="${title}"` : ""}>${text}</span>`;

      el.innerHTML = `
        <article class="venue-card space-y-2.5" style="--venue-color:${col}">
          <div class="flex items-center gap-2.5">
            <span class="venue-icon" aria-hidden="true">${FACILITY_ICONS[cell.type] || ""}</span>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <span class="font-display text-base font-bold tracking-wide leading-tight venue-title truncate" title="${mc ? mc.desc : def.desc}">${mc ? mc.name : def.name}</span>
                ${cell.isHomeBase ? `<span class="arcade-badge arcade-badge--nuyen shrink-0">★ HQ</span>` : ""}
              </div>
              <div class="flex items-center gap-2 mt-0.5">
                <span class="font-mono text-[0.7rem] font-bold tabular-nums">Lv.${cell.level}</span>
                ${renderLevelPips(cell.level)}
                ${isMax ? `<span class="font-mono text-[0.68rem] font-bold text-success">MAX</span>` : ""}
              </div>
            </div>
          </div>

          <div class="venue-bonus">
            <span>${def.bonusText(cell.level, aMult)}</span>
            ${aMult > 1.01 ? `<span class="arcade-badge arcade-badge--shards">+${Math.round((aMult - 1) * 100)}% HOLO</span>` : ""}
          </div>

          ${activeLinks.length ? `<div class="venue-note text-nuyen">★ ${[...new Set(activeLinks.map(l => l.name))].join(", ")}</div>` : ""}
          ${nextVet ? `<div class="venue-note text-[var(--muted-foreground)]">Lv.${nextVet.reqLevel} → attracts <strong class="text-[var(--foreground)]">${nextVet.name}</strong></div>` : ""}

          ${(!isMax || canDemo) ? `
            <div class="upgrade-row">
              ${!isMax ? `<div class="flex flex-wrap items-center gap-1">
                ${pill(hasNuyen, `¥${up.nuyen}`)}
                ${pill(hasShards, `${up.shards}S`, `Pooled from roster: ${sqShards}S available`)}
                ${pill(hasRep, `<span class="w-2 h-2 rounded-full shrink-0" style="background:${upFx.color};"></span>${up.rep} ${upFx.short}`, `${upFx.name} reputation`)}
              </div>` : ""}
              <div class="upgrade-row-actions">
                ${!isMax ? `<button id="btn-hub-up" type="button" ${canUp ? "" : "disabled"} class="arcade-btn arcade-btn-sm ${canUp ? "arcade-btn-primary" : ""}">Upgrade → Lv.${cell.level + 1}</button>` : ""}
                ${canDemo ? `<button id="btn-hub-demo" type="button" class="arcade-btn arcade-btn-sm arcade-btn-danger" title="Demolish (refund ¥${Math.round(def.cost * 0.5)})">Demolish</button>` : ""}
              </div>
            </div>` : ""}
        </article>`;
      const upBtn = document.getElementById("btn-hub-up"); if (upBtn) upBtn.addEventListener("click", () => upgradeFacility(x, y));
      const dmBtn = document.getElementById("btn-hub-demo"); if (dmBtn) dmBtn.addEventListener("click", () => demolishFacility(x, y));
    } else {
      const allFacs = Object.values(FACILITIES);
      const unlockedFacs = allFacs.filter(def => isFacilityUnlockedToBuild(def.id));
      const lockedFacs = allFacs.filter(def => !isFacilityUnlockedToBuild(def.id));

      const renderFacRow = def => {
        const canAfford = game.nuyen >= def.cost;
        return `<div class="facility-build-card" style="--venue-color:${def.color}" title="${def.desc}">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <span class="venue-icon venue-icon--sm" aria-hidden="true">${FACILITY_ICONS[def.id] || ""}</span>
            <div class="min-w-0 flex-1">
              <div class="font-display text-xs font-bold tracking-wide venue-title">${def.name}</div>
              <div class="text-[0.72rem] text-[var(--muted-foreground)] leading-snug">${def.bonusText(1, 1)}</div>
            </div>
          </div>
          <button type="button" data-buildfac="${def.id}" ${canAfford ? "" : "disabled"} class="arcade-btn arcade-btn-sm shrink-0 tabular-nums ${canAfford ? "arcade-btn-primary" : ""}">¥${def.cost}</button>
        </div>`;
      };

      const renderLockedRow = def => {
        const fx = FIXERS[def.fixer], curRep = game.fixerRep[def.fixer] || 0;
        return `<div class="locked-row" style="--venue-color:${def.color}" title="${def.desc}">
          <span class="locked-row-icon" aria-hidden="true">${FACILITY_ICONS[def.id] || ""}</span>
          <span class="locked-row-name">${def.name}</span>
          <span class="rep-need tabular-nums" style="--fx:${fx.color};" title="${fx.name} reputation">${curRep}/${def.unlockRep} ${fx.short}</span>
        </div>`;
      };

      el.innerHTML = `
        <div class="side-head">BUILD</div>
        <div class="space-y-1.5">${unlockedFacs.map(renderFacRow).join("")}</div>
        ${lockedFacs.length ? `
          <div class="side-head side-head--muted pt-1">LOCKED · NEEDS FIXER REP</div>
          <div class="locked-list">${lockedFacs.map(renderLockedRow).join("")}</div>` : ""}`;
      el.querySelectorAll("[data-buildfac]").forEach(btn => btn.addEventListener("click", () => buildFacility(x, y, btn.dataset.buildfac)));
    }
  }

  if (game.hubSideTab === "recruits") {
    const el = document.getElementById("hub-side-recruits"), tavernLvl = maxBuildingLevel("tavern");
    const vets = availableUniqueVeterans(), noodleBoost = game.homeBase && game.homeBase.bonus && game.homeBase.bonus.recruitBoost;

    const vetHtml = vets.map(v => {
      const canHire = game.nuyen >= v.costNuyen, bd = CLASS_BOARDS[v.primaryBoard];
      return `<article class="recruit-card space-y-1.5" style="--runner-accent:${v.accent}">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="font-display text-sm font-bold tracking-wide truncate" style="color:color-mix(in srgb, ${v.accent} 78%, var(--foreground))">★ ${v.name}</span>
            ${boardBadge(bd)}
          </div>
          <button type="button" data-hirevet="${v.id}" ${canHire ? "" : "disabled"} class="arcade-btn arcade-btn-sm shrink-0 tabular-nums ${canHire ? "arcade-btn-primary" : ""}">¥${v.costNuyen}</button>
        </div>
        <div class="text-xs text-[var(--muted-foreground)] leading-snug">${v.role} · ${v.preUnlocked.length} licenses · ${v.startShards}S · ${v.starterGear.name}</div>
        <div class="text-xs font-mono leading-snug"><span class="text-nuyen font-bold">★ ${v.traitName}</span> — ${v.traitDesc}</div>
      </article>`;
    }).join("");

    let tavernHtml = "";
    if (tavernLvl <= 0) {
      tavernHtml = `<div class="side-empty">Build a <strong>Neon Tavern</strong> to hire neophytes.</div>`;
    } else {
      if (!game.tavernPool.length) rollTavernNeophytes();
      tavernHtml = `
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5">
            <span class="side-head text-warning">TAVERN</span>
            <span class="arcade-badge tabular-nums">Lv.${tavernLvl}</span>
            ${noodleBoost ? `<span class="arcade-badge arcade-badge--nuyen" title="Noodle Shop home base: boosted neophyte stats">★ BOOST</span>` : ""}
          </div>
          <button id="btn-reroll-tavern" type="button" ${game.nuyen >= 25 ? "" : "disabled"} class="arcade-btn arcade-btn-sm tabular-nums" title="Reroll applicants">Refresh ¥25</button>
        </div>
        <div class="space-y-1.5">
          ${game.tavernPool.map(c => {
            const canHire = game.nuyen >= c.costNuyen, bd = CLASS_BOARDS[c.kit.primaryBoard];
            return `<div class="recruit-card flex items-center justify-between gap-2.5" style="--runner-accent:${c.kit.accent}">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="font-display text-sm font-bold tracking-wide" style="color:color-mix(in srgb, ${c.kit.accent} 78%, var(--foreground))">${c.name}</span>
                  ${boardBadge(bd)}
                </div>
                <div class="text-xs text-[var(--muted-foreground)]">${c.kit.role} · <span class="font-mono text-[var(--foreground)]">${EQUIP_SUBTYPES[c.kit.subtype].label}</span></div>
              </div>
              <button type="button" data-hireneo="${c.uid}" ${canHire ? "" : "disabled"} class="arcade-btn arcade-btn-sm shrink-0 tabular-nums ${canHire ? "arcade-btn-primary" : ""}">¥${c.costNuyen}</button>
            </div>`;
          }).join("")}
        </div>`;
    }

    el.innerHTML = `
      ${vets.length ? `<div class="space-y-1.5"><div class="side-head text-cores">VETERANS</div>${vetHtml}</div>` : ""}
      <div class="space-y-1.5 ${vets.length ? "pt-2 border-t border-[var(--border)]" : ""}">${tavernHtml}</div>
      ${vets.length ? "" : `<div class="side-hint">Specialty venues at Lv.3 attract veterans.</div>`}`;
    el.querySelectorAll("[data-hirevet]").forEach(b => b.addEventListener("click", () => hireUniqueVeteran(b.dataset.hirevet)));
    el.querySelectorAll("[data-hireneo]").forEach(b => b.addEventListener("click", () => hireNeophyte(b.dataset.hireneo)));
    const rr = document.getElementById("btn-reroll-tavern");
    if (rr) rr.addEventListener("click", () => { if (game.nuyen < 25) return; game.nuyen -= 25; rollTavernNeophytes(); renderHubSidebar(); refreshHeader(); });
  }

  if (game.hubSideTab === "ledger") {
    const el = document.getElementById("hub-side-ledger");
    const discSyns = HIDDEN_SYNERGIES.filter(s => game.discoveredSynergies.has(s.id));
    const discCorps = HIDDEN_MEGACORPS.filter(m => game.evolvedMegacorps.has(m.id));
    const ledgerCard = (color, icon, name, body) => `
      <div class="ledger-card space-y-0.5" style="--ledger-color:${color}">
        <div class="font-display text-xs font-bold tracking-wide" style="color:color-mix(in srgb, ${color} 78%, var(--foreground))">${icon} ${name}</div>
        <div class="text-xs text-[var(--muted-foreground)] leading-snug">${body}</div>
      </div>`;
    el.innerHTML = (!discSyns.length && !discCorps.length)
      ? `<div class="side-empty">Nothing discovered yet — experiment with where you place venues.</div>`
      : `
        ${discSyns.length ? `<div class="space-y-1.5">
          <div class="side-head text-nuyen">SYNERGIES <span class="font-mono opacity-75">${discSyns.length}</span></div>
          ${discSyns.map(s => ledgerCard(s.color, "★", s.name, s.desc)).join("")}
        </div>` : ""}
        ${discCorps.length ? `<div class="space-y-1.5 ${discSyns.length ? "pt-2 border-t border-[var(--border)]" : ""}">
          <div class="side-head text-cores">MEGACORPS <span class="font-mono opacity-75">${discCorps.length}</span></div>
          ${discCorps.map(m => ledgerCard(m.color, "◈", m.name, m.unlocksText)).join("")}
        </div>` : ""}`;
  }
}

function shortDrillEffect(desc) {
  return String(desc || "").replace(/^[^:]+:\s*/, "");
}

function renderTrainingTab() {
  if (game.mode !== "management" || game.mtab !== "training") return;
  const bm = computeTotalMods(), el = document.getElementById("training-content");
  const drillMult = 1 + bm.trainBonus;
  const baseDrills = game.homeBase ? game.homeBase.basicDrills : HOME_BASES[0].basicDrills;
  const hasDojo = maxBuildingLevel("dojo") > 0;
  const allDrills = hasDojo ? [...baseDrills, ...VR_DOJO_DRILLS] : baseDrills;
  const isGymHome = game.homeBase && game.homeBase.bonus && game.homeBase.bonus.freeDailyTrain;
  const hbName = game.homeBase ? game.homeBase.name : "Home Base";
  const hbColor = game.homeBase ? game.homeBase.color : "#ffbe2e";
  const activeSet = new Set(game.activeIds);

  el.innerHTML = `
    <div class="arcade-card p-3.5 flex flex-wrap items-center justify-between gap-3">
      <div class="space-y-1 min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-display text-sm font-bold tracking-wider text-[var(--primary)]">TRAINING &amp; SKILL MASTERY</span>
          <span class="arcade-badge" style="color:color-mix(in srgb, ${hbColor} var(--accent-mix), var(--foreground));border-color:color-mix(in srgb, ${hbColor} 48%, var(--border));">${hbName}</span>
          ${hasDojo ? `<span class="arcade-badge" style="color:var(--skill);border-color:color-mix(in srgb, var(--skill) 48%, var(--border));">+ VR DOJO</span>` : ""}
        </div>
        <p class="text-xs text-[var(--muted-foreground)] leading-snug">
          Active drills spend Runner <strong>Energy</strong> (refills on New Day) and shared <strong>¥ Nuyen</strong>. Upgrading Signature Skill Ranks spends each Runner's <strong>Personal Shards</strong>.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2 shrink-0">
        <span class="arcade-badge arcade-badge--success tabular-nums">DRILL POTENCY ${Math.round(drillMult * 100)}%</span>
        ${isGymHome ? `<span class="arcade-badge arcade-badge--warning">★ 1 FREE DRILL / DAY</span>` : ""}
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
      ${game.roster.map(r => {
        const st = computeRunnerStats(r, bm);
        const rangeId = runnerWeaponRange(r);
        const rc = RANGE_CLASSES[rangeId];
        const rcCol = typeof rangeColorVar === "function" ? rangeColorVar(rangeId) : rc.color;
        const rcIcon = (typeof RANGE_ICONS !== "undefined" && RANGE_ICONS[rangeId]) ? RANGE_ICONS[rangeId] : "";
        const upCost = 35 * r.skillRank;
        const inSurg = !!r.crossBoardJob;
        const canUp = !inSurg && r.shards >= upCost;
        const enPct = Math.max(0, Math.min(100, Math.round((r.energy / Math.max(1, r.maxEnergy)) * 100)));
        const enCol = enPct < 20 ? "var(--error)" : enPct < 45 ? "var(--warning)" : "var(--success)";
        const hasFreeToday = !inSurg && isGymHome && r.freeTrainUsedDay < game.day;
        const isActive = activeSet.has(r.id);
        const curStance = SKILL_STANCES.find(s => s.id === r.stance) || SKILL_STANCES[0];

        return `
          <article class="training-card space-y-3" style="--runner-accent:${r.accent}">
            <!-- Runner Header -->
            <div class="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <div class="flex items-center gap-2 min-w-0 flex-wrap">
                <span class="w-3 h-3 rounded-full shrink-0" style="background:${r.accent}"></span>
                <span class="font-display text-base font-bold tracking-wide truncate">${r.name}</span>
                <span class="arcade-badge" style="color:${rcCol};border-color:color-mix(in srgb, ${rcCol} 45%, var(--border));background:color-mix(in srgb, ${rcCol} 12%, var(--content));">
                  ${rcIcon}<span>${rc.short}</span>
                </span>
                <span class="arcade-badge ${isActive ? "arcade-badge--success" : ""}">${isActive ? "ACTIVE" : "BENCH"}</span>
                ${hasFreeToday ? `<span class="arcade-badge arcade-badge--warning">★ FREE DAILY</span>` : ""}
              </div>
              <div class="flex items-center gap-1.5 shrink-0 font-mono text-xs tabular-nums">
                <span class="arcade-badge arcade-badge--shards">${r.shards}S</span>
                ${r.cores > 0 ? `<span class="arcade-badge arcade-badge--cores">${r.cores}C</span>` : ""}
              </div>
            </div>

            ${inSurg ? `
              <div class="arcade-well p-3 space-y-1 text-xs" style="border-color:color-mix(in srgb, var(--cores) 55%, var(--border));">
                <div class="font-display font-bold tracking-wider text-cores">CROSS-BOARD NEURAL SURGERY IN PROGRESS</div>
                <p class="text-[var(--muted-foreground)] leading-relaxed">
                  <strong>${r.crossBoardJob.daysLeft} Day${r.crossBoardJob.daysLeft === 1 ? "" : "s"} remaining</strong> — unavailable for drills or skill training while recovering. Complete Fixer Gigs to advance Days.
                </p>
              </div>` : `
            <!-- Energy Gauge & Live Stat Strip -->
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2 text-xs">
                <span class="font-display font-bold tracking-wider text-[var(--muted-foreground)]">DAILY ENERGY <span class="font-mono font-normal opacity-75">• Refills Next Day</span></span>
                <span class="font-mono font-bold tabular-nums" style="color:${enCol}">${Math.round(r.energy)} / ${r.maxEnergy}</span>
              </div>
              <div class="arcade-meter">
                <div class="arcade-meter-fill" style="width:${enPct}%;--meter-color:${enCol};"></div>
              </div>
              <div class="stat-chip-row pt-0.5">
                <span class="stat-chip"><span class="stat-chip-k">DMG</span><span class="stat-chip-v">${st.dmg}</span></span>
                <span class="stat-chip"><span class="stat-chip-k">HP</span><span class="stat-chip-v">${Math.round(r.hp)}/${st.maxHp}</span></span>
                <span class="stat-chip"><span class="stat-chip-k">ARM</span><span class="stat-chip-v">${st.armor}</span></span>
                <span class="stat-chip"><span class="stat-chip-k">CRIT</span><span class="stat-chip-v">${Math.round(st.critChance * 100)}%</span></span>
                <span class="stat-chip"><span class="stat-chip-k">SPD</span><span class="stat-chip-v">${st.atkSpd.toFixed(2)}/s</span></span>
              </div>
            </div>

            <!-- Active Training Drills -->
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="font-display text-[0.68rem] font-bold tracking-wider text-[var(--muted-foreground)]">TRAINING DRILLS</span>
                <span class="font-mono text-[0.68rem] text-[var(--muted-foreground)]">${hasFreeToday ? "Synth-Gym Free Drill Ready!" : "Click to train permanently"}</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${allDrills.map(d => {
                  const hasEn = r.energy >= d.energyCost;
                  const hasNy = game.nuyen >= d.nuyenCost;
                  const ok = hasFreeToday || (hasEn && hasNy);
                  const costHtml = hasFreeToday
                    ? `<span class="arcade-badge arcade-badge--warning">★ FREE DAILY</span>`
                    : `<span class="font-mono text-[0.68rem] font-bold tabular-nums whitespace-nowrap ${ok ? "text-[var(--foreground)]" : "text-error"}">${d.energyCost} EN • ¥${d.nuyenCost}</span>`;
                  return `<button type="button" data-drill="${r.id}:${d.id}" ${ok ? "" : "disabled"} class="drill-btn" style="--drill-color:${d.color}" title="${d.desc}">
                    <span class="drill-title leading-tight">${d.name}</span>
                    <div class="text-[0.72rem] text-[var(--muted-foreground)] leading-snug">${shortDrillEffect(d.desc)}</div>
                    <div class="pt-1 mt-0.5 border-t border-[var(--border)] flex items-center justify-between w-full">
                      ${costHtml}
                      <span class="font-display text-[0.65rem] font-bold tracking-wider opacity-75">${ok ? "TRAIN →" : "LOCKED"}</span>
                    </div>
                  </button>`;
                }).join("")}
              </div>
            </div>

            <!-- Signature Skill & Combat Stance -->
            <div class="arcade-well p-3 space-y-2.5">
              <div class="flex items-start justify-between gap-2.5">
                <div class="flex items-start gap-2.5 min-w-0">
                  <span class="sig-icon mt-0.5" aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z"/></svg>
                  </span>
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="font-display text-sm font-bold tracking-wide">${r.signature}</span>
                      <span class="arcade-badge tabular-nums">RANK ${r.skillRank}</span>
                    </div>
                    <div class="text-xs text-[var(--muted-foreground)] leading-snug mt-0.5">${r.sigDesc}</div>
                  </div>
                </div>
                <button type="button" data-upskill="${r.id}" ${canUp ? "" : "disabled"} class="arcade-btn arcade-btn-sm shrink-0 tabular-nums ${canUp ? "arcade-btn-primary" : ""}">
                  Rank+ (${upCost}S)
                </button>
              </div>

              <div class="space-y-1.5 pt-1 border-t border-[var(--border)]">
                <div class="font-display text-[0.66rem] font-bold tracking-wider text-[var(--muted-foreground)]">COMBAT STANCE</div>
                <div class="stance-strip" role="group" aria-label="${r.name} combat stance">
                  ${SKILL_STANCES.map(s => {
                    const act = r.stance === s.id;
                    return `<button type="button" data-stance="${r.id}:${s.id}" aria-pressed="${act}" class="stance-btn ${act ? "is-active" : ""}" style="--stance-color:${s.color}" title="${s.desc}">${s.name}</button>`;
                  }).join("")}
                </div>
                <div class="stance-effect-bar" style="--stance-color:${curStance.color}">
                  <span class="font-bold shrink-0" style="color:color-mix(in srgb, ${curStance.color} var(--accent-mix), var(--foreground))">▸ ${curStance.name.toUpperCase()}:</span>
                  <span>${curStance.desc}</span>
                </div>
              </div>
            </div>`}
          </article>`;
      }).join("")}
    </div>`;

  el.querySelectorAll("[data-drill]").forEach(btn => btn.addEventListener("click", () => {
    const [rid, did] = btn.dataset.drill.split(":");
    const r = game.roster.find(x => x.id === rid), d = allDrills.find(x => x.id === did);
    if (!r || !d || r.crossBoardJob) return;
    const free = isGymHome && r.freeTrainUsedDay < game.day;
    if (free) r.freeTrainUsedDay = game.day;
    else { if (r.energy < d.energyCost || game.nuyen < d.nuyenCost) return; r.energy -= d.energyCost; game.nuyen -= d.nuyenCost; }
    const gained = d.apply(r, drillMult);
    showToast(`${r.name.toUpperCase()} TRAINED (${free ? "FREE DAILY" : d.name}): ${gained}`, d.color);
    refreshAllUi();
  }));
  el.querySelectorAll("[data-upskill]").forEach(btn => btn.addEventListener("click", () => {
    const r = game.roster.find(x => x.id === btn.dataset.upskill); if (!r || r.crossBoardJob) return;
    const cost = 35 * r.skillRank; if (r.shards < cost) return;
    r.shards -= cost; r.skillRank++;
    showToast(`${r.name.toUpperCase()}: ${r.signature} → RANK ${r.skillRank}!`, r.accent); refreshAllUi();
  }));
  el.querySelectorAll("[data-stance]").forEach(btn => btn.addEventListener("click", () => {
    const [rid, sid] = btn.dataset.stance.split(":");
    const r = game.roster.find(x => x.id === rid);
    if (r) { r.stance = sid; renderTrainingTab(); }
  }));
}
