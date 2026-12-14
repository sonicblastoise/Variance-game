// js/data/license-boards.js - Three 8x8 class license boards (Melee, Firearm, Cyberdeck/Relic)
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// 5. THREE DEDICATED 8x8 CARTESIAN CLASS LICENSE BOARDS (64 TILES EACH = 192 TILES!)
// =========================================================================
const LB_SIZE = 8; // 8x8 Cartesian Plane: NW (0..3,0..3), NE (4..7,0..3), SW (0..3,4..7), SE (4..7,4..7)

const CLASS_BOARDS = {
  melee: {
    id: "melee", name: "Melee License Board", short: "MELEE", color: "#24ff8a",
    pillars: "3 Pillars: Physical Stagger/Stun CC • Single-Target Burst • Mitigation & Threat | DMG: Physical & Energy",
    quadrants: [
      { id: "vanguard",   name: "VANGUARD",   sub: "Stagger & Bruiser",       color: "#24ff8a", c0: 0, c1: 3, r0: 0, r1: 3 },
      { id: "ninja",      name: "NINJA",      sub: "Single-Target & Speed",   color: "#1cf2ff", c0: 4, c1: 7, r0: 0, r1: 3 },
      { id: "shield",     name: "SHIELD",     sub: "Mitigation, Threat & CC", color: "#4da6ff", c0: 0, c1: 3, r0: 4, r1: 7 },
      { id: "juggernaut", name: "JUGGERNAUT", sub: "Two-Hand & Crush",        color: "#ffaa1c", c0: 4, c1: 7, r0: 4, r1: 7 },
    ],
  },
  firearm: {
    id: "firearm", name: "Firearm / Ranged License Board", short: "FIREARM", color: "#ffaa1c",
    pillars: "2 Wells: Physical Status Impairment (Cripple/Jam/Shred) • High Single-Target Low-RoF Shots | DMG: Physical",
    quadrants: [
      { id: "marksman",  name: "MARKSMAN",        sub: "High DMG • Low RoF",      color: "#ffaa1c", c0: 0, c1: 3, r0: 0, r1: 3 },
      { id: "ranger",    name: "RANGER",          sub: "Shotguns & Skirmish",     color: "#24ff8a", c0: 4, c1: 7, r0: 0, r1: 3 },
      { id: "saboteur",  name: "SABOTEUR",        sub: "Status Impairment",       color: "#ff5566", c0: 0, c1: 3, r0: 4, r1: 7 },
      { id: "operative", name: "FIELD OPERATIVE", sub: "Payload & Support",       color: "#b46eff", c0: 4, c1: 7, r0: 4, r1: 7 },
    ],
  },
  arcane: {
    id: "arcane", name: "Cyberdeck / Relic License Board", short: "DECK/RELIC", color: "#1cf2ff",
    pillars: "Single-Element Commitment Required • DMG Augmentation • Healing • Effect-over-Time • Multi-Target",
    quadrants: [
      { id: "mage",        name: "MAGE",        sub: "Relic AoE & Augment",   color: "#1cf2ff", c0: 0, c1: 3, r0: 0, r1: 3 },
      { id: "priest",      name: "PRIEST",      sub: "Healing & Wards",       color: "#ffbe2e", c0: 4, c1: 7, r0: 0, r1: 3 },
      { id: "netrunner",   name: "NETRUNNER",   sub: "Cyberdeck DoT & CC",    color: "#ff2da8", c0: 0, c1: 3, r0: 4, r1: 7 },
      { id: "sandevistan", name: "SANDEVISTAN", sub: "Hyper-Speed & Echo",    color: "#ff8c38", c0: 4, c1: 7, r0: 4, r1: 7 },
    ],
  },
};

function makeTile(boardId, c, r, id, type, name, costShards, desc, effects = {}, extra = {}) {
  const qIdx = (r < 4 ? 0 : 2) + (c < 4 ? 0 : 1);
  return {
    id, boardId, c, r, qIdx, type, name,
    costShards, costCores: extra.costCores || 0,
    desc, effects, links: [], ...extra,
  };
}

// Helper to build a complete 8x8 board from 64 entries [c, r, id, type, name, cost, desc, effects, extra]
function buildBoard(boardId, defs) {
  const tiles = defs.map(d => makeTile(boardId, d[0], d[1], d[2], d[3], d[4], d[5], d[6], d[7] || {}, d[8] || {}));
  const at = new Map(tiles.map(t => [`${t.c},${t.r}`, t]));
  for (const t of tiles) {
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nb = at.get(`${t.c + dc},${t.r + dr}`);
      if (nb) t.links.push(nb.id);
    }
  }
  return tiles;
}

