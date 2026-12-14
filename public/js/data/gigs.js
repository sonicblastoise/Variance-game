// js/data/gigs.js - Fixer gigs (static, dynamic, 1,000-wave corp takedowns)
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// 7. FIXER GIGS (Static + Dynamic + 1,000-Wave Endgame Corp Takedowns)
// =========================================================================
const STATIC_GIGS = [
  { id: "sector_7_sweep", fixer: "valkyrie", repReward: 22, name: "Sector 7 Alley Sweep", category: "static", waves: 10, baseThreat: 1, color: "#ff5566",
    desc: "10-wave street sweep for Valkyrie. Each active Runner earns individual Shards & 1 Core on clear.",
    rewardHint: "Valkyrie Rep +22 • Tier 1–3 Loot • +1 Core/Runner", coreOnClear: 1, reqMegacorp: null },
  { id: "iron_pit_brawl", fixer: "ironjaw", repReward: 24, name: "Lower Sprawl Pit Brawl", category: "static", waves: 10, baseThreat: 2, color: "#ff8c38",
    desc: "10-wave turf clearing for Iron-Jaw. Earns Street Rep to unlock Synth-Gym & VR Dojo.",
    rewardHint: "Iron-Jaw Rep +24 • +30% Nuyen • +1 Core/Runner", nuyenMult: 1.3, coreOnClear: 1, reqMegacorp: null },
  { id: "chrome_courier", fixer: "chrome", repReward: 24, name: "Bio-Clinic Supply Run", category: "static", waves: 10, baseThreat: 2, color: "#24ff8a",
    desc: "10-wave escort for Dr. Chrome. Earns Bio Rep to unlock & upgrade Ripperdoc Clinic.",
    rewardHint: "Dr. Chrome Rep +24 • Rare Gear • +1 Core/Runner", minRarity: 1, coreOnClear: 1, reqMegacorp: null },
  { id: "renraku_subnode", fixer: "zerobyte", repReward: 26, name: "Renraku Sub-Node Raid", category: "static", waves: 10, baseThreat: 3, color: "#1cf2ff",
    desc: "10-wave decker raid for Zero-Byte. +45% Personal Shards & Matrix Rep for NetCafe / Server Farm.",
    rewardHint: "Zero-Byte Rep +26 • +45% Shards • +1 Core/Runner", shardMult: 1.45, coreOnClear: 1, reqMegacorp: null },
  { id: "ares_vault", fixer: "valkyrie", repReward: 45, name: "Ares Black-Site Vault", category: "static", waves: 15, baseThreat: 6, color: "#ff4466",
    desc: "Hidden Vault exposed by Ares Shadow Conglomerate. Tier 4+ Weapons & +2 Cores/Runner!",
    rewardHint: "Valkyrie Rep +45 • Tier 4+ Loot • +2 Cores/Runner", minRarity: 2, coreOnClear: 2, reqMegacorp: "ares_conglomerate" },
  { id: "zeroday_breach", fixer: "zerobyte", repReward: 45, name: "Zero-Day Matrix Breach", category: "static", waves: 15, baseThreat: 7, color: "#1cf2ff",
    desc: "Hidden Matrix Dungeon surfaced by Novatech Data Syndicate. 2× Personal Shards & Tier 4+ Loot.",
    rewardHint: "Zero-Byte Rep +45 • 2× Shards • +2 Cores/Runner", shardMult: 2.0, coreOnClear: 2, reqMegacorp: "novatech_syndicate" },
  { id: "cryolab_extract", fixer: "chrome", repReward: 45, name: "Cryo-Lab Extraction", category: "static", waves: 15, baseThreat: 6, color: "#24ff8a",
    desc: "Bio-Vault surfaced by Biotech Trauma Corp. +80% Nuyen & Tier 4+ Armor.",
    rewardHint: "Dr. Chrome Rep +45 • Tier 4+ Loot • +2 Cores/Runner", nuyenMult: 1.8, minRarity: 2, coreOnClear: 2, reqMegacorp: "biotech_trauma" },
  { id: "kurogane_war", fixer: "ironjaw", repReward: 45, name: "Kurogane Turf War", category: "static", waves: 15, baseThreat: 6, color: "#ffbe2e",
    desc: "High-roller syndicate war opened by Kurogane Street Syndicate. 2.2× Nuyen & +2 Cores/Runner.",
    rewardHint: "Iron-Jaw Rep +45 • 2.2× Nuyen • +2 Cores/Runner", nuyenMult: 2.2, minRarity: 1, coreOnClear: 2, reqMegacorp: "kurogane_cartel" },
];

const CORP_TAKEDOWNS = [
  { id: "arasaka_tower", fixer: "valkyrie", repReward: 60, name: "ARASAKA TOWER TAKEDOWN", category: "takedown", waves: 1000, baseThreat: 6, color: "#ff2da8", reqMegacorpCount: 1,
    desc: "1,000-Wave Endgame Megacorp Raid. Split into 100-wave Wings with Breach Checkpoints every 10 waves & guaranteed Tier 4+ loot." },
  { id: "omnigrid_singularity", fixer: "zerobyte", repReward: 80, name: "OMNI-GRID SINGULARITY RAID", category: "takedown", waves: 1000, baseThreat: 16, color: "#ffaa1c", reqMegacorpCount: 2,
    desc: "Ultra-Endgame 1,000-Wave Matrix Takedown. Massive personal Core & Prototype Tier 4+ yields every 10 floors." },
];

const DYNAMIC_MUTATORS = [
  { id: "armored", label: "Armored Convoy", desc: "+4 Enemy Armor, +60% Loot Chance", enemyArmor: 4, lootBonus: 0.35 },
  { id: "bounty",  label: "Fixer Bounty",   desc: "2× Squad Nuyen Payout, 8-Wave Blitz", nuyenMult: 2.0, forceWaves: 8 },
  { id: "iced",    label: "Black-ICE Surge",desc: "+20% Enemy DMG, +75% Personal Shards", enemyDmgMult: 1.2, shardMult: 1.75 },
  { id: "overpay", label: "High-Stakes Drop",desc: "Guaranteed Rare+ Loot, 12 Waves", minRarity: 1, forceWaves: 12 },
];

function generateDynamicGigs() {
  const names = ["Neon Dock Smugglers", "Maglev Hijack", "Subway Syndicate", "Skybridge Ambush", "Kowloon Server Raid", "Docks Weapons Sweep"];
  const baseT = Math.max(1, Math.min(18, Math.floor(game.highestWave * 0.5) + 1));
  return FIXER_LIST.map((fx, i) => {
    const mut = DYNAMIC_MUTATORS[Math.floor(Math.random() * DYNAMIC_MUTATORS.length)];
    const waves = mut.forceWaves || (8 + Math.floor(Math.random() * 5));
    const threat = Math.max(1, baseT + (i % 3));
    return {
      id: `dyn_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      fixer: fx.id, repReward: 18 + threat * 2,
      name: names[Math.floor(Math.random() * names.length)],
      category: "dynamic", waves, baseThreat: threat, color: fx.color, mutator: mut,
      coreOnClear: waves >= 10 && threat >= 3 ? 1 : 0,
      nuyenMult: mut.nuyenMult || 1.15, shardMult: mut.shardMult || 1.15,
      minRarity: mut.minRarity || 0, enemyArmor: mut.enemyArmor || 0,
      enemyDmgMult: mut.enemyDmgMult || 1.0, lootBonus: mut.lootBonus || 0,
    };
  });
}

// =========================================================================
