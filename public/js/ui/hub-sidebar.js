// js/ui/hub-sidebar.js - UI renderers: Sprawl Plot/Discoveries sidebar + Runner Skills & Training layer
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

const FACILITY_ICONS = {
  tavern: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 11h1a3 3 0 0 1 0 6h-1"/><path d="M5 8h12v9a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V8z"/><path d="M8 3v2m4-2v2m4-2v2"/></svg>`,
  noodle: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16a8 8 0 0 1-16 0z"/><path d="M8 19h8"/><path d="M9 4l2 8M15 4l-1 8"/></svg>`,
  billboard: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="11" rx="2"/><path d="M8 20h8M12 15v5M7 9h4m3 0h3"/></svg>`,
  ripperdoc: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>`,
  gym: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/></svg>`,
  armory: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>`,
  cafe: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 20h10M12 16v4"/><path d="M8 9l2 2-2 2m4 0h4"/></svg>`,
  dojo: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z"/></svg>`,
  server: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><circle cx="7" cy="7" r="1" fill="currentColor"/><circle cx="7" cy="17" r="1" fill="currentColor"/></svg>`,
};

function renderLevelPips(level, max = 5) {
  return `<span class="lvl-pips" aria-label="Level ${level} of ${max}">${Array.from({ length: max }, (_, i) =>
    `<span class="lvl-pip ${i < level ? "is-filled" : ""}"></span>`
  ).join("")}</span>`;
}

function renderHubSidebar() {
  if (game.mode !== "management" || game.mtab !== "district") return;
  const hubStats = computeHubStats(false);

  if (game.hubSideTab === "build") {
    const el = document.getElementById("hub-side-build");
    const { x, y } = game.selectedPlot, cell = game.hubGrid[y][x];
    if (cell) {
      game.previewBuildFacId = null;
      const def = FACILITIES[cell.type], mc = cell.megacorp ? MEGACORP_BY_ID[cell.megacorp] : null;
      const col = mc ? mc.color : def.color;
      const up = facilityUpgradeCosts(cell), sqShards = totalSquadShards();
      const upFx = FIXERS[up.fixerId] || FIXERS[def.fixer];
      const isMax = cell.level >= 5;
      const hasNuyen = game.nuyen >= up.nuyen;
      const hasShards = sqShards >= up.shards;
      const hasRep = (game.fixerRep[up.fixerId] || 0) >= up.rep;
      const canUp = !isMax && hasNuyen && hasShards && hasRep;
      const canDemo = !(cell.isHomeBase || mc);
      const activeLinks = hubStats.comboLinks.filter(l => (l.x1 === x && l.y1 === y) || (l.x2 === x && l.y2 === y));
      const pill = (ok, text, title = "") => `<span class="req-pill ${ok ? "req-pill--met" : "req-pill--miss"}"${title ? ` title="${title}"` : ""}>${text}</span>`;

      el.innerHTML = `
        <article class="venue-card space-y-2.5" style="--venue-color:${col}">
          <div class="flex items-center gap-2.5">
            <span class="venue-icon" aria-hidden="true">${FACILITY_ICONS[cell.type] || ""}</span>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <span class="font-display text-base font-bold tracking-wide leading-tight venue-title truncate">${mc ? mc.name : def.name}</span>
                ${cell.isHomeBase ? `<span class="arcade-badge arcade-badge--nuyen shrink-0">★ HQ</span>` : ""}
              </div>
              <div class="flex items-center gap-2 mt-0.5">
                <span class="font-mono text-[0.7rem] font-bold tabular-nums">Lv.${cell.level}</span>
                ${renderLevelPips(cell.level)}
                ${isMax ? `<span class="font-mono text-[0.68rem] font-bold text-success">MAX</span>` : ""}
              </div>
            </div>
          </div>

          <p class="text-xs text-[var(--muted-foreground)] leading-relaxed">${mc ? mc.desc : def.flavor}</p>

          ${activeLinks.length ? `<div class="venue-note text-nuyen">★ ${[...new Set(activeLinks.map(l => l.name))].join(", ")}</div>` : ""}

          ${(!isMax || canDemo) ? `
            <div class="upgrade-row">
              ${!isMax ? `<div class="flex flex-wrap items-center gap-1">
                ${pill(hasNuyen, `¥${up.nuyen}`)}
                ${pill(hasShards, `${up.shards}S`, `Pooled from roster: ${sqShards}S available`)}
                ${pill(hasRep, `<span class="w-2 h-2 rounded-full shrink-0" style="background:${upFx.color};"></span>${up.rep} ${upFx.short}`, `${upFx.name} reputation`)}
              </div>` : ""}
              <div class="upgrade-row-actions">
                ${!isMax ? `<button id="btn-hub-up" type="button" ${canUp ? "" : "disabled"} class="arcade-btn arcade-btn-sm ${canUp ? "arcade-btn-primary" : ""}">Upgrade → Lv.${cell.level + 1}</button>` : ""}
                ${canDemo ? `<button id="btn-hub-demo" type="button" class="arcade-btn arcade-btn-sm arcade-btn-danger" title="Demolish (refund ¥${Math.round(def.cost * 0.5)})">Demolish</button>` : ""}
              </div>
            </div>` : ""}
        </article>`;
      const upBtn = document.getElementById("btn-hub-up"); if (upBtn) upBtn.addEventListener("click", () => upgradeFacility(x, y));
      const dmBtn = document.getElementById("btn-hub-demo"); if (dmBtn) dmBtn.addEventListener("click", () => demolishFacility(x, y));
    } else {
      const allFacs = Object.values(FACILITIES);
      const unlockedFacs = allFacs.filter(def => isFacilityUnlockedToBuild(def.id));
      const lockedFacs = allFacs.filter(def => !isFacilityUnlockedToBuild(def.id));

      const renderFacRow = def => {
        const canAfford = game.nuyen >= def.cost;
        return `<div data-faccard="${def.id}" class="facility-build-card" style="--venue-color:${def.color}">
          <div class="flex items-start gap-2.5 min-w-0 flex-1">
            <span class="venue-icon venue-icon--sm mt-0.5" aria-hidden="true">${FACILITY_ICONS[def.id] || ""}</span>
            <div class="min-w-0 flex-1">
              <div class="font-display text-xs font-bold tracking-wide venue-title">${def.name}</div>
              <div class="text-[0.72rem] text-[var(--muted-foreground)] leading-snug">${def.flavor}</div>
              <div data-synpreview="${def.id}" class="hidden venue-note text-nuyen mt-1"></div>
            </div>
          </div>
          <button type="button" data-buildfac="${def.id}" ${canAfford ? "" : "disabled"} class="arcade-btn arcade-btn-sm shrink-0 tabular-nums ${canAfford ? "arcade-btn-primary" : ""}">¥${def.cost}</button>
        </div>`;
      };

      const renderLockedRow = def => {
        const fx = FIXERS[def.fixer], curRep = game.fixerRep[def.fixer] || 0;
        return `<div class="locked-row" style="--venue-color:${def.color}" title="${def.flavor}">
          <span class="locked-row-icon" aria-hidden="true">${FACILITY_ICONS[def.id] || ""}</span>
          <span class="locked-row-name">${def.name}</span>
          <span class="rep-need tabular-nums" style="--fx:${fx.color};" title="${fx.name} reputation">${curRep}/${def.unlockRep} ${fx.short}</span>
        </div>`;
      };

      el.innerHTML = `
        <div class="side-head">BUILD</div>
        <div class="space-y-1.5">${unlockedFacs.map(renderFacRow).join("")}</div>
        ${lockedFacs.length ? `
          <div class="side-head side-head--muted pt-1">LOCKED · NEEDS FIXER REP</div>
          <div class="locked-list">${lockedFacs.map(renderLockedRow).join("")}</div>` : ""}`;

      const syncHoverSynergy = facId => {
        game.previewBuildFacId = facId;
        el.querySelectorAll("[data-synpreview]").forEach(node => {
          if (node.dataset.synpreview !== facId || !facId) {
            node.classList.add("hidden");
            node.textContent = "";
            return;
          }
          const matches = discoveredAdjacentSynergiesFor(x, y, facId);
          if (matches.length) {
            const names = [...new Set(matches.map(m => `${m.syn.name} (${m.neighborDef.name})`))].join(" · ");
            node.textContent = `★ Adjacent Synergy: ${names}`;
            node.classList.remove("hidden");
          } else {
            node.classList.add("hidden");
            node.textContent = "";
          }
        });
      };

      el.querySelectorAll("[data-faccard]").forEach(card => {
        const fid = card.dataset.faccard;
        card.addEventListener("pointerenter", () => syncHoverSynergy(fid));
        card.addEventListener("pointerleave", () => { if (game.previewBuildFacId === fid) syncHoverSynergy(null); });
        card.addEventListener("focusin", () => syncHoverSynergy(fid));
        card.addEventListener("focusout", () => { if (game.previewBuildFacId === fid) syncHoverSynergy(null); });
      });
      el.querySelectorAll("[data-buildfac]").forEach(btn => btn.addEventListener("click", () => buildFacility(x, y, btn.dataset.buildfac)));
    }
  }

  if (game.hubSideTab === "ledger") {
    game.previewBuildFacId = null;
    const el = document.getElementById("hub-side-ledger");
    const discSyns = HIDDEN_SYNERGIES.filter(s => game.discoveredSynergies.has(s.id));
    const discCorps = HIDDEN_MEGACORPS.filter(m => game.evolvedMegacorps.has(m.id));
    const ledgerCard = (color, icon, name, body) => `
      <div class="ledger-card space-y-0.5" style="--ledger-color:${color}">
        <div class="font-display text-xs font-bold tracking-wide" style="color:color-mix(in srgb, ${color} 78%, var(--foreground))">${icon} ${name}</div>
        <div class="text-xs text-[var(--muted-foreground)] leading-snug">${body}</div>
      </div>`;
    el.innerHTML = (!discSyns.length && !discCorps.length)
      ? `<div class="side-empty">Nothing discovered yet — experiment with where you place venues.</div>`
      : `
        ${discSyns.length ? `<div class="space-y-1.5">
          <div class="side-head text-nuyen">SYNERGIES <span class="font-mono opacity-75">${discSyns.length}</span></div>
          ${discSyns.map(s => ledgerCard(s.color, "★", s.name, s.desc)).join("")}
        </div>` : ""}
        ${discCorps.length ? `<div class="space-y-1.5 ${discSyns.length ? "pt-2 border-t border-[var(--border)]" : ""}">
          <div class="side-head text-cores">MEGACORPS <span class="font-mono opacity-75">${discCorps.length}</span></div>
          ${discCorps.map(m => ledgerCard(m.color, "◈", m.name, m.unlocksText)).join("")}
        </div>` : ""}`;
  }
}

function cleanSkillDesc(desc) {
  return String(desc || "").replace(/^\[[^\]]+\]\s*/, "").replace(/[.!]$/, "");
}

function cleanTraitDesc(desc) {
  const s = String(desc || "").replace(/^Founder Runner\s*\((.+)\)$/i, "$1");
  return s.replace(/[.!]$/, "");
}

function cleanBoardSkillDesc(desc) {
  return String(desc || "").replace(/^[A-Z0-9 /+()-]+:\s*/, "").replace(/[.!]$/, "");
}

function previewDrillGains(drill, mult) {
  const dummy = { trainDmg: 0, trainHp: 0, trainCrit: 0, trainSpd: 0, trainArmor: 0 };
  const raw = drill.apply(dummy, mult);
  return String(raw || "").split(/,\s*/).filter(Boolean);
}

const STAT_MATH_TABS = [
  { key: "hp",    label: "HP" },
  { key: "dmg",   label: "DAMAGE" },
  { key: "armor", label: "ARMOR" },
  { key: "crit",  label: "CRIT" },
  { key: "speed", label: "SPEED" },
  { key: "skill", label: "SKILL PWR" },
];

let _statTipHideTimer = null;
let _statTipBound = false;

function hideStatHoverTip() {
  clearTimeout(_statTipHideTimer);
  const tip = document.getElementById("stat-hover-tip");
  if (tip) tip.classList.add("hidden");
}

function scheduleHideStatHoverTip() {
  clearTimeout(_statTipHideTimer);
  _statTipHideTimer = setTimeout(hideStatHoverTip, 90);
}

function ensureStatTipGlobalListeners() {
  if (_statTipBound) return;
  _statTipBound = true;
  const tip = document.getElementById("stat-hover-tip");
  if (tip) {
    tip.addEventListener("mouseenter", () => clearTimeout(_statTipHideTimer));
    tip.addEventListener("mouseleave", scheduleHideStatHoverTip);
  }
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") hideStatHoverTip();
  });
}

function showStatHoverTip(triggerEl, r, statKey, bm) {
  ensureStatTipGlobalListeners();
  clearTimeout(_statTipHideTimer);
  const tip = document.getElementById("stat-hover-tip");
  if (!tip || !r) return;
  const bd = computeRunnerStatBreakdown(r, statKey, bm);
  tip.innerHTML = `
    <div class="stat-tip-head">
      <span class="stat-tip-title">${bd.name}</span>
      <span class="stat-tip-total tabular-nums">${bd.finalText}</span>
    </div>
    <div class="stat-tip-rows">
      ${bd.hoverRows.map(row => `
        <div class="stat-tip-row">
          <span class="stat-tip-k">${row.label}</span>
          <span class="stat-tip-v tabular-nums">${row.value}</span>
        </div>
      `).join("")}
    </div>
    <div class="stat-tip-foot">Click for full math</div>
  `;
  tip.classList.remove("hidden");

  // Position anchored below trigger (flip above if insufficient space below), clamped to viewport
  const tr = triggerEl.getBoundingClientRect();
  const tw = tip.offsetWidth || 190;
  const th = tip.offsetHeight || 100;
  const pad = 8;
  const showBelow = tr.bottom + pad + th <= window.innerHeight - pad;
  const top = showBelow ? tr.bottom + 6 : Math.max(pad, tr.top - th - 6);
  const left = Math.max(pad, Math.min(tr.left + tr.width / 2 - tw / 2, window.innerWidth - tw - pad));
  tip.style.top = `${Math.round(top)}px`;
  tip.style.left = `${Math.round(left)}px`;
}

function openStatMathModal(r, statKey, bm) {
  hideStatHoverTip();
  if (!r) return;
  const mods = bm || computeTotalMods();
  const bd = computeRunnerStatBreakdown(r, statKey, mods);
  const modal = document.getElementById("stat-math-modal");
  const body = document.getElementById("stat-math-body");
  if (!modal || !body) return;
  modal.style.setProperty("--dialog-accent", r.accent || "var(--primary)");

  body.innerHTML = `
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <div class="dialog-kicker">${r.name.toUpperCase()} · TRANSPARENT CALCULATION</div>
        <h1 id="stat-math-title" class="dialog-title text-lg flex items-center gap-2">
          <span>${bd.name}</span>
          <span class="stat-math-final tabular-nums">${bd.finalText}</span>
        </h1>
      </div>
      <button type="button" id="btn-stat-math-close" class="arcade-btn arcade-btn-sm shrink-0" aria-label="Close breakdown">✕</button>
    </div>

    <div class="stat-math-tabs" role="tablist" aria-label="Inspect stat calculation">
      ${STAT_MATH_TABS.map(t => `
        <button type="button" data-math-tab="${t.key}" role="tab" aria-selected="${t.key === bd.key}" class="stat-math-tab ${t.key === bd.key ? "is-active" : ""}">${t.label}</button>
      `).join("")}
    </div>

    <div class="stat-math-formula tabular-nums">
      <span class="stat-math-formula-k">FORMULA</span>
      <code>${bd.formula}</code>
    </div>

    <div class="stat-math-scroll space-y-2.5">
      ${bd.sections.map(sec => `
        <div class="stat-math-section">
          <div class="stat-math-sec-head">
            <span>${sec.title}</span>
            <span class="tabular-nums font-bold text-[var(--foreground)]">${sec.subtotal}</span>
          </div>
          ${sec.items.length ? `
            <div class="stat-math-list">
              ${sec.items.map(it => `
                <div class="stat-math-row">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="stat-math-tag">${it.group}</span>
                    <span class="truncate">${it.label}</span>
                  </div>
                  <span class="font-mono font-bold tabular-nums shrink-0">${it.valueText}</span>
                </div>
              `).join("")}
            </div>` : `
            <div class="stat-math-empty">None active</div>`}
        </div>
      `).join("")}

      ${bd.notes.length ? `
        <div class="space-y-1 pt-1">
          ${bd.notes.map(n => `<div class="text-xs font-mono text-[var(--muted-foreground)]">▸ ${n}</div>`).join("")}
        </div>` : ""}
    </div>
  `;

  body.querySelector("#btn-stat-math-close").addEventListener("click", () => closeModalDialog("stat-math-modal"));
  body.querySelectorAll("[data-math-tab]").forEach(btn => btn.addEventListener("click", () => {
    openStatMathModal(r, btn.dataset.mathTab, mods);
  }));

  openModalDialog("stat-math-modal");
}

function wireRunnerStatInspectors(container, r, bm) {
  if (!container || !r) return;
  container.querySelectorAll("[data-stat-inspect]").forEach(btn => {
    const key = btn.dataset.statInspect;
    btn.addEventListener("mouseenter", () => showStatHoverTip(btn, r, key, bm));
    btn.addEventListener("mouseleave", scheduleHideStatHoverTip);
    btn.addEventListener("focus", () => showStatHoverTip(btn, r, key, bm));
    btn.addEventListener("blur", scheduleHideStatHoverTip);
    btn.addEventListener("click", () => openStatMathModal(r, key, bm));
  });
}

function renderRunnerStatStripHtml(r, st) {
  const statCells = [
    { key: "hp",    label: "HP",     val: st.maxHp,                              train: r.trainHp > 0 ? `+${r.trainHp}` : "" },
    { key: "dmg",   label: "DAMAGE", val: st.dmg,                                train: r.trainDmg > 0 ? `+${r.trainDmg}` : "" },
    { key: "armor", label: "ARMOR",  val: st.armor,                              train: r.trainArmor > 0 ? `+${r.trainArmor}` : "" },
    { key: "crit",  label: "CRIT",   val: `${Math.round(st.critChance * 100)}%`, train: r.trainCrit > 0 ? `+${parseFloat((r.trainCrit * 100).toFixed(1))}%` : "" },
    { key: "speed", label: "SPEED",  val: `${st.atkSpd.toFixed(2)}/s`,           train: r.trainSpd > 0 ? `+${parseFloat(r.trainSpd.toFixed(3))}` : "" },
  ];
  return `
    <section class="runner-stat-grid" aria-label="Core stats">
      ${statCells.map(c => `
        <button type="button" data-stat-inspect="${c.key}" aria-describedby="stat-hover-tip" class="runner-stat-cell">
          <div class="flex items-center justify-between gap-1 w-full">
            <span class="runner-stat-k">${c.label}</span>
            ${c.train ? `<span class="runner-stat-train tabular-nums">${c.train}</span>` : ""}
          </div>
          <div class="runner-stat-v tabular-nums">${c.val}</div>
        </button>
      `).join("")}
    </section>`;
}

function availableTrainingDrills() {
  const primaryBase = game.homeBase || HOME_BASES[0];
  const unlockedGroups = [];

  // 1. Starter Home Base drills (always unlocked)
  unlockedGroups.push({
    source: FACILITIES[primaryBase.facilityType].short,
    drills: primaryBase.basicDrills,
  });

  // 2. Any other venue-specific drills whose facility has been built in the Sprawl (hidden until built!)
  for (const hb of HOME_BASES) {
    if (hb.id === primaryBase.id) continue;
    if (maxBuildingLevel(hb.facilityType) > 0) {
      unlockedGroups.push({
        source: FACILITIES[hb.facilityType].short,
        drills: hb.basicDrills,
      });
    }
  }

  // 3. VR Training Dojo drills (hidden until VR Training Dojo is built!)
  if (maxBuildingLevel("dojo") > 0) {
    unlockedGroups.push({
      source: FACILITIES.dojo.short,
      drills: VR_DOJO_DRILLS,
    });
  }

  const multiSource = unlockedGroups.length > 1;
  const out = [];
  for (const g of unlockedGroups) {
    for (const d of g.drills) {
      out.push({ ...d, sourceLabel: multiSource ? g.source : "" });
    }
  }
  return out;
}

function renderRunnerOverviewLayer() {
  if (game.mode !== "management" || game.mtab !== "squad" || game.squadView !== "runner" || game.runnerTab !== "overview") return;
  const r = managedRunner();
  if (!r) return;
  hideStatHoverTip();
  const bm = computeTotalMods(), el = document.getElementById("runner-overview-content");
  const st = computeRunnerStats(r, bm);
  const isPreview = !!r.isPreview;
  const inSurg = !!r.crossBoardJob;
  const upCost = 35 * r.skillRank;
  const canUp = !isPreview && !inSurg && r.shards >= upCost;
  const skillPwrPct = Math.round(st.skillMult * 100);

  // Collect innate trait, committed element, and unlocked License Board skill tiles
  const passives = [];
  if (r.traitName) {
    passives.push({
      badge: "★",
      color: "var(--nuyen)",
      name: r.traitName,
      desc: cleanTraitDesc(r.traitDesc),
    });
  }
  if (r.committedElement && ELEMENTS[r.committedElement]) {
    const elm = ELEMENTS[r.committedElement];
    passives.push({
      badge: "❖",
      color: elm.color,
      name: `${elm.name} Attunement`,
      desc: cleanBoardSkillDesc(elm.desc),
    });
  }
  for (const id of r.unlockedNodes) {
    const node = TILE_BY_ID[id];
    if (!node || node.type !== "skill") continue;
    passives.push({
      badge: "⚡",
      color: "var(--skill)",
      name: node.name,
      desc: cleanBoardSkillDesc(node.desc),
    });
  }

  el.innerHTML = `
    ${renderRunnerStatStripHtml(r, st)}

    <section class="arcade-card p-3.5 space-y-3" style="--runner-accent:${r.accent}">
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="side-head">ACTIVE SKILL</span>
          <div class="flex items-center gap-1.5">
            ${st.uncommittedArcane ? `<span class="arcade-badge arcade-badge--warning" title="Commit to an element on the License Board to remove the -32% penalty">NO ELEMENT</span>` : ""}
            <button type="button" data-stat-inspect="skill" aria-describedby="stat-hover-tip" class="stat-pwr-trigger tabular-nums">${skillPwrPct}% PWR</button>
          </div>
        </div>

        <div class="flex items-start justify-between gap-2.5">
          <div class="flex items-start gap-2.5 min-w-0">
            <span class="sig-icon mt-0.5" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z"/></svg>
            </span>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-display text-sm font-bold tracking-wide">${r.signature}</span>
                <span class="arcade-badge tabular-nums">RANK ${r.skillRank}</span>
              </div>
              <div class="text-xs text-[var(--muted-foreground)] leading-snug mt-0.5">${cleanSkillDesc(r.sigDesc)}</div>
            </div>
          </div>
          <button type="button" data-upskill="${r.id}" ${canUp ? "" : "disabled"} class="arcade-btn arcade-btn-sm shrink-0 tabular-nums ${canUp ? "arcade-btn-primary" : ""}">
            Rank+ (${upCost}S)
          </button>
        </div>
      </div>

      <div class="space-y-2 pt-2.5 border-t border-[var(--border)]">
        <span class="side-head">STANCE</span>
        <div class="stance-grid" role="group" aria-label="${r.name} combat stance">
          ${SKILL_STANCES.map(s => {
            const act = r.stance === s.id;
            return `<button type="button" data-stance="${s.id}" ${isPreview || inSurg ? "disabled" : ""} aria-pressed="${act}" class="stance-card" style="--stance-color:${s.color}" title="${s.desc}">
              <span class="stance-card-name">${s.name}</span>
              <span class="stance-card-desc">${s.short || s.desc}</span>
            </button>`;
          }).join("")}
        </div>
      </div>

      ${passives.length ? `
        <div class="space-y-1.5 pt-2.5 border-t border-[var(--border)]">
          <span class="side-head">PASSIVES</span>
          <div class="space-y-1.5">
            ${passives.map(p => `
              <div class="passive-row" style="--passive-color:${p.color}">
                <span class="passive-name">${p.badge} ${p.name}</span>
                <span class="passive-desc">${p.desc}</span>
              </div>
            `).join("")}
          </div>
        </div>` : ""}
    </section>
  `;

  wireRunnerStatInspectors(el, r, bm);

  if (isPreview) return;

  const upBtn = el.querySelector("[data-upskill]");
  if (upBtn) upBtn.addEventListener("click", () => {
    if (r.crossBoardJob) return;
    const cost = 35 * r.skillRank; if (r.shards < cost) return;
    r.shards -= cost; r.skillRank++;
    showToast(`${r.name.toUpperCase()}: ${r.signature} → RANK ${r.skillRank}`, r.accent);
    refreshAllUi();
  });
  el.querySelectorAll("[data-stance]").forEach(btn => btn.addEventListener("click", () => {
    r.stance = btn.dataset.stance;
    renderRunnerOverviewLayer();
  }));
}

function renderRunnerTrainingLayer() {
  if (game.mode !== "management" || game.mtab !== "squad" || game.squadView !== "runner" || game.runnerTab !== "training") return;
  const r = managedRunner();
  if (!r) return;
  hideStatHoverTip();
  const bm = computeTotalMods(), el = document.getElementById("runner-training-content");
  const st = computeRunnerStats(r, bm);
  const drillMult = 1 + bm.trainBonus;
  const trainBonusPct = Math.round(bm.trainBonus * 100);
  const allDrills = availableTrainingDrills();
  const isGymHome = game.homeBase && game.homeBase.bonus && game.homeBase.bonus.freeDailyTrain;
  const isPreview = !!r.isPreview;
  const inSurg = !!r.crossBoardJob;
  const enPct = Math.max(0, Math.min(100, Math.round((r.energy / Math.max(1, r.maxEnergy)) * 100)));
  const enCol = enPct < 20 ? "var(--error)" : enPct < 45 ? "var(--warning)" : "var(--success)";
  const hasFreeToday = !isPreview && !inSurg && isGymHome && r.freeTrainUsedDay < game.day;

  el.innerHTML = `
    ${renderRunnerStatStripHtml(r, st)}

    ${inSurg ? `
      <section class="arcade-card p-3.5 space-y-1.5 text-xs" style="border-color:color-mix(in srgb, var(--cores) 55%, var(--border));">
        <div class="flex items-center justify-between gap-2">
          <span class="side-head text-cores">NEURAL SURGERY</span>
          <span class="arcade-badge arcade-badge--cores tabular-nums">${r.crossBoardJob.daysLeft}d LEFT</span>
        </div>
        <p class="text-[var(--muted-foreground)] leading-relaxed">
          Recovering on the Safehouse Bench (${CLASS_BOARDS[r.crossBoardJob.targetBoard].name}). Training resumes once complete.
        </p>
      </section>` : `
      <section class="arcade-card p-3.5 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="side-head">TRAINING</span>
            ${trainBonusPct > 0 ? `<span class="arcade-badge arcade-badge--success tabular-nums">+${trainBonusPct}% BONUS</span>` : ""}
            ${hasFreeToday ? `<span class="arcade-badge arcade-badge--warning">★ FREE DAILY</span>` : ""}
          </div>
          <span class="font-mono font-bold tabular-nums" style="color:${enCol}">ENERGY ${Math.round(r.energy)} / ${r.maxEnergy}</span>
        </div>
        <div class="arcade-meter">
          <div class="arcade-meter-fill" style="width:${enPct}%;--meter-color:${enCol};"></div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
          ${allDrills.map(d => {
            const hasEn = r.energy >= d.energyCost;
            const hasNy = game.nuyen >= d.nuyenCost;
            const ok = !isPreview && (hasFreeToday || (hasEn && hasNy));
            const gains = previewDrillGains(d, drillMult);
            const costHtml = hasFreeToday
              ? `<span class="arcade-badge arcade-badge--warning shrink-0">★ FREE</span>`
              : `<span class="drill-cost tabular-nums ${ok || isPreview ? "" : "is-short"}">${d.energyCost} EN · ¥${d.nuyenCost}</span>`;
            return `<button type="button" data-drill="${d.id}" ${ok ? "" : "disabled"} class="drill-btn" style="--drill-color:${d.color}">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="drill-title">${d.name}</span>
                  ${d.sourceLabel ? `<span class="arcade-badge text-[0.6rem]">${d.sourceLabel}</span>` : ""}
                </div>
                <div class="flex flex-wrap items-center gap-1 mt-1">
                  ${gains.map(g => `<span class="drill-gain-pill tabular-nums">${g}</span>`).join("")}
                </div>
              </div>
              ${costHtml}
            </button>`;
          }).join("")}
        </div>
      </section>`}
  `;

  wireRunnerStatInspectors(el, r, bm);

  if (isPreview) return;

  el.querySelectorAll("[data-drill]").forEach(btn => btn.addEventListener("click", () => {
    const d = allDrills.find(x => x.id === btn.dataset.drill);
    if (!r || !d || r.crossBoardJob) return;
    const free = isGymHome && r.freeTrainUsedDay < game.day;
    if (free) r.freeTrainUsedDay = game.day;
    else { if (r.energy < d.energyCost || game.nuyen < d.nuyenCost) return; r.energy -= d.energyCost; game.nuyen -= d.nuyenCost; }
    const gained = d.apply(r, drillMult);
    showToast(`${r.name.toUpperCase()} · ${gained}`, d.color);
    refreshAllUi();
  }));
}

