// js/systems/combat.js - Gig combat engine
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// =========================================================================
// 14. GIG COMBAT ENGINE (Threat Tanking, Physical Stagger/Cripple/Suppress, Elemental Utility)
// =========================================================================
const ENEMY_TYPES = [
  { id: "enforcer", name: "Corp Enforcer", color: "#ff3355", hpMul: 1.0, dmgMul: 1.0, arm: 2, spd: 0.78, w: 28, h: 42 },
  { id: "drone", name: "Sec-Sniper Drone", color: "#ff6633", hpMul: 0.78, dmgMul: 1.25, arm: 1, spd: 1.02, w: 26, h: 24, hover: true },
  { id: "decker", name: "Black-ICE Decker", color: "#d64dff", hpMul: 0.90, dmgMul: 1.15, arm: 2, spd: 0.92, w: 26, h: 40 },
  { id: "mech", name: "Aztech Riot Mech", color: "#ff1f44", hpMul: 2.9, dmgMul: 1.45, arm: 6, spd: 0.62, w: 46, h: 58, boss: true },
];

function startGig(gigDef, startWave = 1) {
  const active = activeRunners().filter(r => !r.crossBoardJob);
  if (!active.length) { showToast("NO READY RUNNERS IN ACTIVE SQUAD!", "#ff5566"); return; }

  game.mode = "combat";
  game.gigRun = {
    def: gigDef, wave: startWave, startWave, maxWaves: gigDef.waves,
    finished: false, result: null, surgeCharge: 0, surgeTimer: 0,
    haul: { nuyen: 0, shardsPerRunner: 0, coresPerRunner: 0, items: 0, rep: 0 },
  };

  const bm = computeTotalMods();
  for (const r of active) {
    const st = computeRunnerStats(r, bm);
    r.maxHp = st.maxHp;
    r.hp = Math.max(Math.round(r.maxHp * 0.65), Math.min(r.maxHp, r.hp <= 0 ? r.maxHp : r.hp));
    r.sigCharge = r.id === "zerocool" ? 100 : Math.min(100, r.preCharge);
    r.preCharge = 0; r.revivedThisGig = false;
    r.atkCd = 0.25 + Math.random() * 0.2;
    r.dps = 0; r.dmgDealtWindow = 0;
    r.pendingMeleeSkill = null; r.activeSkillRange = null; r.activeSkillTimer = 0;
    const rc = runnerWeaponRange(r);
    r.posX = rc === "melee" ? 0.50 : rc === "firearm" ? 0.34 : 0.15;
  }

  closeModalDialog("debrief-modal");
  syncModeDom();
  spawnGigWave(startWave);
  refreshAllUi();
}

function spawnGigWave(w) {
  const run = game.gigRun; if (!run) return;
  run.wave = w;
  const def = run.def, effTier = def.baseThreat + (w - 1);
  if (effTier > game.highestWave) game.highestWave = effTier;
  const isBoss = (w === run.maxWaves) || (w % 10 === 0);

  // Apply durability decay to any Runner's Degraded equipment slots each wave!
  for (const r of activeRunners()) {
    for (const slot of r.degradedSlots) {
      if (r.equip[slot]) r.equip[slot].durability = Math.max(0, r.equip[slot].durability - 4);
    }
  }

  game.enemies = []; game.waveFrenzyStacks = 0;
  const hpScale = Math.pow(1.22, effTier - 1) * (1 + (effTier - 1) * 0.16);
  const dmgScale = Math.pow(1.13, effTier - 1) * (def.enemyDmgMult || 1);
  const extraArm = def.enemyArmor || 0;
  const count = isBoss ? 3 : Math.min(5, 2 + Math.floor(w / 3));

  for (let i = 0; i < count; i++) {
    const arch = (isBoss && i === 0) ? ENEMY_TYPES[3] : ENEMY_TYPES[(w + i) % 3];
    const maxHp = Math.round(52 * arch.hpMul * hpScale);
    game.enemies.push({
      id: `${w}_${i}_${Math.random()}`, arch, name: arch.name, color: arch.color, isBoss: !!arch.boss,
      maxHp, hp: maxHp, dmg: Math.max(4, Math.round(8.5 * arch.dmgMul * dmgScale)),
      armor: arch.arm + extraArm + Math.floor(effTier / 6), spd: arch.spd,
      x: 1.06 + i * 0.08, targetX: 0.68 + i * 0.068,
      atkCd: 0.75 + i * 0.25, hitFlash: 0, exposed: 0, stun: 0, cripple: 0, suppress: 0,
      bleedDps: 0, bleedTimer: 0, shred: 0, w: arch.w, h: arch.h, hover: !!arch.hover,
    });
  }

  const sableAlive = activeRunners().some(r => r.id === "sable" && r.hp > 0);
  const waveHealPct = sableAlive ? 0.30 : 0.18;
  for (const r of activeRunners()) if (r.hp > 0) r.hp = Math.min(r.maxHp, r.hp + Math.round(r.maxHp * waveHealPct));
  document.getElementById("boss-banner").classList.toggle("hidden", !isBoss);
  refreshCombatUi();
}

