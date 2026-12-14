// js/render/hub-canvas.js - Sprawl district 7x5 Neo-Arcade canvas + pointer input
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// --- SPRAWL DISTRICT CANVAS ---
const hCanvas = document.getElementById("hub-canvas"), hCtx = hCanvas.getContext("2d");

function hubMetrics() {
  const host = hCanvas.parentElement || hCanvas;
  const cw = Math.min(4096, Math.max(0, host.clientWidth || hCanvas.clientWidth));
  const ch = Math.min(4096, Math.max(0, host.clientHeight || hCanvas.clientHeight));
  const pad = 14;
  const cellW = Math.max(24, Math.floor((cw - pad * 2) / HUB_COLS));
  const cellH = Math.max(24, Math.floor((ch - pad * 2) / HUB_ROWS));
  return {
    cw, ch, cellW, cellH,
    ox: Math.floor((cw - cellW * HUB_COLS) * 0.5),
    oy: Math.floor((ch - cellH * HUB_ROWS) * 0.5),
  };
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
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

function drawHubScene(now) {
  if (game.mode !== "management" || game.mtab !== "district") return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), { cw, ch, cellW, cellH, ox, oy } = hubMetrics();
  if (!cw || !ch) return;
  const tw = Math.floor(cw * dpr), th = Math.floor(ch * dpr);
  if (hCanvas.width !== tw || hCanvas.height !== th) {
    hCanvas.width = tw;
    hCanvas.height = th;
  }
  hCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const isLight = document.documentElement.classList.contains("light");
  const pal = isLight
    ? {
        bg: "#e6dfd0",
        streetDot: "rgba(36, 48, 74, 0.14)",
        emptyFill: "#f5f1e6",
        emptyBorder: "#cbc2ae",
        emptyCoord: "rgba(82, 95, 122, 0.45)",
        tileFill: "#fffdf7",
        tileTitle: "#141c2e",
        selStroke: "#00779e",
        hovStroke: "#525f7a",
        shadow: "rgba(36, 48, 74, 0.14)",
        popupBg: "rgba(20, 28, 46, 0.92)",
      }
    : {
        bg: "#090e1d",
        streetDot: "rgba(148, 167, 206, 0.12)",
        emptyFill: "#0e1529",
        emptyBorder: "rgba(70, 96, 152, 0.34)",
        emptyCoord: "rgba(148, 167, 206, 0.28)",
        tileFill: "#141f3b",
        tileTitle: "#f2f6ff",
        selStroke: "#1cf2ff",
        hovStroke: "rgba(242, 246, 255, 0.55)",
        shadow: "rgba(3, 6, 14, 0.55)",
        popupBg: "rgba(10, 14, 29, 0.92)",
      };

  // District backdrop
  hCtx.fillStyle = pal.bg;
  hCtx.fillRect(0, 0, cw, ch);

  // Subtle street intersection dots
  hCtx.fillStyle = pal.streetDot;
  for (let y = 0; y <= HUB_ROWS; y++) {
    for (let x = 0; x <= HUB_COLS; x++) {
      hCtx.beginPath();
      hCtx.arc(ox + x * cellW, oy + y * cellH, 1.5, 0, Math.PI * 2);
      hCtx.fill();
    }
  }

  const hubStats = computeHubStats(false);
  const compact = cellW < 78 || cellH < 64;

  for (let y = 0; y < HUB_ROWS; y++) {
    for (let x = 0; x < HUB_COLS; x++) {
      const px = ox + x * cellW, py = oy + y * cellH;
      const isSel = game.selectedPlot.x === x && game.selectedPlot.y === y;
      const isHov = game.hoveredPlot && game.hoveredPlot.x === x && game.hoveredPlot.y === y;
      const cell = game.hubGrid[y][x];

      // Plot base card
      drawRoundedRectPath(hCtx, px + 3, py + 3, cellW - 6, cellH - 6, 8);
      hCtx.fillStyle = cell ? pal.tileFill : pal.emptyFill;
      hCtx.fill();
      hCtx.strokeStyle = isSel ? pal.selStroke : isHov ? pal.hovStroke : pal.emptyBorder;
      hCtx.lineWidth = isSel ? 2.5 : 1.2;
      hCtx.stroke();

      if (!cell) {
        // Subtle empty-plot coordinate / build affordance (hidden when previewing a hovered build option)
        if ((isSel && !game.previewBuildFacId) || (!isSel && isHov)) {
          hCtx.save();
          hCtx.font = `700 ${compact ? 10 : 11}px "JetBrains Mono", ui-monospace, monospace`;
          hCtx.textAlign = "center";
          hCtx.textBaseline = "middle";
          hCtx.fillStyle = isSel ? pal.selStroke : pal.emptyCoord;
          hCtx.fillText(isSel ? "+ BUILD" : `${x + 1},${y + 1}`, px + cellW * 0.5, py + cellH * 0.5);
          hCtx.restore();
        }
        continue;
      }

      const def = FACILITIES[cell.type], mc = cell.megacorp ? MEGACORP_BY_ID[cell.megacorp] : null;
      const col = mc ? mc.color : def.color;
      const bx = px + 6, by = py + 6, bw = cellW - 12, bh = cellH - 12;

      hCtx.save();
      // Hard arcade drop shadow under venue card
      drawRoundedRectPath(hCtx, bx, by + 2, bw, bh, 7);
      hCtx.fillStyle = pal.shadow;
      hCtx.fill();

      // Venue body
      drawRoundedRectPath(hCtx, bx, by, bw, bh, 7);
      hCtx.fillStyle = pal.tileFill;
      hCtx.fill();
      hCtx.fillStyle = isLight ? `${col}1c` : `${col}24`;
      hCtx.fill();
      hCtx.strokeStyle = col;
      hCtx.lineWidth = mc || cell.isHomeBase ? 2.2 : 1.5;
      hCtx.stroke();

      // Colored arcade awning bar across top
      hCtx.save();
      drawRoundedRectPath(hCtx, bx, by, bw, bh, 7);
      hCtx.clip();
      hCtx.fillStyle = col;
      hCtx.fillRect(bx, by, bw, compact ? 4 : 5);
      hCtx.restore();

      // Compact level pips along bottom of tile
      if (!compact && bh >= 54) {
        const pipW = 6, pipGap = 3, totalW = 5 * pipW + 4 * pipGap;
        const startX = px + (cellW - totalW) * 0.5;
        const pipY = by + bh - 8;
        for (let i = 0; i < 5; i++) {
          hCtx.fillStyle = i < cell.level ? col : (isLight ? "rgba(36,48,74,0.16)" : "rgba(255,255,255,0.14)");
          hCtx.fillRect(startX + i * (pipW + pipGap), pipY, pipW, 3);
        }
      }
      hCtx.restore();
    }
  }

  // Animated Synergy Links
  for (const l of hubStats.comboLinks) {
    const x1 = ox + (l.x1 + 0.5) * cellW, y1 = oy + (l.y1 + 0.5) * cellH;
    const x2 = ox + (l.x2 + 0.5) * cellW, y2 = oy + (l.y2 + 0.5) * cellH;
    hCtx.save();
    hCtx.strokeStyle = l.color;
    hCtx.lineWidth = 2.6;
    hCtx.setLineDash([6, 4]);
    hCtx.lineDashOffset = -(now * 0.022);
    hCtx.beginPath();
    hCtx.moveTo(x1, y1);
    hCtx.lineTo(x2, y2);
    hCtx.stroke();
    hCtx.restore();
  }

  // Proposed Building Hover Preview (ghost card + ONLY already-discovered adjacent synergies)
  const sp = game.selectedPlot;
  const prevId = game.previewBuildFacId;
  const prevMatches = (prevId && sp && !game.hubGrid[sp.y][sp.x])
    ? discoveredAdjacentSynergiesFor(sp.x, sp.y, prevId)
    : [];
  if (prevId && FACILITIES[prevId] && sp && !game.hubGrid[sp.y][sp.x]) {
    const pDef = FACILITIES[prevId];
    const px = ox + sp.x * cellW, py = oy + sp.y * cellH;
    hCtx.save();
    hCtx.globalAlpha = 0.72;
    drawRoundedRectPath(hCtx, px + 6, py + 6, cellW - 12, cellH - 12, 7);
    hCtx.fillStyle = `${pDef.color}26`;
    hCtx.fill();
    hCtx.setLineDash([5, 4]);
    hCtx.strokeStyle = pDef.color;
    hCtx.lineWidth = 2;
    hCtx.stroke();
    hCtx.restore();

    for (const m of prevMatches) {
      const x1 = ox + (sp.x + 0.5) * cellW, y1 = oy + (sp.y + 0.5) * cellH;
      const x2 = ox + (m.nx + 0.5) * cellW, y2 = oy + (m.ny + 0.5) * cellH;
      hCtx.save();
      hCtx.strokeStyle = m.syn.color;
      hCtx.lineWidth = 3.2;
      hCtx.setLineDash([4, 3]);
      hCtx.lineDashOffset = -(now * 0.032);
      hCtx.beginPath();
      hCtx.moveTo(x1, y1);
      hCtx.lineTo(x2, y2);
      hCtx.stroke();

      // Highlight partner plot border
      drawRoundedRectPath(hCtx, ox + m.nx * cellW + 4, oy + m.ny * cellH + 4, cellW - 8, cellH - 8, 8);
      hCtx.setLineDash([]);
      hCtx.lineWidth = 2.4;
      hCtx.stroke();
      hCtx.restore();
    }
  }

  // Wandering Runners & Sprawl Visitors
  for (const v of game.hubVisitors) {
    const vx = ox + v.x * cellW, vy = oy + v.y * cellH;
    hCtx.save();
    if (v.isRunner) {
      hCtx.fillStyle = `${v.color}33`;
      hCtx.beginPath();
      hCtx.arc(vx, vy, 9, 0, Math.PI * 2);
      hCtx.fill();
    }
    hCtx.fillStyle = v.color;
    hCtx.beginPath();
    hCtx.arc(vx, vy, v.isRunner ? 5.5 : 3.5, 0, Math.PI * 2);
    hCtx.fill();
    if (v.isRunner) {
      hCtx.strokeStyle = isLight ? "#141c2e" : "#ffffff";
      hCtx.lineWidth = 1.6;
      hCtx.stroke();
    }
    hCtx.restore();
  }

  // Proposed building ghost label + discovered synergy callout pill
  if (prevId && FACILITIES[prevId] && sp && !game.hubGrid[sp.y][sp.x]) {
    const pDef = FACILITIES[prevId];
    const cx = ox + (sp.x + 0.5) * cellW, cy = oy + (sp.y + 0.5) * cellH;
    hCtx.save();
    hCtx.font = `700 ${compact ? 10 : 11}px "Chakra Petch", ui-sans-serif, sans-serif`;
    hCtx.textAlign = "center";
    hCtx.textBaseline = "middle";
    hCtx.fillStyle = pal.tileTitle;
    hCtx.fillText(`${pDef.short}?`, cx, cy);
    if (prevMatches.length) {
      const synNames = [...new Set(prevMatches.map(m => m.syn.name))].join(" · ");
      const tag = `★ ${synNames}`;
      hCtx.font = `700 10.5px "JetBrains Mono", ui-monospace, monospace`;
      const tw = hCtx.measureText(tag).width;
      const padX = 7, boxH = 19;
      const py = Math.max(14, oy + sp.y * cellH - 6);
      const clampedX = Math.max(tw * 0.5 + padX + 4, Math.min(cw - tw * 0.5 - padX - 4, cx));
      drawRoundedRectPath(hCtx, clampedX - tw * 0.5 - padX, py - boxH * 0.5, tw + padX * 2, boxH, 6);
      hCtx.fillStyle = pal.popupBg;
      hCtx.fill();
      hCtx.strokeStyle = prevMatches[0].syn.color;
      hCtx.lineWidth = 1.4;
      hCtx.stroke();
      hCtx.fillStyle = prevMatches[0].syn.color;
      hCtx.fillText(tag, clampedX, py + 0.5);
    }
    hCtx.restore();
  }

  // Venue labels last so links / visitors never obscure them
  for (let y = 0; y < HUB_ROWS; y++) {
    for (let x = 0; x < HUB_COLS; x++) {
      const cell = game.hubGrid[y][x];
      if (!cell) continue;
      const def = FACILITIES[cell.type], mc = cell.megacorp ? MEGACORP_BY_ID[cell.megacorp] : null;
      const col = mc ? mc.color : def.color;
      const cx = ox + x * cellW + cellW * 0.5, cy = oy + y * cellH + cellH * 0.5;
      const label = mc ? mc.short : def.short;
      const subText = mc ? "MEGACORP" : cell.isHomeBase ? `★ HQ Lv.${cell.level}` : `Lv.${cell.level}`;
      const titleFont = `700 ${compact ? 10 : 12}px "Chakra Petch", ui-sans-serif, sans-serif`;
      const subFont = `700 ${compact ? 9 : 11}px "JetBrains Mono", ui-monospace, monospace`;
      const titleY = cy - (compact ? 4 : 6), subY = cy + (compact ? 7 : 9);

      hCtx.save();
      hCtx.textAlign = "center";
      hCtx.textBaseline = "middle";
      hCtx.font = titleFont;
      const tW = hCtx.measureText(label).width;
      hCtx.font = subFont;
      const sW = hCtx.measureText(subText).width;
      const plateW = Math.min(cellW - 16, Math.max(tW, sW) + 10);
      const plateH = (subY - titleY) + (compact ? 14 : 18);
      drawRoundedRectPath(hCtx, cx - plateW * 0.5, (titleY + subY) * 0.5 - plateH * 0.5, plateW, plateH, 5);
      hCtx.fillStyle = pal.tileFill;
      hCtx.fill();
      hCtx.fillStyle = isLight ? `${col}1c` : `${col}24`;
      hCtx.fill();

      hCtx.font = titleFont;
      hCtx.fillStyle = pal.tileTitle;
      hCtx.fillText(label, cx, titleY);
      hCtx.font = subFont;
      hCtx.fillStyle = isLight ? "#32415c" : col;
      hCtx.fillText(subText, cx, subY);
      hCtx.restore();
    }
  }

  // High-contrast floating activity popups (always readable over both Dark and Light grids!)
  for (const p of game.hubPopups) {
    const t = p.age / p.dur;
    const px = ox + p.gx * cellW, py = oy + p.gy * cellH - t * 26;
    hCtx.save();
    hCtx.globalAlpha = Math.max(0, 1 - t * t);
    hCtx.font = `700 11px "JetBrains Mono", ui-monospace, monospace`;
    hCtx.textAlign = "center";
    hCtx.textBaseline = "middle";
    const tw = hCtx.measureText(p.text).width;
    const padX = 7, boxH = 19;
    const clampedX = Math.max(tw * 0.5 + padX + 4, Math.min(cw - tw * 0.5 - padX - 4, px));
    drawRoundedRectPath(hCtx, clampedX - tw * 0.5 - padX, py - boxH * 0.5, tw + padX * 2, boxH, 6);
    hCtx.fillStyle = pal.popupBg;
    hCtx.fill();
    hCtx.strokeStyle = p.color;
    hCtx.lineWidth = 1.2;
    hCtx.stroke();
    hCtx.fillStyle = p.color;
    hCtx.fillText(p.text, clampedX, py + 0.5);
    hCtx.restore();
  }
}

