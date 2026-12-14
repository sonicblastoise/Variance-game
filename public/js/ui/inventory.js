// js/ui/inventory.js - UI renderers: Squad & Gear tab (Neo-Arcade Sprawl)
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

function renderInventoryTab() {
  if (game.mode !== "management" || game.mtab !== "squad") return;
  const bm = computeTotalMods(), squadEl = document.getElementById("squad-slots-list");
  const active = activeRunners(), modBenchUnlocked = hasModSplicerAccess();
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

  document.getElementById("scrap-economy-banner").innerHTML = `
    <span class="arcade-badge arcade-badge--nuyen">T1–3 SCRAP → SHARED ¥ NUYEN</span>
    <span class="arcade-badge arcade-badge--shards">T4+ SCRAP → PERSONAL SHARDS FOR ${sel.name.toUpperCase()}</span>
  `;

  // 1. Active Squad Roster Cards
  squadEl.innerHTML = active.map((r, idx) => {
    const st = computeRunnerStats(r, bm);
    const rangeId = runnerWeaponRange(r), rc = RANGE_CLASSES[rangeId], rcCol = rangeColorVar(rangeId);
    const selected = sel.id === r.id;
    const hpPct = Math.max(0, Math.min(100, Math.round((r.hp / Math.max(1, st.maxHp)) * 100)));
    const hpCol = hpPct < 35 ? "var(--error)" : hpPct < 70 ? "var(--warning)" : "var(--success)";

    return `<div data-selrunner="${r.id}" class="roster-card ${selected ? "is-selected" : ""}" style="--runner-accent:${r.accent}">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <span class="roster-slot-num">${idx + 1}</span>
          <span class="font-display text-sm font-bold tracking-wide truncate">${r.name}</span>
          <span class="arcade-badge" style="color:${rcCol};border-color:color-mix(in srgb, ${rcCol} 45%, var(--border));background:color-mix(in srgb, ${rcCol} 12%, var(--content));" title="${rc.label} Range Band">
            ${RANGE_ICONS[rangeId] || ""}<span>${rc.short}</span>
          </span>
          ${r.degradedSlots.size ? `<span class="arcade-badge arcade-badge--error" title="Has ${r.degradedSlots.size} degraded equipment slot(s) from Cross-Board Surgery">⚠ DEG</span>` : ""}
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <span class="font-mono text-xs font-bold tabular-nums text-shards">${r.shards}S</span>
          ${r.cores > 0 ? `<span class="font-mono text-xs font-bold tabular-nums text-cores">${r.cores}C</span>` : ""}
          ${active.length > 1
            ? `<button type="button" data-bench="${r.id}" class="arcade-btn arcade-btn-sm">Bench</button>`
            : `<span class="arcade-badge">LEADER</span>`}
        </div>
      </div>

      <div class="mt-2 flex items-center gap-2">
        <div class="arcade-meter flex-1" style="height:6px;">
          <div class="arcade-meter-fill" style="width:${hpPct}%;--meter-color:${hpCol};"></div>
        </div>
        <span class="font-mono text-[0.68rem] text-[var(--muted-foreground)] tabular-nums shrink-0">${Math.round(r.hp)}/${st.maxHp} HP</span>
      </div>

      <div class="mt-2 stat-chip-row">
        <span class="stat-chip"><span class="stat-chip-k">DMG</span><span class="stat-chip-v">${st.dmg}</span></span>
        <span class="stat-chip"><span class="stat-chip-k">SPD</span><span class="stat-chip-v">${st.atkSpd.toFixed(2)}/s</span></span>
        <span class="stat-chip"><span class="stat-chip-k">CRIT</span><span class="stat-chip-v">${Math.round(st.critChance * 100)}%</span></span>
        <span class="stat-chip"><span class="stat-chip-k">ARM</span><span class="stat-chip-v">${st.armor}</span></span>
        <span class="stat-chip"><span class="stat-chip-k">THR</span><span class="stat-chip-v">${st.threat.toFixed(1)}</span></span>
      </div>
    </div>`;
  }).join("") + (active.length < 5
    ? `<div class="p-2.5 rounded-lg border-2 border-dashed border-[var(--border)] bg-[var(--background)]/50 text-xs text-[var(--muted-foreground)] flex items-center justify-between gap-2">
        <span class="font-display font-bold tracking-wider">OPEN SQUAD SLOTS: ${5 - active.length}</span>
        <span class="font-mono text-[0.7rem]">Recruit via Neon Tavern or Lv.3+ venues</span>
      </div>`
    : "");

  squadEl.querySelectorAll("[data-selrunner]").forEach(el => el.addEventListener("click", () => {
    game.selectedRunnerId = el.dataset.selrunner;
    game.boardRunnerId = el.dataset.selrunner;
    refreshAllUi();
  }));
  squadEl.querySelectorAll("[data-bench]").forEach(btn => btn.addEventListener("click", e => {
    e.stopPropagation();
    if (game.activeIds.length <= 1) return;
    game.activeIds = game.activeIds.filter(id => id !== btn.dataset.bench);
    refreshAllUi();
  }));

  // 2. Safehouse Bench
  const benched = benchedRunners(), bWrap = document.getElementById("bench-slots-wrap");
  if (benched.length) {
    bWrap.classList.remove("hidden");
    document.getElementById("bench-slots-list").innerHTML = benched.map(r => {
      const canAdd = !r.crossBoardJob && game.activeIds.length < 5;
      return `<div class="bench-row">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${r.accent}"></span>
          <span class="font-display text-xs font-bold truncate">${r.name}</span>
          ${r.crossBoardJob
            ? `<span class="arcade-badge arcade-badge--cores">SURGERY ${r.crossBoardJob.daysLeft}d</span>`
            : `<span class="font-mono text-[0.7rem] text-[var(--muted-foreground)] truncate">${r.role}</span>`}
        </div>
        <button type="button" data-activate="${r.id}" ${canAdd ? "" : "disabled"} class="arcade-btn arcade-btn-sm ${canAdd ? "arcade-btn-primary" : ""}">
          ${r.crossBoardJob ? "Recovering" : canAdd ? "Swap In" : "Squad Full"}
        </button>
      </div>`;
    }).join("");
    bWrap.querySelectorAll("[data-activate]").forEach(btn => btn.addEventListener("click", () => {
      const r = game.roster.find(x => x.id === btn.dataset.activate);
      if (r && !r.crossBoardJob && game.activeIds.length < 5) { game.activeIds.push(r.id); refreshAllUi(); }
    }));
  } else bWrap.classList.add("hidden");

  // 3. Selected Runner Equipped Loadout Panel
  const selRangeId = runnerWeaponRange(sel), selRange = RANGE_CLASSES[selRangeId], selRangeCol = rangeColorVar(selRangeId);
  const gearEl = document.getElementById("runner-gear-panel");
  gearEl.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-3 h-3 rounded-full shrink-0" style="background:${sel.accent}"></span>
        <span class="font-display text-sm font-bold tracking-wide truncate">${sel.name.toUpperCase()} LOADOUT</span>
        <span class="arcade-badge" style="color:${selRangeCol};border-color:color-mix(in srgb, ${selRangeCol} 45%, var(--border));">
          ${RANGE_ICONS[selRangeId] || ""}<span>${selRange.label}</span>
        </span>
      </div>
      <div class="flex items-center gap-1.5">
        <span class="arcade-badge arcade-badge--shards tabular-nums">${sel.shards}S</span>
        ${modBenchUnlocked
          ? `<span class="arcade-badge" style="color:var(--mod-accent);border-color:color-mix(in srgb, var(--mod-accent) 45%, var(--border));" title="Ripperdoc Mod Splicer active: ¥75 + 20S">⚡ SPLICER</span>`
          : ""}
      </div>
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
        const rar = RARITIES[it.rarityIdx], rarCol = rarityColorVar(it.rarityIdx);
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

          <div class="shrink-0 flex flex-col gap-1.5">
            <button type="button" data-upgrade="${slot}" ${canUp ? "" : "disabled"} class="arcade-btn arcade-btn-sm ${canUp ? "arcade-btn-primary" : ""}" title="Upgrade item stats using ${sel.name}'s Personal Shards">
              +1 (${upCost}S)
            </button>
            ${needsRepair ? `
              <button type="button" data-repair="${slot}" ${game.nuyen >= repCost ? "" : "disabled"} class="arcade-btn arcade-btn-sm arcade-btn-warning" title="Restore durability to 100% using shared Squad Nuyen">
                Repair ¥${repCost}
              </button>` : ""}
            ${modBenchUnlocked ? `
              <button type="button" data-splice="${slot}" ${canSplice ? "" : "disabled"} class="arcade-btn arcade-btn-sm" style="${canSplice ? "color:var(--mod-accent);border-color:color-mix(in srgb, var(--mod-accent) 55%, var(--border));" : ""}" title="Splice or reroll Gear Mod (¥75 Squad + 20S Personal)">
                ${it.mod ? "Re-Mod" : "+Mod"}
              </button>` : ""}
          </div>
        </div>`;
      }).join("")}
    </div>`;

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

  // 5. Inventory Vault Grid
  const filtered = game.inventory.filter(it => game.slotFilter === "all" || it.slot === game.slotFilter);
  const invEl = document.getElementById("inventory-grid");
  invEl.innerHTML = filtered.length ? filtered.map(it => {
    const rar = RARITIES[it.rarityIdx], rarCol = rarityColorVar(it.rarityIdx);
    const sub = it.subtype ? EQUIP_SUBTYPES[it.subtype] : null;
    const licensed = canRunnerEquip(sel, it);
    const delta = itemPowerScore(it) - itemPowerScore(sel.equip[it.slot]);
    const deltaPill = delta > 0
      ? `<span class="pwr-delta pwr-delta--up" title="Power score vs. ${sel.name}'s current ${it.slot}">▲ +${delta}</span>`
      : delta < 0
        ? `<span class="pwr-delta pwr-delta--down" title="Power score vs. ${sel.name}'s current ${it.slot}">▼ ${delta}</span>`
        : `<span class="pwr-delta pwr-delta--even">= 0</span>`;
    const scrap = itemScrapReward(it);
    const isShardScrap = scrap.currency === "shards";
    const scrapLbl = isShardScrap ? `Scrap +${scrap.amount}S` : `Scrap +¥${scrap.amount}`;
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

        ${renderItemStatChips(it)}

        ${it.mod ? `<div class="mod-chip" title="${it.mod.desc}">⚡ ${it.mod.label}</div>` : ""}
      </div>

      <div class="flex items-center gap-1.5 pt-2 border-t border-[var(--border)]">
        <button type="button" data-equip="${it.id}" ${licensed ? "" : "disabled"} class="arcade-btn arcade-btn-sm flex-1 ${licensed && delta > 0 ? "arcade-btn-primary" : ""}">
          ${licensed ? `Equip on ${sel.name}` : `License Required`}
        </button>
        <button type="button" data-salvage="${it.id}" class="arcade-btn arcade-btn-sm tabular-nums ${isShardScrap ? "text-shards" : "text-nuyen"}" title="${isShardScrap ? `Scrap Tier ${it.waveTier} item for Personal Shards on ${sel.name}` : `Scrap Tier ${it.waveTier} item for Shared Squad Nuyen`}">
          ${scrapLbl}
        </button>
      </div>
    </article>`;
  }).join("") : `
    <div class="col-span-full arcade-card p-8 text-center space-y-2">
      <div class="font-display text-sm font-bold tracking-wider text-[var(--foreground)]">
        ${game.inventory.length ? `NO ${({ weapon: "WEAPONS", rig: "ACCESSORIES", armor: "ARMOR" }[game.slotFilter] || "ITEMS")} IN ARMORY` : "ARMORY VAULT EMPTY"}
      </div>
      <p class="text-xs text-[var(--muted-foreground)] max-w-sm mx-auto">
        ${game.inventory.length
          ? "Switch back to ALL to view items in other slots, or deploy on a Fixer Gig for new drops."
          : "Deploy on a Fixer Gig to earn combat loot drops and upgrade your squad."}
      </p>
      ${game.inventory.length ? `<button type="button" id="btn-inv-show-all" class="arcade-btn arcade-btn-sm mt-1">Show All (${game.inventory.length})</button>` : ""}
    </div>`;

  const showAllBtn = document.getElementById("btn-inv-show-all");
  if (showAllBtn) showAllBtn.addEventListener("click", () => { game.slotFilter = "all"; renderInventoryTab(); });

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
