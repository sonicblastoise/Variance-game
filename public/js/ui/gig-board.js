// js/ui/gig-board.js - UI renderers: Fixer Gig Board (Static, Dynamic, 1,000-Wave Takedowns)
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

function renderGigBoard() {
  if (game.mode !== "management" || game.mtab !== "gigs") return;
  const el = document.getElementById("gig-board-content"), bm = computeTotalMods();
  const active = activeRunners();

  // Check if any active runner has worn degraded gear (< 70% durability)
  let lowDurCount = 0;
  for (const r of active) {
    for (const slot of r.degradedSlots) {
      if (r.equip[slot] && r.equip[slot].durability < 70) lowDurCount++;
    }
  }

  const visibleStatic = STATIC_GIGS.filter(g => !g.reqMegacorp || game.evolvedMegacorps.has(g.reqMegacorp));
  const staticHtml = visibleStatic.map(g => {
    const cleared = game.clearedGigs.has(g.id), fx = FIXERS[g.fixer], repAmt = Math.round(g.repReward * (1 + bm.repMult));
    const rewardPills = [];
    if (g.nuyenMult && g.nuyenMult > 1) rewardPills.push(`<span class="arcade-badge arcade-badge--nuyen">+${Math.round((g.nuyenMult - 1) * 100)}% NUYEN</span>`);
    if (g.shardMult && g.shardMult > 1) rewardPills.push(`<span class="arcade-badge arcade-badge--shards">+${Math.round((g.shardMult - 1) * 100)}% SHARDS</span>`);
    if (g.minRarity >= 2) rewardPills.push(`<span class="arcade-badge arcade-badge--cores">TIER 4+ EPIC</span>`);
    else if (g.minRarity >= 1) rewardPills.push(`<span class="arcade-badge arcade-badge--shards">RARE+ GEAR</span>`);
    if (cleared) rewardPills.push(`<span class="arcade-badge arcade-badge--success">✓ CLEARED</span>`);
    else rewardPills.push(`<span class="arcade-badge arcade-badge--cores">★ 1ST CLEAR +${g.coreOnClear || 1}C/EA</span>`);

    return `<article class="gig-card" style="--gig-color:${g.color}">
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-1.5 flex-wrap">
          <span class="arcade-badge" style="border-color:color-mix(in srgb, ${fx.color} 45%, var(--border));">
            <span class="w-2 h-2 rounded-full shrink-0" style="background:${fx.color};"></span>
            <span>${fx.short} +${repAmt} REP</span>
          </span>
          <span class="arcade-badge tabular-nums">${g.waves}W • T${g.baseThreat}</span>
        </div>

        <div class="space-y-1">
          <h3 class="font-display text-sm font-bold tracking-wide leading-tight" style="color:color-mix(in srgb, ${g.color} var(--accent-mix), var(--foreground))">${g.name}</h3>
          <p class="text-xs text-[var(--muted-foreground)] leading-relaxed">${g.desc}</p>
        </div>

        <div class="flex flex-wrap gap-1 pt-0.5">
          ${rewardPills.join("")}
        </div>
      </div>

      <button type="button" data-launch-static="${g.id}" class="arcade-btn arcade-btn-primary w-full">
        ▶ DEPLOY (${g.waves} WAVES)
      </button>
    </article>`;
  }).join("");

  const dynHtml = game.dynamicGigs.map(g => {
    const fx = FIXERS[g.fixer], repAmt = Math.round(g.repReward * (1 + bm.repMult));
    return `<article class="gig-card gig-card--dynamic" style="--gig-color:${fx.color}">
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-1.5 flex-wrap">
          <span class="arcade-badge" style="border-color:color-mix(in srgb, ${fx.color} 45%, var(--border));">
            <span class="w-2 h-2 rounded-full shrink-0" style="background:${fx.color};"></span>
            <span>${fx.short} +${repAmt} REP</span>
          </span>
          <span class="arcade-badge tabular-nums">${g.waves}W • T${g.baseThreat}</span>
        </div>

        <h3 class="font-display text-sm font-bold tracking-wide leading-tight" style="color:color-mix(in srgb, ${fx.color} var(--accent-mix), var(--foreground))">${g.name}</h3>

        <div class="mutator-box space-y-0.5">
          <div class="font-display text-[0.68rem] font-bold tracking-wider text-skill">⚡ MUTATOR: ${g.mutator.label.toUpperCase()}</div>
          <div class="text-xs text-[var(--foreground)] leading-snug">${g.mutator.desc}</div>
        </div>

        ${g.coreOnClear > 0 ? `<div><span class="arcade-badge arcade-badge--cores">+${g.coreOnClear} CORE/EA ON CLEAR</span></div>` : ""}
      </div>

      <button type="button" data-launch-dyn="${g.id}" class="arcade-btn arcade-btn-warning w-full">
        ▶ ACCEPT CONTRACT
      </button>
    </article>`;
  }).join("");

  const visibleTakedowns = CORP_TAKEDOWNS.filter(td => game.evolvedMegacorps.size >= td.reqMegacorpCount);
  const takedownHtml = visibleTakedowns.length ? visibleTakedowns.map(td => {
    const best = game.takedownProgress[td.id] || 0, resumeWave = Math.min(td.waves, best + 1);
    const unlockedWings = Math.min(10, Math.floor(best / 100) + 1);
    const pct = Math.min(100, +(best / 10).toFixed(1));
    return `<article class="takedown-banner space-y-3" style="--gig-color:${td.color}">
      <div class="flex flex-wrap items-start justify-between gap-2.5">
        <div class="space-y-1 min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="arcade-badge arcade-badge--cores">☠ 1,000-WAVE RAID</span>
            <span class="arcade-badge tabular-nums">BASE T${td.baseThreat}</span>
          </div>
          <h3 class="font-display text-base font-bold tracking-wider" style="color:color-mix(in srgb, ${td.color} var(--accent-mix), var(--foreground))">${td.name}</h3>
          <p class="text-xs text-[var(--muted-foreground)] leading-relaxed">${td.desc}</p>
        </div>
        <div class="arcade-well px-3 py-2 text-right shrink-0 tabular-nums">
          <div class="font-display text-[0.65rem] font-bold tracking-wider text-[var(--muted-foreground)]">BREACH CHECKPOINT</div>
          <div class="font-mono text-base font-bold" style="color:color-mix(in srgb, ${td.color} var(--accent-mix), var(--foreground))">${best} / 1000</div>
        </div>
      </div>

      <div class="arcade-meter" style="height:10px;">
        <div class="arcade-meter-fill" style="width:${pct}%;--meter-color:${td.color};"></div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2.5 pt-1">
        <div class="flex flex-wrap items-center gap-1.5">
          ${Array.from({ length: unlockedWings }, (_, si) => `
            <button type="button" data-launch-td="${td.id}" data-tdwave="${si * 100 + 1}" class="arcade-btn arcade-btn-sm tabular-nums">
              Wing ${si + 1} (F${si * 100 + 1})
            </button>`).join("")}
        </div>
        <button type="button" data-launch-td="${td.id}" data-tdwave="${resumeWave}" class="arcade-btn px-4 py-2" style="background:${td.color};color:#ffffff;border-color:${td.color};">
          ▶ ${best > 0 ? `RESUME FLOOR ${resumeWave}` : "BREACH FLOOR 1 / 1000"}
        </button>
      </div>
    </article>`;
  }).join("") : `
    <div class="arcade-card p-5 border-2 border-dashed text-center space-y-1.5">
      <div class="font-display text-xs font-bold tracking-widest text-cores">[ENCRYPTED MEGACORP SIGNALS]</div>
      <p class="text-xs text-[var(--muted-foreground)] max-w-xl mx-auto leading-relaxed">
        Grow your Sprawl district organically through placement and upgrades to trigger corporate emergences and unlock 1,000-Wave Endgame Corp Takedowns.
      </p>
    </div>`;

  const canRefresh = game.nuyen >= 30;
  el.innerHTML = `
    <!-- Fixer Standing & Deployment Readiness -->
    <div class="arcade-card p-3.5 flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2">
        <span class="font-display text-xs font-bold tracking-wider text-[var(--primary)]">FIXER STANDING</span>
        <div class="flex flex-wrap gap-1.5">
          ${FIXER_LIST.map(fx => `
            <span class="arcade-badge tabular-nums" style="border-color:color-mix(in srgb, ${fx.color} 45%, var(--border));">
              <span class="w-2 h-2 rounded-full shrink-0" style="background:${fx.color};"></span>
              <span>${fx.name}</span>
              <strong>${game.fixerRep[fx.id] || 0}</strong>
            </span>`).join("")}
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 shrink-0">
        <span class="arcade-badge arcade-badge--success tabular-nums">READY SQUAD ${active.length}/5</span>
        ${lowDurCount > 0 ? `<span class="arcade-badge arcade-badge--error">⚠ ${lowDurCount} WORN DEGRADED GEAR</span>` : ""}
      </div>
    </div>

    <!-- Section 1: Static Fixer Gigs -->
    <section class="space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="font-display text-xs font-bold tracking-wider text-[var(--primary)]">STATIC FIXER GIGS</span>
          <span class="arcade-badge tabular-nums">${visibleStatic.length} AVAILABLE</span>
        </div>
        <span class="font-mono text-[0.7rem] text-[var(--muted-foreground)]">Returning advances Day &amp; refills Runner Energy</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">${staticHtml}</div>
    </section>

    <!-- Section 2: Dynamic Fixer Contracts -->
    <section class="space-y-2.5 pt-1">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="font-display text-xs font-bold tracking-wider text-warning">DYNAMIC FIXER CONTRACTS</span>
          <span class="arcade-badge arcade-badge--warning">MUTATOR PAYOUTS</span>
        </div>
        <button id="btn-refresh-dyn" type="button" ${canRefresh ? "" : "disabled"} class="arcade-btn arcade-btn-sm">Refresh Feed (¥30)</button>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">${dynHtml}</div>
    </section>

    <!-- Section 3: Endgame Corp Takedowns -->
    <section class="space-y-2.5 pt-1">
      <div class="flex items-center gap-2">
        <span class="font-display text-xs font-bold tracking-wider text-cores">ENDGAME CORP TAKEDOWNS</span>
        <span class="arcade-badge arcade-badge--cores">1,000-WAVE RAIDS</span>
      </div>
      <div class="space-y-3">${takedownHtml}</div>
    </section>`;

  el.querySelectorAll("[data-launch-static]").forEach(b => b.addEventListener("click", () => { const g = STATIC_GIGS.find(x => x.id === b.dataset.launchStatic); if (g) startGig(g, 1); }));
  el.querySelectorAll("[data-launch-dyn]").forEach(b => b.addEventListener("click", () => { const g = game.dynamicGigs.find(x => x.id === b.dataset.launchDyn); if (g) startGig(g, 1); }));
  el.querySelectorAll("[data-launch-td]").forEach(b => b.addEventListener("click", () => { const td = CORP_TAKEDOWNS.find(x => x.id === b.dataset.launchTd); if (td) startGig(td, Number(b.dataset.tdwave) || 1); }));
  const refBtn = document.getElementById("btn-refresh-dyn");
  if (refBtn) refBtn.addEventListener("click", () => { if (game.nuyen < 30) return; game.nuyen -= 30; game.dynamicGigs = generateDynamicGigs(); renderGigBoard(); refreshHeader(); });
}
