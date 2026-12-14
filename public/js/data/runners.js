// js/data/runners.js - Runner recruitment: tavern neophytes + unique veterans
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// 6. FOUNDER CHARACTER CREATION CLASSES (12 BOARD QUADRANTS) & RUNNER RECRUITMENT
// =========================================================================
const FOUNDER_CALLSIGNS = ["Vesper", "Ash", "Wraith", "Kestrel", "Switch", "Halcyon", "Raze", "Onyx", "Glitch", "Siren", "Vector", "Vale"];

// Each class corresponds to one of the 12 4x4 quadrants across the 3 8x8 Class License Boards,
// restricting starting Tier-1 weapon proficiencies to the weapon licenses native/adjacent to that quadrant.
const FOUNDER_CLASSES = [
  // MELEE BOARD (Close)
  { id: "vanguard",    name: "Vanguard",        role: "Frontline Bruiser",   sub: "Stagger & Bruiser",       board: "melee",   range: "melee",   proficiencies: ["fist", "blunt"],               quadEntryNode: "m_vg_thr",   sigKind: "kodiak", signature: "Pneumatic Slam",  sigDesc: "[CLOSE MELEE] Frontline stagger cleave",          accent: "#24ff8a", body: "#19362b", baseHp: 168, baseDmg: 15, baseAtkSpd: 0.94, baseCrit: 0.12, baseArmor: 6 },
  { id: "ninja",       name: "Ninja",           role: "Melee Assassin",      sub: "Single-Target & Speed",   board: "melee",   range: "melee",   proficiencies: ["blades", "fist"],              quadEntryNode: "m_nj_spd1",  sigKind: "nyx",    signature: "Phantom Flurry",  sigDesc: "[CLOSE MELEE] Rapid 3-strike single-target burst", accent: "#1cf2ff", body: "#182d3f", baseHp: 124, baseDmg: 15, baseAtkSpd: 1.38, baseCrit: 0.20, baseArmor: 3 },
  { id: "shield",      name: "Shield",          role: "Heavy Tank",          sub: "Mitigation, Threat & CC", board: "melee",   range: "melee",   proficiencies: ["blunt", "fist"],               quadEntryNode: "m_sh_thr1",  sigKind: "kodiak", signature: "Shock Bash",      sigDesc: "[CLOSE MELEE] Taunting shockwave + stagger",      accent: "#4da6ff", body: "#1b2b44", baseHp: 184, baseDmg: 14, baseAtkSpd: 0.88, baseCrit: 0.10, baseArmor: 8 },
  { id: "juggernaut",  name: "Juggernaut",      role: "Siege Crusher",       sub: "Two-Hand & Crush",        board: "melee",   range: "melee",   proficiencies: ["blunt", "blades"],             quadEntryNode: "m_jg_dmg1",  sigKind: "kodiak", signature: "Seismic Maul",    sigDesc: "[CLOSE MELEE] Heavy armor-scaled crush",          accent: "#ffaa1c", body: "#38291a", baseHp: 176, baseDmg: 18, baseAtkSpd: 0.82, baseCrit: 0.12, baseArmor: 7 },

  // FIREARM BOARD (Mid)
  { id: "marksman",    name: "Marksman",        role: "Precision Sniper",    sub: "High DMG · Low RoF",      board: "firearm", range: "firearm", proficiencies: ["rifle", "sidearm"],            quadEntryNode: "f_mk_acc",   sigKind: "cipher", signature: "Deadeye Shot",    sigDesc: "[MID FIREARM] Armor-piercing shot + Exposed",     accent: "#ffaa1c", body: "#332818", baseHp: 114, baseDmg: 22, baseAtkSpd: 0.82, baseCrit: 0.20, baseArmor: 2 },
  { id: "ranger",      name: "Ranger",          role: "Mid Skirmisher",      sub: "Shotguns & Skirmish",     board: "firearm", range: "firearm", proficiencies: ["shotgun", "sidearm"],          quadEntryNode: "f_rg_qdraw", sigKind: "nyx",    signature: "Flechette Volley",sigDesc: "[MID FIREARM] Rapid 3-shell burst",               accent: "#24ff8a", body: "#1b3326", baseHp: 132, baseDmg: 18, baseAtkSpd: 0.98, baseCrit: 0.15, baseArmor: 4 },
  { id: "saboteur",    name: "Saboteur",        role: "Tactical Disruptor",  sub: "Status Impairment",       board: "firearm", range: "firearm", proficiencies: ["sidearm", "rifle"],            quadEntryNode: "f_sb_crip",  sigKind: "cipher", signature: "Disruptor Slug",  sigDesc: "[MID FIREARM] Piercing round + Exposed",          accent: "#ff5566", body: "#381c24", baseHp: 122, baseDmg: 17, baseAtkSpd: 1.04, baseCrit: 0.17, baseArmor: 3 },
  { id: "operative",   name: "Field Operative", role: "Ordnance Specialist", sub: "Payload & Support",       board: "firearm", range: "firearm", proficiencies: ["shotgun", "rifle", "sidearm"], quadEntryNode: "f_op_dmg1",  sigKind: "cipher", signature: "Bunker Salvo",    sigDesc: "[MID FIREARM] Heavy ordnance strike + Exposed",   accent: "#b46eff", body: "#291c3d", baseHp: 140, baseDmg: 20, baseAtkSpd: 0.88, baseCrit: 0.14, baseArmor: 5 },

  // CYBERDECK / RELIC BOARD (Long)
  { id: "mage",        name: "Mage",            role: "Elemental Caster",    sub: "Relic AoE & Augment",     board: "arcane",  range: "arcane",  proficiencies: ["relic"],                       quadEntryNode: "a_mg_amp1",  sigKind: "vesper", signature: "Astral Bolt",     sigDesc: "[LONG RELIC] Elemental relic surge",              accent: "#1cf2ff", body: "#182c45", baseHp: 112, baseDmg: 17, baseAtkSpd: 1.00, baseCrit: 0.16, baseArmor: 2 },
  { id: "priest",      name: "Priest",          role: "Combat Medic",        sub: "Healing & Wards",         board: "arcane",  range: "arcane",  proficiencies: ["relic"],                       quadEntryNode: "a_pr_sk1",   sigKind: "sable",  signature: "Sanctuary Pulse", sigDesc: "[LONG RELIC] Mends lowest-HP ally + astral bolt", accent: "#ffbe2e", body: "#352c18", baseHp: 134, baseDmg: 15, baseAtkSpd: 1.02, baseCrit: 0.13, baseArmor: 4 },
  { id: "netrunner",   name: "Netrunner",       role: "Matrix Hacker",       sub: "Cyberdeck DoT & CC",      board: "arcane",  range: "arcane",  proficiencies: ["cyberdeck"],                   quadEntryNode: "a_nr_breach",sigKind: "vesper", signature: "Arc Bolt",        sigDesc: "[LONG DECK] Elemental cyberdeck surge",           accent: "#ff2da8", body: "#341832", baseHp: 118, baseDmg: 16, baseAtkSpd: 1.06, baseCrit: 0.15, baseArmor: 3 },
  { id: "sandevistan", name: "Sandevistan",     role: "Reflex Striker",      sub: "Hyper-Speed & Echo",      board: "arcane",  range: "arcane",  proficiencies: ["cyberdeck", "relic"],          quadEntryNode: "a_sv_spd1",  sigKind: "vesper", signature: "Overclock Surge", sigDesc: "[LONG TECH] High-tempo neural discharge",         accent: "#ff8c38", body: "#382216", baseHp: 116, baseDmg: 16, baseAtkSpd: 1.24, baseCrit: 0.18, baseArmor: 3 },
];
const FOUNDER_CLASS_BY_ID = Object.fromEntries(FOUNDER_CLASSES.map(c => [c.id, c]));