function finishGig(result) {
  const run = game.gigRun; if (!run || run.finished) return;
  run.finished = true; run.result = result;
  const def = run.def, bm = computeTotalMods();
  const wavesCleared = Math.max(0, result === "victory" ? run.wave - run.startWave + 1 : run.wave - run.startWave);

  if (def.category === "takedown") {
    const reached = result === "victory" ? run.wave : Math.max(0, run.wave - 1);
    const cp = Math.floor(reached / 10) * 10;
    if (cp > (game.takedownProgress[def.id] || 0)) game.takedownProgress[def.id] = cp;
  }

  const fixer = FIXERS[def.fixer] || FIXERS.valkyrie;
  let earnedRep = 0;
  if (result === "victory") earnedRep = Math.round((def.repReward || 20) * (1 + bm.repMult));
  else if (wavesCleared >= 3) earnedRep = Math.round((def.repReward || 20) * (wavesCleared / Math.max(1, Math.min(15, def.waves))) * 0.65 * (1 + bm.repMult));
  if (earnedRep > 0) { game.fixerRep[fixer.id] = (game.fixerRep[fixer.id] || 0) + earnedRep; run.haul.rep = earnedRep; }

  let clearCore = 0;
  if (result === "victory") {
    clearCore = def.coreOnClear || 0;
    if (!game.clearedGigs.has(def.id) && def.category === "static") { game.clearedGigs.add(def.id); clearCore = Math.max(clearCore, 1); }
    if (clearCore > 0) {
      for (const r of activeRunners()) r.cores += clearCore;
      run.haul.coresPerRunner += clearCore;
    }
    if (def.category === "dynamic") game.dynamicGigs = game.dynamicGigs.filter(g => g.id !== def.id);
  }

  const modal = document.getElementById("debrief-modal");
  const title = document.getElementById("debrief-title"), badge = document.getElementById("debrief-badge"), sub = document.getElementById("debrief-sub");
  if (result === "victory") {
    modal.style.setProperty("--dialog-accent", "var(--success)");
    title.textContent = "GIG COMPLETE"; title.style.color = "var(--success)";
    badge.className = "arcade-badge arcade-badge--success tabular-nums";
    badge.textContent = `CLEARED ${run.maxWaves}/${run.maxWaves}`;
    sub.textContent = `Contract fulfilled for ${fixer.name} (+${earnedRep} Rep). Shards & Cores credited individually to active Runners. Advancing to Day ${game.day + 1}!`;
  } else if (result === "extracted") {
    modal.style.setProperty("--dialog-accent", "var(--warning)");
    title.textContent = "EXTRACTED TO HUB"; title.style.color = "var(--warning)";
    badge.className = "arcade-badge arcade-badge--warning tabular-nums";
    badge.textContent = `WAVE ${run.wave}/${run.maxWaves}`;
    sub.textContent = `Safe extraction (+${earnedRep} ${fixer.name} Rep). Advancing to Day ${game.day + 1}!`;
  } else {
    modal.style.setProperty("--dialog-accent", "var(--error)");
    title.textContent = "SQUAD FLATLINED"; title.style.color = "var(--error)";
    badge.className = "arcade-badge arcade-badge--error tabular-nums";
    badge.textContent = `FALLEN AT W${run.wave}`;
    sub.textContent = `Trauma recovery extracted your squad with their individual Shards & haul. Advancing to Day ${game.day + 1}.`;
  }

  document.getElementById("debrief-stats").innerHTML = `
    <div class="arcade-well p-2.5"><div class="font-display text-[0.66rem] tracking-wider text-[var(--muted-foreground)]">SQUAD NUYEN</div><div class="font-bold text-base tabular-nums text-nuyen mt-0.5">+¥${run.haul.nuyen}</div></div>
    <div class="arcade-well p-2.5"><div class="font-display text-[0.66rem] tracking-wider text-[var(--muted-foreground)]">SHARDS / RUNNER</div><div class="font-bold text-base tabular-nums text-shards mt-0.5">+${run.haul.shardsPerRunner}</div></div>
    <div class="arcade-well p-2.5"><div class="font-display text-[0.66rem] tracking-wider text-[var(--muted-foreground)]">${fixer.short.toUpperCase()} REP</div><div class="font-bold text-base tabular-nums mt-0.5" style="color:${fixer.color};">+${run.haul.rep}</div></div>
    <div class="arcade-well p-2.5"><div class="font-display text-[0.66rem] tracking-wider text-[var(--muted-foreground)]">CORES/EA • LOOT</div><div class="font-bold text-base tabular-nums text-cores mt-0.5">+${run.haul.coresPerRunner} • ${run.haul.items}</div></div>
  `;
  openModalDialog("debrief-modal");
  refreshHeader();
}

