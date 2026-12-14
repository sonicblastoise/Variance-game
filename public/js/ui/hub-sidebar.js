// js/ui/hub-sidebar.js - UI renderers: hub sidebar + training tab
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

function renderHubSidebar() {
  if (game.mode !== "management" || game.mtab !== "district") return;
  const hubStats = computeHubStats(false);

  if (game.hubSideTab === "build") {
    const el = document.getElementById("hub-side-build");
    const { x, y } = game.selectedPlot, cell = game.hubGrid[y][x];
    if (cell) {
      const def = FACILITIES[cell.type], mc = cell.megacorp ? MEGACORP_BY_ID[cell.megacorp] : null;
      const fx = FIXERS[def.fixer], aMult = def.isScenery ? 1 : facilityAppealMult(x, y);
      const up = facilityUpgradeCosts(cell), sqShards = totalSquadShards();
      const hasRep = (game.fixerRep[up.fixerId] || 0) >= up.rep;
      const canUp = cell.level < 5 && game.nuyen >= up.nuyen && sqShards >= up.shards && hasRep;
      const activeLinks = hubStats.comboLinks.filter(l => (l.x1 === x && l.y1 === y) || (l.x2 === x && l.y2 === y));

      el.innerHTML = `
        <div class="bg-[var(--content)] border rounded p-3 space-y-2" style="border-color:${mc ? mc.color : def.color}88">
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono text-sm font-bold" style="color:${mc ? mc.color : def.color}">${mc ? mc.name : `${def.name} (Lv.${cell.level})`}</span>
            <span class="text-xs font-mono text-[var(--muted-foreground)]">${cell.isHomeBase ? "HOME BASE" : `Plot (${x + 1},${y + 1})`}</span>
          </div>
          <p class="text-xs text-[var(--muted-foreground)]">${mc ? mc.desc : def.desc}</p>
          <div class="text-xs font-mono">Bonus: <strong>${def.bonusText(cell.level, aMult)}</strong>${aMult > 1.01 ? ` <span style="color:#78e8ff">(+${Math.round((aMult - 1) * 100)}% Holo)</span>` : ""}</div>
          <div class="text-xs font-mono text-[var(--muted-foreground)]">Fixer Sponsor: <strong style="color:${fx.color}">${fx.name}</strong> • Visits: ${cell.visits}</div>
          ${activeLinks.length ? `<div class="text-xs font-mono" style="color:#ffbe2e">★ Discovered Synergy: ${[...new Set(activeLinks.map(l => l.name))].join(", ")}</div>` : ""}
          ${cell.level < 5 ? `
            <div class="p-2 rounded bg-[var(--background)] border border-[var(--border)] text-xs font-mono space-y-1">
              <div class="text-[var(--muted-foreground)]">Lv.${cell.level + 1} Upgrade Requirements (Shards pooled from Roster: ${sqShards}):</div>
              <div class="flex flex-wrap gap-2">
                <span style="color:${game.nuyen >= up.nuyen ? "#24ff8a" : "#ff5566"}">¥${up.nuyen}</span>
                <span style="color:${sqShards >= up.shards ? "#24ff8a" : "#ff5566"}">${up.shards} Shards</span>
                <span style="color:${hasRep ? "#24ff8a" : "#ff5566"}">${up.rep} ${fx.short} Rep</span>
              </div>
            </div>` : ""}
          <div class="flex gap-2 pt-1">
            ${cell.level < 5
              ? `<button id="btn-hub-up" ${canUp ? "" : "disabled"} class="flex-1 px-2.5 py-1.5 rounded text-xs font-mono font-bold ${canUp ? "bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer hover:opacity-90" : "bg-[var(--background)] text-[var(--muted-foreground)] opacity-50 cursor-not-allowed"}">Upgrade to Lv.${cell.level + 1}</button>`
              : `<div class="flex-1 px-2.5 py-1.5 rounded text-center text-xs font-mono font-bold border border-[var(--success)] text-[var(--success)]">MAX LEVEL</div>`}
            ${(cell.isHomeBase || mc) ? "" : `<button id="btn-hub-demo" class="px-2.5 py-1.5 rounded text-xs font-mono border border-[var(--border)] hover:border-[var(--error)] text-[var(--error)] cursor-pointer">Demolish</button>`}
          </div>
        </div>
        ${cell.type === "tavern" ? `<button id="btn-goto-recruits" class="w-full px-3 py-2 rounded text-xs font-mono font-bold bg-[var(--content)] border border-[var(--warning)] text-[var(--warning)] hover:opacity-90 cursor-pointer">Open Tavern Recruitment Board →</button>` : ""}
      `;
      const upBtn = document.getElementById("btn-hub-up"); if (upBtn) upBtn.addEventListener("click", () => upgradeFacility(x, y));
      const dmBtn = document.getElementById("btn-hub-demo"); if (dmBtn) dmBtn.addEventListener("click", () => demolishFacility(x, y));
      const recBtn = document.getElementById("btn-goto-recruits"); if (recBtn) recBtn.addEventListener("click", () => setHubSideTab("recruits"));
    } else {
      el.innerHTML = `
        <div class="text-xs font-mono font-bold text-[var(--primary)]">BUILD ON PLOT (${x + 1}, ${y + 1})</div>
        <div class="space-y-1.5">
          ${Object.values(FACILITIES).map(def => {
            const unlocked = isFacilityUnlockedToBuild(def.id), fx = FIXERS[def.fixer], canAfford = unlocked && game.nuyen >= def.cost;
            return `<div class="p-2 rounded bg-[var(--content)] border border-[var(--border)] flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="font-mono text-xs font-bold" style="color:${unlocked ? def.color : "var(--muted-foreground)"}">${def.name}</div>
                <div class="text-xs text-[var(--muted-foreground)] truncate">${unlocked ? def.bonusText(1, 1) : `Requires ${def.unlockRep} ${fx.short} Rep`}</div>
              </div>
              <button data-buildfac="${def.id}" ${canAfford ? "" : "disabled"} class="shrink-0 px-2.5 py-1 rounded text-xs font-mono font-bold ${canAfford ? "bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer hover:opacity-90" : "bg-[var(--background)] text-[var(--muted-foreground)] opacity-50 cursor-not-allowed"}">${unlocked ? `¥${def.cost}` : `${def.unlockRep} Rep`}</button>
            </div>`;
          }).join("")}
        </div>`;
      el.querySelectorAll("[data-buildfac]").forEach(btn => btn.addEventListener("click", () => buildFacility(x, y, btn.dataset.buildfac)));
    }
  }

  if (game.hubSideTab === "recruits") {
    const el = document.getElementById("hub-side-recruits"), tavernLvl = maxBuildingLevel("tavern");
    const vets = availableUniqueVeterans(), noodleBoost = game.homeBase && game.homeBase.bonus && game.homeBase.bonus.recruitBoost;

    const vetHtml = vets.length ? vets.map(v => {
      const canHire = game.nuyen >= v.costNuyen, bName = FACILITIES[v.reqBuilding].name;
      const bd = CLASS_BOARDS[v.primaryBoard];
      return `<div class="p-3 rounded bg-[var(--content)] border space-y-1.5" style="border-color:${v.accent}88">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono text-xs font-bold" style="color:${v.accent}">★ ${v.name} — ${v.role}</span>
          <span class="px-1.5 rounded text-xs font-mono" style="background:${bd.color}22;color:${bd.color};">${bd.short}</span>
        </div>
        <div class="text-xs text-[var(--muted-foreground)]">Drawn by Lv.3+ <strong>${bName}</strong> • Starts with ${v.preUnlocked.length} Licenses, ${v.startShards} Personal Shards &amp; ${v.starterGear.name}</div>
        <div class="text-xs font-mono" style="color:#ffbe2e;">Trait: ${v.traitName} — ${v.traitDesc}</div>
        <button data-hirevet="${v.id}" ${canHire ? "" : "disabled"} class="w-full px-2.5 py-1.5 rounded text-xs font-mono font-bold ${canHire ? "bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer hover:opacity-90" : "bg-[var(--background)] text-[var(--muted-foreground)] opacity-50 cursor-not-allowed"}">
          Recruit Veteran (¥${v.costNuyen} Shared Nuyen)
        </button>
      </div>`;
    }).join("") : `<div class="p-2.5 rounded bg-[var(--content)] border border-dashed border-[var(--border)] text-xs font-mono text-[var(--muted-foreground)]">
      Upgrade specialty venues to <strong>Lv.3+</strong> to attract partially developed Unique Veterans.
    </div>`;

    let tavernHtml = "";
    if (tavernLvl <= 0) {
      tavernHtml = `<div class="p-3 rounded bg-[var(--content)] border border-dashed border-[var(--warning)] text-xs font-mono text-[var(--muted-foreground)]">
        <strong style="color:#ff9e44;">NEON TAVERN REQUIRED:</strong> Build a <strong>Neon Tavern</strong> to recruit Neophyte Runners.
      </div>`;
    } else {
      if (!game.tavernPool.length) rollTavernNeophytes();
      tavernHtml = `
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono text-xs font-bold" style="color:#ff9e44;">TAVERN NEOPHYTES (Lv.${tavernLvl})${noodleBoost ? " • NOODLE BOOST!" : ""}</span>
          <button id="btn-reroll-tavern" class="px-2 py-0.5 rounded text-xs font-mono bg-[var(--content)] border border-[var(--border)] hover:border-[var(--primary)] cursor-pointer">Refresh (¥25)</button>
        </div>
        <div class="space-y-1.5">
          ${game.tavernPool.map(c => {
            const canHire = game.nuyen >= c.costNuyen, bd = CLASS_BOARDS[c.kit.primaryBoard];
            return `<div class="p-2.5 rounded bg-[var(--content)] border border-[var(--border)] flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="font-mono text-xs font-bold flex items-center gap-1.5">
                  <span style="color:${c.kit.accent}">${c.name}</span>
                  <span class="px-1 rounded text-xs" style="background:${bd.color}22;color:${bd.color};">${bd.short}</span>
                </div>
                <div class="text-xs text-[var(--muted-foreground)] truncate">${c.kit.role} • ${EQUIP_SUBTYPES[c.kit.subtype].label} License</div>
              </div>
              <button data-hireneo="${c.uid}" ${canHire ? "" : "disabled"} class="shrink-0 px-2.5 py-1 rounded text-xs font-mono font-bold ${canHire ? "bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer hover:opacity-90" : "bg-[var(--background)] text-[var(--muted-foreground)] opacity-50 cursor-not-allowed"}">¥${c.costNuyen}</button>
            </div>`;
          }).join("")}
        </div>`;
    }

    el.innerHTML = `<div class="space-y-2"><div class="font-mono text-xs font-bold" style="color:#ff5cc5;">UNIQUE VETERANS (LV.3+ VENUES)</div>${vetHtml}</div><div class="space-y-2 pt-1">${tavernHtml}</div>`;
    el.querySelectorAll("[data-hirevet]").forEach(b => b.addEventListener("click", () => hireUniqueVeteran(b.dataset.hirevet)));
    el.querySelectorAll("[data-hireneo]").forEach(b => b.addEventListener("click", () => hireNeophyte(b.dataset.hireneo)));
    const rr = document.getElementById("btn-reroll-tavern");
    if (rr) rr.addEventListener("click", () => { if (game.nuyen < 25) return; game.nuyen -= 25; rollTavernNeophytes(); renderHubSidebar(); refreshHeader(); });
  }

  if (game.hubSideTab === "ledger") {
    const el = document.getElementById("hub-side-ledger");
    const discSyns = HIDDEN_SYNERGIES.filter(s => game.discoveredSynergies.has(s.id));
    const discCorps = HIDDEN_MEGACORPS.filter(m => game.evolvedMegacorps.has(m.id));
    el.innerHTML = `
      <div class="p-2.5 rounded bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--muted-foreground)] leading-relaxed">
        District synergies and corporate emergences are <strong>black-boxed</strong> until discovered organically through placement and growth.
      </div>
      <div class="space-y-1.5">
        <div class="font-mono text-xs font-bold text-[var(--warning)]">DISCOVERED SYNERGIES (${discSyns.length})</div>
        ${discSyns.length ? discSyns.map(s => `<div class="p-2.5 rounded bg-[var(--content)] border text-xs" style="border-color:${s.color}66"><div class="font-mono font-bold" style="color:${s.color}">★ ${s.name}</div><div class="text-[var(--muted-foreground)] mt-0.5">${s.desc}</div></div>`).join("")
          : `<div class="p-2.5 rounded bg-[var(--content)] border border-dashed border-[var(--border)] text-xs font-mono text-[var(--muted-foreground)]">None discovered yet.</div>`}
      </div>
      <div class="space-y-1.5 pt-1">
        <div class="font-mono text-xs font-bold" style="color:#ff5cc5;">EMERGED MEGACORPS (${discCorps.length})</div>
        ${discCorps.length ? discCorps.map(m => `<div class="p-2.5 rounded bg-[var(--content)] border text-xs" style="border-color:${m.color}88"><div class="font-mono font-bold" style="color:${m.color}">◈ ${m.name}</div><div class="text-[var(--muted-foreground)] mt-0.5">${m.unlocksText}</div></div>`).join("")
          : `<div class="p-2.5 rounded bg-[var(--content)] border border-dashed border-[var(--border)] text-xs font-mono text-[var(--muted-foreground)]">None yet.</div>`}
      </div>`;
  }
}

