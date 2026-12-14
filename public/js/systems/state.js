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
    classId: cfg.classId || null,
    isFounder: !!cfg.isFounder,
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

function founderStartNodes(cls, proficiency) {
  const sub = EQUIP_SUBTYPES[proficiency] || EQUIP_SUBTYPES[cls.proficiencies[0]];
  const licId = sub.licenseId;
  const licTile = TILE_BY_ID[licId];
  const quad = CLASS_BOARDS[cls.board].quadrants.find(q => q.id === cls.id);
  const inQuad = t => t && quad && t.c >= quad.c0 && t.c <= quad.c1 && t.r >= quad.r0 && t.r <= quad.r1;
  const reachesQuad = inQuad(licTile) || (licTile && licTile.links.some(id => {
    const nb = TILE_BY_ID[id];
    return nb && nb.type !== "license" && inQuad(nb);
  }));
  return (!reachesQuad && cls.quadEntryNode && cls.quadEntryNode !== licId)
    ? [licId, cls.quadEntryNode]
    : [licId];
}

function makeStarterWeapon(subtype) {
  const sub = EQUIP_SUBTYPES[subtype];
  const w = rollItem(1, 0, 0, "weapon", subtype);
  w.name = `Starter ${sub.names[0]}`;
  const baseDmg = Math.max(8, Math.round(10 * (sub.dmgMult || 1)));
  w.stats = sub.rangeClass === "arcane"
    ? { dmg: baseDmg, hp: 0, armor: 0, crit: 4, haste: 5, skill: 10 }
    : sub.rangeClass === "firearm"
      ? { dmg: baseDmg, hp: 0, armor: 0, crit: 6, haste: 3, skill: 0 }
      : { dmg: baseDmg, hp: 18, armor: 1, crit: 3, haste: 0, skill: 0 };
  w.mod = null;
  return w;
}

const hubGrid = Array.from({ length: HUB_ROWS }, () => Array(HUB_COLS).fill(null));

const game = {
  started: false,
  founderDraft: { name: "Vesper", classId: "netrunner", proficiency: "cyberdeck" },
  homeBase: null,
  day: 1,
  mode: "management",
  mtab: "district",
  hubSideTab: "build",
  previewBuildFacId: null,
  squadView: "overview",       // "overview" (Roster + Recruitment) | "runner" (Runner Management / Deep Inspection)
  runnerTab: "overview",       // "overview" (Training & Skills) | "licenses" (8x8 Board) | "gear" (Loadout & Armory)
  inspectPreviewSpec: null,    // { kind: "neo"|"vet", id, costNuyen } when inspecting an un-owned runner
  inspectPreviewRunner: null,  // transient read-only Runner object (r.isPreview = true)
  vetPreviewGear: {},

  nuyen: 240, // SHARED squad pool!
  fixerRep: { valkyrie: 0, ironjaw: 0, chrome: 0, zerobyte: 0 },
  starRank: 1,
  awardedStarCores: new Set(),
  highestWave: 1,
  speed: 1,

  selectedPlot: { x: 2, y: 2 },
  hoveredPlot: null,
  selectedRunnerId: "founder",
  boardRunnerId: "founder",
  selectedNodeId: "a_nr_breach",
  slotFilter: "all",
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

  roster: [],
  activeIds: [],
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

function buildFounderRunner(draft) {
  const cls = FOUNDER_CLASS_BY_ID[draft.classId] || FOUNDER_CLASSES[0];
  const prof = cls.proficiencies.includes(draft.proficiency) ? draft.proficiency : cls.proficiencies[0];
  const callsign = String(draft.name || "").replace(/[<>]/g, "").trim().slice(0, 18) || "Vesper";
  const startNodes = founderStartNodes(cls, prof);
  const runner = createRunner({
    id: "founder",
    name: callsign,
    role: cls.role,
    classId: cls.id,
    isFounder: true,
    isUnique: true,
    traitName: "Grid Founder",
    traitDesc: "Founder Runner (+10% Skill Power)",
    accent: cls.accent,
    body: cls.body,
    defaultRangeClass: cls.range,
    sigRangeClass: cls.range,
    sigKind: cls.sigKind,
    primaryBoard: cls.board,
    startNodeId: startNodes[0],
    preUnlocked: startNodes,
    startShards: 70,
    signature: cls.signature,
    sigDesc: cls.sigDesc,
    baseHp: cls.baseHp,
    baseDmg: cls.baseDmg,
    baseAtkSpd: cls.baseAtkSpd,
    baseCrit: cls.baseCrit,
    baseArmor: cls.baseArmor,
  });
  runner.equip.weapon = makeStarterWeapon(prof);
  return { runner, cls, prof, startNodes };
}

function applyFounderSelection(draft) {
  const { runner, cls, prof, startNodes } = buildFounderRunner(draft);
  game.founderDraft = { name: runner.name, classId: cls.id, proficiency: prof };
  game.roster = [runner];
  game.activeIds = [runner.id];
  game.selectedRunnerId = runner.id;
  game.boardRunnerId = runner.id;

  // Focus first unlockable tile inside the chosen class quadrant
  const quad = CLASS_BOARDS[cls.board].quadrants.find(q => q.id === cls.id);
  const bTiles = BOARD_TILES[cls.board] || [];
  const nextInQuad = bTiles.find(t =>
    !runner.unlockedNodes.has(t.id) &&
    quad && t.c >= quad.c0 && t.c <= quad.c1 && t.r >= quad.r0 && t.r <= quad.r1 &&
    t.links.some(l => runner.unlockedNodes.has(l))
  );
  game.selectedNodeId = nextInQuad ? nextInQuad.id : startNodes[0];

  // Stock 2 spare starter weapons from the other two boards for future recruits
  const spareByBoard = { melee: "blades", firearm: "sidearm", arcane: "cyberdeck" };
  game.inventory = Object.entries(spareByBoard)
    .filter(([b]) => b !== cls.board)
    .map(([, sub]) => makeStarterWeapon(sub));
  return runner;
}

function founderRunner() {
  return game.roster.find(r => r.isFounder || r.id === "founder" || r.id === "vesper") || game.roster[0];
}

applyFounderSelection(game.founderDraft);
game.dynamicGigs = generateDynamicGigs();

function activeRunners() { return game.activeIds.map(id => game.roster.find(r => r.id === id)).filter(Boolean); }
function benchedRunners() { return game.roster.filter(r => !game.activeIds.includes(r.id)); }
function runnerWeaponRange(r) { return (r.equip.weapon && r.equip.weapon.rangeClass) ? r.equip.weapon.rangeClass : r.defaultRangeClass; }
function managedRunner() {
  if (game.inspectPreviewRunner) return game.inspectPreviewRunner;
  return game.roster.find(r => r.id === game.selectedRunnerId) || game.roster[0];
}
function boardRunner() { return managedRunner(); }
function isLicenseBoardVisible() {
  return game.mode === "management" && game.mtab === "squad" && game.squadView === "runner" && game.runnerTab === "licenses";
}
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