function advanceDay() {
  game.day++;
  for (const r of game.roster) {
    r.energy = r.maxEnergy;
    // Progress 6-day Cross-Board Neural Surgery timers!
    if (r.crossBoardJob) {
      r.crossBoardJob.daysLeft = Math.max(0, r.crossBoardJob.daysLeft - 1);
      if (r.crossBoardJob.daysLeft <= 0) {
        const tb = r.crossBoardJob.targetBoard;
        const degSlot = r.crossBoardJob.degradedSlot;
        r.unlockedBoards.add(tb);
        r.unlockedNodes.add(BOARD_ENTRY_TILE[tb]);
        r.freeStartNodes.add(BOARD_ENTRY_TILE[tb]);
        r.crossBoardJob = null;
        queueDiscovery(
          "CROSS-BOARD SURGERY COMPLETE!",
          `${r.name} Unlocked ${CLASS_BOARDS[tb].name}`,
          `${r.name} finished 6 days of neural rewiring and can now invest Shards in the ${CLASS_BOARDS[tb].name}! (${degSlot.toUpperCase()} slot remains Degraded).`,
          `Entry License Granted: ${TILE_BY_ID[BOARD_ENTRY_TILE[tb]].name}`,
          CLASS_BOARDS[tb].color
        );
      }
    }
  }
  if (game.dynamicGigs.length < 3) game.dynamicGigs = generateDynamicGigs();
  if (maxBuildingLevel("tavern") > 0) rollTavernNeophytes();
}

function returnToHub() {
  const hadRun = !!game.gigRun;
  game.mode = "management"; game.gigRun = null;
  game.enemies = []; game.projectiles = []; game.popups = []; game.waveFrenzyStacks = 0;
  for (const r of activeRunners()) if (r.hp <= 0) r.hp = Math.max(1, Math.round(r.maxHp * 0.30));
  if (hadRun) advanceDay();
  closeModalDialog("debrief-modal");
  syncModeDom();
  refreshAllUi();
  if (hadRun) { saveGame(true); maybeTriggerRandomEvent(); }
}

function bandAnchorX(rc, lane, frontEnemyX) {
  if (rc === "melee") return Math.max(0.46, Math.min(0.84, frontEnemyX - 0.062 - lane * 0.024));
  if (rc === "firearm") return Math.max(0.27, 0.40 - lane * 0.044);
  return Math.max(0.06, 0.18 - lane * 0.036);
}
function computeTargetBeltX(r, squad, livingEnemies) {
  const frontEnemyX = livingEnemies.length ? Math.min(...livingEnemies.map(e => e.x)) : 0.68;
  const wepRange = runnerWeaponRange(r);
  const sameBandBefore = squad.slice(0, squad.indexOf(r)).filter(o => o.hp > 0 && runnerWeaponRange(o) === wepRange).length;
  const weaponIdeal = bandAnchorX(wepRange, sameBandBefore, frontEnemyX);
  if (r.pendingMeleeSkill || (r.activeSkillTimer > 0 && r.activeSkillRange === "melee")) return bandAnchorX("melee", sameBandBefore * 0.5, frontEnemyX);
  if (r.activeSkillTimer > 0 && r.activeSkillRange) return Math.min(weaponIdeal, bandAnchorX(r.activeSkillRange, sameBandBefore, frontEnemyX));
  return weaponIdeal;
}

