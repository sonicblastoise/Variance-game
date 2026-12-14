// js/render/board-canvas.js - 8x8 class license board canvas, filters, hover peek & keyboard shortcuts
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// =========================================================================
// 17. INDIVIDUAL 8x8 CARTESIAN CLASS LICENSE BOARD CANVAS ENGINE
// =========================================================================
const bCanvas = document.getElementById("board-canvas"), bCtx = bCanvas.getContext("2d");
const TILE_W = 128, TILE_H = 68, TILE_GAP = 8, AXIS_GAP = 30;
const TOTAL_BW = LB_SIZE * (TILE_W + TILE_GAP) + AXIS_GAP;
const TOTAL_BH = LB_SIZE * (TILE_H + TILE_GAP) + AXIS_GAP;
const boardCam = {
  x: TOTAL_BW * 0.5, y: TOTAL_BH * 0.5, zoom: 0.78,
  dragging: false, moved: false, sx: 0, sy: 0, ox: 0, oy: 0,
  hoveredId: null, filter: "all", search: "",
};

function tileWorldRect(c, r) {
  const x = c * (TILE_W + TILE_GAP) + (c >= 4 ? AXIS_GAP : 0);
  const y = r * (TILE_H + TILE_GAP) + (r >= 4 ? AXIS_GAP : 0);
  return { x, y, cx: x + TILE_W * 0.5, cy: y + TILE_H * 0.5, w: TILE_W, h: TILE_H };
}

function isTileAdjacentToRunner(r, t) {
  return t.links.some(l => r.unlockedNodes.has(l));
}

function canUnlockTileFor(r, t) {
  if (!r || !t) return { ok: false, reason: "Select a License" };
  if (r.isPreview) return { ok: false, reason: "Recruit to Bench to unlock licenses" };
  if (!r.unlockedBoards.has(t.boardId)) return { ok: false, reason: `Board locked — perform Cross-Board Surgery first` };
  if (r.unlockedNodes.has(t.id)) return { ok: false, reason: `Already Licensed on ${r.name}` };
  if (t.type === "element" && r.committedElement && r.committedElement !== t.element) {
    return { ok: false, reason: `Locked: ${r.name} committed to ${ELEMENTS[r.committedElement].name.toUpperCase()} (Respec to change)` };
  }
  if (!isTileAdjacentToRunner(r, t)) return { ok: false, reason: `Requires an adjacent unlocked License on this board` };
  if (r.shards < t.costShards) return { ok: false, reason: `${r.name} needs ${t.costShards} Personal Shards (has ${r.shards})` };
  if (r.cores < t.costCores) return { ok: false, reason: `${r.name} needs ${t.costCores} Personal Core(s) (has ${r.cores})` };
  return {
    ok: true,
    label: t.type === "element"
      ? `COMMIT TO ${t.element.toUpperCase()} (${t.costShards} Shards)`
      : `UNLOCK FOR ${r.name.toUpperCase()} (${t.costShards}S${t.costCores ? ` + ${t.costCores}C` : ""})`,
  };
}

function unlockTileForRunner(r, tileId) {
  const t = TILE_BY_ID[tileId];
  const chk = canUnlockTileFor(r, t);
  if (!chk.ok) return false;
  r.shards -= t.costShards;
  r.cores -= t.costCores;
  r.unlockedNodes.add(t.id);
  if (t.type === "element") {
    r.committedElement = t.element;
    showToast(`⚡ ${r.name.toUpperCase()} COMMITTED TO ${ELEMENTS[t.element].name.toUpperCase()} ELEMENT! FULL UTILITY ACTIVE!`, ELEMENTS[t.element].color);
  } else if (t.type === "license") {
    showToast(`★ ${r.name.toUpperCase()} LICENSED: ${t.name.toUpperCase()}!`, "var(--nuyen)");
  } else {
    showToast(`${r.name.toUpperCase()} UNLOCKED: ${t.name}`, CLASS_BOARDS[t.boardId].color);
  }
  refreshAllUi();
  return true;
}

function boardHostSize() {
  const host = bCanvas.parentElement || bCanvas;
  return {
    cw: Math.min(4096, Math.max(0, host.clientWidth || bCanvas.clientWidth)),
    ch: Math.min(4096, Math.max(0, host.clientHeight || bCanvas.clientHeight)),
  };
}

