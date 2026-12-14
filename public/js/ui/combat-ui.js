// js/ui/combat-ui.js - UI renderers: combat HUD, item formatting, tab switching, refreshAllUi
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

function refreshCombatUi() {
  const run = game.gigRun; if (!run) return;
  const fx = FIXERS[run.def.fixer] || FIXERS.valkyrie;
  document.getElementById("gig-live-title").textContent = run.def.name.toUpperCase();
  const fxEl = document.getElementById("gig-live-fixer");
  fxEl.innerHTML = `<span class="w-2 h-2 rounded-full shrink-0" style="background:${fx.color};"></span><span>${fx.short.toUpperCase()}</span>`;
  fxEl.style.borderColor = `color-mix(in srgb, ${fx.color} 50%, var(--border))`;

  document.getElementById("gig-live-wave").textContent = `WAVE ${run.wave} / ${run.maxWaves}`;
  const waveBar = document.getElementById("gig-wave-bar");
  if (waveBar) {
    const pct = Math.min(100, Math.max(4, Math.round((run.wave / Math.max(1, run.maxWaves)) * 100)));
    waveBar.style.width = `${pct}%`;
  }

  document.getElementById("haul-nuyen").textContent = run.haul.nuyen;
  document.getElementById("haul-shards").textContent = run.haul.shardsPerRunner;
  document.getElementById("haul-cores").textContent = run.haul.coresPerRunner;
  document.getElementById("haul-items").textContent = run.haul.items;
  document.getElementById("combat-dps").textContent = Math.round(game.totalDps);

  const mutEl = document.getElementById("gig-live-mutator");
  if (run.def.mutator) { mutEl.textContent = `⚡ ${run.def.mutator.label}`; mutEl.classList.remove("hidden"); } else mutEl.classList.add("hidden");
  const cpEl = document.getElementById("gig-live-checkpoint");
  if (run.def.category === "takedown") { cpEl.textContent = `CP: F${game.takedownProgress[run.def.id] || 0} • Next: F${Math.ceil(run.wave / 10) * 10}`; cpEl.classList.remove("hidden"); }
  else cpEl.classList.add("hidden");

  const surgeBtn = document.getElementById("btn-tactical-surge");
  if (run.surgeTimer > 0) {
    surgeBtn.disabled = true;
    surgeBtn.textContent = `⚡ OVERDRIVE ACTIVE (${run.surgeTimer.toFixed(1)}s)`;
    surgeBtn.className = "arcade-btn arcade-btn-warning px-3.5 py-2 text-xs tabular-nums";
    surgeBtn.style.opacity = "0.92";
  } else if (run.surgeCharge >= 100) {
    surgeBtn.disabled = false;
    surgeBtn.textContent = "⚡ TRIGGER OVERDRIVE SURGE!";
    surgeBtn.className = "arcade-btn arcade-btn-warning surge-ready-glow px-4 py-2 text-xs";
    surgeBtn.style.opacity = "";
  } else {
    surgeBtn.disabled = true;
    surgeBtn.textContent = `OVERDRIVE SURGE (${Math.floor(run.surgeCharge)}%)`;
    surgeBtn.className = "arcade-btn px-3.5 py-2 text-xs tabular-nums";
    surgeBtn.style.opacity = "";
  }

  document.getElementById("combat-squad-cards").innerHTML = activeRunners().map(r => {
    const rangeId = runnerWeaponRange(r), rc = RANGE_CLASSES[rangeId];
    const rcCol = typeof rangeColorVar === "function" ? rangeColorVar(rangeId) : rc.color;
    const rcIcon = (typeof RANGE_ICONS !== "undefined" && RANGE_ICONS[rangeId]) ? RANGE_ICONS[rangeId] : "";
    const hpPct = Math.max(0, Math.min(100, Math.round((r.hp / Math.max(1, r.maxHp)) * 100)));
    const hpCol = hpPct < 30 ? "var(--error)" : hpPct < 65 ? "var(--warning)" : "var(--success)";
    const sigPct = Math.max(0, Math.min(100, Math.round(r.sigCharge)));
    const stance = SKILL_STANCES.find(s => s.id === r.stance) || SKILL_STANCES[0];
    const isDown = r.hp <= 0;

    // Lowest durability among any degraded equipped slots
    let minDegDur = 100;
    for (const slot of r.degradedSlots) {
      if (r.equip[slot]) minDegDur = Math.min(minDegDur, r.equip[slot].durability);
    }
    const durWarn = r.degradedSlots.size > 0 && minDegDur < 75;

    return `<article class="combat-runner-card space-y-1.5 ${isDown ? "is-down" : ""} ${sigPct >= 95 ? "is-charged" : ""}" style="--runner-accent:${r.accent}">
      <div class="flex items-center justify-between gap-1.5">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${isDown ? "var(--error)" : r.accent}"></span>
          <span class="font-display text-xs font-bold tracking-wide truncate">${r.name}</span>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          ${durWarn ? `<span class="arcade-badge ${minDegDur < 45 ? "arcade-badge--error" : "arcade-badge--warning"} tabular-nums" title="Degraded gear durability decaying — repair in Squad & Gear">⚠ ${minDegDur}%</span>` : ""}
          <span class="arcade-badge" style="color:${rcCol};border-color:color-mix(in srgb, ${rcCol} 45%, var(--border));">${rcIcon}<span>${rc.short}</span></span>
        </div>
      </div>

      <div class="space-y-1">
        <div class="flex items-center justify-between text-[0.68rem] font-mono tabular-nums">
          <span class="${isDown ? "text-error font-bold" : "text-[var(--muted-foreground)]"}">${isDown ? "FLATLINED" : `${Math.round(r.hp)} / ${r.maxHp} HP`}</span>
          <span class="font-bold" style="color:color-mix(in srgb, ${r.accent} var(--accent-mix), var(--foreground))">${Math.round(r.dps)} DPS</span>
        </div>
        <div class="arcade-meter" style="height:7px;">
          <div class="arcade-meter-fill" style="width:${hpPct}%;--meter-color:${hpCol};"></div>
        </div>
        <div class="arcade-meter" style="height:5px;" title="${r.signature} charge (${sigPct}%)">
          <div class="arcade-meter-fill" style="width:${sigPct}%;--meter-color:${r.accent};"></div>
        </div>
      </div>

      <div class="flex items-center justify-between gap-1 text-[0.68rem] font-mono text-[var(--muted-foreground)]">
        <span class="truncate">${r.signature} R${r.skillRank}</span>
        <span class="shrink-0 font-bold" style="color:${r.committedElement ? `color-mix(in srgb, ${ELEMENTS[r.committedElement].color} var(--accent-mix), var(--foreground))` : `color-mix(in srgb, ${stance.color} var(--accent-mix), var(--foreground))`}">
          ${r.committedElement ? ELEMENTS[r.committedElement].name : stance.name}
        </span>
      </div>
    </article>`;
  }).join("");
}

