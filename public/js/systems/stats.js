// js/systems/stats.js - Per-runner class license stat & elemental engine
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// =========================================================================
// 13. PER-RUNNER CLASS LICENSE STAT & ELEMENTAL ENGINE
// =========================================================================
const SQUAD_UTILITY_KEYS = new Set(["gigNuyenPct", "bonusBossCore", "waveFrenzy", "droneSwarm", "regenPct"]);

function computeTotalMods() {
  const m = {
    dmgPct: 0, hpPct: 0, hastePct: 0, critChance: 0, critDmg: 0,
    flatArmor: 0, armorPen: 0, skillPowerPct: 0, shardGainPct: 0,
    lootLuck: 0, lifesteal: 0, bossDmgPct: 0, gigNuyenPct: 0, repMult: 0, trainBonus: 0,
    eventChanceBonus: 0, dmgMitPct: 0, threatBonus: 0, staggerChance: 0, skillStun: 0,
    energyDmgPct: 0, applyCripple: false, applySuppress: false,
    procChainChance: 0, chainBounces: 0, sigSingleMult: 0, sigGuaranteeCrit: false,
    railDartEvery: 0, applyExposed: false, empCascade: false,
    armorToShockwave: 0, executeThresh: 0, bleedPct: 0, overkillSplash: 0,
    critChargesAll: 0, doubleCastChance: 0, armorShred: 0, trueDmgPct: 0,
    bonusBossCore: 0, waveFrenzy: false, droneSwarm: 0, sigEcho: 0,
    regenPct: 0, singleHealOnSig: 0, squadHealOnSig: 0, reviveOnce: false,
  };

  for (const r of activeRunners()) {
    for (const id of r.unlockedNodes) {
      const node = TILE_BY_ID[id];
      if (!node || !node.effects) continue;
      for (const [k, v] of Object.entries(node.effects)) {
        if (!SQUAD_UTILITY_KEYS.has(k)) continue;
        if (typeof v === "boolean") m[k] = m[k] || v;
        else m[k] = (m[k] || 0) + v;
      }
    }
  }
  m.droneSwarm = Math.min(4, m.droneSwarm);
  m.bonusBossCore = Math.min(2, m.bonusBossCore);
  m.regenPct = Math.min(0.08, m.regenPct);

  const hub = computeHubStats(false);
  for (const k of ["dmgPct", "hpPct", "hastePct", "critChance", "critDmg", "flatArmor", "skillPowerPct", "shardGainPct", "lootLuck", "lifesteal", "gigNuyenPct", "repMult", "trainBonus", "eventChanceBonus"]) {
    m[k] += hub[k] || 0;
  }
  if (game.gigRun && game.gigRun.surgeTimer > 0) { m.dmgPct += 0.55; m.hastePct += 0.35; }
  m._hub = hub;
  return m;
}

function computeRunnerMods(r, bm) {
  const rm = { ...bm };
  for (const id of r.unlockedNodes) {
    const node = TILE_BY_ID[id];
    if (!node || !node.effects) continue;
    for (const [k, v] of Object.entries(node.effects)) {
      if (SQUAD_UTILITY_KEYS.has(k)) continue;
      if (typeof v === "boolean") rm[k] = rm[k] || v;
      else if (k === "railDartEvery") rm[k] = rm[k] ? Math.min(rm[k], v) : v;
      else rm[k] = (rm[k] || 0) + v;
    }
  }
  return rm;
}