// --- BOARD 1: MELEE LICENSE BOARD (8x8 = 64 tiles) ---
const MELEE_TILES = buildBoard("melee", [
  // NW: VANGUARD (c=0..3, r=0..3) — Stagger CC, Physical+Energy Strikes, Medium Armor & Melee Accessories
  [0,0,"m_vg_apex","skill","Apex Breaker",135,"PILLAR (CC+DMG): +24% DMG, +25% Stagger pushback & +1.0s Stun on skills.",{dmgPct:0.24,staggerChance:0.25,skillStun:1.0}],
  [1,0,"m_vg_en2","skill","Arc Knuckles",85,"ENERGY MELEE: Strikes discharge +18% Energy Arc to a 2nd hostile.",{procChainChance:0.18,energyDmgPct:0.15}],
  [2,0,"m_vg_hp2","stat","Kinetic Muscle",55,"+20% Max HP & +12% DMG.",{hpPct:0.20,dmgPct:0.12}],
  [3,0,"m_vg_mom","skill","Gap-Close Surge",60,"PILLAR (ST): +18% DMG & +10% Attack Speed on frontline assault.",{dmgPct:0.18,hastePct:0.10}],
  [0,1,"m_vg_st2","skill","Concussive Palm",95,"PILLAR (CC): +22% chance hits physically Stagger & interrupt enemies.",{staggerChance:0.22}],
  [1,1,"m_lic_acc","license","Melee Rig Lic.",45,"EQUIPMENT LICENSE: Equips Melee Accessories (Kinetic Bracers, Riot Shields, Cloaks) + +10% HP.",{hpPct:0.10},{equipSubtype:"melee_acc"}],
  [2,1,"m_vg_en1","stat","Energy Coils",40,"ENERGY MELEE: +14% Energy/Skill DMG & +2 Armor Pen.",{skillPowerPct:0.14,armorPen:2}],
  [3,1,"m_vg_arm","license","Med. Armor Lic.",35,"EQUIPMENT LICENSE: Equips Medium Armor (Assault Carapace) + +3 Armor.",{flatArmor:3},{equipSubtype:"med_arm"}],
  [0,2,"m_vg_mit","stat","Brace Stance",50,"PILLAR (MIT): -8% Damage Taken & +3 Armor.",{dmgMitPct:0.08,flatArmor:3}],
  [1,2,"m_vg_st1","skill","Shoulder Check",35,"PILLAR (CC): +14% chance basic melee hits Stagger hostiles backward.",{staggerChance:0.14}],
  [2,2,"m_vg_dmg1","stat","Hydraulic Drive",25,"+12% Physical DMG & +10% Max HP.",{dmgPct:0.12,hpPct:0.10}],
  [3,2,"m_vg_thr","stat","Frontline Grit",20,"PILLAR (THREAT): +35% Threat Aggro & +2 Armor.",{threatBonus:0.35,flatArmor:2}],
  [0,3,"m_vg_vamp","skill","Bio-Siphon Fist",65,"PILLAR (MIT): Heals 6% of all melee damage dealt.",{lifesteal:0.06}],
  [1,3,"m_vg_hp1","stat","Sub-Dermal Sinew",25,"+16% Max HP & +2 Armor.",{hpPct:0.16,flatArmor:2}],
  [2,3,"m_vg_spd1","stat","Brawler Rhythm",20,"+12% Attack Speed.",{hastePct:0.12}],
  [3,3,"m_lic_fist","license","Fist License",35,"EQUIPMENT LICENSE: Equips Fist weapons (Pneumatic Knuckles, Cyber-Spurs). +2 Armor & +10% Threat.",{flatArmor:2,threatBonus:0.10},{equipSubtype:"fist",isStart:true}],

  // NE: NINJA (c=4..7, r=0..3) — Single-Target Burst, Dual Wield (Higher-Tier), Speed, Bleed, Energy Edge
  [4,0,"m_nj_crit2","stat","Lethal Precision",70,"+10% Crit Chance & +28% Crit DMG.",{critChance:0.10,critDmg:0.28}],
  [5,0,"m_nj_en","skill","Plasma Katana",95,"ENERGY MELEE: +25% Crit DMG & 25% of melee DMG bypasses Armor as Energy.",{critDmg:0.25,trueDmgPct:0.25}],
  [6,0,"m_nj_exec","skill","Coupe de Grace",115,"PILLAR (ST): Executes non-boss enemies below 16% HP & +20% Boss DMG.",{executeThresh:0.16,bossDmgPct:0.20}],
  [7,0,"m_nj_apex","skill","Shadow Flurry",145,"PILLAR (ST): +28% Double-Strike chance & +20% Attack Speed!",{doubleCastChance:0.28,hastePct:0.20},{costCores:1}],
  [4,1,"m_nj_spd2","stat","Mono-Wire Nerve",45,"+16% Attack Speed.",{hastePct:0.16}],
  [5,1,"m_nj_bld2","skill","Arterial Cut",75,"PILLAR (ST): Hits inflict 35% Physical Bleed DPS over 3s.",{bleedPct:0.35}],
  [6,1,"m_lic_dualwield","license","Dual Wield Lic.",110,"HIGHER-TIER MELEE: Equips Dual Wield weapons & grants +20% Double-Strike!",{doubleCastChance:0.20},{equipSubtype:"dualwield",highTier:true}],
  [7,1,"m_nj_evade","skill","Optical Feint",85,"PILLAR (MIT): -10% Damage Taken & +10% Crit Chance.",{dmgMitPct:0.10,critChance:0.10}],
  [4,2,"m_nj_dmg1","stat","Razor Edge",25,"+14% Physical DMG.",{dmgPct:0.14}],
  [5,2,"m_nj_crit1","stat","Optic Reflex",30,"+8% Crit Chance & +15% Crit DMG.",{critChance:0.08,critDmg:0.15}],
  [6,2,"m_nj_pen","stat","Weakpoint Pierce",55,"PILLAR (ST): Ignores +4 Enemy Armor.",{armorPen:4}],
  [7,2,"m_nj_tempo","stat","Kestrel Step",65,"+18% Attack Speed & +12% DMG.",{hastePct:0.18,dmgPct:0.12}],
  [4,3,"m_lic_blades","license","Blades License",35,"EQUIPMENT LICENSE: Equips Blades (Mono-Katanas, Combat Knives). +6% Crit Chance.",{critChance:0.06},{equipSubtype:"blades",isStart:true}],
  [5,3,"m_nj_spd1","stat","Quick Slash",20,"+12% Attack Speed.",{hastePct:0.12}],
  [6,3,"m_nj_bld1","skill","Serrated Edge",35,"PILLAR (ST): Inflicts 20% Bleed DPS on hit.",{bleedPct:0.20}],
  [7,3,"m_nj_st","skill","Assassinate",90,"PILLAR (ST): Signature deals +60% Single-Target DMG & Guaranteed Crit!",{sigSingleMult:0.60,sigGuaranteeCrit:true}],

  // SW: SHIELD (c=0..3, r=4..7) — Damage Mitigation, Threat Management, Stun CC, Heavy Armor
  [0,4,"m_sh_st2","skill","Riot Lockdown",80,"PILLAR (CC): +1.4s Stun on signature skills & +15% Stagger chance.",{skillStun:1.4,staggerChance:0.15}],
  [1,4,"m_sh_arm1","stat","Composite Plate",30,"PILLAR (MIT): +5 Flat Armor & +14% Max HP.",{flatArmor:5,hpPct:0.14}],
  [2,4,"m_sh_thr1","skill","Taunt Emitter",25,"PILLAR (THREAT): +80% Threat Aggro so hostiles focus this Runner! +2 Armor.",{threatBonus:0.80,flatArmor:2}],
  [3,4,"m_lic_blunt","license","Blunt License",35,"EQUIPMENT LICENSE: Equips Blunt weapons (Shock Batons, Hammers — Physical/Energy). +12% HP & +10% Stagger.",{hpPct:0.12,staggerChance:0.10},{equipSubtype:"blunt",isStart:true}],
  [0,5,"m_sh_mit2","skill","Aegis Bulwark",95,"PILLAR (MIT): -14% Damage Taken & +6 Armor.",{dmgMitPct:0.14,flatArmor:6}],
  [1,5,"m_lic_heavy_arm","license","Heavy Armor Lic.",65,"EQUIPMENT LICENSE: Equips Heavy Armor (Aegis / Titan Shells). +20% Max HP & +5 Armor.",{hpPct:0.20,flatArmor:5},{equipSubtype:"heavy_arm",highTier:true}],
  [2,5,"m_sh_mit1","stat","Shock Absorber",35,"PILLAR (MIT): -8% Damage Taken & +15% Max HP.",{dmgMitPct:0.08,hpPct:0.15}],
  [3,5,"m_sh_bash","skill","Concussive Bash",40,"PILLAR (CC): +16% chance basic hits Stagger & +2 Armor Shred.",{staggerChance:0.16,armorShred:1}],
  [0,6,"m_sh_en","skill","Static Counter",105,"ENERGY SHIELD: Converts 150% Armor into AoE Energy Shockwave on skills!",{armorToShockwave:1.5}],
  [1,6,"m_sh_hp2","stat","Titan Bone-Lace",65,"+28% Max HP & +4 Armor.",{hpPct:0.28,flatArmor:4}],
  [2,6,"m_sh_thr2","skill","Ironclad Provoke",70,"PILLAR (THREAT): +120% Threat Aggro & -8% Damage Taken.",{threatBonus:1.20,dmgMitPct:0.08}],
  [3,6,"m_sh_mend","skill","Nano-Plating",55,"PILLAR (MIT): Heals 6% of damage dealt & +15% Max HP.",{lifesteal:0.06,hpPct:0.15}],
  [0,7,"m_sh_apex","skill","Unbreakable Wall",145,"PILLAR (MIT+CC): -18% DMG Taken, +10 Armor & every 3rd cast Stuns wave 1.6s!",{dmgMitPct:0.18,flatArmor:10,empCascade:true},{costCores:1}],
  [1,7,"m_sh_hp3","stat","Colossus Core",95,"+32% Max HP & +6 Armor.",{hpPct:0.32,flatArmor:6}],
  [2,7,"m_sh_stun","skill","Taser Shockwave",85,"ENERGY CC: +20% Stagger chance & +0.8s Skill Stun.",{staggerChance:0.20,skillStun:0.8}],
  [3,7,"m_sh_arm2","stat","Reactive Ceramic",60,"+7 Armor & +15% Max HP.",{flatArmor:7,hpPct:0.15}],

  // SE: JUGGERNAUT (c=4..7, r=4..7) — Two-Hand Higher-Tier, Crushing Single-Target & Raw Bulk
  [4,4,"m_jg_dmg1","stat","Heavy Hydraulics",25,"+15% Physical DMG & +12% Max HP.",{dmgPct:0.15,hpPct:0.12}],
  [5,4,"m_jg_pen1","stat","Armor Cracker",35,"+3 Armor Pen & +10% DMG.",{armorPen:3,dmgPct:0.10}],
  [6,4,"m_jg_shred","skill","Sunder Blow",55,"PILLAR (ST): Hits permanently strip 1 Enemy Armor (max -15).",{armorShred:1}],
  [7,4,"m_jg_boss","stat","Mech-Breaker",85,"PILLAR (ST): +35% Boss DMG & +15% DMG.",{bossDmgPct:0.35,dmgPct:0.15}],
  [4,5,"m_jg_hp1","stat","Myomer Fibers",30,"+20% Max HP & +3 Armor.",{hpPct:0.20,flatArmor:3}],
  [5,5,"m_lic_twohand","license","Two-Hand Lic.",115,"HIGHER-TIER MELEE: Equips Two-Handed weapons (Greataxes, Claymores) + +28% DMG!",{dmgPct:0.28},{equipSubtype:"twohand",highTier:true}],
  [6,5,"m_jg_crit","stat","Crushing Blows",65,"+25% Crit DMG & +15% DMG.",{critDmg:0.25,dmgPct:0.15}],
  [7,5,"m_jg_over","skill","Overkill Cleave",95,"PILLAR (ST): Kills splash 55% of overkill damage to all hostiles!",{overkillSplash:0.55}],
  [4,6,"m_jg_thr","stat","Juggernaut Aura",55,"PILLAR (THREAT): +75% Threat Aggro & +18% Max HP.",{threatBonus:0.75,hpPct:0.18}],
  [5,6,"m_jg_shock","skill","Seismic Slam",90,"PILLAR (CC+DMG): Converts 160% Armor into Shockwave DMG & +15% Stagger.",{armorToShockwave:1.6,staggerChance:0.15}],
  [6,6,"m_jg_en","skill","Thermal Edge",100,"ENERGY MELEE: 30% of DMG converts to Armor-ignoring Energy DMG.",{trueDmgPct:0.30}],
  [7,6,"m_jg_vamp","skill","Carnage Siphon",85,"PILLAR (MIT): Heals 8% of all damage dealt.",{lifesteal:0.08}],
  [4,7,"m_jg_mit","stat","Siege Carapace",75,"PILLAR (MIT): -10% Damage Taken & +6 Armor.",{dmgMitPct:0.10,flatArmor:6}],
  [5,7,"m_jg_dmg2","stat","Titan Torque",85,"+26% Physical DMG.",{dmgPct:0.26}],
  [6,7,"m_jg_st2","skill","Colossus Strike",115,"PILLAR (ST): Signature deals +70% Single-Target DMG & Guaranteed Crit!",{sigSingleMult:0.70,sigGuaranteeCrit:true}],
  [7,7,"m_jg_apex","skill","Cataclysm Maul",150,"APEX JUGGERNAUT: +35% DMG, +35% Boss DMG & Signature Echoes at 75%!",{dmgPct:0.35,bossDmgPct:0.35,sigEcho:0.75},{costCores:1}],
]);

