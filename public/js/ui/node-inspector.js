// js/ui/node-inspector.js - UI renderers: license-board node inspector
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

function renderNodeInspector() {
  if (game.mode !== "management" || game.mtab !== "boards") return;
  const cur = boardRunner(); if (!cur) return;
  if (!cur.unlockedBoards.has(cur.viewingBoard)) cur.viewingBoard = cur.primaryBoard;
  const boardDef = CLASS_BOARDS[cur.viewingBoard];
  const curTiles = BOARD_TILES[cur.viewingBoard];

  // 1. Runner Selector Bar (each Runner has their own Personal Shards & Cores!)
  const barEl = document.getElementById("board-runner-bar");
  barEl.innerHTML = game.roster.map(r => {
    const sel = r.id === cur.id, bd = CLASS_BOARDS[r.primaryBoard];
    return `<button data-boardrunner="${r.id}" class="px-2.5 py-1 rounded text-xs font-mono font-bold border cursor-pointer flex items-center gap-1.5 ${sel ? "bg-[var(--content)] text-[var(--foreground)]" : "bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)] hover:border-[var(--primary)]"}" style="${sel ? `border-color:${r.accent};box-shadow:0 0 0 1px ${r.accent}66;` : ""}">
      <span class="w-2.5 h-2.5 rounded-full inline-block shrink-0" style="background:${r.accent}"></span>
      <span>${r.name}</span>
      <span style="color:#1cf2ff;">${r.shards}S</span>
      ${r.cores > 0 ? `<span style="color:#ff5cc5;">${r.cores}C</span>` : ""}
      ${r.crossBoardJob ? `<span style="color:#ff80d0;">🏥${r.crossBoardJob.daysLeft}d</span>` : `<span style="color:${bd.color};opacity:0.85;">${bd.short}</span>`}
    </button>`;
  }).join("");
  barEl.querySelectorAll("[data-boardrunner]").forEach(btn => btn.addEventListener("click", () => {
    game.boardRunnerId = btn.dataset.boardrunner;
    const nextR = boardRunner();
    nextR.viewingBoard = nextR.primaryBoard;
    const t0 = BOARD_TILES[nextR.viewingBoard].find(t => !nextR.unlockedNodes.has(t.id) && isTileAdjacentToRunner(nextR, t)) || TILE_BY_ID[nextR.startNodeId];
    game.selectedNodeId = t0 ? t0.id : BOARD_TILES[nextR.viewingBoard][0].id;
    fitClassBoard();
    refreshAllUi();
  }));

  // 2. Unlocked Board Switcher (if this Runner completed Cross-Board Surgery!)
  const swEl = document.getElementById("board-switch-bar");
  swEl.innerHTML = [...cur.unlockedBoards].map(bid => {
    const b = CLASS_BOARDS[bid], act = cur.viewingBoard === bid;
    return `<button data-viewboard="${bid}" class="px-2 py-1 rounded text-xs font-mono font-bold border cursor-pointer" style="border-color:${act ? b.color : "var(--border)"};color:${act ? b.color : "var(--muted-foreground)"};background:${act ? b.color + "18" : "var(--background)"};">${b.short}</button>`;
  }).join("");
  swEl.querySelectorAll("[data-viewboard]").forEach(btn => btn.addEventListener("click", () => {
    cur.viewingBoard = btn.dataset.viewboard;
    const t0 = BOARD_TILES[cur.viewingBoard].find(t => !cur.unlockedNodes.has(t.id) && isTileAdjacentToRunner(cur, t)) || BOARD_TILES[cur.viewingBoard][0];
    game.selectedNodeId = t0.id;
    fitClassBoard();
    refreshAllUi();
  }));

  // 3. Runner Board Profile Summary
  const sumEl = document.getElementById("board-runner-summary");
  const elBanner = cur.viewingBoard === "arcane"
    ? (cur.committedElement
        ? `<div class="p-1.5 rounded bg-[var(--background)] border text-xs font-mono" style="border-color:${ELEMENTS[cur.committedElement].color};color:${ELEMENTS[cur.committedElement].color};">❖ Committed Element: <strong>${ELEMENTS[cur.committedElement].name.toUpperCase()}</strong> — ${ELEMENTS[cur.committedElement].desc}</div>`
        : `<div class="p-1.5 rounded bg-[var(--background)] border border-[var(--warning)] text-xs font-mono text-[var(--warning)]">⚠ UNCOMMITTED ELEMENT (-32% Arcane Utility): Unlock ONE of Volt, Pyro, Cryo, or Void on this board!</div>`)
    : "";
  sumEl.innerHTML = `
    <div class="flex items-center justify-between gap-2">
      <span class="font-mono text-sm font-bold" style="color:${cur.accent}">${cur.name.toUpperCase()} — ${boardDef.short}</span>
      <span class="font-mono text-xs font-bold tabular-nums" style="color:#1cf2ff;">${cur.shards} Shards • <span style="color:#ff5cc5;">${cur.cores} Cores</span></span>
    </div>
    <div class="text-xs font-mono text-[var(--muted-foreground)]">${boardDef.pillars}</div>
    ${elBanner}
    ${cur.degradedSlots.size ? `<div class="text-xs font-mono" style="color:#ff5566;">⚠ Degraded Slot(s): ${[...cur.degradedSlots].map(s => s.toUpperCase()).join(", ")}</div>` : ""}
  `;

  // 4. Selected License Tile Inspector
  let tile = TILE_BY_ID[game.selectedNodeId];
  if (!tile || tile.boardId !== cur.viewingBoard) tile = curTiles.find(t => !cur.unlockedNodes.has(t.id) && isTileAdjacentToRunner(cur, t)) || curTiles[0];
  game.selectedNodeId = tile.id;
  const unlocked = cur.unlockedNodes.has(tile.id), chk = canUnlockTileFor(cur, tile);
  const quad = boardDef.quadrants[tile.qIdx];
  const badges = {
    license: [tile.highTier ? "HIGHER-TIER LICENSE" : "EQUIPMENT LICENSE", "#ffbe2e"],
    stat: ["AUGMENT LICENSE", quad.color],
    skill: ["PILLAR SKILL", "#b46eff"],
    element: ["SINGLE-ELEMENT COMMITMENT", ELEMENTS[tile.element]?.color || "#ff2da8"],
  };
  const [bLbl, bCol] = badges[tile.type] || ["LICENSE", quad.color];

  const el = document.getElementById("node-inspector");
  el.innerHTML = `
    <div class="flex items-center justify-between gap-1">
      <span class="px-2 py-0.5 rounded text-xs font-mono font-bold" style="background:${bCol}22;color:${bCol};border:1px solid ${bCol}66">${bLbl}</span>
      <span class="text-xs font-mono" style="color:${quad.color}">${quad.name} (${tile.c + 1},${tile.r + 1})</span>
    </div>
    <div class="font-mono text-sm font-bold">${tile.name}</div>
    <p class="text-xs leading-relaxed">${tile.desc}</p>
    <div class="text-xs font-mono text-[var(--muted-foreground)]">Cost (Individual): ${tile.costShards > 0 ? `<span style="color:#1cf2ff">${tile.costShards} Shards</span>` : "Free"}${tile.costCores > 0 ? ` + <span style="color:#ff5cc5">${tile.costCores} Core</span>` : ""}</div>
    ${unlocked
      ? `<div class="px-3 py-1.5 rounded text-center text-xs font-mono font-bold border border-[var(--success)] text-[var(--success)]">LICENSED ON ${cur.name.toUpperCase()} ✓</div>`
      : chk.ok
        ? `<button id="btn-unlock-node" class="w-full px-3 py-2 rounded text-xs font-mono font-bold bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 cursor-pointer">${chk.label}</button>`
        : `<div class="px-3 py-1.5 rounded text-center text-xs font-mono border border-[var(--border)] text-[var(--muted-foreground)]">${chk.reason}</div>`}
  `;
  const btn = document.getElementById("btn-unlock-node");
  if (btn) btn.addEventListener("click", () => unlockTileForRunner(cur, tile.id));

  // 5. Cross-Board Neural Surgery Panel (Costly: Mod Slot + Resources + 6 Days + Random Slot Degradation!)
  const cbEl = document.getElementById("cross-board-panel");
  const lockedBoards = Object.values(CLASS_BOARDS).filter(b => !cur.unlockedBoards.has(b.id));
  if (cur.crossBoardJob) {
    const tb = CLASS_BOARDS[cur.crossBoardJob.targetBoard];
    cbEl.innerHTML = `
      <div class="font-mono text-xs font-bold" style="color:#ff5cc5;">🏥 CROSS-BOARD SURGERY IN PROGRESS</div>
      <div class="text-xs font-mono">Target: <strong style="color:${tb.color}">${tb.name}</strong> • <strong>${cur.crossBoardJob.daysLeft} / 6 Days</strong> remaining</div>
      <div class="text-xs text-[var(--muted-foreground)]">Side-effect applied: <strong>${cur.crossBoardJob.degradedSlot.toUpperCase()}</strong> slot now degrades during Gigs. Complete Gigs to advance Days!</div>
    `;
  } else if (lockedBoards.length) {
    const freeSlots = runnerFreeModSlots(cur);
    cbEl.innerHTML = `
      <div class="flex items-center justify-between gap-1">
        <span class="font-mono text-xs font-bold" style="color:#ff5cc5;">CROSS-BOARD NEURAL SURGERY</span>
        <span class="text-xs font-mono" style="color:${freeSlots > 0 ? "#24ff8a" : "#ff5566"}">Mod Slots: ${freeSlots}/${runnerMaxModSlots(cur)}</span>
      </div>
      <div class="text-xs text-[var(--muted-foreground)] leading-relaxed">
        Unlock another Class Board for <strong>${cur.name}</strong>. Costs: <strong>1 Mod Slot</strong>, <strong>¥${CROSS_BOARD_COST.nuyen}</strong>, <strong>${CROSS_BOARD_COST.shards} Personal Shards</strong>, <strong>${CROSS_BOARD_COST.cores} Personal Cores</strong>, <strong>${CROSS_BOARD_COST.days} Days recovery</strong>, and adds <strong>random Equipment Slot Degradation</strong>!
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
        ${lockedBoards.map(b => {
          const c = canStartCrossBoard(cur, b.id);
          return `<button data-crossboard="${b.id}" ${c.ok ? "" : "disabled"} title="${c.reason}" class="px-2.5 py-1.5 rounded text-xs font-mono font-bold border ${c.ok ? "cursor-pointer hover:opacity-90" : "opacity-50 cursor-not-allowed bg-[var(--background)] border-[var(--border)] text-[var(--muted-foreground)]"}" style="${c.ok ? `border-color:${b.color};color:${b.color};background:${b.color}15;` : ""}">
            Cross → ${b.short}
          </button>`;
        }).join("")}
      </div>`;
    cbEl.querySelectorAll("[data-crossboard]").forEach(b => b.addEventListener("click", () => startCrossBoardSurgery(cur, b.dataset.crossboard)));
  } else {
    cbEl.innerHTML = `<div class="text-xs font-mono" style="color:#24ff8a;">★ ${cur.name.toUpperCase()} HAS ACCESS TO ALL 3 CLASS LICENSE BOARDS!</div>`;
  }

  // 6. Quadrant Progress Breakdown
  document.getElementById("board-status-list").innerHTML = boardDef.quadrants.map((q, qi) => {
    const qTiles = curTiles.filter(t => t.qIdx === qi);
    const cnt = qTiles.filter(t => cur.unlockedNodes.has(t.id)).length;
    return `<div class="flex justify-between px-2 py-1.5 rounded bg-[var(--background)] border border-[var(--border)]">
      <span style="color:${q.color}">${q.name} (${q.sub})</span>
      <span>${cnt}/${qTiles.length}</span>
    </div>`;
  }).join("");
}