function runnerClassInfo(r) {
  if (r && r.classId && FOUNDER_CLASS_BY_ID[r.classId]) return FOUNDER_CLASS_BY_ID[r.classId];
  const byNode = {
    m_lic_fist: "vanguard", m_lic_blades: "ninja", m_lic_blunt: "shield",
    f_lic_sidearm: "saboteur", f_lic_rifle: "marksman", f_lic_shotgun: "ranger",
    a_lic_cyberdeck: "netrunner", a_lic_relic: "mage",
  };
  if (r && r.startNodeId && byNode[r.startNodeId]) return FOUNDER_CLASS_BY_ID[byNode[r.startNodeId]];
  const byBoard = { melee: "vanguard", firearm: "marksman", arcane: "netrunner" };
  return FOUNDER_CLASS_BY_ID[(r && byBoard[r.primaryBoard]) || "netrunner"];
}

const NEOPHYTE_HANDLES = ["Rook", "Jinx", "Kestrel", "Bram", "Vex", "Tango", "Pulse", "Mire", "Slick", "Echo-9", "Drift", "Kite"];
const NEOPHYTE_KITS = [
  { classId: "vanguard",  role: "Street Bruiser",  range: "melee",   subtype: "fist",      primaryBoard: "melee",   startNodeId: "m_lic_fist",      sigKind: "kodiak", signature: "Pneumatic Slam",  sigDesc: "[MELEE GAP-CLOSE] Frontline cleave + stagger shockwave", accent: "#ff9e44", body: "#352e3a", baseHp: 150, baseDmg: 14, baseAtkSpd: 0.90, baseCrit: 0.10, baseArmor: 5 },
  { classId: "ninja",     role: "Alley Blade",     range: "melee",   subtype: "blades",    primaryBoard: "melee",   startNodeId: "m_lic_blades",    sigKind: "nyx",    signature: "Phantom Flurry",  sigDesc: "[MELEE GAP-CLOSE] Rapid 3-strike single-target burst",  accent: "#ff6ec7", body: "#361938", baseHp: 116, baseDmg: 14, baseAtkSpd: 1.34, baseCrit: 0.18, baseArmor: 3 },
  { classId: "shield",    role: "Riot Shielder",   range: "melee",   subtype: "blunt",     primaryBoard: "melee",   startNodeId: "m_lic_blunt",     sigKind: "kodiak", signature: "Shock Bash",      sigDesc: "[MELEE GAP-CLOSE] Staggering blunt impact + stun",     accent: "#4da6ff", body: "#1d2c44", baseHp: 162, baseDmg: 14, baseAtkSpd: 0.86, baseCrit: 0.10, baseArmor: 6 },
  { classId: "marksman",  role: "Gutter Gunner",   range: "firearm", subtype: "sidearm",   primaryBoard: "firearm", startNodeId: "f_lic_sidearm",   sigKind: "cipher", signature: "Gauss Rail Shot", sigDesc: "[MID FIREARM] Heavy high-DMG armor-piercing slug",     accent: "#ffbe2e", body: "#2f2a1d", baseHp: 108, baseDmg: 18, baseAtkSpd: 0.84, baseCrit: 0.16, baseArmor: 2 },
  { classId: "ranger",    role: "Breach Scout",    range: "firearm", subtype: "shotgun",   primaryBoard: "firearm", startNodeId: "f_lic_shotgun",   sigKind: "nyx",    signature: "Flechette Volley",sigDesc: "[MID FIREARM] Rapid 3-shell skirmish burst",           accent: "#24ff8a", body: "#1b3326", baseHp: 124, baseDmg: 16, baseAtkSpd: 0.94, baseCrit: 0.13, baseArmor: 3 },
  { classId: "netrunner", role: "Script Kiddie",   range: "arcane",  subtype: "cyberdeck", primaryBoard: "arcane",  startNodeId: "a_lic_cyberdeck", sigKind: "vesper", signature: "Arc Bolt",        sigDesc: "[LONG TECH] Elemental deck surge + chain/DoT",         accent: "#40e0ff", body: "#1a2b44", baseHp: 104, baseDmg: 15, baseAtkSpd: 1.00, baseCrit: 0.12, baseArmor: 2 },
  { classId: "mage",      role: "Street Mystic",   range: "arcane",  subtype: "relic",     primaryBoard: "arcane",  startNodeId: "a_lic_relic",     sigKind: "vesper", signature: "Astral Bolt",     sigDesc: "[LONG MAGIC] Elemental relic blast + utility",         accent: "#d180ff", body: "#2b1c40", baseHp: 106, baseDmg: 16, baseAtkSpd: 0.96, baseCrit: 0.14, baseArmor: 2 },
  { classId: "priest",    role: "Alley Medic",     range: "arcane",  subtype: "relic",     primaryBoard: "arcane",  startNodeId: "a_lic_relic",     sigKind: "sable",  signature: "Sanctuary Pulse", sigDesc: "[LONG MAGIC] Mends lowest-HP ally + astral bolt",      accent: "#ffd166", body: "#332a18", baseHp: 118, baseDmg: 14, baseAtkSpd: 0.98, baseCrit: 0.12, baseArmor: 3 },
];

const UNIQUE_VETERANS = [
  {
    id: "kodiak", classId: "vanguard", reqBuilding: "armory", reqLevel: 3, costNuyen: 190,
    name: "Kodiak", role: "Frontline Bruiser", accent: "#ffaa1c", body: "#353b4a",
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
    id: "nyx", classId: "ninja", reqBuilding: "dojo", reqLevel: 3, costNuyen: 210,
    name: "Nyx", role: "Burst Assassin", accent: "#ff5cc5", body: "#3a1638",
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
    id: "cipher", classId: "marksman", reqBuilding: "cafe", reqLevel: 3, costNuyen: 200,
    name: "Cipher", role: "Precision Sniper", accent: "#24ff8a", body: "#163029",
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
    id: "sable", classId: "netrunner", reqBuilding: "ripperdoc", reqLevel: 3, costNuyen: 195,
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
    id: "zerocool", classId: "mage", reqBuilding: "server", reqLevel: 3, costNuyen: 280,
    name: "Zero-Cool", role: "Astral Nuker", accent: "#d966ff", body: "#261240",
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