// --- BOARD 2: FIREARM / RANGED LICENSE BOARD (8x8 = 64 tiles) ---
const FIREARM_TILES = buildBoard("firearm", [
  // NW: MARKSMAN (c=0..3, r=0..3) — High Single-Target DMG with Low Rate of Fire, Rifles & Optics
  [0,0,"f_mk_apex","skill","Rail Executioner",145,"WELL (HIGH ST / LOW RoF): +55% DMG, -10% RoF, 40% True DMG & Guaranteed Sig Crit!",{dmgPct:0.55,hastePct:-0.10,trueDmgPct:0.40,sigGuaranteeCrit:true},{costCores:1}],
  [1,0,"f_mk_cd2","stat","Headshot Optics",90,"+12% Crit Chance & +40% Crit DMG.",{critChance:0.12,critDmg:0.40}],
  [2,0,"f_mk_dart","skill","Rail Micro-Dart",65,"WELL (ST): Every 3rd shot fires an armor-ignoring Rail Dart (110% DMG)!",{railDartEvery:3}],
  [3,0,"f_mk_boss","stat","Bounty Scope",65,"+35% Damage vs Bosses.",{bossDmgPct:0.35}],
  [0,1,"f_mk_hv2","skill","Anti-Materiel",105,"WELL (HIGH ST / LOW RoF): +45% DMG, +6 Armor Pen, -12% Attack Speed.",{dmgPct:0.45,armorPen:6,hastePct:-0.12}],
  [1,1,"f_lic_acc","license","Ballistic Rig Lic.",45,"EQUIPMENT LICENSE: Equips Firearm Accessories (Smartlink Scopes, Designators) + +8% Crit.",{critChance:0.08},{equipSubtype:"firearm_acc"}],
  [2,1,"f_lic_rifle","license","Rifle License",35,"EQUIPMENT LICENSE: Equips Rifles (Gauss Rail Rifles, Heavy DMRs — High DMG, Low RoF). +14% DMG.",{dmgPct:0.14},{equipSubtype:"rifle"}],
  [3,1,"f_mk_cd1","stat","Smartlink Lens",30,"+8% Crit Chance & +22% Crit DMG.",{critChance:0.08,critDmg:0.22}],
  [0,2,"f_mk_st","skill","Deadeye Shot",90,"WELL (ST): Signature deals +75% Single-Target DMG & Guaranteed Crit!",{sigSingleMult:0.75,sigGuaranteeCrit:true}],
  [1,2,"f_mk_hv1","skill","Heavy Caliber",40,"WELL (HIGH ST / LOW RoF): +32% Physical DMG, -10% Attack Speed.",{dmgPct:0.32,hastePct:-0.10}],
  [2,2,"f_mk_pen1","stat","Tungsten Core",25,"+3 Armor Penetration & +10% DMG.",{armorPen:3,dmgPct:0.10}],
  [3,2,"f_mk_acc","stat","Steady Aim",20,"+8% Crit Chance & +10% DMG.",{critChance:0.08,dmgPct:0.10}],
  [0,3,"f_mk_exec","skill","Kill-Shot",85,"WELL (ST): Executes non-boss enemies below 16% HP.",{executeThresh:0.16}],
  [1,3,"f_mk_dmg1","stat","Rifled Barrel",25,"+16% Physical DMG.",{dmgPct:0.16}],
  [2,3,"f_mk_cd0","stat","Laser Sight",20,"+18% Crit DMG & +5% Crit Chance.",{critDmg:0.18,critChance:0.05}],
  [3,3,"f_lic_sidearm","license","Sidearm License",35,"EQUIPMENT LICENSE: Equips Sidearms (Smart-Pistols, Revolvers). +6% Crit Chance.",{critChance:0.06},{equipSubtype:"sidearm",isStart:true}],

  // NE: RANGER (c=4..7, r=0..3) — Shotguns, Mid-Range Skirmish, Overkill & Medium Armor
  [4,0,"f_rg_over","skill","Overkill Shell",95,"WELL (ST): Kills splash 55% of overkill damage to all hostiles!",{overkillSplash:0.55}],
  [5,0,"f_rg_dbl","skill","Double-Barrel",105,"+28% chance for shots to fire TWICE!",{doubleCastChance:0.28}],
  [6,0,"f_rg_crit","stat","Point-Blank Crit",75,"+10% Crit Chance & +30% Crit DMG.",{critChance:0.10,critDmg:0.30}],
  [7,0,"f_rg_apex","skill","Apex Hunter",140,"RANGER APEX: +30% DMG, +35% Boss DMG & +25% Overkill Splash!",{dmgPct:0.30,bossDmgPct:0.35,overkillSplash:0.25},{costCores:1}],
  [4,1,"f_rg_spd1","stat","Quick-Loader",35,"+14% Attack Speed.",{hastePct:0.14}],
  [5,1,"f_lic_shotgun","license","Shotgun License",40,"EQUIPMENT LICENSE: Equips Shotguns (Riot Shotguns, Flechette Breachers). +16% DMG.",{dmgPct:0.16},{equipSubtype:"shotgun"}],
  [6,1,"f_rg_stag","skill","Buckshot Impact",60,"WELL (STATUS): +18% chance shots Stagger enemies backward!",{staggerChance:0.18}],
  [7,1,"f_rg_vamp","skill","Adrenal Siphon",75,"Heals 6% of physical ranged damage dealt.",{lifesteal:0.06}],
  [4,2,"f_rg_arm","license","Med. Armor Lic.",35,"EQUIPMENT LICENSE: Equips Medium Armor (Tactical Harness). +14% HP & +3 Armor.",{hpPct:0.14,flatArmor:3},{equipSubtype:"med_arm"}],
  [5,2,"f_rg_dmg1","stat","Flechette Load",30,"+16% Physical DMG.",{dmgPct:0.16}],
  [6,2,"f_rg_bld","skill","Shrapnel Rip",50,"WELL (STATUS): Inflicts 30% Bleed DPS over 3s.",{bleedPct:0.30}],
  [7,2,"f_rg_hp","stat","Field Endurance",45,"+22% Max HP & +3 Armor.",{hpPct:0.22,flatArmor:3}],
  [4,3,"f_rg_qdraw","stat","Quick-Draw",20,"+12% Attack Speed & +5% Crit.",{hastePct:0.12,critChance:0.05}],
  [5,3,"f_rg_hp1","stat","Recon Vitals",25,"+16% Max HP & +2 Armor.",{hpPct:0.16,flatArmor:2}],
  [6,3,"f_rg_pen","stat","Slugs & Sabots",40,"+3 Armor Penetration.",{armorPen:3}],
  [7,3,"f_rg_boss","stat","Big Game Rounds",60,"+28% Boss DMG & +12% DMG.",{bossDmgPct:0.28,dmgPct:0.12}],

  // SW: SABOTEUR (c=0..3, r=4..7) — Physical Status Effects Impairing Combat Readiness!
  [0,4,"f_sb_jam","skill","Suppression Jam",85,"WELL (STATUS): Shots Suppress hostiles (-25% Enemy DMG dealt for 4s)!",{applySuppress:true}],
  [1,4,"f_sb_shred","skill","Armor Sunder",50,"WELL (STATUS): Hits permanently strip 1 Enemy Armor (stacks to -15)!",{armorShred:1}],
  [2,4,"f_sb_exp","skill","Spotter Flare",45,"WELL (STATUS): Attacks mark targets Exposed (+35% damage taken)!",{applyExposed:true}],
  [3,4,"f_sb_crip","skill","Kneecap Rounds",30,"WELL (STATUS): Shots Cripple hostiles (-30% Enemy Attack Speed for 4s)!",{applyCripple:true}],
  [0,5,"f_sb_flash","skill","Concussion Pod",95,"WELL (STATUS): +1.5s Stun on signature skills & +18% Stagger chance!",{skillStun:1.5,staggerChance:0.18}],
  [1,5,"f_sb_bld2","skill","Hollow-Point",60,"WELL (STATUS): Inflicts 40% Physical Bleed DPS over 3s.",{bleedPct:0.40}],
  [2,5,"f_sb_spd","stat","Trigger Discipline",30,"+12% Attack Speed & +10% Skill Power.",{hastePct:0.12,skillPowerPct:0.10}],
  [3,5,"f_sb_pen","stat","Sabot Rounds",25,"+3 Armor Pen & +10% DMG.",{armorPen:3,dmgPct:0.10}],
  [0,6,"f_sb_emp","skill","Disruptor Burst",110,"WELL (STATUS): Every 3rd cast Stuns the entire enemy wave for 1.6s!",{empCascade:true}],
  [1,6,"f_sb_dmg","stat","Exploit Weakness",65,"+20% DMG & +20% Crit DMG.",{dmgPct:0.20,critDmg:0.20}],
  [2,6,"f_sb_mit","stat","Smoke Cover",50,"-10% Damage Taken & +14% Max HP.",{dmgMitPct:0.10,hpPct:0.14}],
  [3,6,"f_sb_luck","stat","Black-Market Scav",45,"+20% Loot Luck & +18% Gig Nuyen.",{lootLuck:0.20,gigNuyenPct:0.18}],
  [0,7,"f_sb_apex","skill","Total Shutdown",145,"SABOTEUR APEX: Applies Cripple + Suppress + Exposed simultaneously & +25% DMG!",{applyCripple:true,applySuppress:true,applyExposed:true,dmgPct:0.25},{costCores:1}],
  [1,7,"f_sb_shred2","skill","Depleted Core",95,"+5 Armor Pen & +1 Armor Shred per hit.",{armorPen:5,armorShred:1}],
  [2,7,"f_sb_hp","stat","Kevlar Padding",55,"+20% Max HP & +4 Armor.",{hpPct:0.20,flatArmor:4}],
  [3,7,"f_sb_sk","stat","Tactical Charges",65,"+24% Skill Power.",{skillPowerPct:0.24}],

  // SE: FIELD OPERATIVE (c=4..7, r=4..7) — Heavy Payload (Higher-Tier), Low RoF Massive DMG & Squad Support
  [4,4,"f_op_dmg1","stat","Munitions Spec.",25,"+14% Physical DMG & +10% Skill Power.",{dmgPct:0.14,skillPowerPct:0.10}],
  [5,4,"f_op_res","skill","Target Callout",60,"SQUAD SUPPORT: Every Crit charges ALL active Runners' skills +15%!",{critChargesAll:0.15}],
  [6,4,"f_op_arm","stat","Flak Vest",40,"+18% Max HP & +4 Armor.",{hpPct:0.18,flatArmor:4}],
  [7,4,"f_op_sk","stat","Ordnance Link",55,"+22% Skill Power.",{skillPowerPct:0.22}],
  [4,5,"f_op_hv","skill","High-Explosive",65,"WELL (HIGH ST / LOW RoF): +38% DMG, -10% RoF & +15% Stagger.",{dmgPct:0.38,hastePct:-0.10,staggerChance:0.15}],
  [5,5,"f_lic_payload","license","Payload License",120,"HIGHER-TIER FIREARM: Equips Heavy Payload Launchers & Rail Cannons (+34% DMG, Low RoF)!",{dmgPct:0.34},{equipSubtype:"payload",highTier:true}],
  [6,5,"f_op_bunk","skill","Bunker Buster",95,"WELL (ST): 35% of Payload/Firearm DMG converts to Armor-ignoring True DMG!",{trueDmgPct:0.35}],
  [7,5,"f_op_mit","stat","Ballistic Rigging",65,"-10% Damage Taken & +5 Armor.",{dmgMitPct:0.10,flatArmor:5}],
  [4,6,"f_op_stim","skill","Field Med-Stim",70,"Heals 7% of damage dealt & +16% Max HP.",{lifesteal:0.07,hpPct:0.16}],
  [5,6,"f_op_boss","stat","Siege Warheads",85,"+40% Damage vs Bosses.",{bossDmgPct:0.40}],
  [6,6,"f_op_echo","skill","Salvo Echo",115,"Signature skills fire a 2nd Echo volley at 75% power!",{sigEcho:0.75}],
  [7,6,"f_op_siph","stat","Contract Bonus",60,"+22% Gig Nuyen & +20% Loot Luck.",{gigNuyenPct:0.22,lootLuck:0.20}],
  [4,7,"f_op_hp2","stat","Exo-Harness",75,"+26% Max HP & +5 Armor.",{hpPct:0.26,flatArmor:5}],
  [5,7,"f_op_cd","stat","Warhead Optics",85,"+10% Crit Chance & +35% Crit DMG.",{critChance:0.10,critDmg:0.35}],
  [6,7,"f_op_harv","skill","Core Salvager",110,"Bosses drop +1 bonus Black-ICE Core & kills build Wave Frenzy!",{bonusBossCore:1,waveFrenzy:true}],
  [7,7,"f_op_apex","skill","Orbital Payload",150,"OPERATIVE APEX: +45% DMG, +35% Boss DMG & +50% Overkill Splash!",{dmgPct:0.45,bossDmgPct:0.35,overkillSplash:0.50},{costCores:1}],
]);

