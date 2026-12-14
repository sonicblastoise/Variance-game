// js/render/hub-canvas.js - Sprawl district canvas + pointer input
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// --- SPRAWL DISTRICT CANVAS ---
const hCanvas = document.getElementById("hub-canvas"), hCtx = hCanvas.getContext("2d");
function hubMetrics() {
  const cw = hCanvas.clientWidth, ch = hCanvas.clientHeight, pad = 16;
  const cellW = Math.floor((cw - pad * 2) / HUB_COLS), cellH = Math.floor((ch - pad * 2) / HUB_ROWS);
  return { cw, ch, cellW, cellH, ox: Math.floor((cw - cellW * HUB_COLS) * 0.5), oy: Math.floor((ch - cellH * HUB_ROWS) * 0.5) };
}
function drawHubScene(now) {
  if (game.mode !== "management" || game.mtab !== "district") return;
  const dpr = window.devicePixelRatio || 1, { cw, ch, cellW, cellH, ox, oy } = hubMetrics();
  if (!cw || !ch) return;
  if (hCanvas.width !== Math.floor(cw * dpr) || hCanvas.height !== Math.floor(ch * dpr)) { hCanvas.width = Math.floor(cw * dpr); hCanvas.height = Math.floor(ch * dpr); }
  hCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  hCtx.fillStyle = document.documentElement.classList.contains("light") ? "#111828" : "#070b15";
  hCtx.fillRect(0, 0, cw, ch);
  const hubStats = computeHubStats(false);

  for (let y = 0; y < HUB_ROWS; y++) {
    for (let x = 0; x < HUB_COLS; x++) {
      const px = ox + x * cellW, py = oy + y * cellH;
      const isSel = game.selectedPlot.x === x && game.selectedPlot.y === y;
      const isHov = game.hoveredPlot && game.hoveredPlot.x === x && game.hoveredPlot.y === y;
      const cell = game.hubGrid[y][x];
      hCtx.fillStyle = cell ? "#111a2e" : "#0b1120";
      hCtx.fillRect(px + 2, py + 2, cellW - 4, cellH - 4);
      hCtx.strokeStyle = isSel ? "#1cf2ff" : isHov ? "rgba(255,255,255,0.45)" : "rgba(110,130,170,0.22)";
      hCtx.lineWidth = isSel ? 2.5 : 1;
      hCtx.strokeRect(px + 2, py + 2, cellW - 4, cellH - 4);
      if (cell) {
        const def = FACILITIES[cell.type], mc = cell.megacorp ? MEGACORP_BY_ID[cell.megacorp] : null, col = mc ? mc.color : def.color;
        hCtx.save(); hCtx.fillStyle = `${col}22`; hCtx.strokeStyle = col; hCtx.lineWidth = mc || cell.isHomeBase ? 2.5 : 1.6;
        hCtx.fillRect(px + 6, py + 6, cellW - 12, cellH - 12); hCtx.strokeRect(px + 6, py + 6, cellW - 12, cellH - 12);
        hCtx.fillStyle = col; hCtx.fillRect(px + 6, py + 6, cellW - 12, 4);
        hCtx.font = "bold 12px ui-monospace, monospace"; hCtx.textAlign = "center"; hCtx.fillStyle = "#eef6ff";
        hCtx.fillText(mc ? mc.short : def.short, px + cellW * 0.5, py + cellH * 0.5 - 2);
        hCtx.font = "12px ui-monospace, monospace"; hCtx.fillStyle = col;
        hCtx.fillText(mc ? "MEGACORP" : cell.isHomeBase ? `HQ Lv.${cell.level}` : `Lv.${cell.level}`, px + cellW * 0.5, py + cellH * 0.5 + 14);
        hCtx.restore();
      }
    }
  }

  for (const l of hubStats.comboLinks) {
    const x1 = ox + (l.x1 + 0.5) * cellW, y1 = oy + (l.y1 + 0.5) * cellH, x2 = ox + (l.x2 + 0.5) * cellW, y2 = oy + (l.y2 + 0.5) * cellH;
    hCtx.save(); hCtx.strokeStyle = l.color; hCtx.lineWidth = 2.5; hCtx.setLineDash([5, 4]); hCtx.lineDashOffset = -(now * 0.02);
    hCtx.beginPath(); hCtx.moveTo(x1, y1); hCtx.lineTo(x2, y2); hCtx.stroke(); hCtx.restore();
  }
  for (const v of game.hubVisitors) {
    const vx = ox + v.x * cellW, vy = oy + v.y * cellH;
    hCtx.save(); hCtx.fillStyle = v.color; hCtx.beginPath(); hCtx.arc(vx, vy, v.isRunner ? 5.5 : 3.5, 0, Math.PI * 2); hCtx.fill();
    if (v.isRunner) { hCtx.strokeStyle = "#fff"; hCtx.lineWidth = 1.5; hCtx.stroke(); }
    hCtx.restore();
  }
  for (const p of game.hubPopups) {
    const t = p.age / p.dur, px = ox + p.gx * cellW, py = oy + p.gy * cellH - t * 24;
    hCtx.save(); hCtx.globalAlpha = Math.max(0, 1 - t * t);
    hCtx.font = "bold 12px ui-monospace, monospace"; hCtx.textAlign = "center";
    hCtx.fillStyle = "#000"; hCtx.fillText(p.text, px + 1, py + 1);
    hCtx.fillStyle = p.color; hCtx.fillText(p.text, px, py); hCtx.restore();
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
      hint.innerHTML = `<strong style="color:${mc ? mc.color : def.color}">${mc ? mc.name : `${def.name} Lv.${cell.level}`}${cell.isHomeBase ? " [HOME BASE]" : ""}</strong> — Visits: ${cell.visits}`;
    } else hint.textContent = `Empty Plot (${gx + 1},${gy + 1}) — Click to build`;
    hint.classList.remove("hidden");
  } else { game.hoveredPlot = null; hint.classList.add("hidden"); }
});
hCanvas.addEventListener("pointerleave", () => { game.hoveredPlot = null; document.getElementById("hub-hover-hint").classList.add("hidden"); });
hCanvas.addEventListener("pointerdown", e => {
  const rect = hCanvas.getBoundingClientRect(), { cellW, cellH, ox, oy } = hubMetrics();
  const gx = Math.floor((e.clientX - rect.left - ox) / cellW), gy = Math.floor((e.clientY - rect.top - oy) / cellH);
  if (gx >= 0 && gy >= 0 && gx < HUB_COLS && gy < HUB_ROWS) { game.selectedPlot = { x: gx, y: gy }; setHubSideTab("build"); renderHubSidebar(); }
});
