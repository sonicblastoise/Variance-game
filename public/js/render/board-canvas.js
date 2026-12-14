// js/render/board-canvas.js - 8x8 class license board canvas + pointer input
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// =========================================================================
// 17. INDIVIDUAL 8x8 CARTESIAN CLASS LICENSE BOARD CANVAS ENGINE
// =========================================================================
const bCanvas = document.getElementById("board-canvas"), bCtx = bCanvas.getContext("2d");
const TILE_W = 108, TILE_H = 56, TILE_GAP = 6, AXIS_GAP = 22;
const TOTAL_BW = LB_SIZE * (TILE_W + TILE_GAP) + AXIS_GAP;
const TOTAL_BH = LB_SIZE * (TILE_H + TILE_GAP) + AXIS_GAP;
const boardCam = { x: TOTAL_BW * 0.5, y: TOTAL_BH * 0.5, zoom: 0.78, dragging: false, moved: false, sx: 0, sy: 0, ox: 0, oy: 0, hoveredId: null };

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
    showToast(`★ ${r.name.toUpperCase()} LICENSED: ${t.name.toUpperCase()}!`, "#ffbe2e");
  } else {
    showToast(`${r.name.toUpperCase()} UNLOCKED: ${t.name}`, CLASS_BOARDS[t.boardId].color);
  }
  refreshAllUi();
  return true;
}

function fitClassBoard() {
  boardCam.x = TOTAL_BW * 0.5;
  boardCam.y = TOTAL_BH * 0.5;
  const cw = bCanvas.clientWidth || 780, ch = bCanvas.clientHeight || 480;
  boardCam.zoom = Math.max(0.45, Math.min(1.0, Math.min((cw - 48) / TOTAL_BW, (ch - 68) / TOTAL_BH)));
}

function worldToBoardScreen(wx, wy) { return { x: bCanvas.clientWidth * 0.5 + (wx - boardCam.x) * boardCam.zoom, y: bCanvas.clientHeight * 0.5 + (wy - boardCam.y) * boardCam.zoom }; }
function boardScreenToWorld(sx, sy) { return { x: (sx - bCanvas.clientWidth * 0.5) / boardCam.zoom + boardCam.x, y: (sy - bCanvas.clientHeight * 0.5) / boardCam.zoom + boardCam.y }; }
function pickBoardTile(sx, sy) {
  const cur = boardRunner(); if (!cur) return null;
  const tiles = BOARD_TILES[cur.viewingBoard] || [];
  const w = boardScreenToWorld(sx, sy);
  return tiles.find(t => {
    const tr = tileWorldRect(t.c, t.r);
    return w.x >= tr.x && w.x <= tr.x + tr.w && w.y >= tr.y && w.y <= tr.y + tr.h;
  }) || null;
}

