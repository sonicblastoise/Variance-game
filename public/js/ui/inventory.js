// js/ui/inventory.js - UI renderers: inventory tab
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

function renderInventoryTab() {
  if (game.mode !== "management" || game.mtab !== "squad") return;
  const bm = computeTotalMods(), squadEl = document.getElementById("squad-slots-list");
  const active = activeRunners(), modBenchUnlocked = hasModSplicerAccess();
  const sel = game.roster.find(r => r.id === game.selectedRunnerId) || game.roster[0];

  document.getElementById("scrap-economy-banner").innerHTML = `Scrap Economy: <strong style="color:#ffbe2e;">Tier 1–3 → Shared ¥ Nuyen</strong> • <strong style="color:#1cf2ff;">Tier 4+ → Personal Shards for ${sel.name}</strong>`;

  squadEl.innerHTML = active.map((r, idx) => {
    const st = computeRunnerStats(r, bm), rc = RANGE_CLASSES[runnerWeaponRange(r)], selected = sel.id === r.id;
    return `<div data-selrunner="${r.id}" class="p-2.5 rounded border cursor-pointer ${selected ? "bg-[var(--content)] border-[var(--primary)]" : "bg-[var(--background)] border-[var(--border)] hover:border-[var(--primary)]"}">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${r.accent}"></span>
          <span class="font-mono text-xs font-bold truncate">${idx + 1}. ${r.name}</span>
          <span class="px-1.5 rounded text-xs font-mono" style="background:${rc.color}22;color:${rc.color};">${rc.short}</span>
          <span class="text-xs font-mono" style="color:#1cf2ff;">${r.shards}S</span>
          ${r.degradedSlots.size ? `<span class="text-xs font-mono" style="color:#ff5566;" title="Degraded gear slot(s)">⚠</span>` : ""}
        </div>
        ${active.length > 1 ? `<button data-bench="${r.id}" class="px-1.5 py-0.5 rounded text-xs font-mono border border-[var(--border)] text-[var(--muted-foreground)] hover:border-[var(--warning)] cursor-pointer">Bench</button>` : `<span class="font-mono text-xs text-[var(--muted-foreground)]">Leader</span>`}
      </div>
      <div class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs font-mono text-[var(--muted-foreground)] tabular-nums">
        <span>DMG ${st.dmg}</span><span>SPD ${st.atkSpd.toFixed(2)}/s</span><span>CRIT ${Math.round(st.critChance * 100)}%</span><span>ARM ${st.armor}</span><span>THR ${st.threat.toFixed(1)}</span>
      </div>
    </div>`;
  }).join("") + (active.length < 5 ? `<div class="p-2 rounded border border-dashed border-[var(--border)] text-xs font-mono text-[var(--muted-foreground)] text-center">Open Squad Slots: ${5 - active.length} — Recruit via <strong>Neon Tavern</strong> or Lv.3+ venues.</div>` : "");

  squadEl.querySelectorAll("[data-selrunner]").forEach(el => el.addEventListener("click", () => { game.selectedRunnerId = el.dataset.selrunner; game.boardRunnerId = el.dataset.selrunner; refreshAllUi(); }));
  squadEl.querySelectorAll("[data-bench]").forEach(btn => btn.addEventListener("click", e => {
    e.stopPropagation(); if (game.activeIds.length <= 1) return;
    game.activeIds = game.activeIds.filter(id => id !== btn.dataset.bench); refreshAllUi();
  }));

  const benched = benchedRunners(), bWrap = document.getElementById("bench-slots-wrap");
  if (benched.length) {
    bWrap.classList.remove("hidden");
    document.getElementById("bench-slots-list").innerHTML = benched.map(r => {
      const canAdd = !r.crossBoardJob && game.activeIds.length < 5;
      return `<div class="p-2 rounded bg-[var(--background)] border border-[var(--border)] flex items-center justify-between gap-2 text-xs font-mono">
        <span style="color:${r.accent}">${r.name} (${r.crossBoardJob ? `🏥 Surgery ${r.crossBoardJob.daysLeft}d` : r.role})</span>
        <button data-activate="${r.id}" ${canAdd ? "" : "disabled"} class="px-2 py-0.5 rounded font-bold ${canAdd ? "bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer" : "bg-[var(--content)] text-[var(--muted-foreground)] opacity-50 cursor-not-allowed"}">${r.crossBoardJob ? "In Surgery" : canAdd ? "Add to Active" : "Full (5/5)"}</button>
      </div>`;
    }).join("");
    bWrap.querySelectorAll("[data-activate]").forEach(btn => btn.addEventListener("click", () => {
      const r = game.roster.find(x => x.id === btn.dataset.activate);
      if (r && !r.crossBoardJob && game.activeIds.length < 5) { game.activeIds.push(r.id); refreshAllUi(); }
    }));
  } else bWrap.classList.add("hidden");

  const selRange = RANGE_CLASSES[runnerWeaponRange(sel)];
  const gearEl = document.getElementById("runner-gear-panel");
  gearEl.innerHTML = `
    <div class="flex items-center justify-between gap-1"><span class="font-mono text-xs font-bold" style="color:${sel.accent}">${sel.name.toUpperCase()} — LOADOUT (${sel.shards}S)</span><span class="text-xs font-mono" style="color:${selRange.color}">${selRange.label}</span></div>
    <div class="space-y-1.5 pt-1">
      ${["weapon", "rig", "armor"].map(slot => {
        const it = sel.equip[slot], lbl = slot === "rig" ? "ACCESSORY" : slot.toUpperCase();
        const isDeg = sel.degradedSlots.has(slot);
        if (!it) return `<div class="p-2 rounded bg-[var(--background)] border border-dashed ${isDeg ? "border-[#ff5566]" : "border-[var(--border)]"} text-xs font-mono text-[var(--muted-foreground)]">${lbl}: Empty${isDeg ? ` <span style="color:#ff5566;">[⚠ DEGRADED SLOT]</span>` : ""}</div>`;
        const rar = RARITIES[it.rarityIdx], upCost = itemUpgradeCost(it), canUp = sel.shards >= upCost;
        const sub = it.subtype ? EQUIP_SUBTYPES[it.subtype] : null;
        const canSplice = modBenchUnlocked && game.nuyen >= 75 && sel.shards >= 20;
        const needsRepair = isDeg && it.durability < 100;
        const repCost = Math.max(15, Math.round((100 - it.durability) * 1.2));
        return `<div class="p-2 rounded bg-[var(--background)] border flex items-center justify-between gap-2" style="border-color:${isDeg ? "#ff5566" : rar.color + "88"}">
          <div class="min-w-0">
            <div class="font-mono text-xs font-bold flex items-center gap-1.5 flex-wrap"><span style="color:${rar.color}">[${lbl}] ${it.name} +${it.level - 1}</span>${sub ? `<span class="px-1.5 rounded text-xs" style="background:#ffbe2e22;color:#ffbe2e;">${sub.label}</span>` : ""}</div>
            <div class="text-xs font-mono text-[var(--muted-foreground)] truncate">${formatItemStats(it)}</div>
            ${isDeg ? `<div class="text-xs font-mono" style="color:${it.durability < 60 ? "#ff5566" : "#ffbe2e"};">⚠ DEGRADED SLOT • Durability: ${it.durability}%</div>` : ""}
            ${it.mod ? `<div class="text-xs font-mono" style="color:#b46eff">⚡ ${it.mod.label}</div>` : ""}
          </div>
          <div class="shrink-0 flex flex-col gap-1">
            <button data-upgrade="${slot}" ${canUp ? "" : "disabled"} class="px-2 py-0.5 text-xs font-mono rounded border ${canUp ? "border-[var(--primary)] text-[var(--primary)] cursor-pointer" : "border-[var(--border)] text-[var(--muted-foreground)] opacity-50 cursor-not-allowed"}">+1 (${upCost}S)</button>
            ${needsRepair ? `<button data-repair="${slot}" ${game.nuyen >= repCost ? "" : "disabled"} class="px-2 py-0.5 text-xs font-mono rounded border ${game.nuyen >= repCost ? "border-[#ffbe2e] text-[#ffbe2e] cursor-pointer" : "border-[var(--border)] opacity-50 cursor-not-allowed"}">Repair ¥${repCost}</button>` : ""}
            ${modBenchUnlocked ? `<button data-splice="${slot}" ${canSplice ? "" : "disabled"} class="px-2 py-0.5 text-xs font-mono rounded border ${canSplice ? "border-[#b46eff] text-[#b46eff] cursor-pointer" : "border-[var(--border)] text-[var(--muted-foreground)] opacity-50 cursor-not-allowed"}">${it.mod ? "Re-Mod" : "+Mod"}</button>` : ""}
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
    showToast(`REPAIRED ${it.name.toUpperCase()} TO 100%!`, "#24ff8a"); refreshAllUi();
  }));
  gearEl.querySelectorAll("[data-splice]").forEach(btn => btn.addEventListener("click", () => {
    const it = sel.equip[btn.dataset.splice]; if (!it || !hasModSplicerAccess()) return;
    if (game.nuyen < 75 || sel.shards < 20) return;
    game.nuyen -= 75; sel.shards -= 20;
    const choices = ITEM_MODS.filter(m => !it.mod || m.key !== it.mod.key);
    it.mod = choices[Math.floor(Math.random() * choices.length)];
    showToast(`RIPPERDOC MOD SPLICED: ${it.mod.label.toUpperCase()}!`, "#b46eff"); refreshAllUi();
  }));

  document.querySelectorAll(".slotfilter-btn").forEach(btn => {
    const act = btn.dataset.slotfilter === game.slotFilter;
    btn.className = `slotfilter-btn px-2.5 py-1 text-xs font-mono rounded border cursor-pointer ${act ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] font-bold" : "bg-[var(--card)] border-[var(--border)] text-[var(--foreground)]"}`;
  });

  const filtered = game.inventory.filter(it => game.slotFilter === "all" || it.slot === game.slotFilter);
  const invEl = document.getElementById("inventory-grid");
  invEl.innerHTML = filtered.length ? filtered.map(it => {
    const rar = RARITIES[it.rarityIdx], sub = it.subtype ? EQUIP_SUBTYPES[it.subtype] : null;
    const licensed = canRunnerEquip(sel, it);
    const delta = itemPowerScore(it) - itemPowerScore(sel.equip[it.slot]);
    const deltaBadge = delta > 0 ? `<span class="font-bold" style="color:#24ff8a">+${delta} PWR</span>` : delta < 0 ? `<span style="color:#ff5577">${delta} PWR</span>` : `<span class="text-[var(--muted-foreground)]">±0</span>`;
    const scrap = itemScrapReward(it);
    const scrapLbl = scrap.currency === "shards" ? `+${scrap.amount}S (${sel.name})` : `+¥${scrap.amount}`;
    return `<div class="p-2.5 rounded bg-[var(--card)] border flex flex-col justify-between gap-2" style="border-color:${rar.color}66">
      <div class="space-y-0.5">
        <div class="flex items-center justify-between gap-1"><span class="font-mono text-xs font-bold truncate" style="color:${rar.color}">${it.name}</span><span class="font-mono text-xs shrink-0">${deltaBadge}</span></div>
        <div class="text-xs font-mono text-[var(--muted-foreground)] flex items-center gap-1.5 flex-wrap">
          <span>${rar.name} ${it.slot === "rig" ? "ACC" : it.slot.toUpperCase()} • <strong>T${it.waveTier}</strong></span>
          ${sub ? `<span class="px-1.5 rounded text-xs" style="background:${licensed ? "#24ff8a22" : "#ff446622"};color:${licensed ? "#24ff8a" : "#ff6677"};">${licensed ? `✓ ${sub.label}` : `🔒 Needs ${sub.label}`}</span>` : ""}
        </div>
        <div class="text-xs font-mono">${formatItemStats(it)}</div>
        ${it.mod ? `<div class="text-xs font-mono" style="color:#b46eff">⚡ ${it.mod.label}</div>` : ""}
      </div>
      <div class="flex items-center gap-1.5 pt-1">
        <button data-equip="${it.id}" ${licensed ? "" : "disabled"} class="flex-1 px-2 py-1 text-xs font-mono font-semibold rounded border ${licensed ? "bg-[var(--content)] border-[var(--primary)] text-[var(--primary)] cursor-pointer" : "bg-[var(--background)] border-[var(--border)] text-[var(--muted-foreground)] opacity-50 cursor-not-allowed"}">${licensed ? `Equip on ${sel.name}` : `No ${sub ? sub.label : ""} Lic.`}</button>
        <button data-salvage="${it.id}" class="px-2 py-1 text-xs font-mono rounded bg-[var(--content)] border border-[var(--border)] cursor-pointer" style="color:${scrap.currency === "shards" ? "#1cf2ff" : "#ffbe2e"};">${scrapLbl}</button>
      </div>
    </div>`;
  }).join("") : `<div class="col-span-full p-6 text-center text-xs font-mono text-[var(--muted-foreground)] bg-[var(--card)] border border-[var(--border)] rounded">No items here — deploy on a Fixer Gig or buy a Crate (¥110)!</div>`;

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
    showToast(`SCRAPPED T${it.waveTier} ${it.name} → ${rw.currency === "shards" ? `+${rw.amount} SHARDS TO ${sel.name.toUpperCase()}` : `+¥${rw.amount}`}`, rw.currency === "shards" ? "#1cf2ff" : "#ffbe2e");
    refreshAllUi();
  }));
}