function formatItemStats(it) {
  const p = [];
  if (it.stats.dmg) p.push(`+${it.stats.dmg} DMG`); if (it.stats.hp) p.push(`+${it.stats.hp} HP`);
  if (it.stats.armor) p.push(`+${it.stats.armor} ARM`); if (it.stats.crit) p.push(`+${it.stats.crit}% CRIT`);
  if (it.stats.haste) p.push(`+${it.stats.haste}% HASTE`); if (it.stats.skill) p.push(`+${it.stats.skill}% SKILL`);
  return p.join(" • ");
}

function setManagementTab(tab) {
  const valid = ["district", "squad", "gigs"].includes(tab) ? tab : "district";
  if (valid === "squad") {
    game.squadView = "overview";
    game.inspectPreviewSpec = null;
    game.inspectPreviewRunner = null;
  }
  game.previewBuildFacId = null;
  game.mtab = valid;
  for (const k of ["district", "squad", "gigs"]) {
    document.getElementById(`mpanel-${k}`).classList.toggle("hidden", k !== valid);
  }
  document.querySelectorAll(".mtab-btn").forEach(btn => {
    const act = btn.dataset.mtab === valid;
    btn.classList.toggle("is-active", act);
    if (act) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
  refreshAllUi();
}

function refreshAllUi() {
  refreshHeader();
  if (game.mode === "combat") { refreshCombatUi(); return; }
  if (game.mtab === "district") renderHubSidebar();
  if (game.mtab === "squad") renderSquadScreen();
  if (game.mtab === "gigs") renderGigBoard();
}
