// js/ui/inventory.js - UI renderers: Consolidated Squad Management & Armory Vault (Neo-Arcade Sprawl)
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

const STAT_META = [
  { key: "dmg", label: "DMG", suffix: "" },
  { key: "hp", label: "HP", suffix: "" },
  { key: "armor", label: "ARM", suffix: "" },
  { key: "crit", label: "CRIT", suffix: "%" },
  { key: "haste", label: "HASTE", suffix: "%" },
  { key: "skill", label: "SKILL", suffix: "%" },
];

function rarityColorVar(rarityIdx) {
  const rar = RARITIES[rarityIdx] || RARITIES[0];
  return RARITY_TOKEN[rar.id] || "var(--rar-common)";
}

function rangeColorVar(rangeId) {
  return RANGE_TOKEN[rangeId] || "var(--primary)";
}

function renderItemStatChips(it, compareTo = null) {
  const chips = [];
  for (const m of STAT_META) {
    const val = (it.stats && it.stats[m.key]) || 0;
    const eqVal = (compareTo && compareTo.stats && compareTo.stats[m.key]) || 0;
    if (val > 0) {
      let diffHtml = "";
      if (compareTo !== null) {
        const diff = val - eqVal;
        if (diff > 0) diffHtml = `<span class="stat-diff stat-diff--up">+${diff}${m.suffix}</span>`;
        else if (diff < 0) diffHtml = `<span class="stat-diff stat-diff--down">${diff}${m.suffix}</span>`;
      }
      chips.push(`<span class="stat-chip"><span class="stat-chip-k">${m.label}</span><span class="stat-chip-v">+${val}${m.suffix}</span>${diffHtml}</span>`);
    } else if (compareTo !== null && eqVal > 0) {
      chips.push(`<span class="stat-chip"><span class="stat-chip-k">${m.label}</span><span class="stat-diff stat-diff--down">-${eqVal}${m.suffix}</span></span>`);
    }
  }
  return `<div class="stat-chip-row">${chips.join("")}</div>`;
}

function renderLoadoutPips(r) {
  return `<span class="loadout-pips" aria-label="Equipped slots">${["weapon", "rig", "armor"].map(slot => {
    const it = r.equip[slot];
    const isDeg = r.degradedSlots.has(slot) && it && it.durability < 80;
    const pipCol = it ? rarityColorVar(it.rarityIdx) : "";
    const lbl = slot === "rig" ? "Accessory" : slot[0].toUpperCase() + slot.slice(1);
    const title = it ? `${lbl}: ${it.name}${isDeg ? ` (${it.durability}% dur)` : ""}` : `${lbl}: Empty`;
    return `<span class="loadout-pip ${it ? "is-filled" : ""} ${isDeg ? "is-degraded" : ""}" style="${pipCol ? `--pip-color:${pipCol};` : ""}" title="${title}"></span>`;
  }).join("")}</span>`;
}

