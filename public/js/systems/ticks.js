// js/systems/ticks.js - Separate hub & combat ticks
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// =========================================================================
// 15. SEPARATE HUB & COMBAT TICKS (ZERO PASSIVE INCOME / ENERGY / STAT CREEP!)
// =========================================================================
function stepHubMode(dt) {
  if (!game.started) return;
  const bm = computeTotalMods();
  for (const r of game.roster) {
    const st = computeRunnerStats(r, bm);
    r.maxHp = st.maxHp;
    if (r.hp > r.maxHp) r.hp = r.maxHp;
  }

  const buildings = [];
  for (let y = 0; y < HUB_ROWS; y++) for (let x = 0; x < HUB_COLS; x++) {
    const c = game.hubGrid[y][x];
    if (c && !FACILITIES[c.type].isScenery) buildings.push({ x, y, cell: c });
  }

  for (const v of game.hubVisitors) {
    if (v.wait > 0) {
      v.wait -= dt;
      if (v.wait <= 0 && buildings.length) {
        const pick = buildings[Math.floor(Math.random() * buildings.length)];
        v.targetPlot = pick; v.tx = pick.x + 0.22 + Math.random() * 0.56; v.ty = pick.y + 0.7 + Math.random() * 0.1;
      }
      continue;
    }
    const dx = v.tx - v.x, dy = v.ty - v.y, dist = Math.hypot(dx, dy), spd = 1.65 * dt;
    if (dist <= spd + 0.02) {
      v.x = v.tx; v.y = v.ty; v.wait = 1.4 + Math.random() * 1.4;
      if (v.targetPlot) {
        const liveCell = game.hubGrid[v.targetPlot.y][v.targetPlot.x];
        if (liveCell) {
          const def = FACILITIES[liveCell.type];
          liveCell.visits++;
          if (v.isRunner && def.visitEffect) {
            const runner = game.roster.find(r => r.id === v.id);
            if (runner) {
              const eff = def.visitEffect(runner);
              spawnHubPopup(v.targetPlot.x + 0.5, v.targetPlot.y + 0.14, `${runner.name}: ${eff.text}`, eff.color);
            }
          }
          computeHubStats(true);
        }
        v.targetPlot = null;
      }
    } else { v.x += (dx / dist) * spd; v.y += (dy / dist) * spd; }
  }

  for (const p of game.hubPopups) p.age += dt;
  game.hubPopups = game.hubPopups.filter(p => p.age < p.dur);
  game.dpsTimer += dt;
  if (game.dpsTimer >= 1.0) { game.dpsTimer = 0; refreshHeader(); }
}

