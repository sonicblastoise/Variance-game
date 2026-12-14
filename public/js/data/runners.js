// js/data/runners.js - Runner recruitment: tavern neophytes + unique veterans
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// 6. RUNNER RECRUITMENT: TAVERN NEOPHYTES + LV.3+ UNIQUE VETERANS
// =========================================================================
const NEOPHYTE_HANDLES = ["Rook", "Jinx", "Kestrel", "Bram", "Vex", "Tango", "Pulse", "Mire", "Slick", "Echo-9", "Drift", "Kite"];
const NEOPHYTE_KITS = [
  { role: "Street Bruiser",  range: "melee",   subtype: "fist",      primaryBoard: "melee",   startNodeId: "m_lic_fist",      sigKind: "kodiak", signature: "Pneumatic Slam",  sigDesc: "[MELEE GAP-CLOSE] Frontline cleave + stagger shockwave", accent: "#ff9e44", body: "#352e3a", baseHp: 150, baseDmg: 14, baseAtkSpd: 0.90, baseCrit: 0.10, baseArmor: 5 },
  { role: "Alley Blade",     range: "melee",   subtype: "blades",    primaryBoard: "melee",   startNodeId: "m_lic_blades",    sigKind: "nyx",    signature: "Phantom Flurry",  sigDesc: "[MELEE GAP-CLOSE] Rapid 3-strike single-target burst",  accent: "#ff6ec7", body: "#361938", baseHp: 116, baseDmg: 14, baseAtkSpd: 1.34, baseCrit: 0.18, baseArmor: 3 },
  { role: "Riot Shielder",   range: "melee",   subtype: "blunt",     primaryBoard: "melee",   startNodeId: "m_lic_blunt",     sigKind: "kodiak", signature: "Shock Bash",      sigDesc: "[MELEE GAP-CLOSE] Staggering blunt impact + stun",     accent: "#4da6ff", body: "#1d2c44", baseHp: 162, baseDmg: 14, baseAtkSpd: 0.86, baseCrit: 0.10, baseArmor: 6 },
  { role: "Gutter Gunner",   range: "firearm", subtype: "sidearm",   primaryBoard: "firearm", startNodeId: "f_lic_sidearm",   sigKind: "cipher", signature: "Gauss Rail Shot", sigDesc: "[MID FIREARM] Heavy high-DMG armor-piercing slug",     accent: "#ffbe2e", body: "#2f2a1d", baseHp: 108, baseDmg: 18, baseAtkSpd: 0.84, baseCrit: 0.16, baseArmor: 2 },
  { role: "Script Kiddie",   range: "arcane",  subtype: "cyberdeck", primaryBoard: "arcane",  startNodeId: "a_lic_cyberdeck", sigKind: "vesper", signature: "Arc Bolt",        sigDesc: "[LONG TECH] Elemental deck surge + chain/DoT",         accent: "#40e0ff", body: "#1a2b44", baseHp: 104, baseDmg: 15, baseAtkSpd: 1.00, baseCrit: 0.12, baseArmor: 2 },
  { role: "Street Mystic",   range: "arcane",  subtype: "relic",     primaryBoard: "arcane",  startNodeId: "a_lic_relic",     sigKind: "vesper", signature: "Astral Bolt",     sigDesc: "[LONG MAGIC] Elemental relic blast + utility",         accent: "#d180ff", body: "#2b1c40", baseHp: 106, baseDmg: 16, baseAtkSpd: 0.96, baseCrit: 0.14, baseArmor: 2 },
];

