// js/ui/shell.js - UI renderers: native <dialog> helpers, home-base modal, mode sync, header, hub side tabs
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// =========================================================================
// 18. UI RENDERERS & NATIVE DIALOG HELPERS
// =========================================================================
function openModalDialog(id) {
  const dlg = document.getElementById(id);
  if (!dlg) return;
  if (typeof dlg.showModal === "function") {
    if (!dlg.open) dlg.showModal();
  } else {
    dlg.setAttribute("open", "");
    dlg.classList.remove("hidden");
  }
}

function closeModalDialog(id) {
  const dlg = document.getElementById(id);
  if (!dlg) return;
  if (typeof dlg.close === "function") {
    if (dlg.open) dlg.close();
  } else {
    dlg.removeAttribute("open");
    dlg.classList.add("hidden");
  }
}

// Guard mandatory closedby="none" modals from Esc dismissal + polyfill closedby="any" light-dismiss
function initDialogBehaviors() {
  document.querySelectorAll('dialog[closedby="none"]').forEach(dlg => {
    dlg.addEventListener("cancel", e => e.preventDefault());
  });
  if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e, dlg) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach(dlg => {
      let pressedOutside = false;
      dlg.addEventListener("pointerdown", e => { pressedOutside = outside(e, dlg); });
      dlg.addEventListener("pointerup", e => { if (pressedOutside && outside(e, dlg)) dlg.close(); });
    });
  }
}
initDialogBehaviors();

const HOME_BASE_ICONS = {
  base_tavern: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 11h1a3 3 0 0 1 0 6h-1"/><path d="M5 8h12v9a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V8z"/><path d="M8 3v2m4-2v2m4-2v2"/></svg>`,
  base_ripperdoc: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>`,
  base_gym: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/></svg>`,
  base_noodle: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16a8 8 0 0 1-16 0z"/><path d="M8 19h8"/><path d="M9 4l2 8M15 4l-1 8"/></svg>`,
};

function shortLicenseBonusText(tile) {
  if (!tile || !tile.desc) return "";
  const parts = tile.desc.split(/[.!]\s+/);
  return parts[parts.length - 1].replace(/[.!]$/, "");
}

function renderCharCreateModal() {
  const draft = game.founderDraft;
  const activeCls = FOUNDER_CLASS_BY_ID[draft.classId] || FOUNDER_CLASSES[0];
  draft.classId = activeCls.id;
  if (!activeCls.proficiencies.includes(draft.proficiency)) {
    draft.proficiency = activeCls.proficiencies[0];
  }
  const activeBoard = CLASS_BOARDS[activeCls.board];

  // 1. 12 Quadrant Classes grouped into the 3 License Boards
  const boardGroups = [
    { boardId: "melee",   title: "MELEE BOARD · CLOSE" },
    { boardId: "firearm", title: "FIREARM BOARD · MID" },
    { boardId: "arcane",  title: "DECK / RELIC BOARD · LONG" },
  ];
  const gridEl = document.getElementById("cc-class-grid");
  gridEl.innerHTML = boardGroups.map(g => {
    const bDef = CLASS_BOARDS[g.boardId];
    const classes = FOUNDER_CLASSES.filter(c => c.board === g.boardId);
    return `<div class="cc-board-col" style="--board-color:${bDef.color}">
      <div class="cc-board-head">${g.title}</div>
      <div class="space-y-1.5">
        ${classes.map(c => {
          const sel = c.id === draft.classId;
          const profLabels = c.proficiencies.map(p => EQUIP_SUBTYPES[p].label).join(" / ");
          return `<button type="button" data-cc-class="${c.id}" aria-pressed="${sel}" class="cc-class-btn ${sel ? "is-selected" : ""}" style="--cls-color:${c.accent}">
            <div class="flex items-center justify-between gap-2 w-full">
              <span class="flex items-center gap-1.5 min-w-0">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${c.accent}"></span>
                <span class="font-display text-xs font-bold tracking-wide truncate">${c.name}</span>
              </span>
              <span class="cc-class-profs">${profLabels}</span>
            </div>
            <div class="cc-class-sub">${c.sub}</div>
          </button>`;
        }).join("")}
      </div>
    </div>`;
  }).join("");

  gridEl.querySelectorAll("[data-cc-class]").forEach(btn => btn.addEventListener("click", () => {
    game.founderDraft.classId = btn.dataset.ccClass;
    renderCharCreateModal();
  }));

  document.getElementById("cc-board-hint").textContent = `${activeBoard.name}`;

  // 2. Starting Weapon Proficiency (restricted by selected Class)
  document.getElementById("cc-prof-hint").textContent =
    activeCls.proficiencies.length === 1
      ? `${activeCls.name} requires ${EQUIP_SUBTYPES[activeCls.proficiencies[0]].label}`
      : `Restricted by ${activeCls.name} (${activeCls.proficiencies.length} options)`;

  const profEl = document.getElementById("cc-prof-list");
  profEl.innerHTML = activeCls.proficiencies.map(pid => {
    const sub = EQUIP_SUBTYPES[pid];
    const rc = RANGE_CLASSES[sub.rangeClass];
    const licTile = TILE_BY_ID[sub.licenseId];
    const sel = pid === draft.proficiency;
    return `<button type="button" role="radio" aria-checked="${sel}" data-cc-prof="${pid}" class="cc-prof-btn ${sel ? "is-selected" : ""}" style="--cls-color:${activeCls.accent}">
      <div class="flex items-center justify-between gap-2 w-full">
        <span class="font-display text-sm font-bold tracking-wide">${sub.label}</span>
        <span class="arcade-badge" style="color:${rc.color};border-color:color-mix(in srgb, ${rc.color} 45%, var(--border));">${sub.dmgType.toUpperCase()} · ${rc.short}</span>
      </div>
      <div class="font-mono text-xs text-[var(--foreground)]">${shortLicenseBonusText(licTile)}</div>
      <div class="text-[0.7rem] font-mono text-[var(--muted-foreground)]">Starter ${sub.names[0]}</div>
    </button>`;
  }).join("");

  profEl.querySelectorAll("[data-cc-prof]").forEach(btn => btn.addEventListener("click", () => {
    game.founderDraft.proficiency = btn.dataset.ccProf;
    renderCharCreateModal();
  }));

  // 3. Live Compact Preview Bar
  updateCharCreatePreview();
}

