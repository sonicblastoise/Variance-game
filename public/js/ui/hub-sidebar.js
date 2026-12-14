// js/ui/hub-sidebar.js - UI renderers: Sprawl Plot/Discoveries sidebar + Runner Skills & Training layer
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
      game.previewBuildFacId = null;
      const def = FACILITIES[cell.type], mc = cell.megacorp ? MEGACORP_BY_ID[cell.megacorp] : null;
      const col = mc ? mc.color : def.color;
      const up = facilityUpgradeCosts(cell), sqShards = totalSquadShards();
      const upFx = FIXERS[up.fixerId] || FIXERS[def.fixer];
      const isMax = cell.level >= 5;
      const hasNuyen = game.nuyen >= up.nuyen;
      const hasShards = sqShards >= up.shards;
      const hasRep = (game.fixerRep[up.fixerId] || 0) >= up.rep;
      const canUp = !isMax && hasNuyen && hasShards && hasRep;
      const canDemo = !(cell.isHomeBase || mc);
      const activeLinks = hubStats.comboLinks.filter(l => (l.x1 === x && l.y1 === y) || (l.x2 === x && l.y2 === y));
      const pill = (ok, text, title = "") => `<span class="req-pill ${ok ? "req-pill--met" : "req-pill--miss"}"${title ? ` title="${title}"` : ""}>${text}</span>`;

      el.innerHTML = `
        <article class="venue-card space-y-2.5" style="--venue-color:${col}">
          <div class="flex items-center gap-2.5">
            <span class="venue-icon" aria-hidden="true">${FACILITY_ICONS[cell.type] || ""}</span>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <span class="font-display text-base font-bold tracking-wide leading-tight venue-title truncate">${mc ? mc.name : def.name}</span>
                ${cell.isHomeBase ? `<span class="arcade-badge arcade-badge--nuyen shrink-0">★ HQ</span>` : ""}
              </div>
              <div class="flex items-center gap-2 mt-0.5">
                <span class="font-mono text-[0.7rem] font-bold tabular-nums">Lv.${cell.level}</span>
                ${renderLevelPips(cell.level)}
                ${isMax ? `<span class="font-mono text-[0.68rem] font-bold text-success">MAX</span>` : ""}
              </div>
            </div>
          </div>

          <p class="text-xs text-[var(--muted-foreground)] leading-relaxed">${mc ? mc.desc : def.flavor}</p>

          ${activeLinks.length ? `<div class="venue-note text-nuyen">★ ${[...new Set(activeLinks.map(l => l.name))].join(", ")}</div>` : ""}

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
        return `<div data-faccard="${def.id}" class="facility-build-card" style="--venue-color:${def.color}">
          <div class="flex items-start gap-2.5 min-w-0 flex-1">
            <span class="venue-icon venue-icon--sm mt-0.5" aria-hidden="true">${FACILITY_ICONS[def.id] || ""}</span>
            <div class="min-w-0 flex-1">
              <div class="font-display text-xs font-bold tracking-wide venue-title">${def.name}</div>
              <div class="text-[0.72rem] text-[var(--muted-foreground)] leading-snug">${def.flavor}</div>
              <div data-synpreview="${def.id}" class="hidden venue-note text-nuyen mt-1"></div>
            </div>
          </div>
          <button type="button" data-buildfac="${def.id}" ${canAfford ? "" : "disabled"} class="arcade-btn arcade-btn-sm shrink-0 tabular-nums ${canAfford ? "arcade-btn-primary" : ""}">¥${def.cost}</button>
        </div>`;
      };

      const renderLockedRow = def => {
        const fx = FIXERS[def.fixer], curRep = game.fixerRep[def.fixer] || 0;
        return `<div class="locked-row" style="--venue-color:${def.color}" title="${def.flavor}">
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

      const syncHoverSynergy = facId => {
        game.previewBuildFacId = facId;
        el.querySelectorAll("[data-synpreview]").forEach(node => {
          if (node.dataset.synpreview !== facId || !facId) {
            node.classList.add("hidden");
            node.textContent = "";
            return;
          }
          const matches = discoveredAdjacentSynergiesFor(x, y, facId);
          if (matches.length) {
            const names = [...new Set(matches.map(m => `${m.syn.name} (${m.neighborDef.name})`))].join(" · ");
            node.textContent = `★ Adjacent Synergy: ${names}`;
            node.classList.remove("hidden");
          } else {
            node.classList.add("hidden");
            node.textContent = "";
          }
        });
      };

      el.querySelectorAll("[data-faccard]").forEach(card => {
        const fid = card.dataset.faccard;
        card.addEventListener("pointerenter", () => syncHoverSynergy(fid));
        card.addEventListener("pointerleave", () => { if (game.previewBuildFacId === fid) syncHoverSynergy(null); });
        card.addEventListener("focusin", () => syncHoverSynergy(fid));
        card.addEventListener("focusout", () => { if (game.previewBuildFacId === fid) syncHoverSynergy(null); });
      });
      el.querySelectorAll("[data-buildfac]").forEach(btn => btn.addEventListener("click", () => buildFacility(x, y, btn.dataset.buildfac)));
    }
  }

  if (game.hubSideTab === "ledger") {
    game.previewBuildFacId = null;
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

function renderRunnerOverviewLayer() {
  if (game.mode !== "management" || game.mtab !== "squad" || game.squadView !== "runner" || game.runnerTab !== "overview") return;
  const r = managedRunner();
  if (!r) return;
  const bm = computeTotalMods(), el = document.getElementById("runner-overview-content");
  const st = computeRunnerStats(r, bm);
  const dps = computeRunnerDisplayDps(r, st);
  const drillMult = 1 + bm.trainBonus;
  const baseDrills = game.homeBase ? game.homeBase.basicDrills : HOME_BASES[0].basicDrills;
  const hasDojo = maxBuildingLevel("dojo") > 0;
  const allDrills = hasDojo ? [...baseDrills, ...VR_DOJO_DRILLS] : baseDrills;
  const isGymHome = game.homeBase && game.homeBase.bonus && game.homeBase.bonus.freeDailyTrain;
  const isPreview = !!r.isPreview;
  const inSurg = !!r.crossBoardJob;
  const upCost = 35 * r.skillRank;
  const canUp = !isPreview && !inSurg && r.shards >= upCost;
  const enPct = Math.max(0, Math.min(100, Math.round((r.energy / Math.max(1, r.maxEnergy)) * 100)));
  const enCol = enPct < 20 ? "var(--error)" : enPct < 45 ? "var(--warning)" : "var(--success)";
  const hasFreeToday = !isPreview && !inSurg && isGymHome && r.freeTrainUsedDay < game.day;
  const curStance = SKILL_STANCES.find(s => s.id === r.stance) || SKILL_STANCES[0];

  el.innerHTML = `
    ${isPreview ? `
      <div class="arcade-well p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span class="font-mono text-[var(--muted-foreground)]">Inspecting unrecruited applicant — recruit to the Safehouse Bench to train drills, rank up skills, or change stance.</span>
      </div>` : ""}

    <!-- Core Combat Profile & Trait -->
    <section class="arcade-card p-3.5 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="side-head">CORE COMBAT PROFILE</span>
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="stat-chip"><span class="stat-chip-k">HP</span><span class="stat-chip-v">${Math.round(r.hp)}/${st.maxHp}</span></span>
          <span class="stat-chip"><span class="stat-chip-k">DPS</span><span class="stat-chip-v">${dps}</span></span>
          <span class="stat-chip"><span class="stat-chip-k">DMG</span><span class="stat-chip-v">${st.dmg}</span></span>
          <span class="stat-chip"><span class="stat-chip-k">ARM</span><span class="stat-chip-v">${st.armor}</span></span>
          <span class="stat-chip"><span class="stat-chip-k">CRIT</span><span class="stat-chip-v">${Math.round(st.critChance * 100)}%</span></span>
          <span class="stat-chip"><span class="stat-chip-k">SPD</span><span class="stat-chip-v">${st.atkSpd.toFixed(2)}/s</span></span>
        </div>
      </div>

      ${r.traitName ? `
        <div class="arcade-well px-3 py-2 text-xs font-mono">
          <span class="text-nuyen font-bold">★ ${r.traitName}</span> — <span class="text-[var(--foreground)]">${r.traitDesc}</span>
        </div>` : ""}

      <!-- Active Signature Skill & Stance -->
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
              return `<button type="button" data-stance="${s.id}" ${isPreview || inSurg ? "disabled" : ""} aria-pressed="${act}" class="stance-btn ${act ? "is-active" : ""}" style="--stance-color:${s.color}" title="${s.desc}">${s.name}</button>`;
            }).join("")}
          </div>
          <div class="stance-effect-bar" style="--stance-color:${curStance.color}">
            <span class="font-bold shrink-0" style="color:color-mix(in srgb, ${curStance.color} var(--accent-mix), var(--foreground))">▸ ${curStance.name.toUpperCase()}:</span>
            <span>${curStance.desc}</span>
          </div>
        </div>
      </div>
    </section>

    ${inSurg ? `
      <div class="arcade-card p-3.5 space-y-1 text-xs" style="border-color:color-mix(in srgb, var(--cores) 55%, var(--border));">
        <div class="font-display font-bold tracking-wider text-cores">CROSS-BOARD NEURAL SURGERY IN PROGRESS</div>
        <p class="text-[var(--muted-foreground)] leading-relaxed">
          <strong>${r.crossBoardJob.daysLeft} Day${r.crossBoardJob.daysLeft === 1 ? "" : "s"} remaining</strong> — unavailable for drills while recovering.
        </p>
      </div>` : `
      <!-- Daily Energy & Conditioning Drills -->
      <section class="arcade-card p-3.5 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-2">
            <span class="side-head">TRAINING DRILLS</span>
            <span class="arcade-badge arcade-badge--success tabular-nums">POTENCY ${Math.round(drillMult * 100)}%</span>
            ${hasFreeToday ? `<span class="arcade-badge arcade-badge--warning">★ FREE DAILY</span>` : ""}
          </div>
          <span class="font-mono font-bold tabular-nums" style="color:${enCol}">ENERGY ${Math.round(r.energy)} / ${r.maxEnergy}</span>
        </div>
        <div class="arcade-meter">
          <div class="arcade-meter-fill" style="width:${enPct}%;--meter-color:${enCol};"></div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
          ${allDrills.map(d => {
            const hasEn = r.energy >= d.energyCost;
            const hasNy = game.nuyen >= d.nuyenCost;
            const ok = !isPreview && (hasFreeToday || (hasEn && hasNy));
            const costHtml = hasFreeToday
              ? `<span class="arcade-badge arcade-badge--warning">★ FREE DAILY</span>`
              : `<span class="font-mono text-[0.68rem] font-bold tabular-nums whitespace-nowrap ${ok || isPreview ? "text-[var(--foreground)]" : "text-error"}">${d.energyCost} EN · ¥${d.nuyenCost}</span>`;
            return `<button type="button" data-drill="${d.id}" ${ok ? "" : "disabled"} class="drill-btn" style="--drill-color:${d.color}">
              <span class="drill-title leading-tight">${d.name}</span>
              <div class="text-[0.72rem] text-[var(--muted-foreground)] leading-snug">${shortDrillEffect(d.desc)}</div>
              <div class="pt-1 mt-0.5 border-t border-[var(--border)] flex items-center justify-between w-full">
                ${costHtml}
                <span class="font-display text-[0.65rem] font-bold tracking-wider opacity-75">${isPreview ? "PREVIEW" : ok ? "TRAIN →" : "LOCKED"}</span>
              </div>
            </button>`;
          }).join("")}
        </div>
      </section>`}
  `;

  if (isPreview) return;

  el.querySelectorAll("[data-drill]").forEach(btn => btn.addEventListener("click", () => {
    const d = allDrills.find(x => x.id === btn.dataset.drill);
    if (!r || !d || r.crossBoardJob) return;
    const free = isGymHome && r.freeTrainUsedDay < game.day;
    if (free) r.freeTrainUsedDay = game.day;
    else { if (r.energy < d.energyCost || game.nuyen < d.nuyenCost) return; r.energy -= d.energyCost; game.nuyen -= d.nuyenCost; }
    const gained = d.apply(r, drillMult);
    showToast(`${r.name.toUpperCase()} TRAINED (${free ? "FREE DAILY" : d.name}): ${gained}`, d.color);
    refreshAllUi();
  }));
  const upBtn = el.querySelector("[data-upskill]");
  if (upBtn) upBtn.addEventListener("click", () => {
    if (r.crossBoardJob) return;
    const cost = 35 * r.skillRank; if (r.shards < cost) return;
    r.shards -= cost; r.skillRank++;
    showToast(`${r.name.toUpperCase()}: ${r.signature} → RANK ${r.skillRank}!`, r.accent);
    refreshAllUi();
  });
  el.querySelectorAll("[data-stance]").forEach(btn => btn.addEventListener("click", () => {
    r.stance = btn.dataset.stance;
    renderRunnerOverviewLayer();
  }));
}