function spawnCombatPopup(nx, ny, text, color) { if (game.popups.length > 30) game.popups.shift(); game.popups.push({ nx, ny, text, color, age: 0, dur: 0.85 }); }
function fireProjectile(fromX, toX, color, style = "bolt", targetY = 0.56) {
  const dur = style === "slash" ? 0.20 : style === "tracer" ? 0.16 : 0.24;
  game.projectiles.push({ fromX, toX, x: fromX, color, style, targetY, age: 0, dur });
}

function dealDamageToEnemy(attacker, enemy, rawDmg, opts, bm, st) {
  if (!enemy || enemy.hp <= 0) return 0;
  const rm = (st && st.mods) ? st.mods : bm;
  let dmg = rawDmg;
  if (enemy.isBoss) dmg *= (1 + rm.bossDmgPct);
  if (enemy.exposed > 0) dmg *= (attacker && attacker.id === "cipher" ? 1.60 : 1.35);
  const isCrit = opts.forceCrit || (Math.random() < st.critChance);
  if (isCrit) dmg *= st.critMult;

  const effArm = Math.max(0, enemy.armor - enemy.shred - rm.armorPen - (opts.ignoreArmor ? 999 : 0));
  const truePart = dmg * Math.min(1, rm.trueDmgPct);
  let finalDmg = Math.max(1, Math.round(truePart + Math.max(0, (dmg - truePart) - effArm)));

  if (rm.executeThresh > 0 && !enemy.isBoss && enemy.hp / enemy.maxHp <= rm.executeThresh) {
    finalDmg = enemy.hp; spawnCombatPopup(enemy.x, 0.28, "EXECUTE!", "#ff5cc5");
  }

  const overkill = Math.max(0, finalDmg - enemy.hp);
  enemy.hp = Math.max(0, enemy.hp - finalDmg); enemy.hitFlash = 0.14;
  if (attacker) attacker.dmgDealtWindow += finalDmg;

  // Physical Status Effects (Saboteur/Melee CC) & Cyberdeck Debuffs!
  if (rm.applyExposed) enemy.exposed = 4.0;
  if (rm.applyCripple) enemy.cripple = 4.0;
  if (rm.applySuppress) enemy.suppress = 4.0;
  if (rm.armorShred > 0) enemy.shred = Math.min(15, enemy.shred + rm.armorShred);
  if (opts.extraShred) enemy.shred = Math.min(15, enemy.shred + opts.extraShred);
  if (opts.stunDur) enemy.stun = Math.max(enemy.stun, opts.stunDur);

  // Physical Stagger CC (Melee Vanguard / Shield / Shotgun)
  if (rm.staggerChance > 0 && !opts.isDot && Math.random() < rm.staggerChance) {
    enemy.x = Math.min(0.94, enemy.x + 0.045);
    enemy.atkCd += 0.35;
    spawnCombatPopup(enemy.x, 0.32, "STAGGER!", "#4da6ff");
  }

  const totalBleed = rm.bleedPct + st.itemBleed;
  if (totalBleed > 0 && !opts.isDot) { enemy.bleedDps = Math.min(finalDmg * 1.6, enemy.bleedDps + Math.round(finalDmg * totalBleed * 0.35)); enemy.bleedTimer = 3.0; }

  const ls = rm.lifesteal + st.itemLifesteal;
  if (ls > 0 && attacker && attacker.hp > 0) attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.max(1, Math.round(finalDmg * ls)));
  if (isCrit && rm.critChargesAll > 0) for (const a of activeRunners()) if (a.hp > 0) a.sigCharge = Math.min(100, a.sigCharge + rm.critChargesAll * 100);

  spawnCombatPopup(enemy.x + (Math.random() - 0.5) * 0.03, enemy.hover ? 0.34 : 0.46, isCrit ? `${finalDmg}!` : `${finalDmg}`, opts.color || (isCrit ? "#ffe14d" : "#eef6ff"));
  if (enemy.hp <= 0) onEnemyKilled(enemy, overkill, bm, rm);
  return finalDmg;
}