function updateCharCreatePreview() {
  const prevEl = document.getElementById("cc-preview-bar");
  if (!prevEl) return;
  const { runner, cls, prof } = buildFounderRunner(game.founderDraft);
  const st = computeRunnerStats(runner, computeTotalMods());
  const sub = EQUIP_SUBTYPES[prof];
  prevEl.innerHTML = `
    <div class="flex flex-wrap items-center gap-2 min-w-0">
      <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${cls.accent}"></span>
      <span class="font-display text-sm font-bold tracking-wide">${runner.name}</span>
      <span class="arcade-badge" style="color:color-mix(in srgb, ${cls.accent} 78%, var(--foreground));border-color:color-mix(in srgb, ${cls.accent} 48%, var(--border));">${cls.name.toUpperCase()}</span>
      <span class="arcade-badge arcade-badge--nuyen">${sub.label.toUpperCase()}</span>
    </div>
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="stat-chip"><span class="stat-chip-k">HP</span><span class="stat-chip-v">${st.maxHp}</span></span>
      <span class="stat-chip"><span class="stat-chip-k">DMG</span><span class="stat-chip-v">${st.dmg}</span></span>
      <span class="stat-chip"><span class="stat-chip-k">ARM</span><span class="stat-chip-v">${st.armor}</span></span>
      <span class="stat-chip"><span class="stat-chip-k">CRIT</span><span class="stat-chip-v">${Math.round(st.critChance * 100)}%</span></span>
      <span class="stat-chip"><span class="stat-chip-k">SPD</span><span class="stat-chip-v">${st.atkSpd.toFixed(2)}/s</span></span>
      <span class="stat-chip" title="${runner.sigDesc}"><span class="stat-chip-k">SIG</span><span class="stat-chip-v">${runner.signature}</span></span>
    </div>`;
}