hCanvas.addEventListener("pointermove", e => {
  const rect = hCanvas.getBoundingClientRect(), { cellW, cellH, ox, oy } = hubMetrics();
  const gx = Math.floor((e.clientX - rect.left - ox) / cellW), gy = Math.floor((e.clientY - rect.top - oy) / cellH);
  const hint = document.getElementById("hub-hover-hint");
  if (gx >= 0 && gy >= 0 && gx < HUB_COLS && gy < HUB_ROWS) {
    game.hoveredPlot = { x: gx, y: gy };
    const cell = game.hubGrid[gy][gx];
    if (cell) {
      const def = FACILITIES[cell.type], mc = cell.megacorp ? MEGACORP_BY_ID[cell.megacorp] : null;
      const col = mc ? mc.color : def.color;
      hint.innerHTML = `<strong style="color:color-mix(in srgb, ${col} 75%, var(--foreground))">${cell.isHomeBase ? "★ " : ""}${mc ? mc.name : `${def.name} Lv.${cell.level}`}</strong> · ${cell.visits} visits`;
    } else hint.textContent = `Empty plot · click to build`;
    hint.classList.remove("hidden");
  } else { game.hoveredPlot = null; hint.classList.add("hidden"); }
});
hCanvas.addEventListener("pointerleave", () => { game.hoveredPlot = null; document.getElementById("hub-hover-hint").classList.add("hidden"); });
hCanvas.addEventListener("pointerdown", e => {
  const rect = hCanvas.getBoundingClientRect(), { cellW, cellH, ox, oy } = hubMetrics();
  const gx = Math.floor((e.clientX - rect.left - ox) / cellW), gy = Math.floor((e.clientY - rect.top - oy) / cellH);
  if (gx >= 0 && gy >= 0 && gx < HUB_COLS && gy < HUB_ROWS) {
    game.selectedPlot = { x: gx, y: gy };
    game.previewBuildFacId = null;
    setHubSideTab("build");
    renderHubSidebar();
  }
});
