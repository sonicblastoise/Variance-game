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

function renderHomeBaseModal() {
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
          <span class="arcade-badge arcade-badge--shards">${hb.startShards}S Vesper</span>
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
    game.homeBase = hb; game.started = true;
    game.nuyen = hb.startNuyen;
    starterVesper.shards = hb.startShards;
    game.hubGrid[2][3] = { type: hb.facilityType, level: 1, visits: 0, megacorp: null, isHomeBase: true };
    if (hb.facilityType === "tavern") rollTavernNeophytes();
    if (hb.id === "base_ripperdoc") starterVesper.equip.weapon.mod = ITEM_MODS[0];
    syncHubVisitors();
    closeModalDialog("homebase-modal");
    document.getElementById("hub-base-label").textContent = `Home Base: ${hb.name}`;
    showToast(`HOME BASE ESTABLISHED: ${hb.name.toUpperCase()}`, hb.color);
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
  const mp = document.getElementById("hdr-mode-pill");
  mp.dataset.mode = inCombat ? "combat" : "management";
  const mt = document.getElementById("hdr-mode-text");
  if (mt) mt.textContent = inCombat ? "ACTIVE GIG" : "SPRAWL HUB";
  else mp.textContent = inCombat ? "ACTIVE GIG" : "SPRAWL HUB";
}

function refreshHeader() {
  const bm = computeTotalMods(), hub = bm._hub, curB = boardRunner();
  document.getElementById("hdr-day").textContent = `DAY ${game.day}`;
  document.getElementById("hdr-rank").textContent = `★${game.starRank} SPRAWL`;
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
  document.getElementById("side-recruit-count").textContent = totalRecruits > 0 ? `(${totalRecruits})` : "";
  document.getElementById("inv-badge").textContent = game.inventory.length;
  document.getElementById("nav-squad-count").textContent = `ACTIVE ${game.activeIds.length}/5`;
  document.getElementById("nav-cred-count").textContent = `CRED ${hub.cred}`;

  const nextT = STAR_THRESHOLDS[game.starRank] || STAR_THRESHOLDS[STAR_THRESHOLDS.length - 1];
  const prevT = STAR_THRESHOLDS[game.starRank - 1] || 0;
  const pct = game.starRank >= 5 ? 100 : Math.min(100, Math.max(0, Math.round(((hub.cred - prevT) / (nextT - prevT)) * 100)));
  document.getElementById("hub-star-label").textContent = `★${game.starRank} DISTRICT`;
  document.getElementById("hub-cred-bar").style.width = `${pct}%`;
  document.getElementById("hub-cred-text").textContent = game.starRank >= 5 ? `${hub.cred} Cred (MAX)` : `${hub.cred} / ${nextT} Cred`;

  document.getElementById("hub-fixer-rep-bar").innerHTML = `<span class="font-display text-[0.7rem] tracking-wider text-[var(--muted-foreground)] font-bold">FIXER REP:</span>` + FIXER_LIST.map(fx =>
    `<span class="arcade-badge tabular-nums" style="border-color:color-mix(in srgb, ${fx.color} 45%, var(--border));"><span class="w-2 h-2 rounded-full shrink-0" style="background:${fx.color};"></span>${fx.short} <strong>${game.fixerRep[fx.id] || 0}</strong></span>`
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