function initCharCreateModal() {
  const nameIn = document.getElementById("cc-name-input");
  const rndBtn = document.getElementById("btn-cc-random");
  const form = document.getElementById("charcreate-form");
  const backBtn = document.getElementById("btn-hb-back");

  nameIn.value = game.founderDraft.name || "Vesper";
  nameIn.addEventListener("input", () => {
    game.founderDraft.name = nameIn.value;
    updateCharCreatePreview();
  });

  rndBtn.addEventListener("click", () => {
    const cur = String(nameIn.value || "").trim();
    const pool = FOUNDER_CALLSIGNS.filter(n => n !== cur);
    const pick = pool[Math.floor(Math.random() * pool.length)] || FOUNDER_CALLSIGNS[0];
    nameIn.value = pick;
    game.founderDraft.name = pick;
    updateCharCreatePreview();
  });

  form.addEventListener("submit", e => {
    e.preventDefault();
    const trimmed = String(nameIn.value || "").replace(/[<>]/g, "").trim();
    if (!trimmed) {
      nameIn.focus();
      return;
    }
    game.founderDraft.name = trimmed;
    applyFounderSelection(game.founderDraft);
    renderHomeBaseModal();
    refreshAllUi();
    closeModalDialog("charcreate-modal");
    openModalDialog("homebase-modal");
  });

  backBtn.addEventListener("click", () => {
    closeModalDialog("homebase-modal");
    renderCharCreateModal();
    openModalDialog("charcreate-modal");
  });

  renderCharCreateModal();
}

function renderHomeBaseModal() {
  const founder = founderRunner();
  const fName = founder ? founder.name : "Founder";
  const fClass = founder && founder.classId && FOUNDER_CLASS_BY_ID[founder.classId] ? FOUNDER_CLASS_BY_ID[founder.classId].name : (founder ? founder.role : "Runner");
  const fWep = founder && founder.equip.weapon ? EQUIP_SUBTYPES[founder.equip.weapon.subtype].label : "";
  const fPill = document.getElementById("hb-founder-pill");
  if (fPill && founder) {
    fPill.innerHTML = `<span class="w-2 h-2 rounded-full shrink-0" style="background:${founder.accent}"></span><span>${fName} · ${fClass}${fWep ? ` · ${fWep}` : ""}</span>`;
  }

  const el = document.getElementById("homebase-cards");
  el.innerHTML = HOME_BASES.map((hb, idx) => `
    <article class="homebase-card" style="--hb-color:${hb.color}">
      <div class="space-y-3">
        <div class="flex items-start justify-between gap-2.5">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="homebase-emblem" aria-hidden="true">${HOME_BASE_ICONS[hb.id] || ""}</span>
            <div class="min-w-0">
              <div class="font-display text-base font-bold tracking-wide leading-tight">${hb.name}</div>
              <div class="font-mono text-[0.72rem] font-semibold mt-0.5 leading-snug" style="color:color-mix(in srgb, ${hb.color} 78%, var(--foreground))">${hb.tagline}</div>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1.5 font-mono text-xs tabular-nums">
          <span class="arcade-badge arcade-badge--nuyen">¥${hb.startNuyen}</span>
          <span class="arcade-badge arcade-badge--shards">${hb.startShards}S ${fName}</span>
        </div>

        <p class="text-xs text-[var(--muted-foreground)] leading-relaxed">${hb.desc}</p>

        <ul class="space-y-1.5 text-xs pt-1 border-t border-[var(--border)]">
          ${hb.perks.map(p => `
            <li class="flex items-start gap-1.5 leading-snug">
              <span class="font-mono font-bold shrink-0" style="color:${hb.color}">▸</span>
              <span>${p}</span>
            </li>
          `).join("")}
        </ul>
      </div>

      <button type="button" data-pickbase="${hb.id}" ${idx === 0 ? "autofocus" : ""} class="homebase-cta">
        ESTABLISH BASE
      </button>
    </article>
  `).join("");

  el.querySelectorAll("[data-pickbase]").forEach(btn => btn.addEventListener("click", () => {
    const hb = HOME_BASES.find(x => x.id === btn.dataset.pickbase);
    if (!hb) return;
    const f = founderRunner();
    game.homeBase = hb; game.started = true;
    game.nuyen = hb.startNuyen;
    if (f) {
      f.shards = hb.startShards;
      if (f.equip.weapon) f.equip.weapon.mod = hb.id === "base_ripperdoc" ? ITEM_MODS[0] : null;
    }
    game.hubGrid[2][3] = { type: hb.facilityType, level: 1, visits: 0, megacorp: null, isHomeBase: true };
    if (hb.facilityType === "tavern") rollTavernNeophytes();
    syncHubVisitors();
    closeModalDialog("homebase-modal");
    showToast(`${f ? f.name.toUpperCase() + " · " : ""}${hb.name.toUpperCase()} ESTABLISHED`, hb.color);
    saveGame(true);
    refreshAllUi();
  }));
}