function computeRunnerStats(r, bm) {
  const rm = computeRunnerMods(r, bm);
  let gearDmg = 0, gearHp = 0, gearArm = 0, gearCrit = 0, gearHaste = 0, gearSkill = 0;
  let itemChain = 0, itemBleed = 0, itemLifesteal = 0, itemShard = 0, wepSpdBonus = 0;

  for (const slot of ["weapon", "rig", "armor"]) {
    const it = r.equip[slot]; if (!it) continue;
    // Equipment Degradation penalty if this Runner's slot is Degraded from Cross-Board surgery!
    const degScale = r.degradedSlots.has(slot) ? (0.50 + 0.50 * (Math.max(0, it.durability) / 100)) : 1.0;
    gearDmg += Math.round(it.stats.dmg * degScale);
    gearHp += Math.round(it.stats.hp * degScale);
    gearArm += Math.round(it.stats.armor * degScale);
    gearCrit += (it.stats.crit * degScale) / 100;
    gearHaste += (it.stats.haste * degScale) / 100;
    gearSkill += (it.stats.skill * degScale) / 100;
    if (slot === "weapon" && it.subtype && EQUIP_SUBTYPES[it.subtype]) wepSpdBonus = EQUIP_SUBTYPES[it.subtype].spdBonus || 0;
    if (it.mod) {
      if (it.mod.key === "chain") itemChain += 1;
      if (it.mod.key === "bleed") itemBleed += 0.20;
      if (it.mod.key === "lifesteal") itemLifesteal += 0.04;
      if (it.mod.key === "shards") itemShard += 0.15;
    }
  }

  // Single-Element Commitment check for Cyberdeck/Relic users!
  const usingArcane = runnerWeaponRange(r) === "arcane";
  const elementPenalty = (usingArcane && !r.committedElement) ? 0.68 : 1.0;

  const frenzyMult = (game.mode === "combat" && rm.waveFrenzy) ? (1 + Math.min(0.40, game.waveFrenzyStacks * 0.02)) : 1.0;
  const traitArm = (r.id === "kodiak" && runnerWeaponRange(r) === "melee") ? 4 : 0;
  const traitThreat = (r.id === "kodiak" && runnerWeaponRange(r) === "melee") ? 0.50 : 0;
  const traitSkill = (r.isFounder || r.id === "vesper") ? 0.10 : 0;
  const traitCritDmg = r.id === "nyx" ? 0.30 : 0;

  const maxHp = Math.round((r.baseHp + r.trainHp + gearHp) * (1 + rm.hpPct));
  const dmg = Math.max(2, Math.round((r.baseDmg + r.trainDmg + gearDmg) * (1 + rm.dmgPct + rm.energyDmgPct) * frenzyMult));
  const atkSpd = Math.max(0.32, (r.baseAtkSpd + r.trainSpd + wepSpdBonus) * Math.max(0.55, 1 + rm.hastePct + gearHaste));
  const critChance = Math.min(0.95, r.baseCrit + r.trainCrit + rm.critChance + gearCrit);
  const critMult = 1.65 + rm.critDmg + traitCritDmg;
  const armor = r.baseArmor + r.trainArmor + gearArm + rm.flatArmor + traitArm;
  const dmgMit = Math.min(0.55, rm.dmgMitPct || 0);
  const threat = 1.0 + (rm.threatBonus || 0) + traitThreat + (runnerWeaponRange(r) === "melee" ? 0.35 : 0);
  const skillMult = Math.max(0.4, (1 + rm.skillPowerPct + gearSkill + traitSkill + (r.skillRank - 1) * 0.18 + (r.stance === "overdrive" ? 0.30 : 0)) * elementPenalty);
  return { maxHp, dmg, atkSpd, critChance, critMult, armor, dmgMit, threat, skillMult, itemChain, itemBleed, itemLifesteal, itemShard, uncommittedArcane: usingArcane && !r.committedElement, mods: rm };
}

function computeRunnerDisplayDps(r, st) {
  if (game.mode === "combat" && r.dps > 0) return Math.round(r.dps);
  const critFactor = 1 + st.critChance * (st.critMult - 1);
  const dblFactor = 1 + (st.mods.doubleCastChance || 0);
  const dotFactor = 1 + ((st.mods.bleedPct || 0) + (st.itemBleed || 0)) * 0.35;
  return Math.max(1, Math.round(st.dmg * st.atkSpd * critFactor * dblFactor * dotFactor));
}
