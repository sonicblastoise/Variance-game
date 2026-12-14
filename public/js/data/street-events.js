// js/data/street-events.js - Random sprawl street events
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// 8. RANDOM SPRAWL STREET EVENTS
// =========================================================================
const RANDOM_EVENTS = [
  {
    title: "Midnight Fixer Drop",
    desc: "A courier slides a burner credstick across the counter before vanishing into the rain.",
    choices: [
      { label: "Cash Credstick (+¥150 Shared Nuyen)", fn: () => { game.nuyen += 150; showToast("EVENT: +¥150 SQUAD NUYEN!", "#ffbe2e"); } },
      { label: "Split Data Shards (+30 Personal Shards to Active Squad)", fn: () => { for (const r of activeRunners()) r.shards += 30; showToast("EVENT: +30 SHARDS TO EACH ACTIVE RUNNER!", "#1cf2ff"); } },
      { label: "Share Intel with Zero-Byte (+22 Zero-Byte Rep)", fn: () => { game.fixerRep.zerobyte += 22; showToast("EVENT: +22 ZERO-BYTE REP!", "#1cf2ff"); } },
    ],
  },
  {
    title: "Wandering Chrome Sensei",
    desc: "A scarred ex-Arasaka instructor stops by your block, offering one intense sparring clinic.",
    choices: [
      { label: "Spar with Active Squad (+2 DMG & +12 HP to Active)", fn: () => { for (const r of activeRunners()) { r.trainDmg += 2; r.trainHp += 12; } showToast("EVENT: ACTIVE SQUAD TRAINED (+2 DMG, +12 HP)!", "#24ff8a"); } },
      { label: "Buy His Tactical Logs (+20 Iron-Jaw Rep & +25 Shards/Runner)", fn: () => { game.fixerRep.ironjaw += 20; for (const r of activeRunners()) r.shards += 25; showToast("EVENT: +20 IRON-JAW REP & +25 SHARDS/RUNNER!", "#ff8c38"); } },
    ],
  },
  {
    title: "Corp Convoy Spill",
    desc: "A security drone crashed two blocks over, scattering high-grade Tier 4 prototype salvage.",
    choices: [
      { label: "Salvage Tier 4 Prototype Gear (Equip or Scrap for Shards!)", fn: () => { const it = rollItem(4, 2, 0.2); addLootItem(it); showToast(`EVENT: LOOTED T4 ${it.name.toUpperCase()}!`, "#c06cff"); } },
      { label: "Fence to Valkyrie (+¥170 & +18 Valkyrie Rep)", fn: () => { game.nuyen += 170; game.fixerRep.valkyrie += 18; showToast("EVENT: +¥170 & +18 VALKYRIE REP!", "#ff5566"); } },
    ],
  },
  {
    title: "Back-Alley Med-Drop",
    desc: "Dr. Chrome needs a quiet drop-off spot for an unmarked shipment of nanite injectors.",
    choices: [
      { label: "Cover the Drop (+25 Dr. Chrome Rep & Heal Squad Full)", fn: () => { game.fixerRep.chrome += 25; for (const r of game.roster) r.hp = r.maxHp; showToast("EVENT: +25 DR. CHROME REP & FULL HEAL!", "#24ff8a"); } },
      { label: "Take a Cut (+¥130 & +20 Shards to Active Squad)", fn: () => { game.nuyen += 130; for (const r of activeRunners()) r.shards += 20; showToast("EVENT: +¥130 & +20 SHARDS/RUNNER!", "#ffbe2e"); } },
    ],
  },
];

function maybeTriggerRandomEvent() {
  const bm = computeTotalMods();
  const chance = Math.min(0.85, 0.32 + (bm.eventChanceBonus || 0));
  if (Math.random() > chance) return;
  const ev = RANDOM_EVENTS[Math.floor(Math.random() * RANDOM_EVENTS.length)];
  document.getElementById("event-day-tag").textContent = `DAY ${game.day}`;
  document.getElementById("event-title").textContent = ev.title;
  document.getElementById("event-desc").textContent = ev.desc;
  const chEl = document.getElementById("event-choices");
  chEl.innerHTML = ev.choices.map((c, idx) => `
    <button data-evchoice="${idx}" class="w-full text-left px-3 py-2 rounded bg-[var(--content)] border border-[var(--border)] hover:border-[var(--warning)] text-xs font-mono font-bold cursor-pointer">
      ▸ ${c.label}
    </button>
  `).join("");
  chEl.querySelectorAll("[data-evchoice]").forEach(btn => btn.addEventListener("click", () => {
    ev.choices[Number(btn.dataset.evchoice)].fn();
    document.getElementById("event-modal").classList.add("hidden");
    refreshAllUi();
  }));
  document.getElementById("event-modal").classList.remove("hidden");
}

// =========================================================================
