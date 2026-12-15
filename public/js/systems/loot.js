// js/systems/loot.js - Loot, license-gated gear, degradation & scrap economy
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// 9. LOOT, LICENSE-GATED GEAR, DEGRADATION & SCRAP ECONOMY
// =========================================================================
const RARITIES = [
  { id: "common",    name: "Common",    color: "#9aa8bd", mult: 1.0,  affixes: 1, scrapBase: 24 },
  { id: "rare",      name: "Rare",      color: "#38b6ff", mult: 1.45, affixes: 2, scrapBase: 52 },
  { id: "epic",      name: "Epic",      color: "#c06cff", mult: 2.05, affixes: 3, scrapBase: 105 },
  { id: "prototype", name: "Prototype", color: "#ffaa1c", mult: 2.95, affixes: 4, scrapBase: 210 },
];

const AFFIX_POOL = [
  { key: "dmg", base: 5, scale: 1.35 }, { key: "hp", base: 24, scale: 1.4 },
  { key: "armor", base: 2, scale: 0.65 }, { key: "crit", base: 3, scale: 0.45 },
  { key: "haste", base: 4, scale: 0.55 }, { key: "skill", base: 6, scale: 0.8 },
];

const ITEM_MODS = [
  { key: "chain",     label: "Chain +1",            desc: "Signature chains +1 hostile" },
  { key: "bleed",     label: "Serrated +20% Bleed", desc: "Adds 20% Bleed DPS on hit" },
  { key: "lifesteal", label: "Siphon +4% Lifesteal",desc: "Heals 4% of damage dealt" },
  { key: "shards",    label: "Siphon +15% Shards",  desc: "+15% Personal Shard yield" },
];

let nextItemId = 1;
function rollItem(tier, minRarity = 0, luckBonus = 0, forcedSlot = null, forcedSubtype = null) {
  const slots = ["weapon", "rig", "armor"];
  const slot = forcedSlot || slots[Math.floor(Math.random() * slots.length)];
  const r = Math.random() + luckBonus * 0.22;
  const rIdx = Math.max(minRarity, r > 0.94 ? 3 : r > 0.77 ? 2 : r > 0.46 ? 1 : 0);
  const rar = RARITIES[rIdx];

  let subDef;
  if (forcedSubtype && EQUIP_SUBTYPES[forcedSubtype]) {
    subDef = EQUIP_SUBTYPES[forcedSubtype];
  } else {
    const slotPool = Object.values(EQUIP_SUBTYPES).filter(s => s.slot === slot);
    const pool = tier >= 3 ? slotPool : slotPool.filter(s => s.tier === 1 || Math.random() < 0.28);
    subDef = pool[Math.floor(Math.random() * pool.length)];
  }

  const name = subDef.names[Math.floor(Math.random() * subDef.names.length)];
  const dmgMul = subDef.dmgMult || 1.0;

  const stats = { dmg: 0, hp: 0, armor: 0, crit: 0, haste: 0, skill: 0 };
  const primKey = slot === "weapon" ? "dmg" : slot === "rig" ? "skill" : "hp";
  const prim = AFFIX_POOL.find(a => a.key === primKey);
  stats[primKey] = Math.max(1, Math.round((prim.base + tier * prim.scale) * rar.mult * dmgMul * (0.9 + Math.random() * 0.25)));
  if (slot === "armor") stats.armor = Math.max(1, Math.round((2 + tier * 0.55 + (subDef.id === "heavy_arm" ? 4 : subDef.id === "med_arm" ? 2 : 0)) * rar.mult));

  const secPool = AFFIX_POOL.filter(a => a.key !== primKey);
  for (let i = 1; i < rar.affixes; i++) {
    const p = secPool[Math.floor(Math.random() * secPool.length)];
    stats[p.key] += Math.max(1, Math.round((p.base + tier * p.scale * 0.65) * rar.mult * (0.85 + Math.random() * 0.3)));
  }
  const mod = rIdx >= 2 ? ITEM_MODS[Math.floor(Math.random() * ITEM_MODS.length)] : null;
  return {
    id: nextItemId++, slot, subtype: subDef.id,
    rangeClass: subDef.rangeClass || null, dmgType: subDef.dmgType || null,
    reqLicense: subDef.licenseId || null, name, rarityIdx: rIdx, level: 1, waveTier: tier,
    durability: 100, stats, mod,
  };
}

function itemPowerScore(it) {
  if (!it) return 0;
  const s = it.stats;
  return Math.round(s.dmg * 4.5 + s.hp * 0.55 + s.armor * 6 + s.crit * 5.2 + s.haste * 4.8 + s.skill * 3.5 + (it.mod ? 45 : 0));
}

// Tier 1-4 scraps to shared Chips (Nuyen); Tier 5+ scraps to personal DD Fragments (for selected Runner)
function itemScrapReward(it) {
  const base = RARITIES[it.rarityIdx].scrapBase * (1 + (it.waveTier - 1) * 0.22 + (it.level - 1) * 0.4);
  if (it.waveTier >= 5) return { currency: "shards", amount: Math.max(14, Math.round(base * 0.55)) };
  return { currency: "nuyen", amount: Math.max(15, Math.round(base * 1.15)) };
}

function scrapItemToEconomy(it, targetRunner = null) {
  const rw = itemScrapReward(it);
  if (rw.currency === "shards") {
    const rec = targetRunner || game.roster.find(r => r.id === game.selectedRunnerId) || game.roster[0];
    if (rec) rec.shards += rw.amount;
  } else {
    game.nuyen += rw.amount;
  }
  return rw;
}

function itemUpgradeCost(it) { return Math.round(25 * Math.pow(1.55, it.level - 1) * (1 + it.rarityIdx * 0.45)); }
function addLootItem(it) {
  if (game.autoSalvageCommon && it.rarityIdx === 0) { scrapItemToEconomy(it); return false; }
  if (game.inventory.length < 36) { game.inventory.unshift(it); return true; }
  scrapItemToEconomy(it); return false;
}

function runnerHoldsLicense(r, licId) {
  if (!licId) return true;
  if (licId === "lic_med_armor") return r.unlockedNodes.has("m_vg_arm") || r.unlockedNodes.has("f_rg_arm") || r.unlockedNodes.has("a_sv_arm");
  return r.unlockedNodes.has(licId);
}
function canRunnerEquip(r, it) {
  if (!r || !it) return false;
  return runnerHoldsLicense(r, it.reqLicense);
}

// =========================================================================