function syncModeDom() {
  const inCombat = game.mode === "combat";
  document.getElementById("mode-management").classList.toggle("hidden", inCombat);
  document.getElementById("mode-combat").classList.toggle("hidden", !inCombat);
  document.getElementById("btn-header-gigs").classList.toggle("hidden", inCombat);
  document.getElementById("hdr-combat-controls").classList.toggle("hidden", !inCombat);
}

function refreshHeader() {
  const bm = computeTotalMods(), hub = bm._hub, curB = boardRunner();
  document.getElementById("cur-nuyen").textContent = game.nuyen;
  if (curB) {
    document.getElementById("cur-runner-dot").style.background = curB.accent;
    document.getElementById("cur-runner-name").textContent = curB.name;
    document.getElementById("cur-shards").textContent = curB.shards;
    document.getElementById("cur-cores").textContent = curB.cores;
    const curTiles = BOARD_TILES[curB.viewingBoard] || [];
    const curUnlocked = curTiles.filter(t => curB.unlockedNodes.has(t.id)).length;
    document.getElementById("nav-nodes-badge").textContent = `${curUnlocked}/64`;
  }

  const mcPill = document.getElementById("hdr-megacorp-pill");
  if (game.evolvedMegacorps.size > 0) {
    mcPill.textContent = `${game.evolvedMegacorps.size} MEGACORP${game.evolvedMegacorps.size > 1 ? "S" : ""}`;
    mcPill.classList.remove("hidden");
  } else {
    mcPill.classList.add("hidden");
  }

  const vetsReady = availableUniqueVeterans().length;
  const totalRecruits = game.tavernPool.length + vetsReady;
  document.getElementById("hub-recruit-ping").classList.toggle("hidden", vetsReady === 0);
  document.getElementById("side-recruit-count").textContent = totalRecruits > 0 ? totalRecruits : "";
  document.getElementById("inv-badge").textContent = game.inventory.length;

  // Day + Star Rank + Cred progress (single header chip, visible on every tab)
  const isMax = game.starRank >= 5;
  const nextT = STAR_THRESHOLDS[game.starRank] || STAR_THRESHOLDS[STAR_THRESHOLDS.length - 1];
  const prevT = STAR_THRESHOLDS[game.starRank - 1] || 0;
  const pct = isMax ? 100 : Math.min(100, Math.max(0, Math.round(((hub.cred - prevT) / (nextT - prevT)) * 100)));
  document.getElementById("hdr-day").textContent = `DAY ${game.day}`;
  document.getElementById("hdr-rank").textContent = `★${game.starRank}`;
  document.getElementById("hdr-cred-bar").style.width = `${pct}%`;
  document.getElementById("hdr-cred-text").textContent = isMax ? `${hub.cred} MAX` : `${hub.cred}/${nextT}`;
  document.getElementById("hdr-progress").title = isMax
    ? `★${game.starRank} Sprawl (max) — ${hub.cred} District Cred`
    : `★${game.starRank} Sprawl — ${hub.cred} / ${nextT} District Cred to ★${game.starRank + 1}`;

  document.getElementById("hub-fixer-rep-bar").innerHTML = `<span class="rep-strip-label">REP</span>` + FIXER_LIST.map(fx =>
    `<span class="rep-chip tabular-nums" style="--fx:${fx.color};" title="${fx.name} reputation — earned from their Gigs">${fx.short} <strong>${game.fixerRep[fx.id] || 0}</strong></span>`
  ).join("");
}

function setHubSideTab(sub) {
  game.hubSideTab = sub;
  document.getElementById("hub-side-build").classList.toggle("hidden", sub !== "build");
  document.getElementById("hub-side-recruits").classList.toggle("hidden", sub !== "recruits");
  document.getElementById("hub-side-ledger").classList.toggle("hidden", sub !== "ledger");
  document.querySelectorAll(".hubside-btn").forEach(btn => {
    const act = btn.dataset.hubside === sub;
    btn.classList.toggle("is-active", act);
    btn.setAttribute("aria-pressed", String(act));
  });
  renderHubSidebar();
}
