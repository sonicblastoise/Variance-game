// js/data/buildings.js - Sprawl buildings / venues
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// 3. SPRAWL BUILDINGS (Only Tavern, Holoboard, Noodle Shop unlocked at start!)
// =========================================================================
const HUB_COLS = 7, HUB_ROWS = 5;
const STAR_THRESHOLDS = [0, 75, 190, 360, 620];

const FACILITIES = {
  tavern: {
    id: "tavern", name: "Neon Tavern", short: "TAVERN", color: "#ff9e44",
    cost: 80, starterUnlocked: true, fixer: "valkyrie", unlockRep: 0, appeal: 18,
    flavor: "A neon-lit runner dive where street talent looks for work and crews trade lucrative contract tips.",
    desc: "Shadowrunner watering hole. Unlocks Neophyte Runner recruitment & refreshes street applicants.",
    bonusText: (lv) => `Recruits Neophytes (Pool ${Math.min(3, lv + 1)}) • +${lv * 6}% Gig Nuyen`,
    squadBonus: (lv) => ({ gigNuyenPct: lv * 0.06 }),
    visitEffect: () => ({ text: "Gathering Intel", color: "#ff9e44" }),
  },
  noodle: {
    id: "noodle", name: "Neon Noodle Shop", short: "NOODLE", color: "#ffbe2e",
    cost: 70, starterUnlocked: true, fixer: "ironjaw", unlockRep: 0, appeal: 18,
    flavor: "Late-night synth-ramen counter keeping the crew hardy, fed, and tuned into street chatter.",
    desc: "Midnight synth-ramen stand. Boosts Runner morale, squad HP, and street event chatter.",
    bonusText: (lv, a) => `+${Math.round(lv * 6 * a)}% Squad HP • +${lv * 6}% Event Chance`,
    squadBonus: (lv, a) => ({ hpPct: lv * 0.06 * a, eventChanceBonus: lv * 0.06 }),
    visitEffect: (r) => {
      const healed = Math.min(r.maxHp - r.hp, Math.round(r.maxHp * 0.12));
      if (healed > 0) r.hp = Math.min(r.maxHp, r.hp + healed);
      return { text: healed > 0 ? `+${healed} HP (Ramen)` : "Hot Ramen", color: "#ffbe2e" };
    },
  },
  billboard: {
    id: "billboard", name: "Holo-Billboard", short: "HOLO", color: "#78e8ff",
    cost: 65, starterUnlocked: true, fixer: "zerobyte", unlockRep: 0, appeal: 26, isScenery: true,
    flavor: "Towering holographic signage drawing heavy foot traffic and amplifying neighboring establishments.",
    desc: "Towering neon holo-sign. Boosts adjacent structures' Appeal & bonuses by +35%.",
    bonusText: (lv) => `Adjacent Appeal +${Math.round(35 * (1 + (lv - 1) * 0.25))}%`,
    squadBonus: () => ({}),
  },
  ripperdoc: {
    id: "ripperdoc", name: "Ripperdoc Clinic", short: "RIPPER", color: "#24ff8a",
    cost: 120, starterUnlocked: false, fixer: "chrome", unlockRep: 20, appeal: 22,
    flavor: "Back-alley surgical suite reinforcing sub-dermal plating and splicing custom combat mods onto gear.",
    desc: "Patches up wounded Runners, unlocks Gear Mod Splicing & adds Armor.",
    bonusText: (lv, a) => `+${Math.round(lv * 8 * a)}% HP, +${lv * 2} ARM • Mod Splicer`,
    squadBonus: (lv, a) => ({ hpPct: lv * 0.08 * a, flatArmor: lv * 2, earlyMods: true }),
    visitEffect: (r) => {
      const healed = Math.min(r.maxHp - r.hp, Math.round(r.maxHp * 0.28));
      r.hp = Math.min(r.maxHp, r.hp + healed);
      return { text: healed > 0 ? `+${healed} HP Patched` : "Chrome Checked", color: "#24ff8a" };
    },
  },
  gym: {
    id: "gym", name: "Synth-Gym", short: "GYM", color: "#ff8c38",
    cost: 120, starterUnlocked: false, fixer: "ironjaw", unlockRep: 20, appeal: 20,
    flavor: "High-gravity conditioning floor sharpening combat tempo and getting more out of every training drill.",
    desc: "Chrome strength gym. Boosts Training Drill stat gains & adds Squad Haste.",
    bonusText: (lv, a) => `+${Math.round(lv * 18 * a)}% Drill Gains • +${Math.round(lv * 4 * a)}% Haste`,
    squadBonus: (lv, a) => ({ trainBonus: lv * 0.18 * a, hastePct: lv * 0.04 * a }),
    visitEffect: () => ({ text: "Sparring Warmup", color: "#ff8c38" }),
  },
  armory: {
    id: "armory", name: "Arms Dealer", short: "ARMS", color: "#ff5566",
    cost: 150, starterUnlocked: false, fixer: "valkyrie", unlockRep: 30, appeal: 24,
    flavor: "Underground ordnance locker supplying heavier firepower and black-market salvage connections.",
    desc: "Black-market weapons locker. Boosts Squad DMG, Loot Luck & pre-charges skills.",
    bonusText: (lv, a) => `+${Math.round(lv * 9 * a)}% DMG • +${Math.round(lv * 10 * a)}% Loot Luck`,
    squadBonus: (lv, a) => ({ dmgPct: lv * 0.09 * a, lootLuck: lv * 0.10 * a }),
    visitEffect: (r) => { r.preCharge = Math.min(100, r.preCharge + 18); return { text: "+18% Next-Gig Charge", color: "#ff5566" }; },
  },
  cafe: {
    id: "cafe", name: "Netrunner Cafe", short: "NETCAFE", color: "#1cf2ff",
    cost: 155, starterUnlocked: false, fixer: "zerobyte", unlockRep: 30, appeal: 24,
    flavor: "Shielded matrix lounge where deckers siphon extra data shards and tune neural skill output.",
    desc: "Encrypted matrix lounge. Boosts Gig Data Shards & Skill Power.",
    bonusText: (lv, a) => `+${Math.round(lv * 11 * a)}% Gig Shards • +${Math.round(lv * 8 * a)}% Skill Pwr`,
    squadBonus: (lv, a) => ({ shardGainPct: lv * 0.11 * a, skillPowerPct: lv * 0.08 * a }),
    visitEffect: (r) => { r.preCharge = Math.min(100, r.preCharge + 22); return { text: "+22% Next-Gig Charge", color: "#1cf2ff" }; },
  },
  dojo: {
    id: "dojo", name: "VR Training Dojo", short: "DOJO", color: "#b46eff",
    cost: 190, starterUnlocked: false, fixer: "ironjaw", unlockRep: 45, appeal: 28,
    flavor: "Full-dive combat simulator opening advanced drill regimens and honing lethal strike precision.",
    desc: "Unlocks Advanced VR Training Drills & boosts Crit + Drill potency.",
    bonusText: (lv, a) => `VR Drills • +${Math.round(lv * 22 * a)}% Drill Gains • +${lv * 2}% Crit`,
    squadBonus: (lv, a) => ({ trainBonus: lv * 0.22 * a, critChance: lv * 0.02 }),
    visitEffect: (r) => { r.preCharge = Math.min(100, r.preCharge + 20); return { text: "+20% Focus Charge", color: "#b46eff" }; },
  },
  server: {
    id: "server", name: "Black-ICE Server Farm", short: "SERVER", color: "#ff2da8",
    cost: 240, starterUnlocked: false, fixer: "zerobyte", unlockRep: 55, appeal: 34,
    flavor: "Sub-basement quantum racks overclocking tactical programs and amplifying critical devastation.",
    desc: "Illegal quantum rig. Boosts Crit DMG & Skill Power.",
    bonusText: (lv, a) => `+${Math.round(lv * 12 * a)}% Skill Pwr • +${Math.round(lv * 14 * a)}% Crit DMG`,
    squadBonus: (lv, a) => ({ skillPowerPct: lv * 0.12 * a, critDmg: lv * 0.14 * a }),
    visitEffect: (r) => { r.preCharge = Math.min(100, r.preCharge + 25); return { text: "+25% Overclock Charge", color: "#ff5cc5" }; },
  },
};