function onEnemyKilled(enemy, overkill, bm, killerMods = null) {
  const run = game.gigRun; if (!run) return;
  const def = run.def;
  game.waveFrenzyStacks++;
  run.surgeCharge = Math.min(100, run.surgeCharge + (enemy.isBoss ? 35 : 14));

  const effTier = def.baseThreat + run.wave - 1;
  const lootTier = Math.max(1, Math.min(6, Math.ceil(effTier / 3)));

  // Shared Squad Nuyen Pool!
  const gainedNuyen = Math.max(5, Math.round((enemy.isBoss ? 90 : 18) * (1 + (effTier - 1) * 0.18) * (1 + bm.gigNuyenPct) * (def.nuyenMult || 1)));
  game.nuyen += gainedNuyen; run.haul.nuyen += gainedNuyen;

  // INDIVIDUAL Runner Data Shards (LP) & Personal Cores!
  let baseShards = Math.max(2, Math.round((enemy.isBoss ? 38 : 8) * (1 + (effTier - 1) * 0.20) * (def.shardMult || 1)));
  let maxShown = 0;
  for (const r of activeRunners()) {
    const rSt = computeRunnerStats(r, bm);
    const rShards = Math.max(2, Math.round(baseShards * (1 + rSt.mods.shardGainPct + rSt.itemShard)));
    r.shards += rShards;
    if (rShards > maxShown) maxShown = rShards;
  }
  run.haul.shardsPerRunner += maxShown;

  if (enemy.isBoss) {
    const gainedCores = (def.category === "takedown" ? 1 : 0) + bm.bonusBossCore;
    if (gainedCores > 0) {
      for (const r of activeRunners()) r.cores += gainedCores;
      run.haul.coresPerRunner += gainedCores;
      showToast(`BOSS DOWN! +${gainedCores} CORE TO EACH ACTIVE RUNNER`, "#ff5cc5");
    }
  }

  if (Math.random() < (enemy.isBoss ? 1.0 : 0.38 + (def.lootBonus || 0))) {
    const item = rollItem(enemy.isBoss ? Math.max(lootTier, def.baseThreat >= 6 ? 4 : lootTier) : lootTier, Math.max(def.minRarity || 0, enemy.isBoss ? 2 : 0), bm.lootLuck);
    if (addLootItem(item)) run.haul.items++;
  }

  const splashPct = killerMods ? killerMods.overkillSplash : bm.overkillSplash;
  if (overkill > 0 && splashPct > 0) {
    const sp = Math.max(1, Math.round(overkill * splashPct));
    for (const o of game.enemies) if (o.hp > 0) { o.hp = Math.max(0, o.hp - sp); spawnCombatPopup(o.x, 0.40, `SPLASH ${sp}`, "#ff8833"); }
  }
}