function updateBoardZoomLabel() {
  const lbl = document.getElementById("board-zoom-label");
  if (lbl) lbl.textContent = `${Math.round(boardCam.zoom * 100)}%`;
}

function setBoardZoom(nextZoom) {
  boardCam.zoom = Math.max(0.42, Math.min(1.5, nextZoom));
  updateBoardZoomLabel();
}

function fitClassBoard() {
  boardCam.x = TOTAL_BW * 0.5;
  boardCam.y = TOTAL_BH * 0.5;
  const { cw, ch } = boardHostSize();
  const z = Math.min(((cw || 880) - 48) / TOTAL_BW, ((ch || 520) - 86) / TOTAL_BH);
  setBoardZoom(Math.max(0.46, Math.min(1.05, z)));
}

function focusBoardQuadrant(qIdx) {
  const cur = boardRunner(); if (!cur) return;
  const boardDef = CLASS_BOARDS[cur.viewingBoard];
  const q = boardDef && boardDef.quadrants[qIdx];
  if (!q) return;
  const r0 = tileWorldRect(q.c0, q.r0), r1 = tileWorldRect(q.c1, q.r1);
  boardCam.x = (r0.x + r1.x + r1.w) * 0.5;
  boardCam.y = (r0.y + r1.y + r1.h) * 0.5;
  const { cw, ch } = boardHostSize();
  const qw = (r1.x + r1.w) - r0.x + 56, qh = (r1.y + r1.h) - r0.y + 84;
  setBoardZoom(Math.max(0.75, Math.min(1.25, Math.min((cw || 800) / qw, (ch || 480) / qh))));
}

function setBoardFilter(filter) {
  boardCam.filter = filter || "all";
  document.querySelectorAll("[data-boardfilter]").forEach(btn => {
    const act = btn.dataset.boardfilter === boardCam.filter;
    btn.classList.toggle("is-active", act);
    btn.setAttribute("aria-pressed", String(act));
  });
}

function tileMatchesBoardFilter(cur, t, boardDef, chk) {
  const q = (boardCam.search || "").trim().toLowerCase();
  const f = boardCam.filter || "all";
  let passFilter = true;
  if (f === "ready") passFilter = chk.ok && !cur.unlockedNodes.has(t.id);
  else if (f === "license") passFilter = t.type === "license";
  else if (f === "skill") passFilter = t.type === "skill";
  else if (f === "element") passFilter = t.type === "element" || t.costCores > 0;
  if (!passFilter) return false;
  if (!q) return true;
  const quad = boardDef.quadrants[t.qIdx];
  const hay = `${t.name} ${t.desc} ${quad ? quad.name + " " + quad.sub : ""} ${t.element || ""}`.toLowerCase();
  return hay.includes(q);
}

function tileAccentColor(t, boardDef) {
  const qCol = boardDef.quadrants[t.qIdx].color;
  if (t.type === "license") return "#ffbe2e";
  if (t.type === "element") return ELEMENTS[t.element]?.color || "#ff4fa3";
  if (t.costCores > 0) return "#ff4fa3";
  if (t.type === "skill") return "#ff7847";
  return qCol;
}

function worldToBoardScreen(wx, wy) {
  const { cw, ch } = boardHostSize();
  return { x: cw * 0.5 + (wx - boardCam.x) * boardCam.zoom, y: ch * 0.5 + (wy - boardCam.y) * boardCam.zoom };
}
function boardScreenToWorld(sx, sy) {
  const { cw, ch } = boardHostSize();
  return { x: (sx - cw * 0.5) / boardCam.zoom + boardCam.x, y: (sy - ch * 0.5) / boardCam.zoom + boardCam.y };
}
function pickBoardTile(sx, sy) {
  const cur = boardRunner(); if (!cur) return null;
  const tiles = BOARD_TILES[cur.viewingBoard] || [];
  const w = boardScreenToWorld(sx, sy);
  return tiles.find(t => {
    const tr = tileWorldRect(t.c, t.r);
    return w.x >= tr.x && w.x <= tr.x + tr.w && w.y >= tr.y && w.y <= tr.y + tr.h;
  }) || null;
}

