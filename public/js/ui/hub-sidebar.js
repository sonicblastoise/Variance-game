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

function renderHubSidebar() {
  if (game.mode !== "management" || game.mtab !== "district") return;
  const hubStats = computeHubStats(false);

  if (game.hubSideTab === "build") {
    const el = document.getElementById("hub-side-build");
    const { x, y } = game.selectedPlot, cell = game.hubGrid[y][x];
    if (cell) {
      const def = FACILITIES[cell.type], mc = cell.megacorp ? MEGACORP_BY_ID[cell.megacorp] : null;
      const col = mc ? mc.color : def.color;
      const fx = FIXERS[def.fixer], aMult = def.isScenery ? 1 : facilityAppealMult(x, y);
      const up = facilityUpgradeCosts(cell), sqShards = totalSquadShards();
      const hasNuyen = game.nuyen >= up.nuyen;
      const hasShards = sqShards >= up.shards;
      const hasRep = (game.fixerRep[up.fixerId] || 0) >= up.rep;
      const canUp = cell.level < 5 && hasNuyen && hasShards && hasRep;
      const activeLinks = hubStats.comboLinks.filter(l => (l.x1 === x && l.y1 === y) || (l.x2 === x && l.y2 === y));

      el.innerHTML = `
        <article class="venue-card space-y-3" style="--venue-color:${col}">
          <div class="flex items-start justify-between gap-2.5">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="venue-icon" aria-hidden="true">${FACILITY_ICONS[cell.type] || ""}</span>
              <div class="min-w-0">
                <div class="font-display text-base font-bold tracking-wide leading-tight venue-title">${mc ? mc.name : def.name}</div>
                <div class="flex items-center gap-2 mt-1">
                  <span class="font-mono text-[0.7rem] font-bold tabular-nums text-[var(--foreground)]">Lv.${cell.level}</span>
                  ${renderLevelPips(cell.level)}
                </div>
              </div>
            </div>
            <span class="arcade-badge shrink-0 ${cell.isHomeBase ? "arcade-badge--nuyen" : ""}">${cell.isHomeBase ? "★ HOME BASE" : `PLOT ${x + 1},${y + 1}`}</span>
          </div>

          <p class="text-xs text-[var(--muted-foreground)] leading-relaxed">${mc ? mc.desc : def.desc}</p>

          <div class="arcade-well p-2.5 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="font-display text-[0.66rem] font-bold tracking-wider text-[var(--muted-foreground)]">ACTIVE VENUE BONUS</span>
              ${aMult > 1.01 ? `<span class="arcade-badge arcade-badge--shards">+${Math.round((aMult - 1) * 100)}% HOLO BOOST</span>` : ""}
            </div>
            <div class="font-mono text-xs font-bold text-[var(--foreground)]">${def.bonusText(cell.level, aMult)}</div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 text-xs">
            <span class="arcade-badge" style="border-color:color-mix(in srgb, ${fx.color} 45%, var(--border));">
              <span class="w-2 h-2 rounded-full shrink-0" style="background:${fx.color};"></span>
              <span>Sponsor: ${fx.name}</span>
            </span>
            <span class="arcade-badge tabular-nums">Visits: ${cell.visits}</span>
          </div>

          ${activeLinks.length ? `
            <div class="arcade-well p-2.5 flex items-center gap-2 text-xs" style="border-color:color-mix(in srgb, var(--nuyen) 50%, var(--border));">
              <span class="text-nuyen font-bold">★</span>
              <span class="font-mono font-bold text-nuyen">Synergy Active: ${[...new Set(activeLinks.map(l => l.name))].join(", ")}</span>
            </div>` : ""}

          ${cell.level < 5 ? `
            <div class="p-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] space-y-2">
              <div class="flex items-center justify-between gap-2 text-[0.7rem]">
                <span class="font-display font-bold tracking-wider text-[var(--muted-foreground)]">LV.${cell.level + 1} UPGRADE COST</span>
                <span class="font-mono text-[var(--muted-foreground)] tabular-nums">Roster Pool: ${sqShards}S</span>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <span class="req-pill ${hasNuyen ? "req-pill--met" : "req-pill--miss"}">${hasNuyen ? "✓" : "✗"} ¥${up.nuyen}</span>
                <span class="req-pill ${hasShards ? "req-pill--met" : "req-pill--miss"}">${hasShards ? "✓" : "✗"} ${up.shards} Shards</span>
                <span class="req-pill ${hasRep ? "req-pill--met" : "req-pill--miss"}">${hasRep ? "✓" : "✗"} ${up.rep} ${fx.short} Rep</span>
              </div>
            </div>` : ""}

          <div class="flex items-center gap-2 pt-1">
            ${cell.level < 5
              ? `<button id="btn-hub-up" type="button" ${canUp ? "" : "disabled"} class="arcade-btn flex-1 ${canUp ? "arcade-btn-primary" : ""}">Upgrade to Lv.${cell.level + 1}</button>`
              : `<div class="flex-1 py-1.5 rounded-lg text-center font-display text-xs font-bold tracking-wider arcade-badge--success border">★ MAX LEVEL</div>`}
            ${(cell.isHomeBase || mc) ? "" : `<button id="btn-hub-demo" type="button" class="arcade-btn arcade-btn-danger">Demolish</button>`}
          </div>
        </article>
        ${cell.type === "tavern" ? `<button id="btn-goto-recruits" type="button" class="arcade-btn arcade-btn-warning w-full">Open Tavern Recruitment Board →</button>` : ""}
      `;
      const upBtn = document.getElementById("btn-hub-up"); if (upBtn) upBtn.addEventListener("click", () => upgradeFacility(x, y));
      const dmBtn = document.getElementById("btn-hub-demo"); if (dmBtn) dmBtn.addEventListener("click", () => demolishFacility(x, y));
      const recBtn = document.getElementById("btn-goto-recruits"); if (recBtn) recBtn.addEventListener("click", () => setHubSideTab("recruits"));
    } else {
      const allFacs = Object.values(FACILITIES);
      const unlockedFacs = allFacs.filter(def => isFacilityUnlockedToBuild(def.id));
      const lockedFacs = allFacs.filter(def => !isFacilityUnlockedToBuild(def.id));

      const renderFacRow = (def, unlocked) => {
        const fx = FIXERS[def.fixer], canAfford = unlocked && game.nuyen >= def.cost;
        const curRep = game.fixerRep[def.fixer] || 0;
        return `<div class="facility-build-card ${unlocked ? "" : "is-locked"}" style="--venue-color:${def.color}">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <span class="venue-icon" style="width:30px;height:30px;" aria-hidden="true">${FACILITY_ICONS[def.id] || ""}</span>
            <div class="min-w-0 flex-1">
              <div class="font-display text-xs font-bold tracking-wide ${unlocked ? "venue-title" : "text-[var(--muted-foreground)]"}">${def.name}</div>
              <div class="text-[0.72rem] text-[var(--muted-foreground)] leading-snug mt-0.5">
                ${unlocked ? def.bonusText(1, 1) : `Unlocks at ${def.unlockRep} ${fx.name} Rep (Current: ${curRep})`}
              </div>
            </div>
          </div>
          <button type="button" data-buildfac="${def.id}" ${canAfford ? "" : "disabled"} class="arcade-btn arcade-btn-sm shrink-0 tabular-nums ${canAfford ? "arcade-btn-primary" : ""}">
            ${unlocked ? `¥${def.cost}` : `🔒 ${def.unlockRep} Rep`}
          </button>
        </div>`;
      };

      el.innerHTML = `
        <div class="flex items-center justify-between gap-2">
          <span class="font-display text-xs font-bold tracking-wider text-[var(--primary)]">BUILD ON PLOT (${x + 1}, ${y + 1})</span>
          <span class="arcade-badge tabular-nums">${unlockedFacs.length}/${allFacs.length} UNLOCKED</span>
        </div>
        <div class="space-y-1.5">
          ${unlockedFacs.map(d => renderFacRow(d, true)).join("")}
        </div>
        ${lockedFacs.length ? `
          <div class="pt-1 space-y-1.5">
            <div class="font-display text-[0.68rem] font-bold tracking-wider text-[var(--muted-foreground)]">FIXER-LOCKED VENUES (EARN REP VIA GIGS)</div>
            ${lockedFacs.map(d => renderFacRow(d, false)).join("")}
          </div>` : ""}`;
      el.querySelectorAll("[data-buildfac]").forEach(btn => btn.addEventListener("click", () => buildFacility(x, y, btn.dataset.buildfac)));
    }
  }

  if (game.hubSideTab === "recruits") {
    const el = document.getElementById("hub-side-recruits"), tavernLvl = maxBuildingLevel("tavern");
    const vets = availableUniqueVeterans(), noodleBoost = game.homeBase && game.homeBase.bonus && game.homeBase.bonus.recruitBoost;

    const vetHtml = vets.length ? vets.map(v => {
      const canHire = game.nuyen >= v.costNuyen, bName = FACILITIES[v.reqBuilding].name;
      const bd = CLASS_BOARDS[v.primaryBoard];
      return `<article class="recruit-card space-y-2" style="--runner-accent:${v.accent}">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${v.accent}"></span>
            <span class="font-display text-sm font-bold tracking-wide truncate" style="color:color-mix(in srgb, ${v.accent} 78%, var(--foreground))">★ ${v.name}</span>
            <span class="font-mono text-[0.7rem] text-[var(--muted-foreground)] truncate">${v.role}</span>
          </div>
          <span class="arcade-badge shrink-0" style="color:color-mix(in srgb, ${bd.color} 78%, var(--foreground));border-color:color-mix(in srgb, ${bd.color} 45%, var(--border));">${bd.short}</span>
        </div>
        <div class="text-xs text-[var(--muted-foreground)] leading-snug">
          Drawn by Lv.3+ <strong>${bName}</strong> • Starts with <strong>${v.preUnlocked.length} Licenses</strong>, <strong>${v.startShards}S</strong> &amp; ${v.starterGear.name}
        </div>
        <div class="arcade-well px-2.5 py-1.5 text-xs font-mono text-nuyen">
          ★ ${v.traitName} — <span class="text-[var(--foreground)]">${v.traitDesc}</span>
        </div>
        <button type="button" data-hirevet="${v.id}" ${canHire ? "" : "disabled"} class="arcade-btn w-full ${canHire ? "arcade-btn-primary" : ""}">
          Recruit Veteran (¥${v.costNuyen} Shared Nuyen)
        </button>
      </article>`;
    }).join("") : `<div class="p-3 rounded-lg bg-[var(--content)] border-2 border-dashed border-[var(--border)] text-xs text-[var(--muted-foreground)] leading-relaxed">
      Upgrade specialty venues (Arms Dealer, VR Dojo, Netrunner Cafe, Ripperdoc, Server Farm) to <strong>Lv.3+</strong> to attract Unique Veterans.
    </div>`;

    let tavernHtml = "";
    if (tavernLvl <= 0) {
      tavernHtml = `<div class="p-3 rounded-lg bg-[var(--content)] border-2 border-dashed border-[var(--warning)] text-xs text-[var(--muted-foreground)] leading-relaxed">
        <strong class="font-display tracking-wider text-warning">NEON TAVERN REQUIRED:</strong> Build a <strong>Neon Tavern</strong> on any empty plot to recruit Neophyte Runners.
      </div>`;
    } else {
      if (!game.tavernPool.length) rollTavernNeophytes();
      tavernHtml = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1.5">
            <span class="font-display text-xs font-bold tracking-wider text-warning">TAVERN NEOPHYTES</span>
            <span class="arcade-badge tabular-nums">Lv.${tavernLvl}</span>
            ${noodleBoost ? `<span class="arcade-badge arcade-badge--nuyen">★ NOODLE BOOST</span>` : ""}
          </div>
          <button id="btn-reroll-tavern" type="button" ${game.nuyen >= 25 ? "" : "disabled"} class="arcade-btn arcade-btn-sm">Refresh (¥25)</button>
        </div>
        <div class="space-y-2">
          ${game.tavernPool.map(c => {
            const canHire = game.nuyen >= c.costNuyen, bd = CLASS_BOARDS[c.kit.primaryBoard];
            return `<div class="recruit-card flex items-center justify-between gap-2.5" style="--runner-accent:${c.kit.accent}">
              <div class="min-w-0 space-y-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-display text-sm font-bold tracking-wide" style="color:color-mix(in srgb, ${c.kit.accent} 78%, var(--foreground))">${c.name}</span>
                  <span class="arcade-badge" style="color:color-mix(in srgb, ${bd.color} 78%, var(--foreground));border-color:color-mix(in srgb, ${bd.color} 45%, var(--border));">${bd.short}</span>
                </div>
                <div class="text-xs text-[var(--muted-foreground)]">${c.kit.role} • <span class="font-mono text-[var(--foreground)]">${EQUIP_SUBTYPES[c.kit.subtype].label} License</span></div>
              </div>
              <button type="button" data-hireneo="${c.uid}" ${canHire ? "" : "disabled"} class="arcade-btn arcade-btn-sm shrink-0 tabular-nums ${canHire ? "arcade-btn-primary" : ""}">¥${c.costNuyen}</button>
            </div>`;
          }).join("")}
        </div>`;
    }

    el.innerHTML = `
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-display text-xs font-bold tracking-wider text-cores">UNIQUE VETERANS (LV.3+ VENUES)</span>
          <span class="arcade-badge arcade-badge--cores tabular-nums">${vets.length} READY</span>
        </div>
        ${vetHtml}
      </div>
      <div class="space-y-2 pt-2 border-t border-[var(--border)]">${tavernHtml}</div>`;
    el.querySelectorAll("[data-hirevet]").forEach(b => b.addEventListener("click", () => hireUniqueVeteran(b.dataset.hirevet)));
    el.querySelectorAll("[data-hireneo]").forEach(b => b.addEventListener("click", () => hireNeophyte(b.dataset.hireneo)));
    const rr = document.getElementById("btn-reroll-tavern");
    if (rr) rr.addEventListener("click", () => { if (game.nuyen < 25) return; game.nuyen -= 25; rollTavernNeophytes(); renderHubSidebar(); refreshHeader(); });
  }

  if (game.hubSideTab === "ledger") {
    const el = document.getElementById("hub-side-ledger");
    const discSyns = HIDDEN_SYNERGIES.filter(s => game.discoveredSynergies.has(s.id));
    const discCorps = HIDDEN_MEGACORPS.filter(m => game.evolvedMegacorps.has(m.id));
    el.innerHTML = `
      <div class="arcade-well p-3 text-xs text-[var(--muted-foreground)] leading-relaxed">
        <div class="font-display text-[0.7rem] font-bold tracking-wider text-[var(--primary)] mb-1">BLACK-BOXED SPRAWL LEDGER</div>
        District synergies and corporate emergences remain hidden until discovered organically through venue placement and growth.
      </div>
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-display text-xs font-bold tracking-wider text-nuyen">DISCOVERED SYNERGIES</span>
          <span class="arcade-badge arcade-badge--nuyen tabular-nums">${discSyns.length}</span>
        </div>
        ${discSyns.length ? discSyns.map(s => `
          <div class="ledger-card space-y-1" style="--ledger-color:${s.color}">
            <div class="font-display text-xs font-bold tracking-wide" style="color:color-mix(in srgb, ${s.color} 78%, var(--foreground))">★ ${s.name}</div>
            <div class="text-xs text-[var(--muted-foreground)] leading-relaxed">${s.desc}</div>
          </div>`).join("")
          : `<div class="p-3 rounded-lg bg-[var(--content)] border-2 border-dashed border-[var(--border)] text-xs font-mono text-[var(--muted-foreground)]">None discovered yet — place complementary venues next to each other.</div>`}
      </div>
      <div class="space-y-2 pt-2 border-t border-[var(--border)]">
        <div class="flex items-center justify-between">
          <span class="font-display text-xs font-bold tracking-wider text-cores">EMERGED MEGACORPS</span>
          <span class="arcade-badge arcade-badge--cores tabular-nums">${discCorps.length}</span>
        </div>
        ${discCorps.length ? discCorps.map(m => `
          <div class="ledger-card space-y-1" style="--ledger-color:${m.color}">
            <div class="font-display text-xs font-bold tracking-wide" style="color:color-mix(in srgb, ${m.color} 78%, var(--foreground))">◈ ${m.name}</div>
            <div class="text-xs text-[var(--muted-foreground)] leading-relaxed">${m.unlocksText}</div>
          </div>`).join("")
          : `<div class="p-3 rounded-lg bg-[var(--content)] border-2 border-dashed border-[var(--border)] text-xs font-mono text-[var(--muted-foreground)]">No corporate emergences detected yet.</div>`}
      </div>`;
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
