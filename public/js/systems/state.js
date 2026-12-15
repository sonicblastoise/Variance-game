// js/systems/state.js - Core game state (shared Nuyen + per-runner Shards/Cores)
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// 10. CORE GAME STATE (Shared Nuyen Pool + Individual Runner Shards/Cores!)
// =========================================================================
let nextRunnerUid = 1;
function createRunner(cfg) {
  const primaryBoard = cfg.primaryBoard || (cfg.defaultRangeClass === "melee" ? "melee" : cfg.defaultRangeClass === "firearm" ? "firearm" : "arcane");
  const startNodeId = cfg.startNodeId || BOARD_ENTRY_TILE[primaryBoard];
  const initUnlocked = cfg.preUnlocked && cfg.preUnlocked.length ? [...cfg.preUnlocked] : [startNodeId];
  return {
    id: cfg.id || `neo_${nextRunnerUid++}`,
    name: cfg.name,
    role: cfg.role,
    isUnique: !!cfg.isUnique,
    traitName: cfg.traitName || null,
    traitDesc: cfg.traitDesc || null,
    accent: cfg.accent,
    body: cfg.body,
    defaultRangeClass: cfg.defaultRangeClass,
    sigRangeClass: cfg.sigRangeClass,
    sigKind: cfg.sigKind,
    signature: cfg.signature,
    sigDesc: cfg.sigDesc,

    // INDIVIDUAL RESOURCES (earned per character!)
    shards: cfg.startShards !== undefined ? cfg.startShards : 45,
    cores: cfg.startCores || 0,

    // INDIVIDUAL CLASS LICENSE BOARD STATE
    primaryBoard,
    unlockedBoards: new Set([primaryBoard]),
    viewingBoard: primaryBoard,
    startNodeId,
    freeStartNodes: new Set(initUnlocked),
    unlockedNodes: new Set(initUnlocked),
    committedElement: cfg.committedElement || null, // Mandatory single element for Cyberdeck/Relic utility!

    // CROSS-BOARD NEURAL SURGERY & EQUIPMENT DEGRADATION STATE
    usedModSlotsForCross: 0, // Each cross-board surgery consumes 1 Mod Slot!
    crossBoardJob: null,     // { targetBoard, daysLeft, degradedSlot }
    degradedSlots: new Set(),// Equipment slots suffering durability degradation on this Runner!

    freeTrainUsedDay: 0,
    baseHp: cfg.baseHp, baseDmg: cfg.baseDmg, baseAtkSpd: cfg.baseAtkSpd, baseCrit: cfg.baseCrit, baseArmor: cfg.baseArmor,
    hp: cfg.baseHp + (cfg.trainHp || 0), maxHp: cfg.baseHp + (cfg.trainHp || 0),
    energy: 100, maxEnergy: 100,
    preCharge: 0,
    skillRank: cfg.skillRank || 1,
    stance: "overdrive",
    trainHp: cfg.trainHp || 0, trainDmg: cfg.trainDmg || 0, trainArmor: cfg.trainArmor || 0,
    trainCrit: cfg.trainCrit || 0, trainSpd: cfg.trainSpd || 0,
    atkCd: 0.35, sigCharge: 0, revivedThisGig: false,
    equip: { weapon: null, rig: null, armor: null },
    dmgDealtWindow: 0, dps: 0, animLunge: 0, castGlow: 0, hitCount: 0,
    posX: cfg.defaultRangeClass === "melee" ? 0.50 : cfg.defaultRangeClass === "firearm" ? 0.34 : 0.15,
    velX: 0, activeSkillRange: null, activeSkillTimer: 0, pendingMeleeSkill: null,
  };
}

const starterVesper = createRunner({
  id: "vesper", name: "Vesper", role: "Founder Decker", isUnique: true,
  traitName: "Grid Architect", traitDesc: "Founder Runner (+10% Skill Power)",
  accent: "#1cf2ff", body: "#1d3557",
  defaultRangeClass: "arcane", sigRangeClass: "arcane", sigKind: "vesper",
  primaryBoard: "arcane", startNodeId: "a_lic_cyberdeck", startShards: 70,
  signature: "Arc Bolt", sigDesc: "[LONG TECH] Elemental Cyberdeck surge (commit 1 Element for full power!)",
  baseHp: 118, baseDmg: 16, baseAtkSpd: 1.06, baseCrit: 0.15, baseArmor: 3,
});