function wrapBoardLines(ctx, text, maxW) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width <= maxW || !cur) {
      cur = test;
    } else {
      lines.push(cur);
      cur = w;
      if (lines.length === 1) break;
    }
  }
  if (cur && lines.length < 2) lines.push(cur);
  // If more words remained after 2 lines, append rest to line 2 and fit with ellipsis
  const usedCount = lines.join(" ").split(/\s+/).length;
  if (usedCount < words.length && lines.length === 2) {
    lines[1] = `${lines[1]} ${words.slice(usedCount).join(" ")}`;
  }
  for (let i = 0; i < lines.length; i++) {
    let s = lines[i];
    if (ctx.measureText(s).width > maxW) {
      while (s.length > 2 && ctx.measureText(s + "…").width > maxW) s = s.slice(0, -1);
      lines[i] = s.trimEnd() + "…";
    }
  }
  return lines;
}

function updateBoardHoverPeek(hit) {
  const peek = document.getElementById("board-hover-peek");
  if (!peek) return;
  const cur = boardRunner();
  if (!hit || !cur || hit.id === game.selectedNodeId) {
    peek.classList.add("hidden");
    return;
  }
  const boardDef = CLASS_BOARDS[cur.viewingBoard];
  const col = tileAccentColor(hit, boardDef);
  const unlocked = cur.unlockedNodes.has(hit.id);
  const chk = canUnlockTileFor(cur, hit);
  const statusTag = unlocked
    ? `<span class="arcade-badge arcade-badge--success">✓ ACTIVE</span>`
    : chk.ok
      ? `<span class="arcade-badge arcade-badge--shards">★ READY • ${hit.costShards}S${hit.costCores ? `+${hit.costCores}C` : ""}</span>`
      : `<span class="arcade-badge">${hit.costShards > 0 ? `${hit.costShards}S${hit.costCores ? `+${hit.costCores}C` : ""}` : "FREE"}</span>`;
  peek.style.setProperty("--peek-color", col);
  peek.innerHTML = `
    <div class="flex items-center justify-between gap-2">
      <span class="font-display text-xs font-bold tracking-wide truncate" style="color:color-mix(in srgb, ${col} var(--accent-mix), var(--foreground))">${hit.name}</span>
      ${statusTag}
    </div>
    <div class="text-xs text-[var(--muted-foreground)] leading-snug mt-0.5">${hit.desc}</div>
  `;
  peek.classList.remove("hidden");
}

function drawBoardRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rad);
  } else {
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
}

