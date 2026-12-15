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

function fmtSignedPct(v) {
  const n = +(v * 100).toFixed(1);
  return `${n >= 0 ? "+" : ""}${n}%`;
}

function fmtSignedNum(v, decimals = 0) {
  const n = decimals > 0 ? parseFloat(v.toFixed(decimals)) : Math.round(v);
  return `${n >= 0 ? "+" : ""}${n}`;
}

function collectHubModSources(key) {
  const out = [];
  if (game.homeBase && game.homeBase.bonus && typeof game.homeBase.bonus[key] === "number" && game.homeBase.bonus[key] !== 0) {
    out.push({ group: "Sprawl", label: `${game.homeBase.name} (Home Base)`, value: game.homeBase.bonus[key] });
  }
  const activeSynIds = new Set();
  for (let y = 0; y < HUB_ROWS; y++) {
    for (let x = 0; x < HUB_COLS; x++) {
      const cell = game.hubGrid[y][x];
      if (!cell) continue;
      const def = FACILITIES[cell.type];
      const aMult = def.isScenery ? 1.0 : facilityAppealMult(x, y);
      const sb = def.squadBonus(cell.level, aMult);
      if (typeof sb[key] === "number" && sb[key] !== 0) {
        const appealNote = aMult > 1.001 ? ` · ×${aMult.toFixed(2)} Appeal` : "";
        out.push({ group: "Sprawl", label: `${def.name} Lv.${cell.level}${appealNote}`, value: sb[key] });
      }
      if (cell.megacorp && MEGACORP_BY_ID[cell.megacorp]) {
        const mc = MEGACORP_BY_ID[cell.megacorp];
        if (typeof mc.bonus[key] === "number" && mc.bonus[key] !== 0) {
          out.push({ group: "Megacorp", label: mc.name, value: mc.bonus[key] });
        }
      }
      for (const [nx, ny] of [[x + 1, y], [x, y + 1]]) {
        if (nx >= HUB_COLS || ny >= HUB_ROWS) continue;
        const other = game.hubGrid[ny][nx];
        if (!other) continue;
        for (const syn of HIDDEN_SYNERGIES) {
          if ((cell.type === syn.a && other.type === syn.b) || (cell.type === syn.b && other.type === syn.a)) {
            if (!activeSynIds.has(syn.id)) {
              activeSynIds.add(syn.id);
              if (typeof syn.bonus[key] === "number" && syn.bonus[key] !== 0) {
                out.push({ group: "Synergy", label: syn.name, value: syn.bonus[key] });
              }
            }
          }
        }
      }
    }
  }
  return out;
}

function collectBoardModSources(r, key) {
  const out = [];
  for (const id of r.unlockedNodes) {
    const node = TILE_BY_ID[id];
    if (!node || !node.effects) continue;
    const v = node.effects[key];
    if (typeof v === "number" && v !== 0 && !SQUAD_UTILITY_KEYS.has(key)) {
      out.push({ group: "License Board", label: node.name, value: v });
    }
  }
  return out;
}

function collectGearStatSources(r, statField, isPct = false) {
  const out = [];
  let total = 0;
  for (const slot of ["weapon", "rig", "armor"]) {
    const it = r.equip[slot];
    if (!it || !it.stats) continue;
    const raw = it.stats[statField] || 0;
    if (raw === 0) continue;
    const isDeg = r.degradedSlots.has(slot);
    const degScale = isDeg ? (0.50 + 0.50 * (Math.max(0, it.durability) / 100)) : 1.0;
    const val = isPct ? (raw * degScale) / 100 : Math.round(raw * degScale);
    total += val;
    const degNote = isDeg ? ` (${Math.round(degScale * 100)}% degraded)` : "";
    out.push({ group: "Gear", label: `${it.name}${degNote}`, value: val });
  }
  return { total, items: out };
}