const hubGrid = Array.from({ length: HUB_ROWS }, () => Array(HUB_COLS).fill(null));

const game = {
  started: false,
  homeBase: null,
  day: 1,
  mode: "management",
  mtab: "district",
  hubSideTab: "build",

  nuyen: 240, // SHARED squad pool!
  fixerRep: { valkyrie: 0, ironjaw: 0, chrome: 0, zerobyte: 0 },
  starRank: 1,
  awardedStarCores: new Set(),
  highestWave: 1,
  speed: 1,

  selectedPlot: { x: 2, y: 2 },
  hoveredPlot: null,
  selectedRunnerId: "vesper",
  boardRunnerId: "vesper",
  selectedNodeId: "a_nr_breach",
  slotFilter: "all",
  armoryOnlyLicensed: false,
  armoryOnlyUpgrades: false,
  armorySort: "upgrade",
  autoSalvageCommon: false,

  discoveredSynergies: new Set(),
  evolvedMegacorps: new Set(),
  recruitedVeterans: new Set(),
  announcedVeterans: new Set(),
  clearedGigs: new Set(),
  takedownProgress: { arasaka_tower: 0, omnigrid_singularity: 0 },
  dynamicGigs: [],
  tavernPool: [],

  hubGrid,
  hubVisitors: [],
  hubPopups: [],

  roster: [starterVesper],
  activeIds: ["vesper"],
  inventory: [],

  gigRun: null,
  enemies: [],
  projectiles: [],
  popups: [],
  drones: [],
  waveFrenzyStacks: 0,
  scrollOffset: 0,
  totalDps: 0,
  dpsTimer: 0,
  toastTimer: 0,
  discoveryQueue: [],
};

// Starter licensed Cyberdeck + spare Sidearm & Blades in inventory
const starterDeck = rollItem(1, 1, 0, "weapon", "cyberdeck");
starterDeck.name = "Voltaic Starter Cyberdeck";
starterDeck.stats = { dmg: 10, hp: 0, armor: 0, crit: 4, haste: 5, skill: 10 };
starterVesper.equip.weapon = starterDeck;
const starterPistol = rollItem(1, 1, 0, "weapon", "sidearm"); starterPistol.name = "Ares Predator Sidearm";
const starterBlade = rollItem(1, 1, 0, "weapon", "blades"); starterBlade.name = "Street Mono-Katana";
game.inventory.push(starterPistol, starterBlade);
game.dynamicGigs = generateDynamicGigs();

function activeRunners() { return game.activeIds.map(id => game.roster.find(r => r.id === id)).filter(Boolean); }
function benchedRunners() { return game.roster.filter(r => !game.activeIds.includes(r.id)); }
function runnerWeaponRange(r) { return (r.equip.weapon && r.equip.weapon.rangeClass) ? r.equip.weapon.rangeClass : r.defaultRangeClass; }
function boardRunner() { return game.roster.find(r => r.id === game.boardRunnerId) || game.roster[0]; }
function totalSquadShards() { return game.roster.reduce((s, r) => s + r.shards, 0); }
function spendSquadShards(amount) {
  // Deducts building upgrade Shards starting from runners with the highest personal Shard balance
  if (totalSquadShards() < amount) return false;
  let rem = amount;
  const sorted = [...game.roster].sort((a, b) => b.shards - a.shards);
  for (const r of sorted) {
    if (rem <= 0) break;
    const take = Math.min(r.shards, rem);
    r.shards -= take; rem -= take;
  }
  return true;
}
function runnerMaxModSlots(r) { return 1 + (maxBuildingLevel("ripperdoc") >= 3 ? 1 : 0); }
function runnerFreeModSlots(r) { return Math.max(0, runnerMaxModSlots(r) - (r.usedModSlotsForCross || 0)); }
function hasModSplicerAccess() {
  return (game.homeBase && game.homeBase.bonus && game.homeBase.bonus.earlyMods) || maxBuildingLevel("ripperdoc") > 0;
}

// =========================================================================
