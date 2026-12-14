// js/ui/node-inspector.js - UI renderers: License Board runner bar, tile inspector, quadrant meters & surgery
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

function renderNodeInspector() {
  if (game.mode !== "management" || game.mtab !== "boards") return;
  const cur = boardRunner(); if (!cur) return;
  if (!cur.unlockedBoards.has(cur.viewingBoard)) cur.viewingBoard = cur.primaryBoard;
  const boardDef = CLASS_BOARDS[cur.viewingBoard];
  const curTiles = BOARD_TILES[cur.viewingBoard];

  // Live Ready-Now counter on Filter Bar
  const readyCount = curTiles.filter(t => !cur.unlockedNodes.has(t.id) && canUnlockTileFor(cur, t).ok).length;
  const readyBadge = document.getElementById("board-ready-count");
  if (readyBadge) readyBadge.textContent = readyCount > 0 ? `(${readyCount})` : "";

  // 1. Runner Selector Bar (Individual Personal Shards & Cores!)
  const barEl = document.getElementById("board-runner-bar");
  barEl.innerHTML = game.roster.map(r => {
    const sel = r.id === cur.id, bd = CLASS_BOARDS[r.primaryBoard];
    return `<button type="button" data-boardrunner="${r.id}" class="board-runner-pill ${sel ? "is-active" : ""}" style="--runner-accent:${r.accent}">
      <span class="w-2.5 h-2.5 rounded-full inline-block shrink-0" style="background:${r.accent}"></span>
      <span>${r.name}</span>
      <span class="font-mono text-shards tabular-nums">${r.shards}S</span>
      ${r.cores > 0 ? `<span class="font-mono text-cores tabular-nums">${r.cores}C</span>` : ""}
      ${r.crossBoardJob
        ? `<span class="font-mono text-cores">SURG ${r.crossBoardJob.daysLeft}d</span>`
        : `<span class="font-mono text-[0.68rem]" style="color:color-mix(in srgb, ${bd.color} var(--accent-mix), var(--foreground))">${bd.short}</span>`}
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
    return `<button type="button" data-viewboard="${bid}" class="arcade-btn arcade-btn-sm ${act ? "arcade-btn-primary" : ""}" style="${!act ? `color:color-mix(in srgb, ${b.color} var(--accent-mix), var(--foreground))` : ""}">${b.short}</button>`;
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
  const totalUnlocked = curTiles.filter(t => cur.unlockedNodes.has(t.id)).length;
  const elBanner = cur.viewingBoard === "arcane"
    ? (cur.committedElement
        ? `<div class="p-2 rounded-lg bg-[var(--background)] border text-xs leading-snug" style="border-color:color-mix(in srgb, ${ELEMENTS[cur.committedElement].color} 55%, var(--border));">
            <span class="font-display font-bold tracking-wider" style="color:color-mix(in srgb, ${ELEMENTS[cur.committedElement].color} var(--accent-mix), var(--foreground))">❖ ${ELEMENTS[cur.committedElement].name.toUpperCase()} COMMITTED:</span>
            <span class="text-[var(--muted-foreground)]"> ${ELEMENTS[cur.committedElement].desc}</span>
          </div>`
        : `<div class="p-2 rounded-lg bg-[var(--background)] border border-[var(--warning)] flex items-center justify-between gap-2 text-xs">
            <div class="leading-snug"><strong class="font-display tracking-wider text-warning">⚠ UNCOMMITTED (-32% Utility):</strong> <span class="text-[var(--muted-foreground)]">Commit 1 Element on this board!</span></div>
            <button id="btn-spotlight-elements" type="button" class="arcade-btn arcade-btn-sm arcade-btn-warning shrink-0">Find</button>
          </div>`)
    : "";

  sumEl.innerHTML = `
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-3 h-3 rounded-full shrink-0" style="background:${cur.accent}"></span>
        <span class="font-display text-sm font-bold tracking-wide truncate">${cur.name.toUpperCase()} — ${boardDef.short}</span>
      </div>
      <div class="flex items-center gap-1.5 shrink-0 tabular-nums">
        <span class="arcade-badge arcade-badge--shards">${cur.shards}S</span>
        <span class="arcade-badge arcade-badge--cores">${cur.cores}C</span>
        <span class="arcade-badge">${totalUnlocked}/64</span>
      </div>
    </div>
    <div class="text-xs text-[var(--muted-foreground)] leading-snug">${boardDef.pillars}</div>
    ${elBanner}
    ${cur.degradedSlots.size ? `<div class="arcade-badge arcade-badge--error">⚠ Degraded Slot(s): ${[...cur.degradedSlots].map(s => s.toUpperCase()).join(", ")}</div>` : ""}
  `;
  const spotElBtn = document.getElementById("btn-spotlight-elements");
  if (spotElBtn) spotElBtn.addEventListener("click", () => setBoardFilter("element"));

  // 4. Selected License Tile Inspector (Hero Card)
  let tile = TILE_BY_ID[game.selectedNodeId];
  if (!tile || tile.boardId !== cur.viewingBoard) tile = curTiles.find(t => !cur.unlockedNodes.has(t.id) && isTileAdjacentToRunner(cur, t)) || curTiles[0];
  game.selectedNodeId = tile.id;
  const unlocked = cur.unlockedNodes.has(tile.id), chk = canUnlockTileFor(cur, tile);
  const quad = boardDef.quadrants[tile.qIdx];
  const tileCol = tileAccentColor(tile, boardDef);
  const badges = {
    license: [tile.highTier ? "HIGHER-TIER LICENSE" : "EQUIPMENT LICENSE", "arcade-badge--nuyen"],
    stat: ["AUGMENT LICENSE", "arcade-badge--shards"],
    skill: ["PILLAR SKILL", ""],
    element: ["ELEMENT COMMITMENT", "arcade-badge--cores"],
  };
  const [bLbl, bCls] = badges[tile.type] || ["LICENSE", ""];
  const hasShards = cur.shards >= tile.costShards;
  const hasCores = cur.cores >= tile.costCores;

  const el = document.getElementById("node-inspector");
  el.innerHTML = `
    <article class="inspector-card space-y-3" style="--tile-color:${tileCol}">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <span class="arcade-badge ${bCls}" ${!bCls ? `style="color:var(--skill);border-color:color-mix(in srgb, var(--skill) 48%, var(--border));"` : ""}>${bLbl}</span>
        <span class="arcade-badge tabular-nums" style="border-color:color-mix(in srgb, ${quad.color} 45%, var(--border));">
          <span class="w-2 h-2 rounded-full shrink-0" style="background:${quad.color}"></span>
          <span>${quad.name} (${tile.c + 1},${tile.r + 1})</span>
        </span>
      </div>

      <div class="space-y-1">
        <h2 class="font-display text-lg font-bold tracking-wide leading-tight">${tile.name}</h2>
        <p class="text-sm text-[var(--muted-foreground)] leading-relaxed">${tile.desc}</p>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 pt-1">
        ${tile.costShards > 0
          ? `<span class="req-pill ${unlocked || hasShards ? "req-pill--met" : "req-pill--miss"}">${unlocked ? "✓" : hasShards ? "✓" : "✗"} ${tile.costShards} Shards</span>`
          : `<span class="req-pill req-pill--met">✓ Free Entry</span>`}
        ${tile.costCores > 0
          ? `<span class="req-pill ${unlocked || hasCores ? "req-pill--met" : "req-pill--miss"}">${unlocked ? "✓" : hasCores ? "✓" : "✗"} ${tile.costCores} Core${tile.costCores > 1 ? "s" : ""}</span>`
          : ""}
        ${!unlocked && isTileAdjacentToRunner(cur, tile)
          ? `<span class="arcade-badge arcade-badge--success">ADJACENT</span>`
          : !unlocked ? `<span class="arcade-badge">NOT ADJACENT</span>` : ""}
      </div>

      ${unlocked
        ? `<div class="py-2 rounded-lg text-center font-display text-xs font-bold tracking-wider arcade-badge--success border">✓ LICENSED ON ${cur.name.toUpperCase()}</div>`
        : chk.ok
          ? `<button id="btn-unlock-node" type="button" class="arcade-btn arcade-btn-primary w-full py-2">${chk.label}</button>`
          : `<div class="p-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-center text-xs font-mono text-[var(--muted-foreground)]">${chk.reason}</div>`}
    </article>
  `;
  const btn = document.getElementById("btn-unlock-node");
  if (btn) btn.addEventListener("click", () => unlockTileForRunner(cur, tile.id));

  // 5. Quadrant Progress Breakdown (Clickable to focus quadrant!)
  const qList = document.getElementById("board-status-list");
  qList.innerHTML = boardDef.quadrants.map((q, qi) => {
    const qTiles = curTiles.filter(t => t.qIdx === qi);
    const cnt = qTiles.filter(t => cur.unlockedNodes.has(t.id)).length;
    const pct = Math.round((cnt / Math.max(1, qTiles.length)) * 100);
    return `<button type="button" data-focusquad="${qi}" class="quad-row space-y-1.5" style="--quad-color:${q.color}" title="Click to focus ${q.name} quadrant">
      <div class="flex items-center justify-between gap-2 text-xs">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${q.color}"></span>
          <span class="font-display font-bold tracking-wide truncate">${q.name}</span>
          <span class="font-mono text-[0.68rem] text-[var(--muted-foreground)] truncate">(${q.sub})</span>
        </div>
        <span class="font-mono font-bold tabular-nums shrink-0">${cnt}/${qTiles.length}</span>
      </div>
      <div class="arcade-meter" style="height:6px;">
        <div class="arcade-meter-fill" style="width:${pct}%;--meter-color:${q.color};"></div>
      </div>
    </button>`;
  }).join("");
  qList.querySelectorAll("[data-focusquad]").forEach(b => {
    b.addEventListener("click", () => focusBoardQuadrant(Number(b.dataset.focusquad)));
  });

  // 6. Cross-Board Neural Surgery Panel (Costly: Mod Slot + Resources + 6 Days + Random Slot Degradation!)
  const cbEl = document.getElementById("cross-board-panel");
  const lockedBoards = Object.values(CLASS_BOARDS).filter(b => !cur.unlockedBoards.has(b.id));
  if (cur.crossBoardJob) {
    const tb = CLASS_BOARDS[cur.crossBoardJob.targetBoard];
    cbEl.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="font-display text-xs font-bold tracking-wider text-cores">CROSS-BOARD SURGERY IN PROGRESS</span>
        <span class="arcade-badge arcade-badge--cores tabular-nums">${cur.crossBoardJob.daysLeft} / 6 DAYS</span>
      </div>
      <div class="text-xs leading-relaxed">
        Target: <strong style="color:color-mix(in srgb, ${tb.color} var(--accent-mix), var(--foreground))">${tb.name}</strong>
      </div>
      <p class="text-xs text-[var(--muted-foreground)] leading-relaxed">
        Permanent side-effect applied: <strong>${cur.crossBoardJob.degradedSlot.toUpperCase()}</strong> slot now degrades during Gigs. Complete Fixer Gigs to advance Days.
      </p>
    `;
  } else if (lockedBoards.length) {
    const freeSlots = runnerFreeModSlots(cur);
    const hasSlot = freeSlots > 0;
    const hasNy = game.nuyen >= CROSS_BOARD_COST.nuyen;
    const hasSh = cur.shards >= CROSS_BOARD_COST.shards;
    const hasCo = cur.cores >= CROSS_BOARD_COST.cores;
    cbEl.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="font-display text-xs font-bold tracking-wider text-cores">CROSS-BOARD NEURAL SURGERY</span>
        <span class="arcade-badge ${hasSlot ? "arcade-badge--success" : "arcade-badge--error"} tabular-nums">MOD SLOTS ${freeSlots}/${runnerMaxModSlots(cur)}</span>
      </div>
      <p class="text-xs text-[var(--muted-foreground)] leading-snug">
        Splice a second Class Board onto <strong>${cur.name}</strong>. Benches Runner for <strong>${CROSS_BOARD_COST.days} Days</strong> &amp; permanently degrades 1 random gear slot.
      </p>
      <div class="flex flex-wrap gap-1.5">
        <span class="req-pill ${hasSlot ? "req-pill--met" : "req-pill--miss"}">${hasSlot ? "✓" : "✗"} 1 Mod Slot</span>
        <span class="req-pill ${hasNy ? "req-pill--met" : "req-pill--miss"}">${hasNy ? "✓" : "✗"} ¥${CROSS_BOARD_COST.nuyen}</span>
        <span class="req-pill ${hasSh ? "req-pill--met" : "req-pill--miss"}">${hasSh ? "✓" : "✗"} ${CROSS_BOARD_COST.shards}S</span>
        <span class="req-pill ${hasCo ? "req-pill--met" : "req-pill--miss"}">${hasCo ? "✓" : "✗"} ${CROSS_BOARD_COST.cores}C</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
        ${lockedBoards.map(b => {
          const c = canStartCrossBoard(cur, b.id);
          return `<button type="button" data-crossboard="${b.id}" ${c.ok ? "" : "disabled"} title="${c.reason}" class="arcade-btn arcade-btn-sm ${c.ok ? "arcade-btn-primary" : ""}">
            Cross → ${b.short}
          </button>`;
        }).join("")}
      </div>`;
    cbEl.querySelectorAll("[data-crossboard]").forEach(b => b.addEventListener("click", () => startCrossBoardSurgery(cur, b.dataset.crossboard)));
  } else {
    cbEl.innerHTML = `<div class="font-display text-xs font-bold tracking-wider text-success">★ ${cur.name.toUpperCase()} HAS ACCESS TO ALL 3 CLASS LICENSE BOARDS!</div>`;
  }
}