function renderTrainingTab() {
  if (game.mode !== "management" || game.mtab !== "training") return;
  const bm = computeTotalMods(), el = document.getElementById("training-content");
  const drillMult = 1 + bm.trainBonus;
  const baseDrills = game.homeBase ? game.homeBase.basicDrills : HOME_BASES[0].basicDrills;
  const hasDojo = maxBuildingLevel("dojo") > 0;
  const allDrills = hasDojo ? [...baseDrills, ...VR_DOJO_DRILLS] : baseDrills;
  const isGymHome = game.homeBase && game.homeBase.bonus && game.homeBase.bonus.freeDailyTrain;

  el.innerHTML = `
    <div class="p-3 rounded bg-[var(--card)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
      <div><strong class="text-[var(--primary)]">TRAINING &amp; SKILL MASTERY</strong> — Drills furnished by <strong style="color:${game.homeBase ? game.homeBase.color : "#ffbe2e"}">${game.homeBase ? game.homeBase.name : "Home Base"}</strong>${hasDojo ? " + VR Dojo" : ""}. Skill Ranks spend each Runner's <strong>Personal Shards</strong>!</div>
      <div class="px-2 py-0.5 rounded bg-[var(--content)] border border-[var(--border)]" style="color:#24ff8a;">Drill Potency: ${Math.round(drillMult * 100)}%</div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      ${game.roster.map(r => {
        const st = computeRunnerStats(r, bm), rc = RANGE_CLASSES[runnerWeaponRange(r)], upCost = 35 * r.skillRank;
        const inSurg = !!r.crossBoardJob;
        const canUp = !inSurg && r.shards >= upCost, enPct = Math.round((r.energy / r.maxEnergy) * 100);
        const hasFreeToday = !inSurg && isGymHome && r.freeTrainUsedDay < game.day;
        return `
          <div class="p-3.5 rounded bg-[var(--card)] border border-[var(--border)] space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-3 h-3 rounded-full shrink-0" style="background:${r.accent}"></span>
                <span class="font-mono text-sm font-bold truncate" style="color:${r.accent}">${r.name}</span>
                <span class="px-1.5 rounded text-xs font-mono" style="background:${rc.color}22;color:${rc.color};">${rc.label}</span>
                ${hasFreeToday ? `<span class="px-1.5 rounded text-xs font-mono font-bold" style="background:#ff8c3822;color:#ff8c38;">FREE DAILY!</span>` : ""}
              </div>
              <span class="text-xs font-mono tabular-nums" style="color:#1cf2ff;">${r.shards}S • ${r.cores}C</span>
            </div>
            ${inSurg ? `<div class="p-2 rounded bg-[var(--content)] border border-[#ff2da8] text-xs font-mono" style="color:#ff80d0;">🏥 IN CROSS-BOARD SURGERY (${r.crossBoardJob.daysLeft} Days remaining — unavailable for training)</div>` : `
            <div class="space-y-1 text-xs font-mono">
              <div class="flex justify-between"><span>Energy (Refills Next Day)</span><span class="tabular-nums">${Math.round(r.energy)} / ${r.maxEnergy}</span></div>
              <div class="w-full h-2 rounded bg-[var(--background)] border border-[var(--border)] overflow-hidden"><div class="h-full" style="width:${enPct}%;background:#24ff8a;"></div></div>
              <div class="flex flex-wrap gap-x-3 text-[var(--muted-foreground)] pt-0.5 tabular-nums">
                <span>DMG <strong>${st.dmg}</strong></span><span>HP <strong>${Math.round(r.hp)}/${st.maxHp}</strong></span><span>ARM <strong>${st.armor}</strong></span><span>CRIT <strong>${Math.round(st.critChance * 100)}%</strong></span><span>SPD <strong>${st.atkSpd.toFixed(2)}/s</strong></span>
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              ${allDrills.map(d => {
                const ok = hasFreeToday || (r.energy >= d.energyCost && game.nuyen >= d.nuyenCost);
                return `<button data-drill="${r.id}:${d.id}" ${ok ? "" : "disabled"} class="p-2 rounded text-left border text-xs font-mono transition ${ok ? "bg-[var(--content)] hover:border-[var(--primary)] cursor-pointer" : "bg-[var(--background)] opacity-45 cursor-not-allowed"}" style="border-color:${ok ? d.color + "66" : "var(--border)"}">
                  <div class="font-bold" style="color:${d.color}">${d.name}</div>
                  <div class="text-[var(--muted-foreground)]">${hasFreeToday ? "FREE (Synth-Gym Daily!)" : `${d.energyCost} En • ¥${d.nuyenCost}`}</div>
                </button>`;
              }).join("")}
            </div>
            <div class="p-2.5 rounded bg-[var(--content)] border border-[var(--border)] space-y-2">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <div class="text-xs font-mono font-bold" style="color:${r.accent}">${r.signature} — Rank ${r.skillRank}</div>
                  <div class="text-xs text-[var(--muted-foreground)]">${r.sigDesc}</div>
                </div>
                <button data-upskill="${r.id}" ${canUp ? "" : "disabled"} class="shrink-0 px-2.5 py-1 rounded text-xs font-mono font-bold ${canUp ? "bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer" : "bg-[var(--background)] text-[var(--muted-foreground)] opacity-50 cursor-not-allowed"}">Rank+ (${upCost} S)</button>
              </div>
              <div class="flex flex-wrap gap-1 pt-1">
                ${SKILL_STANCES.map(s => `<button data-stance="${r.id}:${s.id}" class="px-2 py-1 rounded text-xs font-mono border cursor-pointer ${r.stance === s.id ? "font-bold" : "opacity-65 hover:opacity-100"}" style="border-color:${r.stance === s.id ? s.color : "var(--border)"};color:${r.stance === s.id ? s.color : "var(--foreground)"};background:var(--background);" title="${s.desc}">${s.name}</button>`).join("")}
              </div>
            </div>`}
          </div>`;
      }).join("")}
    </div>`;

  el.querySelectorAll("[data-drill]").forEach(btn => btn.addEventListener("click", () => {
    const [rid, did] = btn.dataset.drill.split(":");
    const r = game.roster.find(x => x.id === rid), d = allDrills.find(x => x.id === did);
    if (!r || !d || r.crossBoardJob) return;
    const free = isGymHome && r.freeTrainUsedDay < game.day;
    if (free) r.freeTrainUsedDay = game.day;
    else { if (r.energy < d.energyCost || game.nuyen < d.nuyenCost) return; r.energy -= d.energyCost; game.nuyen -= d.nuyenCost; }
    const gained = d.apply(r, drillMult);
    showToast(`${r.name.toUpperCase()} TRAINED (${free ? "FREE DAILY" : d.name}): ${gained}`, d.color);
    refreshAllUi();
  }));
  el.querySelectorAll("[data-upskill]").forEach(btn => btn.addEventListener("click", () => {
    const r = game.roster.find(x => x.id === btn.dataset.upskill); if (!r || r.crossBoardJob) return;
    const cost = 35 * r.skillRank; if (r.shards < cost) return;
    r.shards -= cost; r.skillRank++;
    showToast(`${r.name.toUpperCase()}: ${r.signature} → RANK ${r.skillRank}!`, r.accent); refreshAllUi();
  }));
  el.querySelectorAll("[data-stance]").forEach(btn => btn.addEventListener("click", () => {
    const [rid, sid] = btn.dataset.stance.split(":");
    const r = game.roster.find(x => x.id === rid);
    if (r) { r.stance = sid; renderTrainingTab(); }
  }));
}
