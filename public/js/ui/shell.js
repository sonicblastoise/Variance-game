// js/ui/shell.js - UI renderers: home-base modal, mode sync, header, hub side tabs
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// =========================================================================
// 18. UI RENDERERS
// =========================================================================
function renderHomeBaseModal() {
  const el = document.getElementById("homebase-cards");
  el.innerHTML = HOME_BASES.map(hb => `
    <div class="p-3.5 rounded-lg bg-[var(--content)] border flex flex-col justify-between gap-3" style="border-color:${hb.color}88">
      <div class="space-y-2">
        <div class="font-mono text-sm font-bold" style="color:${hb.color}">${hb.name}</div>
        <div class="text-xs font-mono text-[var(--foreground)]">${hb.tagline}</div>
        <p class="text-xs text-[var(--muted-foreground)] leading-relaxed">${hb.desc}</p>
        <ul class="space-y-1 text-xs font-mono pt-1">
          ${hb.perks.map(p => `<li style="color:${hb.color}">• <span class="text-[var(--foreground)]">${p}</span></li>`).join("")}
        </ul>
      </div>
      <button data-pickbase="${hb.id}" class="w-full px-3 py-2 rounded text-xs font-mono font-bold cursor-pointer hover:opacity-90" style="background:${hb.color};color:#070b15;">
        ESTABLISH BASE
      </button>
    </div>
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
    document.getElementById("homebase-modal").classList.add("hidden");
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
  mp.textContent = inCombat ? "ACTIVE GIG" : "SPRAWL HUB";
  mp.style.color = inCombat ? "#ff4466" : "#1cf2ff";
  mp.style.borderColor = inCombat ? "#ff4466" : "#1cf2ff";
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
  if (game.evolvedMegacorps.size > 0) { mcPill.textContent = `${game.evolvedMegacorps.size} MEGACORP${game.evolvedMegacorps.size > 1 ? "S" : ""}`; mcPill.classList.remove("hidden"); }
  else mcPill.classList.add("hidden");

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

  document.getElementById("hub-fixer-rep-bar").innerHTML = `<span class="text-[var(--muted-foreground)] font-bold">FIXER REP:</span>` + FIXER_LIST.map(fx =>
    `<span class="px-2 py-0.5 rounded bg-[var(--background)] border border-[var(--border)] tabular-nums" style="color:${fx.color};">${fx.short}: <strong>${game.fixerRep[fx.id] || 0}</strong></span>`
  ).join("");
}

function setHubSideTab(sub) {
  game.hubSideTab = sub;
  document.getElementById("hub-side-build").classList.toggle("hidden", sub !== "build");
  document.getElementById("hub-side-recruits").classList.toggle("hidden", sub !== "recruits");
  document.getElementById("hub-side-ledger").classList.toggle("hidden", sub !== "ledger");
  document.querySelectorAll(".hubside-btn").forEach(btn => {
    const act = btn.dataset.hubside === sub;
    btn.className = `hubside-btn flex-1 px-2 py-1.5 text-xs font-mono font-bold rounded border cursor-pointer ${act ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]" : "bg-[var(--content)] border-[var(--border)] text-[var(--foreground)]"}`;
  });
  renderHubSidebar();
}