function renderInventoryTab() {
  if (game.mode !== "management" || game.mtab !== "squad") return;
  const bm = computeTotalMods();
  const squadEl = document.getElementById("squad-slots-list");
  const active = activeRunners();
  const activeSet = new Set(game.activeIds);
  const modBenchUnlocked = hasModSplicerAccess();
  const sel = game.roster.find(r => r.id === game.selectedRunnerId) || game.roster[0];

  const activePill = document.getElementById("squad-active-pill");
  if (activePill) activePill.textContent = `${active.length} / 5`;

  const capBadge = document.getElementById("inv-capacity-badge");
  if (capBadge) {
    capBadge.textContent = `${game.inventory.length} / 36`;
    capBadge.className = `arcade-badge tabular-nums ${game.inventory.length >= 32 ? "arcade-badge--warning" : ""}`;
  }

  const salvBtn = document.getElementById("btn-salvage-junk");
  if (salvBtn) {
    salvBtn.disabled = game.inventory.length === 0;
    salvBtn.textContent = game.inventory.length ? `Scrap All (${game.inventory.length})` : "Scrap Unused";
  }

  const licBtn = document.getElementById("btn-filter-licensed");
  if (licBtn) {
    licBtn.classList.toggle("is-active", !!game.armoryOnlyLicensed);
    licBtn.setAttribute("aria-pressed", String(!!game.armoryOnlyLicensed));
  }
  const upgBtn = document.getElementById("btn-filter-upgrades");
  if (upgBtn) {
    upgBtn.classList.toggle("is-active", !!game.armoryOnlyUpgrades);
    upgBtn.setAttribute("aria-pressed", String(!!game.armoryOnlyUpgrades));
  }
  const sortSel = document.getElementById("sel-armory-sort");
  if (sortSel) sortSel.value = game.armorySort || "upgrade";

  document.getElementById("scrap-economy-banner").innerHTML = `
    <span class="arcade-badge arcade-badge--nuyen">T1–4 → 元 CHIPS</span>
    <span class="arcade-badge arcade-badge--shards">T5+ → DD (${sel.name})</span>
  `;

  // 1. Top 5-Slot Active Squad Formation Strip
  const activeTilesHtml = active.map((r, idx) => {
    const st = computeRunnerStats(r, bm);
    const rangeId = runnerWeaponRange(r), rc = RANGE_CLASSES[rangeId], rcCol = rangeColorVar(rangeId);
    const selected = sel.id === r.id;
    const hpPct = Math.max(0, Math.min(100, Math.round((r.hp / Math.max(1, st.maxHp)) * 100)));
    const hpCol = hpPct < 35 ? "var(--error)" : hpPct < 70 ? "var(--warning)" : "var(--success)";

    return `<div class="roster-tile ${selected ? "is-selected" : ""}" style="--runner-accent:${r.accent}">
      <div class="flex items-center justify-between gap-1.5">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="roster-slot-num">${idx + 1}</span>
          <span class="arcade-badge" style="color:${rcCol};border-color:color-mix(in srgb, ${rcCol} 45%, var(--border));background:color-mix(in srgb, ${rcCol} 12%, var(--content));" title="${rc.label} Range Band">
            ${RANGE_ICONS[rangeId] || ""}<span>${rc.short}</span>
          </span>
          ${r.degradedSlots.size ? `<span class="arcade-badge arcade-badge--error" title="Has degraded equipment slot(s)">⚠</span>` : ""}
        </div>
        ${active.length > 1
          ? `<button type="button" data-bench="${r.id}" class="arcade-btn arcade-btn-sm" aria-label="Bench ${r.name}">Bench</button>`
          : `<span class="arcade-badge">LEAD</span>`}
      </div>

      <button type="button" data-selrunner="${r.id}" class="roster-tile-select" aria-pressed="${selected}">
        <div class="flex items-center justify-between gap-1.5 w-full">
          <span class="font-display text-sm font-bold tracking-wide truncate">${r.name}</span>
          ${renderLoadoutPips(r)}
        </div>

        <div class="flex items-center gap-1.5 w-full">
          <div class="arcade-meter flex-1" style="height:5px;">
            <div class="arcade-meter-fill" style="width:${hpPct}%;--meter-color:${hpCol};"></div>
          </div>
          <span class="font-mono text-[0.65rem] text-[var(--muted-foreground)] tabular-nums shrink-0">${Math.round(r.hp)}/${st.maxHp}</span>
        </div>

        <div class="flex items-center justify-between gap-1.5 w-full font-mono text-[0.68rem] tabular-nums">
          <span class="text-[var(--muted-foreground)] truncate">${r.role}</span>
          <span class="shrink-0">
            <span class="font-bold text-shards">${r.shards}DD</span>${r.cores > 0 ? ` <span class="font-bold text-cores">${r.cores}CP</span>` : ""}
          </span>
        </div>
      </button>
    </div>`;
  }).join("");

  const openCount = Math.max(0, 5 - active.length);
  const totalRecruits = game.tavernPool.length + availableUniqueVeterans().length;
  const openTilesHtml = Array.from({ length: openCount }, (_, i) => `
    <div class="roster-tile roster-tile--empty">
      <div class="flex items-center justify-between w-full gap-1.5">
        <span class="font-display text-[0.68rem] font-bold tracking-wider">SLOT ${active.length + i + 1} • OPEN</span>
        ${i === 0
          ? `<button type="button" data-goto-recruits="1" class="arcade-btn arcade-btn-sm ${totalRecruits > 0 ? "arcade-btn-primary" : ""}">${totalRecruits > 0 ? `Recruit (${totalRecruits})` : "District →"}</button>`
          : ""}
      </div>
      <div class="font-mono text-[0.66rem] leading-snug opacity-80">
        ${i === 0 ? "Hire Runners in Sprawl District" : "Empty formation slot"}
      </div>
    </div>
  `).join("");

  squadEl.innerHTML = activeTilesHtml + openTilesHtml;

  squadEl.querySelectorAll("[data-selrunner]").forEach(btn => btn.addEventListener("click", () => {
    game.selectedRunnerId = btn.dataset.selrunner;
    game.boardRunnerId = btn.dataset.selrunner;
    refreshAllUi();
  }));
  squadEl.querySelectorAll("[data-bench]").forEach(btn => btn.addEventListener("click", () => {
    if (game.activeIds.length <= 1) return;
    game.activeIds = game.activeIds.filter(id => id !== btn.dataset.bench);
    refreshAllUi();
  }));
  squadEl.querySelectorAll("[data-goto-recruits]").forEach(btn => btn.addEventListener("click", () => {
    setManagementTab("district");
    setHubSideTab("recruits");
  }));

  // 2. Compact Safehouse Bench Strip (Benched runners are also inspectable!)
  const benched = benchedRunners(), bWrap = document.getElementById("bench-slots-wrap");
  if (benched.length) {
    bWrap.classList.remove("hidden");
    document.getElementById("bench-slots-list").innerHTML = benched.map(r => {
      const canAdd = !r.crossBoardJob && game.activeIds.length < 5;
      const isSel = sel.id === r.id;
      return `<div class="bench-pill ${isSel ? "is-selected" : ""}" style="--runner-accent:${r.accent}">
        <button type="button" data-selbench="${r.id}" class="bench-pill-select" aria-pressed="${isSel}">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${r.accent}"></span>
          <span class="font-display text-xs font-bold">${r.name}</span>
          ${r.crossBoardJob
            ? `<span class="arcade-badge arcade-badge--cores tabular-nums">SURGERY ${r.crossBoardJob.daysLeft}d</span>`
            : `<span class="font-mono text-[0.68rem] text-shards tabular-nums">${r.shards}DD</span>`}
        </button>
        <button type="button" data-activate="${r.id}" ${canAdd ? "" : "disabled"} class="arcade-btn arcade-btn-sm ${canAdd ? "arcade-btn-primary" : ""}">
          ${r.crossBoardJob ? "Recovering" : canAdd ? "Swap In" : "Full"}
        </button>
      </div>`;
    }).join("");
    bWrap.querySelectorAll("[data-selbench]").forEach(btn => btn.addEventListener("click", () => {
      game.selectedRunnerId = btn.dataset.selbench;
      game.boardRunnerId = btn.dataset.selbench;
      refreshAllUi();
    }));
    bWrap.querySelectorAll("[data-activate]").forEach(btn => btn.addEventListener("click", () => {
      const r = game.roster.find(x => x.id === btn.dataset.activate);
      if (r && !r.crossBoardJob && game.activeIds.length < 5) { game.activeIds.push(r.id); refreshAllUi(); }
    }));
  } else bWrap.classList.add("hidden");

  // 3. Left Column: Selected Runner Consolidated Command Dossier
  const selStats = computeRunnerStats(sel, bm);
  const selRangeId = runnerWeaponRange(sel), selRange = RANGE_CLASSES[selRangeId], selRangeCol = rangeColorVar(selRangeId);
  const isSelActive = activeSet.has(sel.id);
  const inSurg = !!sel.crossBoardJob;
  const enPct = Math.max(0, Math.min(100, Math.round((sel.energy / Math.max(1, sel.maxEnergy)) * 100)));
  const enCol = enPct < 20 ? "var(--error)" : enPct < 45 ? "var(--warning)" : "var(--success)";
  const upSkillCost = 35 * sel.skillRank;
  const canUpSkill = !inSurg && sel.shards >= upSkillCost;
  const curStance = SKILL_STANCES.find(s => s.id === sel.stance) || SKILL_STANCES[0];
  const elInfo = sel.committedElement && ELEMENTS[sel.committedElement] ? ELEMENTS[sel.committedElement] : null;
  const gearEl = document.getElementById("runner-gear-panel");

  gearEl.innerHTML = `
    <!-- Runner Identity + Quick-Jump Actions -->
    <div class="dossier-hero space-y-2.5" style="--runner-accent:${sel.accent}">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="min-w-0 space-y-1">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="w-3 h-3 rounded-full shrink-0" style="background:${sel.accent}"></span>
            <h3 class="font-display text-base font-bold tracking-wide truncate">${sel.name.toUpperCase()}</h3>
            <span class="arcade-badge ${isSelActive ? "arcade-badge--success" : ""}">${isSelActive ? "ACTIVE" : "BENCH"}</span>
            <span class="arcade-badge" style="color:${selRangeCol};border-color:color-mix(in srgb, ${selRangeCol} 45%, var(--border));">
              ${RANGE_ICONS[selRangeId] || ""}<span>${selRange.label}</span>
            </span>
            ${elInfo ? `<span class="arcade-badge" style="color:${elInfo.color};border-color:color-mix(in srgb, ${elInfo.color} 50%, var(--border));">❖ ${elInfo.name}</span>` : ""}
          </div>
          <div class="text-xs text-[var(--muted-foreground)] flex flex-wrap items-center gap-2">
            <span>${sel.role}</span>
            ${sel.traitName ? `<span class="font-mono text-nuyen">★ ${sel.traitName}</span>` : ""}
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          <span class="arcade-badge arcade-badge--shards tabular-nums">${sel.shards} DD</span>
          <span class="arcade-badge arcade-badge--cores tabular-nums">${sel.cores} CP</span>
        </div>
      </div>

      <!-- Tactical Readiness Strip (clean stats + Energy bar) -->
      <div class="space-y-2 pt-1.5 border-t border-[var(--border)]">
        <div class="stat-chip-row">
          <span class="stat-chip"><span class="stat-chip-k">HP</span><span class="stat-chip-v">${Math.round(sel.hp)}/${selStats.maxHp}</span></span>
          <span class="stat-chip"><span class="stat-chip-k">DMG</span><span class="stat-chip-v">${selStats.dmg}</span></span>
          <span class="stat-chip"><span class="stat-chip-k">ARM</span><span class="stat-chip-v">${selStats.armor}</span></span>
          <span class="stat-chip"><span class="stat-chip-k">CRIT</span><span class="stat-chip-v">${Math.round(selStats.critChance * 100)}%</span></span>
          <span class="stat-chip"><span class="stat-chip-k">SPD</span><span class="stat-chip-v">${selStats.atkSpd.toFixed(2)}/s</span></span>
        </div>
        <div class="flex items-center gap-2">
          <span class="font-display text-[0.64rem] font-bold tracking-wider text-[var(--muted-foreground)] shrink-0">ENERGY</span>
          <div class="arcade-meter flex-1" style="height:6px;">
            <div class="arcade-meter-fill" style="width:${enPct}%;--meter-color:${enCol};"></div>
          </div>
          <span class="font-mono text-[0.68rem] font-bold tabular-nums shrink-0" style="color:${enCol}">${Math.round(sel.energy)}/${sel.maxEnergy}</span>
        </div>
      </div>

      <!-- Quick-Jumps to License Board & Training -->
      <div class="flex flex-wrap items-center gap-1.5 pt-1">
        <button type="button" id="btn-dossier-board" class="arcade-btn arcade-btn-sm flex-1">◆ License Board →</button>
        <button type="button" id="btn-dossier-train" class="arcade-btn arcade-btn-sm flex-1">⚡ Training Drills →</button>
      </div>
    </div>

    <!-- Equipped Loadout (3 Slots) -->
    <div class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="font-display text-xs font-bold tracking-wider text-[var(--muted-foreground)]">EQUIPPED LOADOUT</span>
        ${modBenchUnlocked
          ? `<span class="arcade-badge" style="color:var(--mod-accent);border-color:color-mix(in srgb, var(--mod-accent) 45%, var(--border));" title="Ripperdoc Mod Splicer active: 元75 + 20 DD">⚡ SPLICER READY</span>`
          : ""}
      </div>

      ${["weapon", "rig", "armor"].map(slot => {
        const it = sel.equip[slot], lbl = slot === "rig" ? "ACCESSORY" : slot.toUpperCase();
        const isDeg = sel.degradedSlots.has(slot);
        if (!it) {
          return `<div class="p-2.5 rounded-lg bg-[var(--background)] border-2 border-dashed ${isDeg ? "border-[var(--error)]" : "border-[var(--border)]"} flex items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-2 text-[var(--muted-foreground)]">
              <span class="gear-slot-icon" aria-hidden="true">${SLOT_ICONS[slot]}</span>
              <span class="font-display font-bold tracking-wider">${lbl}: EMPTY</span>
            </div>
            ${isDeg ? `<span class="arcade-badge arcade-badge--error">⚠ DEGRADED SLOT</span>` : `<span class="font-mono text-[0.68rem] text-[var(--muted-foreground)]">Select from Armory</span>`}
          </div>`;
        }
        const rarCol = rarityColorVar(it.rarityIdx);
        const upCost = itemUpgradeCost(it), canUp = sel.shards >= upCost;
        const sub = it.subtype ? EQUIP_SUBTYPES[it.subtype] : null;
        const canSplice = modBenchUnlocked && game.nuyen >= 75 && sel.shards >= 20;
        const needsRepair = isDeg && it.durability < 100;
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

          <div class="shrink-0 flex flex-col gap-1">
            <button type="button" data-upgrade="${slot}" ${canUp ? "" : "disabled"} class="arcade-btn arcade-btn-sm ${canUp ? "arcade-btn-primary" : ""}" title="Upgrade item using ${sel.name}'s Personal DD Fragments">
              +1 (${upCost} DD)
            </button>
            ${needsRepair ? `
              <button type="button" data-repair="${slot}" ${game.nuyen >= repCost ? "" : "disabled"} class="arcade-btn arcade-btn-sm arcade-btn-warning" title="Restore durability to 100% using shared Squad 元 Chips">
                Repair 元${repCost}
              </button>` : ""}
            ${modBenchUnlocked ? `
              <button type="button" data-splice="${slot}" ${canSplice ? "" : "disabled"} class="arcade-btn arcade-btn-sm" style="${canSplice ? "color:var(--mod-accent);border-color:color-mix(in srgb, var(--mod-accent) 55%, var(--border));" : ""}" title="Splice or reroll Gear Mod (元75 Squad + 20 DD Personal)">
                ${it.mod ? "Re-Mod" : "+Mod"}
              </button>` : ""}
            <button type="button" data-unequip="${slot}" ${game.inventory.length >= 36 ? "disabled" : ""} class="arcade-btn arcade-btn-sm" title="Return item to Armory Vault">
              Unequip
            </button>
          </div>
        </div>`;
      }).join("")}
    </div>

    <!-- Consolidated Signature Skill & Combat Stance Module -->
    <div class="arcade-well p-3 space-y-2.5">
      ${inSurg ? `
        <div class="space-y-1 text-xs">
          <div class="font-display font-bold tracking-wider text-cores">CROSS-BOARD NEURAL SURGERY IN PROGRESS</div>
          <p class="text-[var(--muted-foreground)] leading-relaxed">
            <strong>${sel.crossBoardJob.daysLeft} Day${sel.crossBoardJob.daysLeft === 1 ? "" : "s"} remaining</strong> — unavailable for combat or skill tuning while recovering.
          </p>
        </div>` : `
        <div class="flex items-start justify-between gap-2.5">
          <div class="flex items-start gap-2 min-w-0">
            <span class="sig-icon mt-0.5" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z"/></svg>
            </span>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-display text-sm font-bold tracking-wide">${sel.signature}</span>
                <span class="arcade-badge tabular-nums">RANK ${sel.skillRank}</span>
              </div>
              <div class="text-xs text-[var(--muted-foreground)] leading-snug mt-0.5">${sel.sigDesc}</div>
            </div>
          </div>
          <button type="button" data-dossier-upskill="${sel.id}" ${canUpSkill ? "" : "disabled"} class="arcade-btn arcade-btn-sm shrink-0 tabular-nums ${canUpSkill ? "arcade-btn-primary" : ""}">
            Rank+ (${upSkillCost} DD)
          </button>
        </div>

        <div class="space-y-1.5 pt-2 border-t border-[var(--border)]">
          <div class="font-display text-[0.66rem] font-bold tracking-wider text-[var(--muted-foreground)]">COMBAT STANCE</div>
          <div class="stance-strip" role="group" aria-label="${sel.name} combat stance">
            ${SKILL_STANCES.map(s => {
              const act = sel.stance === s.id;
              return `<button type="button" data-dossier-stance="${s.id}" aria-pressed="${act}" class="stance-btn ${act ? "is-active" : ""}" style="--stance-color:${s.color}">${s.name}</button>`;
            }).join("")}
          </div>
          <div class="stance-effect-bar" style="--stance-color:${curStance.color}">
            <span class="font-bold shrink-0" style="color:color-mix(in srgb, ${curStance.color} var(--accent-mix), var(--foreground))">▸ ${curStance.name.toUpperCase()}:</span>
            <span>${curStance.desc}</span>
          </div>
        </div>`}
    </div>`;

  // Dossier event listeners
  const boardJump = document.getElementById("btn-dossier-board");
  if (boardJump) boardJump.addEventListener("click", () => {
    game.boardRunnerId = sel.id;
    setManagementTab("boards");
  });
  const trainJump = document.getElementById("btn-dossier-train");
  if (trainJump) trainJump.addEventListener("click", () => {
    setManagementTab("training");
  });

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
  gearEl.querySelectorAll("[data-unequip]").forEach(btn => btn.addEventListener("click", () => {
    const slot = btn.dataset.unequip;
    const it = sel.equip[slot];
    if (!it || game.inventory.length >= 36) return;
    sel.equip[slot] = null;
    game.inventory.unshift(it);
    showToast(`UNEQUIPPED ${it.name.toUpperCase()} TO ARMORY`, "var(--primary)");
    refreshAllUi();
  }));
  gearEl.querySelectorAll("[data-dossier-upskill]").forEach(btn => btn.addEventListener("click", () => {
    if (sel.crossBoardJob) return;
    const cost = 35 * sel.skillRank;
    if (sel.shards < cost) return;
    sel.shards -= cost; sel.skillRank++;
    showToast(`${sel.name.toUpperCase()}: ${sel.signature} → RANK ${sel.skillRank}!`, sel.accent);
    refreshAllUi();
  }));
  gearEl.querySelectorAll("[data-dossier-stance]").forEach(btn => btn.addEventListener("click", () => {
    sel.stance = btn.dataset.dossierStance;
    renderInventoryTab();
  }));

  // 4. Slot Filter Tabs + Live Slot Counts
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

  // 5. Filter + Sort Armory Vault Grid
  let filtered = game.inventory.filter(it => game.slotFilter === "all" || it.slot === game.slotFilter);
  if (game.armoryOnlyLicensed) filtered = filtered.filter(it => canRunnerEquip(sel, it));
  if (game.armoryOnlyUpgrades) filtered = filtered.filter(it => itemPowerScore(it) > itemPowerScore(sel.equip[it.slot]));

  const sortMode = game.armorySort || "upgrade";
  filtered = [...filtered].sort((a, b) => {
    if (sortMode === "power") return itemPowerScore(b) - itemPowerScore(a);
    if (sortMode === "rarity") return (b.rarityIdx - a.rarityIdx) || (itemPowerScore(b) - itemPowerScore(a));
    if (sortMode === "tier") return (b.waveTier - a.waveTier) || (b.rarityIdx - a.rarityIdx);
    if (sortMode === "newest") return b.id - a.id;
    // Default "upgrade": licensed upgrades first, then delta desc, then power desc
    const aLic = canRunnerEquip(sel, a) ? 1 : 0;
    const bLic = canRunnerEquip(sel, b) ? 1 : 0;
    const aDelta = itemPowerScore(a) - itemPowerScore(sel.equip[a.slot]);
    const bDelta = itemPowerScore(b) - itemPowerScore(sel.equip[b.slot]);
    const aUp = aLic && aDelta > 0 ? 1 : 0;
    const bUp = bLic && bDelta > 0 ? 1 : 0;
    if (bUp !== aUp) return bUp - aUp;
    if (bLic !== aLic) return bLic - aLic;
    return (bDelta - aDelta) || (itemPowerScore(b) - itemPowerScore(a));
  });

  const hasExtraFilters = game.slotFilter !== "all" || game.armoryOnlyLicensed || game.armoryOnlyUpgrades;
  const invEl = document.getElementById("inventory-grid");
  invEl.innerHTML = filtered.length ? filtered.map(it => {
    const rar = RARITIES[it.rarityIdx], rarCol = rarityColorVar(it.rarityIdx);
    const sub = it.subtype ? EQUIP_SUBTYPES[it.subtype] : null;
    const licensed = canRunnerEquip(sel, it);
    const currentEquipped = sel.equip[it.slot] || null;
    const delta = itemPowerScore(it) - itemPowerScore(currentEquipped);
    const deltaPill = !currentEquipped
      ? `<span class="pwr-delta pwr-delta--up" title="Fills empty ${it.slot} slot on ${sel.name}">★ EMPTY SLOT</span>`
      : delta > 0
        ? `<span class="pwr-delta pwr-delta--up" title="Upgrade vs. ${sel.name}'s equipped ${it.slot}">▲ UPGRADE</span>`
        : delta < 0
          ? `<span class="pwr-delta pwr-delta--down" title="Lower rating than ${sel.name}'s equipped ${it.slot}">▼ LOWER</span>`
          : `<span class="pwr-delta pwr-delta--even">= EVEN</span>`;
    const scrap = itemScrapReward(it);
    const isFragScrap = scrap.currency === "shards";
    const scrapLbl = isFragScrap ? `Scrap +${scrap.amount} DD` : `Scrap +元${scrap.amount}`;
    const slotLabel = it.slot === "rig" ? "ACCESSORY" : it.slot.toUpperCase();

    return `<article class="gear-card ${licensed ? "" : "is-locked"}" style="--item-color:${rarCol}">
      <div class="space-y-2">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="gear-slot-icon" aria-hidden="true">${SLOT_ICONS[it.slot]}</span>
            <div class="min-w-0">
              <div class="font-display text-sm font-bold leading-tight truncate" style="color:${rarCol}">${it.name}${it.level > 1 ? ` +${it.level - 1}` : ""}</div>
              <div class="font-mono text-[0.68rem] text-[var(--muted-foreground)] mt-0.5">${rar.name.toUpperCase()} ${slotLabel} • <strong>TIER ${it.waveTier}</strong></div>
            </div>
          </div>
          ${deltaPill}
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          ${sub ? `<span class="arcade-badge ${licensed ? "arcade-badge--success" : "arcade-badge--error"}">${licensed ? `✓ ${sub.label}` : `🔒 Needs ${sub.label}`}</span>` : ""}
          ${it.rangeClass ? `<span class="arcade-badge" style="color:${rangeColorVar(it.rangeClass)};border-color:color-mix(in srgb, ${rangeColorVar(it.rangeClass)} 40%, var(--border));">${RANGE_ICONS[it.rangeClass] || ""}<span>${RANGE_CLASSES[it.rangeClass].short}</span></span>` : ""}
        </div>

        ${renderItemStatChips(it, currentEquipped)}

        ${it.mod ? `<div class="mod-chip" title="${it.mod.desc}">⚡ ${it.mod.label}</div>` : ""}
      </div>

      <div class="flex items-center gap-1.5 pt-2 border-t border-[var(--border)]">
        <button type="button" data-equip="${it.id}" ${licensed ? "" : "disabled"} class="arcade-btn arcade-btn-sm flex-1 ${licensed && delta > 0 ? "arcade-btn-primary" : ""}">
          ${licensed ? `Equip on ${sel.name}` : `License Required`}
        </button>
        <button type="button" data-salvage="${it.id}" class="arcade-btn arcade-btn-sm tabular-nums ${isFragScrap ? "text-shards" : "text-nuyen"}" title="${isFragScrap ? `Scrap Tier ${it.waveTier} item for Personal DD Fragments on ${sel.name}` : `Scrap Tier ${it.waveTier} item for Shared Squad 元 Chips`}">
          ${scrapLbl}
        </button>
      </div>
    </article>`;
  }).join("") : `
    <div class="col-span-full arcade-card p-8 text-center space-y-2">
      <div class="font-display text-sm font-bold tracking-wider text-[var(--foreground)]">
        ${game.inventory.length ? "NO MATCHING GEAR IN ARMORY" : "ARMORY VAULT EMPTY"}
      </div>
      <p class="text-xs text-[var(--muted-foreground)] max-w-sm mx-auto">
        ${game.inventory.length
          ? "Active filters are hiding items in your vault. Reset filters to view all gear or switch Runners."
          : "Deploy on a Fixer Gig to earn combat loot drops and upgrade your squad."}
      </p>
      ${hasExtraFilters && game.inventory.length ? `<button type="button" id="btn-inv-reset-filters" class="arcade-btn arcade-btn-sm mt-1">Reset Filters (${game.inventory.length})</button>` : ""}
    </div>`;

  const resetBtn = document.getElementById("btn-inv-reset-filters");
  if (resetBtn) resetBtn.addEventListener("click", () => {
    game.slotFilter = "all";
    game.armoryOnlyLicensed = false;
    game.armoryOnlyUpgrades = false;
    renderInventoryTab();
  });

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
    showToast(`SCRAPPED T${it.waveTier} ${it.name} → ${rw.currency === "shards" ? `+${rw.amount} DD FRAGMENTS (${sel.name.toUpperCase()})` : `+元${rw.amount} CHIPS`}`, rw.currency === "shards" ? "var(--shards)" : "var(--nuyen)");
    refreshAllUi();
  }));
}