function computeRunnerStatBreakdown(r, statKey, bm) {
  const mods = bm || computeTotalMods();
  const st = computeRunnerStats(r, mods);
  const rm = st.mods;

  if (statKey === "hp") {
    const gear = collectGearStatSources(r, "hp", false);
    const flatSum = r.baseHp + r.trainHp + gear.total;
    const pctSources = [...collectBoardModSources(r, "hpPct"), ...collectHubModSources("hpPct")];
    const hoverRows = [{ label: "Base", value: `${r.baseHp}` }];
    if (r.trainHp !== 0) hoverRows.push({ label: "Trained", value: fmtSignedNum(r.trainHp) });
    if (gear.total !== 0) hoverRows.push({ label: "Gear", value: fmtSignedNum(gear.total) });
    if (Math.abs(rm.hpPct) > 0.0001) hoverRows.push({ label: "Modifiers", value: fmtSignedPct(rm.hpPct) });

    const flatItems = [{ group: "Base", label: `${r.role} Base HP`, valueText: `${r.baseHp}` }];
    if (r.trainHp !== 0) flatItems.push({ group: "Training", label: "Conditioning Drills", valueText: fmtSignedNum(r.trainHp) });
    for (const g of gear.items) flatItems.push({ group: g.group, label: g.label, valueText: fmtSignedNum(g.value) });

    const multItems = pctSources.map(s => ({ group: s.group, label: s.label, valueText: fmtSignedPct(s.value) }));
    const formula = Math.abs(rm.hpPct) > 0.0001
      ? `round((${r.baseHp} + ${r.trainHp} + ${gear.total}) × (1 ${fmtSignedPct(rm.hpPct)})) = ${st.maxHp}`
      : `${r.baseHp} + ${r.trainHp} + ${gear.total} = ${st.maxHp}`;

    return {
      key: "hp",
      name: "MAX HP",
      finalText: `${st.maxHp}`,
      hoverRows,
      formula,
      sections: [
        { title: "FLAT HP", subtotal: `${flatSum}`, items: flatItems },
        { title: "HP MODIFIERS", subtotal: fmtSignedPct(rm.hpPct), items: multItems },
      ],
      notes: [],
    };
  }

  if (statKey === "dmg") {
    const gear = collectGearStatSources(r, "dmg", false);
    const flatSum = r.baseDmg + r.trainDmg + gear.total;
    const totalPct = rm.dmgPct + rm.energyDmgPct;
    const pctSources = [
      ...collectBoardModSources(r, "dmgPct"),
      ...collectBoardModSources(r, "energyDmgPct").map(s => ({ ...s, label: `${s.label} (Energy)` })),
      ...collectHubModSources("dmgPct"),
    ];
    const hoverRows = [{ label: "Base", value: `${r.baseDmg}` }];
    if (r.trainDmg !== 0) hoverRows.push({ label: "Trained", value: fmtSignedNum(r.trainDmg) });
    if (gear.total !== 0) hoverRows.push({ label: "Gear", value: fmtSignedNum(gear.total) });
    if (Math.abs(totalPct) > 0.0001) hoverRows.push({ label: "Modifiers", value: fmtSignedPct(totalPct) });

    const flatItems = [{ group: "Base", label: `${r.role} Base Damage`, valueText: `${r.baseDmg}` }];
    if (r.trainDmg !== 0) flatItems.push({ group: "Training", label: "Conditioning Drills", valueText: fmtSignedNum(r.trainDmg) });
    for (const g of gear.items) flatItems.push({ group: g.group, label: g.label, valueText: fmtSignedNum(g.value) });

    const multItems = pctSources.map(s => ({ group: s.group, label: s.label, valueText: fmtSignedPct(s.value) }));
    const formula = Math.abs(totalPct) > 0.0001
      ? `round((${r.baseDmg} + ${r.trainDmg} + ${gear.total}) × (1 ${fmtSignedPct(totalPct)})) = ${st.dmg}`
      : `${r.baseDmg} + ${r.trainDmg} + ${gear.total} = ${st.dmg}`;

    return {
      key: "dmg",
      name: "DAMAGE",
      finalText: `${st.dmg}`,
      hoverRows,
      formula,
      sections: [
        { title: "FLAT DAMAGE", subtotal: `${flatSum}`, items: flatItems },
        { title: "DIRECT DAMAGE MODIFIERS", subtotal: fmtSignedPct(totalPct), items: multItems },
      ],
      notes: [],
    };
  }

  if (statKey === "armor") {
    const gear = collectGearStatSources(r, "armor", false);
    const traitArm = (r.id === "kodiak" && runnerWeaponRange(r) === "melee") ? 4 : 0;
    const modSources = [
      ...(traitArm ? [{ group: "Trait", label: r.traitName || "Ironclad Frontline", value: traitArm }] : []),
      ...collectBoardModSources(r, "flatArmor"),
      ...collectHubModSources("flatArmor"),
    ];
    const totalModArm = rm.flatArmor + traitArm;
    const hoverRows = [{ label: "Base", value: `${r.baseArmor}` }];
    if (r.trainArmor !== 0) hoverRows.push({ label: "Trained", value: fmtSignedNum(r.trainArmor) });
    if (gear.total !== 0) hoverRows.push({ label: "Gear", value: fmtSignedNum(gear.total) });
    if (totalModArm !== 0) hoverRows.push({ label: "Modifiers", value: fmtSignedNum(totalModArm) });
    if (st.dmgMit > 0) hoverRows.push({ label: "Mitigation", value: `-${Math.round(st.dmgMit * 100)}%` });

    const flatItems = [{ group: "Base", label: `${r.role} Base Armor`, valueText: `${r.baseArmor}` }];
    if (r.trainArmor !== 0) flatItems.push({ group: "Training", label: "Conditioning Drills", valueText: fmtSignedNum(r.trainArmor) });
    for (const g of gear.items) flatItems.push({ group: g.group, label: g.label, valueText: fmtSignedNum(g.value) });

    const modItems = modSources.map(s => ({ group: s.group, label: s.label, valueText: fmtSignedNum(s.value) }));
    const formula = `${r.baseArmor} + ${r.trainArmor} + ${gear.total} + ${totalModArm} = ${st.armor}`;
    const notes = st.dmgMit > 0 ? [`Damage Mitigation: -${Math.round(st.dmgMit * 100)}% incoming damage (cap 55%)`] : [];

    return {
      key: "armor",
      name: "ARMOR",
      finalText: `${st.armor}`,
      hoverRows,
      formula,
      sections: [
        { title: "BASE & GEAR ARMOR", subtotal: `${r.baseArmor + r.trainArmor + gear.total}`, items: flatItems },
        { title: "ARMOR MODIFIERS", subtotal: fmtSignedNum(totalModArm), items: modItems },
      ],
      notes,
    };
  }

  if (statKey === "crit") {
    const gear = collectGearStatSources(r, "crit", true);
    const modSources = [...collectBoardModSources(r, "critChance"), ...collectHubModSources("critChance")];
    const rawSum = r.baseCrit + r.trainCrit + gear.total + rm.critChance;
    const hoverRows = [{ label: "Base", value: `${+(r.baseCrit * 100).toFixed(1)}%` }];
    if (r.trainCrit !== 0) hoverRows.push({ label: "Trained", value: fmtSignedPct(r.trainCrit) });
    if (gear.total !== 0) hoverRows.push({ label: "Gear", value: fmtSignedPct(gear.total) });
    if (Math.abs(rm.critChance) > 0.0001) hoverRows.push({ label: "Modifiers", value: fmtSignedPct(rm.critChance) });

    const baseItems = [{ group: "Base", label: `${r.role} Base Crit`, valueText: `${+(r.baseCrit * 100).toFixed(1)}%` }];
    if (r.trainCrit !== 0) baseItems.push({ group: "Training", label: "Conditioning Drills", valueText: fmtSignedPct(r.trainCrit) });
    for (const g of gear.items) baseItems.push({ group: g.group, label: g.label, valueText: fmtSignedPct(g.value) });

    const modItems = modSources.map(s => ({ group: s.group, label: s.label, valueText: fmtSignedPct(s.value) }));
    const capNote = rawSum > 0.95 ? " (capped at 95%)" : "";
    const formula = `min(95%, ${+(r.baseCrit * 100).toFixed(1)}% + ${+(r.trainCrit * 100).toFixed(1)}% + ${+(gear.total * 100).toFixed(1)}% + ${+(rm.critChance * 100).toFixed(1)}%) = ${Math.round(st.critChance * 100)}%${capNote}`;

    return {
      key: "crit",
      name: "CRIT CHANCE",
      finalText: `${Math.round(st.critChance * 100)}%`,
      hoverRows,
      formula,
      sections: [
        { title: "BASE & GEAR CRIT", subtotal: `${+((r.baseCrit + r.trainCrit + gear.total) * 100).toFixed(1)}%`, items: baseItems },
        { title: "CRIT MODIFIERS", subtotal: fmtSignedPct(rm.critChance), items: modItems },
      ],
      notes: [`Crit Damage Multiplier: ${Math.round(st.critMult * 100)}% (base 165%)`],
    };
  }

  if (statKey === "speed") {
    const gear = collectGearStatSources(r, "haste", true);
    const wep = r.equip.weapon;
    const wepSub = (wep && wep.subtype && EQUIP_SUBTYPES[wep.subtype]) ? EQUIP_SUBTYPES[wep.subtype] : null;
    const wepSpdBonus = wepSub ? (wepSub.spdBonus || 0) : 0;
    const baseFlat = r.baseAtkSpd + r.trainSpd + wepSpdBonus;
    const totalHaste = rm.hastePct + gear.total;
    const hasteSources = [
      ...gear.items,
      ...collectBoardModSources(r, "hastePct"),
      ...collectHubModSources("hastePct"),
    ];

    const hoverRows = [{ label: "Base", value: `${r.baseAtkSpd.toFixed(2)}/s` }];
    if (wepSpdBonus !== 0) hoverRows.push({ label: "Weapon", value: `${fmtSignedNum(wepSpdBonus, 2)}/s` });
    if (r.trainSpd !== 0) hoverRows.push({ label: "Trained", value: `${fmtSignedNum(r.trainSpd, 3)}/s` });
    if (Math.abs(totalHaste) > 0.0001) hoverRows.push({ label: "Haste", value: fmtSignedPct(totalHaste) });

    const flatItems = [{ group: "Base", label: `${r.role} Base Speed`, valueText: `${r.baseAtkSpd.toFixed(2)}/s` }];
    if (wepSpdBonus !== 0) flatItems.push({ group: "Weapon", label: `${wepSub.label} Handling`, valueText: `${fmtSignedNum(wepSpdBonus, 2)}/s` });
    if (r.trainSpd !== 0) flatItems.push({ group: "Training", label: "Conditioning Drills", valueText: `${fmtSignedNum(r.trainSpd, 3)}/s` });

    const hasteItems = hasteSources.map(s => ({ group: s.group, label: s.label, valueText: fmtSignedPct(s.value) }));
    const formula = Math.abs(totalHaste) > 0.0001
      ? `(${parseFloat(baseFlat.toFixed(3))}/s) × (1 ${fmtSignedPct(totalHaste)}) = ${st.atkSpd.toFixed(2)}/s`
      : `${parseFloat(baseFlat.toFixed(3))}/s = ${st.atkSpd.toFixed(2)}/s`;

    return {
      key: "speed",
      name: "ATTACK SPEED",
      finalText: `${st.atkSpd.toFixed(2)}/s`,
      hoverRows,
      formula,
      sections: [
        { title: "BASE ATTACK RATE", subtotal: `${parseFloat(baseFlat.toFixed(3))}/s`, items: flatItems },
        { title: "HASTE MODIFIERS", subtotal: fmtSignedPct(totalHaste), items: hasteItems },
      ],
      notes: [],
    };
  }

  // Default: "skill" (Skill Power Multiplier)
  const gear = collectGearStatSources(r, "skill", true);
  const traitSkill = (r.isFounder || r.id === "vesper") ? 0.10 : 0;
  const rankBonus = (r.skillRank - 1) * 0.18;
  const stanceBonus = r.stance === "overdrive" ? 0.30 : 0;
  const usingArcane = runnerWeaponRange(r) === "arcane";
  const elementPenalty = (usingArcane && !r.committedElement) ? 0.68 : 1.0;
  const modSources = [
    ...(rankBonus > 0 ? [{ group: "Skill", label: `Skill Rank ${r.skillRank}`, value: rankBonus }] : []),
    ...(stanceBonus > 0 ? [{ group: "Stance", label: "Overdrive Stance", value: stanceBonus }] : []),
    ...(traitSkill > 0 ? [{ group: "Trait", label: r.traitName || "Grid Founder", value: traitSkill }] : []),
    ...gear.items,
    ...collectBoardModSources(r, "skillPowerPct"),
    ...collectHubModSources("skillPowerPct"),
  ];
  const totalBonus = rm.skillPowerPct + gear.total + traitSkill + rankBonus + stanceBonus;
  const hoverRows = [{ label: "Base", value: "100%" }];
  if (Math.abs(totalBonus) > 0.0001) hoverRows.push({ label: "Modifiers", value: fmtSignedPct(totalBonus) });
  if (elementPenalty < 1) hoverRows.push({ label: "No Element", value: "×68%" });

  const modItems = modSources.map(s => ({ group: s.group, label: s.label, valueText: fmtSignedPct(s.value) }));
  const sumPct = Math.round((1 + totalBonus) * 100);
  const formula = elementPenalty < 1
    ? `(${sumPct}%) × 0.68 = ${Math.round(st.skillMult * 100)}%`
    : `100% ${fmtSignedPct(totalBonus)} = ${Math.round(st.skillMult * 100)}%`;

  return {
    key: "skill",
    name: "SKILL POWER",
    finalText: `${Math.round(st.skillMult * 100)}%`,
    hoverRows,
    formula,
    sections: [
      { title: "SKILL POWER MODIFIERS", subtotal: fmtSignedPct(totalBonus), items: modItems },
    ],
    notes: elementPenalty < 1 ? ["Uncommitted Cyberdeck/Relic applies ×0.68 penalty until an Element is unlocked on the License Board."] : [],
  };
}