function facilityUpgradeCosts(cell) {
  const def = FACILITIES[cell.type];
  return {
    nuyen: Math.round(def.cost * Math.pow(1.6, cell.level)),
    shards: Math.round((20 + def.cost * 0.14) * Math.pow(1.45, cell.level - 1)),
    rep: Math.round(15 * cell.level),
    fixerId: def.fixer,
  };
}

// BLACK-BOXED HIDDEN SYNERGIES & SPONTANEOUS MEGACORPS
const HIDDEN_SYNERGIES = [
  { id: "chrome_overdrive", a: "ripperdoc", b: "gym", name: "Chrome Overdrive", color: "#24ff8a",
    desc: "Your Ripperdoc Clinic and Synth-Gym started sharing bio-telemetry — +16% Squad HP & +4 Armor!",
    bonus: { hpPct: 0.16, flatArmor: 4, cred: 28 } },
  { id: "street_legend", a: "armory", b: "tavern", name: "Street Legend Quarter", color: "#ff5566",
    desc: "Mercs swapping weapons at the Tavern forged a Street Legend Quarter — +16% Squad DMG & +20% Loot Luck!",
    bonus: { dmgPct: 0.16, lootLuck: 0.20, cred: 32 } },
  { id: "data_haven", a: "cafe", b: "server", name: "Underground Data Haven", color: "#1cf2ff",
    desc: "Hidden dark-fiber cables linked your Netrunner Cafe and Server Farm — +25% Gig Shards & +16% Skill Power!",
    bonus: { shardGainPct: 0.25, skillPowerPct: 0.16, cred: 38 } },
  { id: "shadow_ops", a: "dojo", b: "cafe", name: "Shadow Ops Sim-Grid", color: "#b46eff",
    desc: "Your VR Dojo tapped directly into Netrunner Cafe feeds — +10% Crit Chance & +25% Crit DMG!",
    bonus: { critChance: 0.10, critDmg: 0.25, cred: 34 } },
  { id: "mercs_quarter", a: "tavern", b: "noodle", name: "Midnight Mercs Row", color: "#ffbe2e",
    desc: "Runners packing the Tavern & Noodle Shop turned this alley into Midnight Mercs Row — +20% Gig Nuyen & +15% Fixer Rep!",
    bonus: { gigNuyenPct: 0.20, repMult: 0.15, cred: 26 } },
  { id: "trauma_alley", a: "ripperdoc", b: "noodle", name: "Trauma Recovery Alley", color: "#68f0b8",
    desc: "Hot synth-ramen next to the Ripperdoc sped up bio-grafting — +14% Squad HP & +4% Lifesteal!",
    bonus: { hpPct: 0.14, lifesteal: 0.04, cred: 24 } },
  { id: "fight_club", a: "dojo", b: "gym", name: "Underground Fight Club", color: "#ffaa1c",
    desc: "Late-night bouts between your Dojo and Synth-Gym sparked a Fight Club — +35% Training Drill Gains & +10% Haste!",
    bonus: { trainBonus: 0.35, hastePct: 0.10, cred: 32 } },
];