function drawSkillBoard() {
  if (!isLicenseBoardVisible()) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), { cw, ch } = boardHostSize();
  if (!cw || !ch) return;
  const tw = Math.floor(cw * dpr), th = Math.floor(ch * dpr);
  if (bCanvas.width !== tw || bCanvas.height !== th) { bCanvas.width = tw; bCanvas.height = th; }
  bCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const isLight = document.documentElement.classList.contains("light");
  const pal = isLight
    ? {
        bg: "#e6dfd0",
        quadFillAlpha: "12",
        quadStrokeAlpha: "66",
        quadHeaderBg: "rgba(255, 253, 247, 0.9)",
        quadText: "#141c2e",
        axisStroke: "rgba(36, 48, 74, 0.24)",
        tileUnlockedBg: "#fffdf7",
        tileReadyBg: "#ffffff",
        tileAdjBg: "#f9f6ee",
        tileDistBg: "#efe9dc",
        tileLockedBg: "#e2dccd",
        borderDist: "#c8bfa9",
        borderLocked: "#b8afa0",
        selStroke: "#00779e",
        textBright: "#141c2e",
        textMid: "#2c3852",
        textDim: "#5c6982",
        textLocked: "#8690a3",
        pillBg: "rgba(20, 28, 46, 0.08)",
        activeTag: "#0a7f4e",
        costNormal: "#33415c",
        costCore: "#be1659",
        shadow: "rgba(36, 48, 74, 0.14)",
        spotlight: "#d97706",
      }
    : {
        bg: "#090e1d",
        quadFillAlpha: "10",
        quadStrokeAlpha: "55",
        quadHeaderBg: "rgba(13, 20, 38, 0.88)",
        quadText: "#f2f6ff",
        axisStroke: "rgba(148, 167, 206, 0.26)",
        tileUnlockedBg: "#172545",
        tileReadyBg: "#18294c",
        tileAdjBg: "#131e38",
        tileDistBg: "#0d1427",
        tileLockedBg: "#11131c",
        borderDist: "rgba(88, 114, 168, 0.34)",
        borderLocked: "#2c3244",
        selStroke: "#ffffff",
        textBright: "#ffffff",
        textMid: "#e4edff",
        textDim: "#93a7cc",
        textLocked: "#576075",
        pillBg: "rgba(6, 10, 22, 0.55)",
        activeTag: "#28e88a",
        costNormal: "#a8bde0",
        costCore: "#ff5cc5",
        shadow: "rgba(3, 6, 14, 0.5)",
        spotlight: "#ffc233",
      };

  bCtx.fillStyle = pal.bg;
  bCtx.fillRect(0, 0, cw, ch);

  const cur = boardRunner(); if (!cur) return;
  const boardDef = CLASS_BOARDS[cur.viewingBoard];
  const tiles = BOARD_TILES[cur.viewingBoard];
  const nowSec = performance.now() * 0.001;
  const hasFilter = (boardCam.filter && boardCam.filter !== "all") || !!(boardCam.search || "").trim();

  // 1. Draw the 4 Cartesian Quadrants (NW, NE, SW, SE) with crisp pill headers
  for (const q of boardDef.quadrants) {
    const r0 = tileWorldRect(q.c0, q.r0), r1 = tileWorldRect(q.c1, q.r1);
    const p0 = worldToBoardScreen(r0.x - 10, r0.y - 30), p1 = worldToBoardScreen(r1.x + r1.w + 10, r1.y + r1.h + 10);
    bCtx.save();
    drawBoardRoundedRect(bCtx, p0.x, p0.y, p1.x - p0.x, p1.y - p0.y, Math.max(6, 10 * boardCam.zoom));
    bCtx.fillStyle = `${q.color}${pal.quadFillAlpha}`;
    bCtx.fill();
    bCtx.strokeStyle = `${q.color}${pal.quadStrokeAlpha}`;
    bCtx.lineWidth = 1.6;
    bCtx.stroke();

    // Quadrant title chip
    const qFont = Math.max(10, Math.round(12 * Math.min(1.05, boardCam.zoom)));
    bCtx.font = `700 ${qFont}px "Chakra Petch", ui-sans-serif, sans-serif`;
    const qLabel = `${q.name.toUpperCase()}  •  ${q.sub.toUpperCase()}`;
    const qtw = bCtx.measureText(qLabel).width;
    const chipH = Math.max(17, 20 * boardCam.zoom);
    drawBoardRoundedRect(bCtx, p0.x + 8, p0.y + 5, qtw + 16, chipH, 5);
    bCtx.fillStyle = pal.quadHeaderBg;
    bCtx.fill();
    bCtx.strokeStyle = `${q.color}88`;
    bCtx.lineWidth = 1.1;
    bCtx.stroke();
    bCtx.textAlign = "left";
    bCtx.textBaseline = "middle";
    bCtx.fillStyle = isLight ? pal.quadText : q.color;
    bCtx.fillText(qLabel, p0.x + 16, p0.y + 5 + chipH * 0.5 + 0.5);
    bCtx.restore();
  }

  // Cartesian X / Y Axes crossing at the center
  const midX = 4 * (TILE_W + TILE_GAP) + AXIS_GAP * 0.5 - TILE_GAP * 0.5;
  const midY = 4 * (TILE_H + TILE_GAP) + AXIS_GAP * 0.5 - TILE_GAP * 0.5;
  const axTop = worldToBoardScreen(midX, -28), axBot = worldToBoardScreen(midX, TOTAL_BH + 12);
  const axLeft = worldToBoardScreen(-20, midY), axRight = worldToBoardScreen(TOTAL_BW + 12, midY);
  bCtx.save();
  bCtx.strokeStyle = pal.axisStroke;
  bCtx.lineWidth = 1.6;
  bCtx.setLineDash([6, 5]);
  bCtx.beginPath(); bCtx.moveTo(axTop.x, axTop.y); bCtx.lineTo(axBot.x, axBot.y); bCtx.stroke();
  bCtx.beginPath(); bCtx.moveTo(axLeft.x, axLeft.y); bCtx.lineTo(axRight.x, axRight.y); bCtx.stroke();
  bCtx.restore();

  // 1b. Draw glowing orthogonal progression bridges between adjacent UNLOCKED tiles (and to ready frontier)
  bCtx.save();
  for (const t of tiles) {
    if (!cur.unlockedNodes.has(t.id)) continue;
    const rA = tileWorldRect(t.c, t.r);
    const pA = worldToBoardScreen(rA.cx, rA.cy);
    for (const lid of t.links) {
      const nb = TILE_BY_ID[lid];
      if (!nb || nb.boardId !== cur.viewingBoard) continue;
      const nbUnlocked = cur.unlockedNodes.has(nb.id);
      if (nbUnlocked && t.id > nb.id) continue; // draw unlocked-unlocked once
      const rB = tileWorldRect(nb.c, nb.r);
      const pB = worldToBoardScreen(rB.cx, rB.cy);
      bCtx.strokeStyle = nbUnlocked ? (isLight ? "#00779e" : "#1cf2ff") : (isLight ? "rgba(0,119,158,0.42)" : "rgba(28,242,255,0.34)");
      bCtx.lineWidth = Math.max(2, (nbUnlocked ? 4.5 : 2.5) * boardCam.zoom);
      bCtx.beginPath();
      bCtx.moveTo(pA.x, pA.y);
      bCtx.lineTo(pB.x, pB.y);
      bCtx.stroke();
    }
  }
  bCtx.restore();

  // 2. Draw all 64 tiles of THIS Runner's active Class License Board!
  for (const t of tiles) {
    const tr = tileWorldRect(t.c, t.r);
    const sp = worldToBoardScreen(tr.x, tr.y);
    const sw = tr.w * boardCam.zoom, sh = tr.h * boardCam.zoom;
    const unlocked = cur.unlockedNodes.has(t.id);
    const chk = canUnlockTileFor(cur, t);
    const adj = isTileAdjacentToRunner(cur, t);
    const isSel = game.selectedNodeId === t.id, isHov = boardCam.hoveredId === t.id;
    const lockedEl = t.type === "element" && cur.committedElement && cur.committedElement !== t.element;
    const col = tileAccentColor(t, boardDef);
    const matches = !hasFilter || tileMatchesBoardFilter(cur, t, boardDef, chk);
    const rad = Math.max(4, 7 * boardCam.zoom);

    bCtx.save();
    if (hasFilter && !matches && !isSel) bCtx.globalAlpha = 0.22;

    // Subtle hard shadow on active/ready/selected tiles
    if (unlocked || chk.ok || isSel) {
      drawBoardRoundedRect(bCtx, sp.x, sp.y + Math.max(1.5, 2.5 * boardCam.zoom), sw, sh, rad);
      bCtx.fillStyle = pal.shadow;
      bCtx.fill();
    }

    // Card background
    drawBoardRoundedRect(bCtx, sp.x, sp.y, sw, sh, rad);
    if (unlocked) {
      bCtx.fillStyle = pal.tileUnlockedBg;
      bCtx.fill();
      bCtx.fillStyle = isLight ? `${col}22` : `${col}2e`;
      bCtx.fill();
    } else if (lockedEl) {
      bCtx.fillStyle = pal.tileLockedBg;
      bCtx.fill();
    } else if (chk.ok) {
      bCtx.fillStyle = pal.tileReadyBg;
      bCtx.fill();
      bCtx.fillStyle = isLight ? `${col}14` : `${col}18`;
      bCtx.fill();
    } else if (adj) {
      bCtx.fillStyle = pal.tileAdjBg;
      bCtx.fill();
    } else {
      bCtx.fillStyle = pal.tileDistBg;
      bCtx.fill();
    }

    // Top color awning strip (clipped to card radius)
    bCtx.save();
    drawBoardRoundedRect(bCtx, sp.x, sp.y, sw, sh, rad);
    bCtx.clip();
    bCtx.fillStyle = lockedEl ? pal.borderLocked : (unlocked ? col : (chk.ok || adj) ? `${col}cc` : `${col}55`);
    bCtx.fillRect(sp.x, sp.y, sw, Math.max(3, 5 * boardCam.zoom));
    bCtx.restore();

    // Card border
    drawBoardRoundedRect(bCtx, sp.x, sp.y, sw, sh, rad);
    bCtx.lineWidth = isSel ? 3 : isHov ? 2.2 : (hasFilter && matches) ? 2.4 : (unlocked || chk.ok ? 1.8 : 1.1);
    bCtx.strokeStyle = isSel
      ? pal.selStroke
      : (hasFilter && matches)
        ? pal.spotlight
        : lockedEl
          ? pal.borderLocked
          : unlocked
            ? col
            : chk.ok
              ? col
              : adj
                ? `${col}88`
                : pal.borderDist;
    bCtx.stroke();

    // Gentle pulse ring on Ready-To-Unlock adjacent tiles
    if (chk.ok && !unlocked) {
      const pulse = 0.45 + 0.5 * Math.sin(nowSec * 4.5);
      drawBoardRoundedRect(bCtx, sp.x + 2, sp.y + 2, sw - 4, sh - 4, Math.max(2, rad - 2));
      bCtx.strokeStyle = isLight ? `rgba(0, 119, 158, ${pulse.toFixed(2)})` : `rgba(255, 255, 255, ${pulse.toFixed(2)})`;
      bCtx.lineWidth = 1.4;
      bCtx.stroke();
    }

    // Tile Text (glyph, wrapped 2-line title, bottom cost/status footer)
    if (boardCam.zoom >= 0.42) {
      const padX = Math.max(5, 7 * boardCam.zoom);
      const topY = sp.y + Math.max(6, 9 * boardCam.zoom);
      const titleSize = Math.max(9.5, Math.min(13, 12 * boardCam.zoom));
      const glyphW = Math.max(12, 16 * boardCam.zoom);
      const glyph = t.type === "license" ? (t.highTier ? "★" : "◆")
        : t.type === "element" ? "❖"
        : t.costCores > 0 ? "◈"
        : t.type === "skill" ? "⚡" : "+";

      // Glyph
      bCtx.font = `700 ${titleSize}px "Space Grotesk", ui-sans-serif, sans-serif`;
      bCtx.textAlign = "left";
      bCtx.textBaseline = "top";
      bCtx.fillStyle = lockedEl ? pal.textLocked : (isLight && (col === "#1cf2ff" || col === "#ffbe2e" || col === "#24ff8a") ? pal.textBright : col);
      bCtx.fillText(glyph, sp.x + padX, topY);

      // Wrapped 2-line Title using real measureText()
      const textCol = unlocked ? pal.textBright : lockedEl ? pal.textLocked : (chk.ok || adj || isHov || isSel) ? pal.textMid : pal.textDim;
      bCtx.font = `700 ${titleSize}px "Space Grotesk", ui-sans-serif, sans-serif`;
      bCtx.fillStyle = textCol;
      const lines = wrapBoardLines(bCtx, t.name, Math.max(36, sw - padX * 2 - glyphW));
      const lineH = Math.max(11, 14 * boardCam.zoom);
      if (lines[0]) bCtx.fillText(lines[0], sp.x + padX + glyphW, topY);
      if (lines[1]) bCtx.fillText(lines[1], sp.x + padX, topY + lineH);

      // Bottom Footer Status / Cost Pill
      const footSize = Math.max(8.5, Math.min(11, 10 * boardCam.zoom));
      bCtx.font = `700 ${footSize}px "JetBrains Mono", ui-monospace, monospace`;
      const tag = unlocked
        ? "✓ ACTIVE"
        : lockedEl
          ? "LOCKED"
          : (t.costShards > 0 ? `${t.costShards}S${t.costCores ? `+${t.costCores}C` : ""}` : "FREE");
      const tagCol = unlocked
        ? pal.activeTag
        : lockedEl
          ? pal.textLocked
          : chk.ok
            ? (isLight ? "#00779e" : "#2ee6ff")
            : t.costCores > 0
              ? pal.costCore
              : pal.costNormal;

      const tagW = bCtx.measureText(tag).width;
      const pillPadX = Math.max(4, 5 * boardCam.zoom);
      const pillH = Math.max(13, 16 * boardCam.zoom);
      const pillY = sp.y + sh - pillH - Math.max(3, 4.5 * boardCam.zoom);
      const pillX = sp.x + padX;
      drawBoardRoundedRect(bCtx, pillX, pillY, tagW + pillPadX * 2, pillH, 4);
      bCtx.fillStyle = pal.pillBg;
      bCtx.fill();
      bCtx.textBaseline = "middle";
      bCtx.fillStyle = tagCol;
      bCtx.fillText(tag, pillX + pillPadX, pillY + pillH * 0.5 + 0.5);
    }
    bCtx.restore();
  }
}