function triggerSignatureSkill(r, livingEnemies, bm, st, powerScale = 1.0) {
  if (!livingEnemies.length) return;
  const rm = (st && st.mods) ? st.mods : bm;
  const rx = r.posX;
  r.activeSkillRange = r.sigRangeClass; r.activeSkillTimer = r.sigRangeClass === "melee" ? 0.55 : 0.45;
  if (r.sigRangeClass === "arcane") r.castGlow = 0.55; else r.animLunge = 1.0;

  const sortedFront = [...livingEnemies].sort((a, b) => a.x - b.x);
  const primary = r.sigKind === "cipher" ? [...livingEnemies].sort((a, b) => b.hp - a.hp)[0] : sortedFront[0];
  const baseSkillDmg = st.dmg * 1.75 * st.skillMult * powerScale;
  const armorShock = rm.armorToShockwave > 0 ? Math.round(st.armor * rm.armorToShockwave * 2.2) : 0;
  const stanceOpts = {
    ...(r.stance === "breaker" ? { extraShred: 4, stunDur: 1.2 } : {}),
    ...(rm.skillStun > 0 ? { stunDur: Math.max(rm.skillStun, r.stance === "breaker" ? 1.2 : 0) } : {}),
    ...(rm.sigGuaranteeCrit ? { forceCrit: true } : {}),
  };
  const singleBoost = rm.sigSingleMult > 0 ? (1 + rm.sigSingleMult) : 1;
  const elColor = (r.committedElement && ELEMENTS[r.committedElement]) ? ELEMENTS[r.committedElement].color : r.accent;
  let totalSkillDmg = 0;

  // Priest Direct Healing / Squad Healing on Signature Cast!
  if (rm.singleHealOnSig > 0 || r.sigKind === "sable") {
    const lowest = [...activeRunners()].filter(a => a.hp > 0).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
    if (lowest) {
      const pct = (r.sigKind === "sable" ? 0.25 : 0) + (rm.singleHealOnSig || 0);
      const healAmt = Math.round(lowest.maxHp * pct * st.skillMult);
      lowest.hp = Math.min(lowest.maxHp, lowest.hp + healAmt);
      spawnCombatPopup(lowest.posX, 0.42, `+${healAmt} HP`, "#24ff8a");
    }
  }
  if (rm.squadHealOnSig > 0) {
    for (const a of activeRunners()) {
      if (a.hp <= 0) continue;
      const h = Math.round(a.maxHp * rm.squadHealOnSig);
      a.hp = Math.min(a.maxHp, a.hp + h);
      spawnCombatPopup(a.posX, 0.38, `+${h} MEND`, "#ffbe2e");
    }
  }

  if (r.sigKind === "kodiak") {
    for (const e of sortedFront.slice(0, 3)) {
      e.x = Math.min(0.92, e.x + 0.05);
      fireProjectile(rx, e.x, r.accent, "shock"); fireProjectile(rx, e.x, "#ffe14d", "slash");
      totalSkillDmg += dealDamageToEnemy(r, e, baseSkillDmg * singleBoost + armorShock + st.armor * 2.2, { color: r.accent, ...stanceOpts }, bm, st);
    }
  } else if (r.sigKind === "cipher") {
    primary.exposed = 5.0; fireProjectile(rx, primary.x, r.accent, "beam");
    totalSkillDmg += dealDamageToEnemy(r, primary, (baseSkillDmg * 1.40 * singleBoost) + armorShock, { ignoreArmor: true, color: r.accent, ...stanceOpts }, bm, st);
  } else if (r.sigKind === "nyx") {
    for (let k = 0; k < 3; k++) {
      const tgt = sortedFront[k % sortedFront.length];
      if (tgt && tgt.hp > 0) { fireProjectile(rx, tgt.x, r.accent, "slash"); totalSkillDmg += dealDamageToEnemy(r, tgt, baseSkillDmg * 0.55 * singleBoost + armorShock * 0.4, { color: r.accent, ...stanceOpts }, bm, st); }
    }
  } else {
    fireProjectile(rx, primary.x, elColor, "arc");
    totalSkillDmg += dealDamageToEnemy(r, primary, (baseSkillDmg * singleBoost) + armorShock, { color: elColor, ...stanceOpts }, bm, st);
  }

  const bounces = rm.chainBounces + st.itemChain;
  if (bounces > 0 && primary) {
    let prevX = primary.x;
    for (const tgt of sortedFront.filter(e => e !== primary && e.hp > 0).slice(0, bounces)) {
      fireProjectile(prevX, tgt.x, elColor, "arc");
      totalSkillDmg += dealDamageToEnemy(r, tgt, baseSkillDmg * 0.72, { color: elColor, ...stanceOpts }, bm, st);
      prevX = tgt.x;
    }
  }

  if (r.stance === "vampiric" && totalSkillDmg > 0) {
    const heal = Math.max(2, Math.round(totalSkillDmg * 0.18));
    r.hp = Math.min(r.maxHp, r.hp + heal); spawnCombatPopup(r.posX, 0.36, `+${heal}`, "#24ff8a");
  }

  r._castCount = (r._castCount || 0) + 1;
  if (rm.empCascade && r._castCount % 3 === 0) {
    for (const e of game.enemies) if (e.hp > 0) { e.stun = Math.max(e.stun, 1.6); dealDamageToEnemy(r, e, st.dmg * 0.85, { color: "#b46eff" }, bm, st); }
    spawnCombatPopup(0.70, 0.24, "EMP CASCADE STUN!", "#b46eff");
  }
}