const HIDDEN_MEGACORPS = [
  { id: "ares_conglomerate", name: "Ares Shadow Conglomerate", short: "ARES HQ", color: "#ff4466",
    baseType: "armory", reqSynergies: ["street_legend", "shadow_ops"], reqLevel: 2, reqVisits: 5,
    bonus: { dmgPct: 0.28, lootLuck: 0.25, cred: 80 },
    unlocksText: "New Gig surfaced: 'Ares Black-Site Vault' (15W) + Endgame Takedown: 'ARASAKA TOWER (1,000W)'!",
    desc: "Your Arms Dealer's underground network grew so dominant that rival fixers whispered a new Megacorp into existence." },
  { id: "novatech_syndicate", name: "Novatech Data Syndicate", short: "NOVA HQ", color: "#1cf2ff",
    baseType: "cafe", reqSynergies: ["data_haven", "shadow_ops"], reqLevel: 2, reqVisits: 5,
    bonus: { shardGainPct: 0.35, skillPowerPct: 0.28, cred: 85 },
    unlocksText: "New Gig surfaced: 'Zero-Day Matrix Breach' (15W) + Endgame Takedown: 'ARASAKA TOWER (1,000W)'!",
    desc: "Encrypted sub-nets radiating from your Netrunner Cafe coalesced into an autonomous corporate syndicate." },
  { id: "biotech_trauma", name: "Biotech Trauma Corp", short: "TRAUMA HQ", color: "#24ff8a",
    baseType: "ripperdoc", reqSynergies: ["chrome_overdrive", "trauma_alley"], reqLevel: 2, reqVisits: 5,
    bonus: { hpPct: 0.32, flatArmor: 8, lifesteal: 0.05, cred: 80 },
    unlocksText: "New Gig surfaced: 'Cryo-Lab Extraction' (15W) + Endgame Takedown: 'ARASAKA TOWER (1,000W)'!",
    desc: "Word of your street clinic's miraculous chrome-work drew executive backing, transforming it into Biotech Trauma Corp." },
  { id: "kurogane_cartel", name: "Kurogane Street Syndicate", short: "KURO HQ", color: "#ffbe2e",
    baseType: "tavern", reqSynergies: ["mercs_quarter", "fight_club"], reqLevel: 2, reqVisits: 5,
    bonus: { gigNuyenPct: 0.40, hastePct: 0.14, repMult: 0.25, cred: 80 },
    unlocksText: "New Gig surfaced: 'Kurogane Turf War' (15W) + Endgame Takedown: 'ARASAKA TOWER (1,000W)'!",
    desc: "Your Neon Tavern became the undisputed Shadowrunner exchange of the district, rising into a full-blown Street Syndicate." },
];
const MEGACORP_BY_ID = Object.fromEntries(HIDDEN_MEGACORPS.map(m => [m.id, m]));

// =========================================================================