const UNIQUE_VETERANS = [
  {
    id: "kodiak", reqBuilding: "armory", reqLevel: 3, costNuyen: 190,
    name: "Kodiak", role: "Veteran Brute-Vanguard", accent: "#ffaa1c", body: "#353b4a",
    defaultRangeClass: "melee", sigRangeClass: "melee", sigKind: "kodiak",
    primaryBoard: "melee", startNodeId: "m_lic_fist",
    preUnlocked: ["m_lic_fist", "m_vg_thr", "m_vg_dmg1"],
    startShards: 60,
    baseHp: 215, baseDmg: 19, baseAtkSpd: 0.86, baseCrit: 0.11, baseArmor: 9,
    trainHp: 45, trainDmg: 8, trainArmor: 3, trainCrit: 0.02, trainSpd: 0.04, skillRank: 3,
    signature: "Pneumatic Slam", sigDesc: "[MELEE GAP-CLOSE] Dashes in for frontline stagger cleave",
    traitName: "Ironclad Frontline", traitDesc: "+4 Armor & +50% Threat in Close range",
    starterGear: { slot: "weapon", subtype: "fist", name: "Kodiak's Hydraulic Knuckles", rarityIdx: 2 },
  },
  {
    id: "nyx", reqBuilding: "dojo", reqLevel: 3, costNuyen: 210,
    name: "Nyx", role: "Ghost Mono-Blade", accent: "#ff5cc5", body: "#3a1638",
    defaultRangeClass: "melee", sigRangeClass: "melee", sigKind: "nyx",
    primaryBoard: "melee", startNodeId: "m_lic_blades",
    preUnlocked: ["m_lic_blades", "m_nj_spd1", "m_nj_dmg1"],
    startShards: 65,
    baseHp: 130, baseDmg: 16, baseAtkSpd: 1.56, baseCrit: 0.24, baseArmor: 4,
    trainHp: 20, trainDmg: 7, trainArmor: 1, trainCrit: 0.08, trainSpd: 0.16, skillRank: 3,
    signature: "Phantom Flurry", sigDesc: "[MELEE GAP-CLOSE] Dashes in for rapid 3-strike burst",
    traitName: "Shadowstep", traitDesc: "+30% Crit DMG on melee executions",
    starterGear: { slot: "weapon", subtype: "blades", name: "Nyx's Whisper Katana", rarityIdx: 2 },
  },
  {
    id: "cipher", reqBuilding: "cafe", reqLevel: 3, costNuyen: 200,
    name: "Cipher", role: "Syndicate Marksman", accent: "#24ff8a", body: "#163029",
    defaultRangeClass: "firearm", sigRangeClass: "firearm", sigKind: "cipher",
    primaryBoard: "firearm", startNodeId: "f_lic_sidearm",
    preUnlocked: ["f_lic_sidearm", "f_mk_acc", "f_lic_rifle"],
    startShards: 65,
    baseHp: 112, baseDmg: 28, baseAtkSpd: 0.74, baseCrit: 0.28, baseArmor: 3,
    trainHp: 18, trainDmg: 10, trainArmor: 1, trainCrit: 0.09, trainSpd: 0.05, skillRank: 3,
    signature: "Gauss Rail Shot", sigDesc: "[MID FIREARM] Heavy armor-piercing rail beam + Exposed",
    traitName: "Zero-Day Optics", traitDesc: "+25% bonus DMG against Exposed targets",
    starterGear: { slot: "weapon", subtype: "rifle", name: "Cipher's Ghost Rail Rifle", rarityIdx: 2 },
  },
  {
    id: "sable", reqBuilding: "ripperdoc", reqLevel: 3, costNuyen: 195,
    name: "Sable", role: "Trauma Bio-Decker", accent: "#78a6ff", body: "#182848",
    defaultRangeClass: "arcane", sigRangeClass: "arcane", sigKind: "sable",
    primaryBoard: "arcane", startNodeId: "a_lic_cyberdeck",
    preUnlocked: ["a_lic_cyberdeck", "a_nr_siph", "a_nr_rot1"],
    startShards: 65,
    baseHp: 148, baseDmg: 16, baseAtkSpd: 1.10, baseCrit: 0.13, baseArmor: 5,
    trainHp: 55, trainDmg: 5, trainArmor: 4, trainCrit: 0.02, trainSpd: 0.05, skillRank: 3,
    signature: "Nanite Surge", sigDesc: "[LONG TECH] Heals lowest-HP Runner & fires hack volleys",
    traitName: "Field Triage", traitDesc: "Squad heals +12% extra HP between Gig waves",
    starterGear: { slot: "weapon", subtype: "cyberdeck", name: "Sable's Trauma Cyberdeck", rarityIdx: 2 },
  },
  {
    id: "zerocool", reqBuilding: "server", reqLevel: 3, costNuyen: 280,
    name: "Zero-Cool", role: "Astral Relic Prodigy", accent: "#d966ff", body: "#261240",
    defaultRangeClass: "arcane", sigRangeClass: "arcane", sigKind: "vesper",
    primaryBoard: "arcane", startNodeId: "a_lic_relic",
    preUnlocked: ["a_lic_relic", "a_mg_amp1", "a_el_volt"],
    committedElement: "volt",
    startShards: 80,
    baseHp: 120, baseDmg: 22, baseAtkSpd: 1.16, baseCrit: 0.22, baseArmor: 3,
    trainHp: 25, trainDmg: 11, trainArmor: 2, trainCrit: 0.07, trainSpd: 0.10, skillRank: 4,
    signature: "Astral Surge", sigDesc: "[LONG MAGIC] Volt-attuned relic cascades from backline",
    traitName: "Pre-Jacked Focus", traitDesc: "Starts every Gig at 100% Skill Charge",
    starterGear: { slot: "weapon", subtype: "relic", name: "Black-ICE Astral Scepter", rarityIdx: 3 },
  },
];

const VR_DOJO_DRILLS = [
  { id: "vr_apex", name: "VR Hyper-Combat Sim", energyCost: 34, nuyenCost: 36, color: "#b46eff",
    desc: "VR Dojo Advanced Drill: Pumps +4 DMG, +18 HP & +1.5% Crit at once!",
    apply: (r, mult) => { const d = Math.max(4, Math.round(4 * mult)), h = Math.max(16, Math.round(18 * mult)), c = +(0.015 * mult).toFixed(3); r.trainDmg += d; r.trainHp += h; r.trainCrit += c; return `+${d} DMG, +${h} HP, +${(c * 100).toFixed(1)}% Crit`; } },
];

const SKILL_STANCES = [
  { id: "overdrive", name: "Overdrive", color: "#ffaa1c", desc: "+30% Skill Power & +15% Charge Rate" },
  { id: "vampiric",  name: "Bio-Siphon", color: "#24ff8a", desc: "Signature skill heals Runner for 18% of DMG dealt" },
  { id: "breaker",   name: "ICE-Breaker", color: "#1cf2ff", desc: "Signature shreds +4 Armor & Stuns 1.2s" },
];

// =========================================================================