// Pointer & Wheel Interactions
bCanvas.addEventListener("pointerdown", e => {
  boardCam.dragging = true; boardCam.moved = false;
  boardCam.sx = e.clientX; boardCam.sy = e.clientY;
  boardCam.ox = boardCam.x; boardCam.oy = boardCam.y;
  bCanvas.setPointerCapture(e.pointerId); bCanvas.style.cursor = "grabbing";
});
bCanvas.addEventListener("pointermove", e => {
  const rect = bCanvas.getBoundingClientRect();
  if (boardCam.dragging) {
    const dx = e.clientX - boardCam.sx, dy = e.clientY - boardCam.sy;
    if (Math.hypot(dx, dy) > 4) boardCam.moved = true;
    boardCam.x = boardCam.ox - dx / boardCam.zoom;
    boardCam.y = boardCam.oy - dy / boardCam.zoom;
    updateBoardHoverPeek(null);
    return;
  }
  const hit = pickBoardTile(e.clientX - rect.left, e.clientY - rect.top);
  boardCam.hoveredId = hit ? hit.id : null;
  bCanvas.style.cursor = hit ? "pointer" : "grab";
  updateBoardHoverPeek(hit);
});
bCanvas.addEventListener("pointerleave", () => {
  boardCam.hoveredId = null;
  updateBoardHoverPeek(null);
});
bCanvas.addEventListener("pointerup", e => {
  boardCam.dragging = false; bCanvas.style.cursor = "grab";
  if (!boardCam.moved) {
    const rect = bCanvas.getBoundingClientRect(), hit = pickBoardTile(e.clientX - rect.left, e.clientY - rect.top);
    if (hit) {
      const cur = boardRunner();
      if (game.selectedNodeId === hit.id && canUnlockTileFor(cur, hit).ok) unlockTileForRunner(cur, hit.id);
      else { game.selectedNodeId = hit.id; updateBoardHoverPeek(null); renderNodeInspector(); }
    }
  }
});
bCanvas.addEventListener("dblclick", e => {
  const rect = bCanvas.getBoundingClientRect(), hit = pickBoardTile(e.clientX - rect.left, e.clientY - rect.top);
  if (hit) unlockTileForRunner(boardRunner(), hit.id);
});
bCanvas.addEventListener("wheel", e => {
  e.preventDefault();
  setBoardZoom(boardCam.zoom * (e.deltaY > 0 ? 0.90 : 1.11));
}, { passive: false });