function drawSkillBoard() {
  if (game.mode !== "management" || game.mtab !== "boards") return;
  const dpr = window.devicePixelRatio || 1, cw = bCanvas.clientWidth, ch = bCanvas.clientHeight;
  if (!cw || !ch) return;
  if (bCanvas.width !== Math.floor(cw * dpr) || bCanvas.height !== Math.floor(ch * dpr)) { bCanvas.width = Math.floor(cw * dpr); bCanvas.height = Math.floor(ch * dpr); }
  bCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bCtx.fillStyle = document.documentElement.classList.contains("light") ? "#101728" : "#070b15";
  bCtx.fillRect(0, 0, cw, ch);

  const cur = boardRunner(); if (!cur) return;
  const boardDef = CLASS_BOARDS[cur.viewingBoard];
  const tiles = BOARD_TILES[cur.viewingBoard];
  const nowSec = performance.now() * 0.001;

  // 1. Draw the 4 Cartesian Quadrants (NW, NE, SW, SE) + Center Axes!
  for (const q of boardDef.quadrants) {
    const r0 = tileWorldRect(q.c0, q.r0), r1 = tileWorldRect(q.c1, q.r1);
    const p0 = worldToBoardScreen(r0.x - 7, r0.y - 24), p1 = worldToBoardScreen(r1.x + r1.w + 7, r1.y + r1.h + 7);
    bCtx.save();
    bCtx.fillStyle = `${q.color}0d`;
    bCtx.fillRect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
    bCtx.strokeStyle = `${q.color}55`; bCtx.lineWidth = 1.6;
    bCtx.strokeRect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
    bCtx.font = "bold 12px ui-monospace, monospace"; bCtx.textAlign = "left"; bCtx.fillStyle = q.color;
    bCtx.fillText(`${q.name} — ${q.sub.toUpperCase()}`, p0.x + 8, p0.y + 15);
    bCtx.restore();
  }

  // Cartesian X / Y Axes crossing at the center!
  const midX = 4 * (TILE_W + TILE_GAP) + AXIS_GAP * 0.5 - TILE_GAP * 0.5;
  const midY = 4 * (TILE_H + TILE_GAP) + AXIS_GAP * 0.5 - TILE_GAP * 0.5;
  const axTop = worldToBoardScreen(midX, -20), axBot = worldToBoardScreen(midX, TOTAL_BH + 10);
  const axLeft = worldToBoardScreen(-20, midY), axRight = worldToBoardScreen(TOTAL_BW + 10, midY);
  bCtx.save();
  bCtx.strokeStyle = `${boardDef.color}44`; bCtx.lineWidth = 1.5; bCtx.setLineDash([6, 4]);
  bCtx.beginPath(); bCtx.moveTo(axTop.x, axTop.y); bCtx.lineTo(axBot.x, axBot.y); bCtx.stroke();
  bCtx.beginPath(); bCtx.moveTo(axLeft.x, axLeft.y); bCtx.lineTo(axRight.x, axRight.y); bCtx.stroke();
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
    const qCol = boardDef.quadrants[t.qIdx].color;
    const lockedEl = t.type === "element" && cur.committedElement && cur.committedElement !== t.element;
    const col = t.type === "license" ? "#ffbe2e"
      : t.type === "element" ? (ELEMENTS[t.element]?.color || "#ff2da8")
      : t.costCores > 0 ? "#ff2da8"
      : t.type === "skill" ? "#b46eff"
      : qCol;

    bCtx.save();
    if (unlocked) { bCtx.fillStyle = `${col}36`; bCtx.shadowColor = col; bCtx.shadowBlur = 7; }
    else if (lockedEl) bCtx.fillStyle = "#14151c";
    else if (chk.ok) { bCtx.fillStyle = "#182840"; bCtx.shadowColor = col; bCtx.shadowBlur = 5; }
    else if (adj) bCtx.fillStyle = "#131c30";
    else bCtx.fillStyle = "#0b1120";
    bCtx.fillRect(sp.x, sp.y, sw, sh); bCtx.shadowBlur = 0;

    bCtx.fillStyle = lockedEl ? "#333848" : (unlocked ? col : adj ? `${col}aa` : `${col}44`);
    bCtx.fillRect(sp.x, sp.y, sw, Math.max(3, 4 * boardCam.zoom));

    bCtx.lineWidth = isSel ? 2.8 : isHov ? 2.2 : (unlocked || chk.ok ? 1.8 : 1);
    bCtx.strokeStyle = isSel ? "#ffffff" : lockedEl ? "#3c4252" : unlocked ? col : chk.ok ? `${col}dd` : adj ? `${col}88` : "rgba(110,130,165,0.28)";
    bCtx.strokeRect(sp.x, sp.y, sw, sh);

    if (chk.ok && !unlocked) {
      const pulse = 0.55 + 0.45 * Math.sin(nowSec * 5);
      bCtx.strokeStyle = `rgba(255,255,255,${pulse.toFixed(2)})`; bCtx.lineWidth = 1.5;
      bCtx.strokeRect(sp.x + 2, sp.y + 2, sw - 4, sh - 4);
    }

    if (boardCam.zoom >= 0.46) {
      const glyph = t.type === "license" ? (t.highTier ? "★" : "◆")
        : t.type === "element" ? "❖"
        : t.costCores > 0 ? "◈"
        : t.type === "skill" ? "⚡" : "+";
      const textCol = unlocked ? "#ffffff" : lockedEl ? "#565e70" : (adj || chk.ok ? "#e4eef9" : "#7e90ad");
      bCtx.font = `bold ${Math.max(10, Math.round(11 * Math.min(1.05, boardCam.zoom)))}px ui-monospace, monospace`;
      bCtx.textAlign = "left"; bCtx.textBaseline = "top";
      bCtx.fillStyle = lockedEl ? "#555d6e" : col;
      bCtx.fillText(glyph, sp.x + 5, sp.y + 7 * boardCam.zoom + 1);

      bCtx.fillStyle = textCol;
      const maxChars = Math.max(9, Math.floor((sw - 20) / 6.7));
      const words = t.name.split(" ");
      let l1 = "", l2 = "";
      for (const w of words) {
        if ((l1 + " " + w).trim().length <= maxChars) l1 = (l1 + " " + w).trim();
        else l2 = (l2 + " " + w).trim();
      }
      bCtx.fillText(l1, sp.x + 17 * Math.min(1, boardCam.zoom) + 2, sp.y + 7 * boardCam.zoom + 1);
      if (l2) bCtx.fillText(l2.slice(0, maxChars), sp.x + 5, sp.y + 21 * boardCam.zoom + 2);

      bCtx.font = `${Math.max(10, Math.round(10 * Math.min(1.05, boardCam.zoom)))}px ui-monospace, monospace`;
      const tag = unlocked ? "ACTIVE" : lockedEl ? "LOCKED" : (t.costShards > 0 ? `${t.costShards}S${t.costCores ? `+${t.costCores}C` : ""}` : "FREE");
      bCtx.fillStyle = unlocked ? "#24ff8a" : lockedEl ? "#555d6e" : t.costCores > 0 ? "#ff5cc5" : "#8fa4c4";
      bCtx.fillText(tag, sp.x + 5, sp.y + sh - 13 * Math.min(1.05, boardCam.zoom));
    }
    bCtx.restore();
  }
}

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
    return;
  }
  const hit = pickBoardTile(e.clientX - rect.left, e.clientY - rect.top);
  boardCam.hoveredId = hit ? hit.id : null;
  bCanvas.style.cursor = hit ? "pointer" : "grab";
});
bCanvas.addEventListener("pointerup", e => {
  boardCam.dragging = false; bCanvas.style.cursor = "grab";
  if (!boardCam.moved) {
    const rect = bCanvas.getBoundingClientRect(), hit = pickBoardTile(e.clientX - rect.left, e.clientY - rect.top);
    if (hit) {
      const cur = boardRunner();
      if (game.selectedNodeId === hit.id && canUnlockTileFor(cur, hit).ok) unlockTileForRunner(cur, hit.id);
      else { game.selectedNodeId = hit.id; renderNodeInspector(); }
    }
  }
});
bCanvas.addEventListener("dblclick", e => {
  const rect = bCanvas.getBoundingClientRect(), hit = pickBoardTile(e.clientX - rect.left, e.clientY - rect.top);
  if (hit) unlockTileForRunner(boardRunner(), hit.id);
});
bCanvas.addEventListener("wheel", e => {
  e.preventDefault();
  boardCam.zoom = Math.max(0.42, Math.min(1.45, boardCam.zoom * (e.deltaY > 0 ? 0.90 : 1.11)));
}, { passive: false });