// --- BOARD 3: CYBERDECK / RELIC LICENSE BOARD (8x8 = 64 tiles) ---
const ARCANE_TILES = buildBoard("arcane", [
  // NW: MAGE (c=0..3, r=0..3) — Relic Offensive, Single-Element Commitment (Volt/Pyro), Multi-Target & Damage Augmentation
  [0,0,"a_mg_apex","skill","Arch-Mage Singularity",145,"MAGE APEX: +40% Skill Pwr, +2 Chain Bounces & Signature Echoes at 75%!",{skillPowerPct:0.40,chainBounces:2,sigEcho:0.75},{costCores:1}],
  [1,0,"a_mg_over","skill","Astral Overload",100,"AUGMENT: Signature deals +70% DMG & Guaranteed Crit!",{sigSingleMult:0.70,sigGuaranteeCrit:true}],
  [2,0,"a_mg_cd","stat","Elemental Crit",65,"+10% Crit Chance & +32% Crit DMG.",{critChance:0.10,critDmg:0.32}],
  [3,0,"a_mg_chain","skill","Chain Tempest",80,"MULTI-TARGET: Signature bounces to +2 additional hostiles!",{chainBounces:2}],
  [0,1,"a_mg_true","skill","Mana Pierce",95,"AUGMENT: 35% of elemental damage ignores Armor as True DMG.",{trueDmgPct:0.35}],
  [1,1,"a_el_pyro","element","COMMIT: PYRO",30,"ELEMENTAL COMMITMENT (Exclusive): Lock in PYRO! Unlocks full utility (+35% Skill Pwr & +55% Burn DoT)!",{skillPowerPct:0.35,bleedPct:0.55},{element:"pyro"}],
  [2,1,"a_mg_amp2","stat","Leyline Surge",45,"AUGMENT: +24% Skill Power & +12% DMG.",{skillPowerPct:0.24,dmgPct:0.12}],
  [3,1,"a_mg_arc","skill","Arc Splash",45,"MULTI-TARGET: Hits have 22% chance to arc 40% elemental DMG to a 2nd hostile.",{procChainChance:0.22}],
  [0,2,"a_mg_dot","skill","Aether Burn",65,"EFFECT OVER TIME: Inflicts 40% Elemental DoT over 3s.",{bleedPct:0.40}],
  [1,2,"a_mg_boss","stat","Arcane Bane",55,"+32% Boss DMG & +15% Skill Power.",{bossDmgPct:0.32,skillPowerPct:0.15}],
  [2,2,"a_el_volt","element","COMMIT: VOLT",30,"ELEMENTAL COMMITMENT (Exclusive): Lock in VOLT! Unlocks full utility (+35% Skill Pwr & +2 Lightning Chains)!",{skillPowerPct:0.35,chainBounces:2},{element:"volt"}],
  [3,2,"a_mg_amp1","stat","Runic Amp",25,"AUGMENT: +18% Skill Power.",{skillPowerPct:0.18}],
  [0,3,"a_mg_hp","stat","Astral Mantle",45,"+20% Max HP & +3 Armor.",{hpPct:0.20,flatArmor:3}],
  [1,3,"a_mg_dmg1","stat","Focus Channel",25,"AUGMENT: +16% Elemental DMG.",{dmgPct:0.16}],
  [2,3,"a_mg_crit1","stat","Spark Sight",20,"+8% Crit Chance & +16% Crit DMG.",{critChance:0.08,critDmg:0.16}],
  [3,3,"a_lic_relic","license","Relic License",35,"EQUIPMENT LICENSE: Equips Relics (Astral Foci, Talismans). Commit to 1 Element nearby for full utility! +10% Skill Pwr.",{skillPowerPct:0.10},{equipSubtype:"relic",isStart:true}],

  // NE: PRIEST (c=4..7, r=0..3) — Healing, Effect-over-Time Regen, Wards & Void Commitment
  [4,0,"a_pr_ward2","stat","Sanctuary Shell",75,"HEALING/WARD: -12% DMG Taken, +22% Max HP & +5 Armor.",{dmgMitPct:0.12,hpPct:0.22,flatArmor:5}],
  [5,0,"a_pr_heal2","skill","Grand Benediction",95,"HEALING (MULTI): Signature heals ALL living allies for 14% Max HP!",{squadHealOnSig:0.14}],
  [6,0,"a_pr_revive","skill","Miracle Protocol",120,"HEALING APEX: Auto-revives 1 fallen ally per Gig at 55% HP!",{reviveOnce:true}],
  [7,0,"a_pr_apex","skill","Divine Conduit",145,"PRIEST APEX: +25% Squad Heal/Regen, +30% Skill Power & +18% Haste!",{squadHealOnSig:0.12,regenPct:0.025,skillPowerPct:0.30,hastePct:0.18},{costCores:1}],
  [4,1,"a_pr_reg1","skill","Spirit Regen",40,"EFFECT OVER TIME: Regenerates 2% Max HP/sec for all allies in combat!",{regenPct:0.02}],
  [5,1,"a_el_void","element","COMMIT: VOID",30,"ELEMENTAL COMMITMENT (Exclusive): Lock in VOID! Unlocks full utility (+35% Skill Pwr, 35% True DMG & 6% Siphon)!",{skillPowerPct:0.35,trueDmgPct:0.35,lifesteal:0.06},{element:"void"}],
  [6,1,"a_pr_heal1","skill","Mending Pulse",50,"HEALING: Signature heals lowest-HP ally for 22% Max HP!",{singleHealOnSig:0.22}],
  [7,1,"a_pr_haste","stat","Blessing Tempo",65,"MULTI-TARGET: +16% Attack Speed & Crits charge squad skills +12%.",{hastePct:0.16,critChargesAll:0.12}],
  [4,2,"a_pr_ward1","stat","Astral Ward",25,"+18% Max HP & +4 Armor.",{hpPct:0.18,flatArmor:4}],
  [5,2,"a_pr_siph","skill","Soul Siphon",40,"HEALING: Heals 7% of elemental damage dealt.",{lifesteal:0.07}],
  [6,2,"a_pr_mit","stat","Halo Barrier",55,"-10% Damage Taken & +4 Armor.",{dmgMitPct:0.10,flatArmor:4}],
  [7,2,"a_pr_reg2","skill","Lifebloom Aura",80,"EFFECT OVER TIME: +3% Max HP/sec Squad Regeneration in combat!",{regenPct:0.03}],
  [4,3,"a_pr_sk1","stat","Spirit Focus",20,"+16% Skill Power & +10% Max HP.",{skillPowerPct:0.16,hpPct:0.10}],
  [5,3,"a_pr_arm","stat","Aegis Vestments",30,"+16% Max HP & +4 Armor.",{hpPct:0.16,flatArmor:4}],
  [6,3,"a_pr_res","skill","Choir Resonance",65,"MULTI-TARGET: Crits charge ALL active Runners' skills +16%.",{critChargesAll:0.16}],
  [7,3,"a_pr_stun","skill","Smite Cascade",85,"MULTI-TARGET: Every 3rd cast Stuns all hostiles for 1.5s!",{empCascade:true}],

  // SW: NETRUNNER (c=0..3, r=4..7) — Cyberdeck, Cryo Commitment, Effect-over-Time Data-Rot, Multi-Target EMP & Drones
  [0,4,"a_nr_emp","skill","EMP Cascade",95,"MULTI-TARGET: Every 3rd cast unleashes a wave-wide 1.6s EMP Stun!",{empCascade:true}],
  [1,4,"a_nr_rot2","skill","Black-ICE Rot",70,"EFFECT OVER TIME: Applies 45% Data-Rot DoT over 3s & strips 1 Armor.",{bleedPct:0.45,armorShred:1}],
  [2,4,"a_nr_breach","skill","System Breach",50,"AUGMENT: Attacks mark hostiles Exposed (+35% damage taken)!",{applyExposed:true}],
  [3,4,"a_lic_cyberdeck","license","Cyberdeck Lic.",35,"EQUIPMENT LICENSE: Equips Cyberdecks. Commit to 1 Element nearby for full utility! +8% Skill Pwr.",{skillPowerPct:0.08},{equipSubtype:"cyberdeck",isStart:true}],
  [0,5,"a_nr_drone","skill","Drone Swarm",110,"MULTI-TARGET: Deploys +2 Autonomous Combat Drones (squad cap 4)!",{droneSwarm:2}],
  [1,5,"a_el_cryo","element","COMMIT: CRYO",30,"ELEMENTAL COMMITMENT (Exclusive): Lock in CRYO! Unlocks full utility (+35% Skill Pwr, Chills -30% Spd & Stun proc)!",{skillPowerPct:0.35,applyCripple:true,skillStun:1.0},{element:"cryo"}],
  [2,5,"a_nr_rot1","skill","Daemon Virus",35,"EFFECT OVER TIME: Attacks apply 28% Data-Rot DoT over 3s.",{bleedPct:0.28}],
  [3,5,"a_nr_siph","stat","Data Siphon",25,"+20% Personal Shards & +15% Gig Nuyen.",{shardGainPct:0.20,gigNuyenPct:0.15}],
  [0,6,"a_nr_true","skill","True-ICE Bypass",100,"AUGMENT: 35% of Cyberdeck damage converts to Armor-ignoring True DMG.",{trueDmgPct:0.35}],
  [1,6,"a_nr_jam","skill","Optic Reboot",70,"MULTI-TARGET: Suppresses enemy DMG by -25% & +18% Skill Power.",{applySuppress:true,skillPowerPct:0.18}],
  [2,6,"a_nr_fire","stat","ICE Firewall",40,"+20% Max HP & +4 Armor.",{hpPct:0.20,flatArmor:4}],
  [3,6,"a_nr_arc","skill","Static Bounce",40,"MULTI-TARGET: 20% chance hits arc 38% shock to a 2nd hostile.",{procChainChance:0.20}],
  [0,7,"a_nr_apex","skill","Ghost in Machine",145,"NETRUNNER APEX: +35% Skill Pwr, +25% Haste & +1 bonus Boss Core!",{skillPowerPct:0.35,hastePct:0.25,bonusBossCore:1,waveFrenzy:true},{costCores:1}],
  [1,7,"a_nr_chain","skill","Fork-Bomb Arc",95,"MULTI-TARGET: Signature bounces to +2 additional hostiles!",{chainBounces:2}],
  [2,7,"a_nr_luck","stat","Packet Sniffer",55,"+20% Loot Luck & +20% Personal Shards.",{lootLuck:0.20,shardGainPct:0.20}],
  [3,7,"a_nr_pen","stat","Firewall Piercer",45,"+4 Armor Pen & +15% Skill Power.",{armorPen:4,skillPowerPct:0.15}],

  // SE: SANDEVISTAN (c=4..7, r=4..7) — Hyper-Reflex Time-Dilation, Extreme Speed Augmentation, Double-Cast & Echo
  [4,4,"a_sv_spd1","stat","Synaptic Boost",25,"AUGMENT: +16% Attack Speed.",{hastePct:0.16}],
  [5,4,"a_lic_acc","license","Arcane/Sandy Lic.",45,"EQUIPMENT LICENSE: Equips Cyberdeck/Relic Accessories & Sandevistan Spines! +12% Haste.",{hastePct:0.12},{equipSubtype:"arcane_acc"}],
  [6,4,"a_sv_dbl","skill","Time-Dilation",85,"AUGMENT: +28% Double-Cast chance on attacks!",{doubleCastChance:0.28}],
  [7,4,"a_sv_evade","stat","Afterimage Step",70,"-12% Damage Taken & +14% Attack Speed.",{dmgMitPct:0.12,hastePct:0.14}],
  [4,5,"a_sv_chg","stat","Overclock Relay",40,"+14% Attack Speed & +16% Skill Power.",{hastePct:0.14,skillPowerPct:0.16}],
  [5,5,"a_sv_spd2","stat","Neural Overdrive",65,"AUGMENT: +24% Attack Speed & +8% Crit Chance.",{hastePct:0.24,critChance:0.08}],
  [6,5,"a_sv_echo","skill","Temporal Echo",115,"MULTI-CAST: Signature skills echo a 2nd time at 75% power!",{sigEcho:0.75}],
  [7,5,"a_sv_crit","stat","Hyper-Focus",80,"+12% Crit Chance & +30% Crit DMG.",{critChance:0.12,critDmg:0.30}],
  [4,6,"a_sv_arm","license","Chrome-Weave Lic.",40,"EQUIPMENT LICENSE: Equips Medium Armor (Chrome-Weave) + +14% HP & +3 Armor.",{hpPct:0.14,flatArmor:3},{equipSubtype:"med_arm"}],
  [5,6,"a_sv_dmg","stat","Kinetic Surge",60,"+22% DMG & +12% Haste.",{dmgPct:0.22,hastePct:0.12}],
  [6,6,"a_sv_exec","skill","Zero-Latency Kill",95,"Executes non-bosses below 15% HP & +25% Boss DMG.",{executeThresh:0.15,bossDmgPct:0.25}],
  [7,6,"a_sv_siph","skill","Adrenal Siphon",80,"Heals 7% of damage dealt.",{lifesteal:0.07}],
  [4,7,"a_sv_hp","stat","Reinforced Spine",55,"+22% Max HP & +4 Armor.",{hpPct:0.22,flatArmor:4}],
  [5,7,"a_sv_res","skill","Tempo Link",85,"Crits charge ALL active Runners' skills +16%!",{critChargesAll:0.16}],
  [6,7,"a_sv_cd2","stat","Reflex Apex",95,"+35% Crit DMG & +18% Attack Speed.",{critDmg:0.35,hastePct:0.18}],
  [7,7,"a_sv_apex","skill","Sandevistan Apex",150,"SANDEVISTAN APEX: +35% Haste, +25% Double-Cast & Signature Echoes at 75%!",{hastePct:0.35,doubleCastChance:0.25,sigEcho:0.75},{costCores:1}],
]);

const BOARD_TILES = { melee: MELEE_TILES, firearm: FIREARM_TILES, arcane: ARCANE_TILES };
const ALL_TILES = [...MELEE_TILES, ...FIREARM_TILES, ...ARCANE_TILES];
const TILE_BY_ID = Object.fromEntries(ALL_TILES.map(t => [t.id, t]));

// Cross-Board Neural Surgery Constants!
const CROSS_BOARD_COST = { nuyen: 600, shards: 180, cores: 2, days: 6 };
const BOARD_ENTRY_TILE = { melee: "m_lic_fist", firearm: "f_lic_sidearm", arcane: "a_lic_cyberdeck" };

// =========================================================================