// Filter, Search, Zoom & Keyboard Shortcuts Wiring
document.querySelectorAll("[data-boardfilter]").forEach(btn => {
  btn.addEventListener("click", () => setBoardFilter(btn.dataset.boardfilter));
});
const bSearchEl = document.getElementById("board-search-input");
if (bSearchEl) bSearchEl.addEventListener("input", e => { boardCam.search = e.target.value; });
const bZoomIn = document.getElementById("btn-board-zoom-in");
if (bZoomIn) bZoomIn.addEventListener("click", () => setBoardZoom(boardCam.zoom * 1.16));
const bZoomOut = document.getElementById("btn-board-zoom-out");
if (bZoomOut) bZoomOut.addEventListener("click", () => setBoardZoom(boardCam.zoom * 0.86));

window.addEventListener("keydown", e => {
  if (!isLicenseBoardVisible()) return;
  const tag = document.activeElement ? document.activeElement.tagName : "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  const step = 64 / boardCam.zoom;
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { boardCam.x -= step; e.preventDefault(); }
  else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { boardCam.x += step; e.preventDefault(); }
  else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") { boardCam.y -= step; e.preventDefault(); }
  else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") { boardCam.y += step; e.preventDefault(); }
  else if (e.key === "+" || e.key === "=") { setBoardZoom(boardCam.zoom * 1.15); e.preventDefault(); }
  else if (e.key === "-" || e.key === "_") { setBoardZoom(boardCam.zoom * 0.87); e.preventDefault(); }
  else if (e.key === "0" || e.key === "f" || e.key === "F") { fitClassBoard(); e.preventDefault(); }
  else if (e.key === "Enter") {
    const cur = boardRunner(), t = TILE_BY_ID[game.selectedNodeId];
    if (cur && t && canUnlockTileFor(cur, t).ok) { unlockTileForRunner(cur, t.id); e.preventDefault(); }
  }
});