function stepCombatMode(dt) {
  const run = game.gigRun; if (!run || run.finished) return;
  const simDt = dt * game.speed;
  game.scrollOffset = (game.scrollOffset + simDt * 62) % 48;
  if (run.surgeTimer > 0) run.surgeTimer = Math.max(0, run.surgeTimer - dt);

  const bm = computeTotalMods(), squad = activeRunners();

  // Priest Squad Regeneration over Time!
  if (bm.regenPct > 0) {
    for (const r of squad) if (r.hp > 0) r.hp = Math.min(r.maxHp, r.hp + r.maxHp * bm.regenPct * simDt);
  }

  for (const e of game.enemies) {
    if (e.hp <= 0) continue;
    if (e.x > e.targetX) e.x = Math.max(e.targetX, e.x - simDt * 0.44);
    if (e.hitFlash > 0) e.hitFlash -= simDt;
    if (e.exposed > 0) e.exposed -= simDt;
    if (e.stun > 0) e.stun -= simDt;
    if (e.cripple > 0) e.cripple -= simDt;
    if (e.suppress > 0) e.suppress -= simDt;
    if (e.bleedTimer > 0) { e.bleedTimer -= simDt; e.hp = Math.max(0, e.hp - e.bleedDps * simDt); if (e.hp <= 0) onEnemyKilled(e, 0, bm); }
    else e.bleedDps = 0;
  }

  const aliveNow = game.enemies.filter(e => e.hp > 0).sort((a, b) => a.x - b.x);
  if (bm.droneSwarm > 0 && aliveNow.length) {
    while (game.drones.length < bm.droneSwarm) game.drones.push({ cd: 0.4 + game.drones.length * 0.25 });
    const lead = squad[0], leadSt = computeRunnerStats(lead, bm);
    for (const dr of game.drones) {
      dr.cd -= simDt;
      if (dr.cd <= 0 && aliveNow.length) {
        dr.cd = 0.70; const tgt = aliveNow[Math.floor(Math.random() * aliveNow.length)];
        if (tgt && tgt.hp > 0) { fireProjectile(0.20, tgt.x, "#ff5cc5", "beam", 0.34); dealDamageToEnemy(lead, tgt, leadSt.dmg * 0.65, { color: "#ff5cc5" }, bm, leadSt); }
      }
    }
  }

  for (const r of squad) {
    if (r.hp <= 0) continue;
    if (r.animLunge > 0) r.animLunge = Math.max(0, r.animLunge - simDt * 5);
    if (r.castGlow > 0) r.castGlow = Math.max(0, r.castGlow - simDt * 2.2);
    if (r.activeSkillTimer > 0) { r.activeSkillTimer = Math.max(0, r.activeSkillTimer - simDt); if (r.activeSkillTimer === 0) r.activeSkillRange = null; }

    const st = computeRunnerStats(r, bm), rm = st.mods; r.maxHp = st.maxHp;
    const targetX = computeTargetBeltX(r, squad, aliveNow);
    const moveSpd = r.pendingMeleeSkill ? 1.2 : (runnerWeaponRange(r) === "melee" ? 0.80 : 0.54);
    const diff = targetX - r.posX, step = Math.sign(diff) * Math.min(Math.abs(diff), moveSpd * simDt);
    r.posX += step; r.velX = simDt > 0 ? step / simDt : 0;

    if (r.pendingMeleeSkill && aliveNow.length) {
      if (Math.abs(r.posX - aliveNow[0].x) <= 0.115) {
        const { echo } = r.pendingMeleeSkill; r.pendingMeleeSkill = null;
        triggerSignatureSkill(r, aliveNow, bm, st, 1.0);
        if (echo > 0) triggerSignatureSkill(r, game.enemies.filter(e => e.hp > 0), bm, st, echo);
      }
      continue;
    }

    if (r.sigCharge >= 100 && aliveNow.length) {
      r.sigCharge = 0;
      if (r.sigRangeClass === "melee") {
        if (Math.abs(r.posX - aliveNow[0].x) <= 0.115) {
          triggerSignatureSkill(r, aliveNow, bm, st, 1.0);
          if (rm.sigEcho > 0) triggerSignatureSkill(r, game.enemies.filter(e => e.hp > 0), bm, st, rm.sigEcho);
        } else r.pendingMeleeSkill = { echo: rm.sigEcho };
      } else {
        triggerSignatureSkill(r, aliveNow, bm, st, 1.0);
        if (rm.sigEcho > 0) triggerSignatureSkill(r, game.enemies.filter(e => e.hp > 0), bm, st, rm.sigEcho);
      }
      continue;
    }

    r.atkCd -= simDt;
    if (r.atkCd <= 0 && aliveNow.length) {
      const wepRange = runnerWeaponRange(r), tgt = aliveNow[0];
      if (wepRange === "melee" && Math.abs(r.posX - tgt.x) > 0.125) continue;

      r.atkCd = 1 / Math.max(0.25, st.atkSpd); r.hitCount++;
      if (wepRange === "arcane") r.castGlow = 0.45; else r.animLunge = 1.0;

      const projStyle = wepRange === "melee" ? "slash" : wepRange === "firearm" ? "tracer" : "hack";
      const strikes = (rm.doubleCastChance > 0 && Math.random() < rm.doubleCastChance) ? 2 : 1;
      for (let s = 0; s < strikes; s++) {
        if (tgt.hp <= 0) break;
        fireProjectile(r.posX, tgt.x, r.accent, projStyle);
        dealDamageToEnemy(r, tgt, st.dmg, {}, bm, st);
        if (rm.procChainChance > 0 && Math.random() < rm.procChainChance) {
          const other = aliveNow.find(e => e !== tgt && e.hp > 0);
          if (other) { fireProjectile(tgt.x, other.x, "#1cf2ff", "arc"); dealDamageToEnemy(r, other, st.dmg * 0.38, { color: "#1cf2ff" }, bm, st); }
        }
      }
      if (rm.railDartEvery > 0 && r.hitCount % rm.railDartEvery === 0 && tgt.hp > 0) {
        fireProjectile(r.posX, tgt.x, "#24ff8a", "beam"); dealDamageToEnemy(r, tgt, st.dmg * 1.10, { ignoreArmor: true, color: "#24ff8a" }, bm, st);
      }

      r.sigCharge = Math.min(100, r.sigCharge + (r.stance === "overdrive" ? 39 : 34));
      if (r.sigCharge >= 100) {
        r.sigCharge = 0;
        const live = game.enemies.filter(e => e.hp > 0);
        if (live.length) {
          if (r.sigRangeClass === "melee") {
            const front = [...live].sort((a, b) => a.x - b.x)[0];
            if (Math.abs(r.posX - front.x) <= 0.115) {
              triggerSignatureSkill(r, live, bm, st, 1.0);
              if (rm.sigEcho > 0) triggerSignatureSkill(r, game.enemies.filter(e => e.hp > 0), bm, st, rm.sigEcho);
            } else r.pendingMeleeSkill = { echo: rm.sigEcho };
          } else {
            triggerSignatureSkill(r, live, bm, st, 1.0);
            if (rm.sigEcho > 0) triggerSignatureSkill(r, game.enemies.filter(e => e.hp > 0), bm, st, rm.sigEcho);
          }
        }
      }
    }
  }

  // Enemy attacks — Threat-weighted targeting + Cripple (slow) + Suppress (-25% dmg) + Melee Mitigation + Priest Miracle Revive!
  const aliveSquad = squad.filter(r => r.hp > 0);
  for (const e of game.enemies) {
    if (e.hp <= 0 || e.x > e.targetX + 0.05 || e.stun > 0) continue;
    const spdMul = e.cripple > 0 ? 0.70 : 1.0;
    e.atkCd -= simDt * spdMul;
    if (e.atkCd <= 0 && aliveSquad.length) {
      e.atkCd = 1 / e.spd;
      // Target highest Threat + frontline positioning!
      const target = [...aliveSquad].sort((a, b) => {
        const sA = computeRunnerStats(a, bm).threat + a.posX * 0.8;
        const sB = computeRunnerStats(b, bm).threat + b.posX * 0.8;
        return sB - sA;
      })[0];
      const st = computeRunnerStats(target, bm);
      const effEnemyDmg = e.dmg * (e.suppress > 0 ? 0.75 : 1.0);
      const dmg = Math.max(1, Math.round((effEnemyDmg - st.armor * 0.55) * (1 - st.dmgMit)));
      target.hp = Math.max(0, target.hp - dmg);
      fireProjectile(e.x, target.posX, e.color, Math.abs(e.x - target.posX) <= 0.13 ? "slash" : "tracer");
      spawnCombatPopup(target.posX, 0.50, `-${dmg}`, "#ff4466");

      // Priest Miracle Protocol auto-revive!
      if (target.hp <= 0) {
        const priest = squad.find(u => u.hp > 0 && !u.revivedThisGig && computeRunnerStats(u, bm).mods.reviveOnce);
        if (priest) {
          priest.revivedThisGig = true;
          target.hp = Math.round(target.maxHp * 0.55);
          spawnCombatPopup(target.posX, 0.34, "MIRACLE REVIVE!", "#ffbe2e");
        }
      }
    }
  }

  if (game.enemies.every(e => e.hp <= 0)) {
    if (run.wave >= run.maxWaves) finishGig("victory");
    else {
      if (run.def.category === "takedown" && run.wave % 10 === 0 && run.wave > (game.takedownProgress[run.def.id] || 0)) {
        game.takedownProgress[run.def.id] = run.wave;
        showToast(`CHECKPOINT SAVED: FLOOR ${run.wave}!`, "#ff5cc5");
      }
      spawnGigWave(run.wave + 1);
    }
  } else if (squad.every(r => r.hp <= 0)) finishGig("wipe");

  for (const p of game.projectiles) p.age += simDt;
  game.projectiles = game.projectiles.filter(p => p.age < p.dur);
  for (const p of game.popups) p.age += dt;
  game.popups = game.popups.filter(p => p.age < p.dur);

  game.dpsTimer += dt;
  if (game.dpsTimer >= 0.5) {
    let tot = 0;
    for (const r of game.roster) {
      const inst = r.dmgDealtWindow / game.dpsTimer;
      r.dps = r.dps * 0.45 + inst * 0.55; r.dmgDealtWindow = 0;
      if (game.activeIds.includes(r.id)) tot += r.dps;
    }
    game.totalDps = tot; game.dpsTimer = 0;
    refreshHeader(); refreshCombatUi();
  }
}
