// js/render/combat-canvas.js - Scrolling 3-range-band Neo-Arcade combat belt canvas
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// =========================================================================
// 16. CANVASES (COMBAT BELT, SPRAWL DISTRICT, 8x8 CARTESIAN CLASS LICENSE BOARD)
// =========================================================================
const cCanvas = document.getElementById("combat-canvas"), cCtx = cCanvas.getContext("2d");

function drawCombatPill(ctx, x, y, w, h, r) {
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

function drawCombatScene(now) {
  if (game.mode !== "combat") return;
  const host = cCanvas.parentElement || cCanvas;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.min(4096, Math.max(0, host.clientWidth || cCanvas.clientWidth));
  const ch = Math.min(4096, Math.max(0, host.clientHeight || cCanvas.clientHeight));
  if (!cw || !ch) return;
  const tw = Math.floor(cw * dpr), th = Math.floor(ch * dpr);
  if (cCanvas.width !== tw || cCanvas.height !== th) { cCanvas.width = tw; cCanvas.height = th; }
  cCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const surgeActive = game.gigRun && game.gigRun.surgeTimer > 0;

  // Cyberpunk skyline backdrop
  const sky = cCtx.createLinearGradient(0, 0, 0, ch);
  sky.addColorStop(0, "#070b18");
  sky.addColorStop(0.65, surgeActive ? "#1c172c" : "#0e172f");
  sky.addColorStop(1, "#141f3a");
  cCtx.fillStyle = sky;
  cCtx.fillRect(0, 0, cw, ch);

  const groundY = ch * 0.76, para = (game.scrollOffset * 0.5) % 90;
  for (let x = -90; x < cw + 90; x += 90) {
    const idx = Math.floor(x / 90);
    const bx = x - para, bh = 42 + ((Math.abs(idx) * 37) % 74);
    cCtx.fillStyle = "#101a33";
    cCtx.fillRect(bx, groundY - bh, 64, bh);
    cCtx.fillStyle = (idx % 2 === 0) ? "rgba(28,242,255,0.22)" : "rgba(255,79,163,0.18)";
    cCtx.fillRect(bx + 8, groundY - bh + 10, 48, 3);
  }

  // 3 Range Bands on the combat belt floor + crisp vertical dividers & pill labels
  const bands = [
    { x0: 0.02, x1: 0.24, label: "LONG • DECK / RELIC", col: "rgba(28,242,255,0.10)", tc: "#2ee6ff" },
    { x0: 0.24, x1: 0.46, label: "MID • FIREARMS",      col: "rgba(255,170,28,0.10)", tc: "#ffba3b" },
    { x0: 0.46, x1: 0.67, label: "CLOSE • MELEE",       col: "rgba(40,232,138,0.10)", tc: "#28e88a" },
  ];
  for (const b of bands) {
    const bx = cw * b.x0, bw = cw * (b.x1 - b.x0);
    cCtx.fillStyle = b.col;
    cCtx.fillRect(bx, groundY, bw, ch - groundY);

    // Subtle vertical lane boundary ticks
    cCtx.save();
    cCtx.strokeStyle = `${b.tc}44`;
    cCtx.lineWidth = 1.2;
    cCtx.setLineDash([4, 4]);
    cCtx.beginPath();
    cCtx.moveTo(bx + bw, groundY - 12);
    cCtx.lineTo(bx + bw, ch);
    cCtx.stroke();
    cCtx.restore();

    // Crisp bottom pill label for each Range Band
    cCtx.save();
    cCtx.font = `700 10.5px "Chakra Petch", ui-sans-serif, sans-serif`;
    const lw = cCtx.measureText(b.label).width + 14;
    const lx = bx + bw * 0.5 - lw * 0.5;
    const ly = ch - 23;
    drawCombatPill(cCtx, lx, ly, lw, 18, 5);
    cCtx.fillStyle = "rgba(9, 14, 29, 0.84)";
    cCtx.fill();
    cCtx.strokeStyle = `${b.tc}77`;
    cCtx.lineWidth = 1.1;
    cCtx.stroke();
    cCtx.textAlign = "center";
    cCtx.textBaseline = "middle";
    cCtx.fillStyle = b.tc;
    cCtx.fillText(b.label, bx + bw * 0.5, ly + 9.5);
    cCtx.restore();
  }

  // Ground rail + scrolling perspective grid
  cCtx.strokeStyle = surgeActive ? "rgba(255,170,28,0.75)" : "rgba(28,242,255,0.32)";
  cCtx.lineWidth = surgeActive ? 2.8 : 2;
  cCtx.beginPath(); cCtx.moveTo(0, groundY); cCtx.lineTo(cw, groundY); cCtx.stroke();
  cCtx.strokeStyle = "rgba(28,242,255,0.12)"; cCtx.lineWidth = 1;
  for (let x = -48; x < cw + 48; x += 48) {
    const gx = x - game.scrollOffset;
    cCtx.beginPath(); cCtx.moveTo(gx, groundY); cCtx.lineTo(gx - 22, ch); cCtx.stroke();
  }

  // Active Runners
  for (const r of activeRunners()) {
    const rangeId = runnerWeaponRange(r);
    const rx = cw * r.posX + (r.animLunge * (rangeId === "melee" ? 14 : 6));
    const ry = groundY - 4, rc = RANGE_CLASSES[rangeId];
    cCtx.save();
    if (r.hp <= 0) cCtx.globalAlpha = 0.25;
    cCtx.fillStyle = "rgba(0,0,0,0.45)";
    cCtx.beginPath(); cCtx.ellipse(rx, ry + 2, 16, 5, 0, 0, Math.PI * 2); cCtx.fill();

    if (r.castGlow > 0) {
      cCtx.strokeStyle = r.accent; cCtx.lineWidth = 2.2;
      cCtx.beginPath(); cCtx.arc(rx, ry - 26, 22 + (1 - r.castGlow) * 15, 0, Math.PI * 2); cCtx.stroke();
    }

    // Runner body & visor
    drawCombatPill(cCtx, rx - 12, ry - 38, 24, 34, 4);
    cCtx.fillStyle = r.body; cCtx.fill();
    cCtx.strokeStyle = r.accent; cCtx.lineWidth = 2; cCtx.stroke();

    drawCombatPill(cCtx, rx - 8, ry - 49, 16, 11, 3);
    cCtx.fillStyle = r.accent; cCtx.fill();
    cCtx.fillStyle = "#ffffff"; cCtx.fillRect(rx + 1, ry - 45, 7, 3);

    // Runner Nameplate + Framed HP Bar
    cCtx.font = `700 11px "Chakra Petch", ui-sans-serif, sans-serif`;
    cCtx.textAlign = "center"; cCtx.textBaseline = "bottom";
    cCtx.fillStyle = "#060a14"; cCtx.fillText(r.name, rx + 1, ry - 60);
    cCtx.fillStyle = rc.color; cCtx.fillText(r.name, rx, ry - 61);

    const hpPct = Math.max(0, r.hp / Math.max(1, r.maxHp));
    cCtx.fillStyle = "#0b1120"; cCtx.fillRect(rx - 20, ry - 58, 40, 5);
    cCtx.fillStyle = hpPct < 0.3 ? "#ff4d6d" : hpPct < 0.65 ? "#ffbe2e" : "#28e88a";
    cCtx.fillRect(rx - 19, ry - 57, 38 * hpPct, 3);
    cCtx.restore();
  }

  // Hostiles + Color-Coded Status Effect Pills
  const STATUS_STYLE = {
    STUN:  { bg: "#2e1240", border: "#c06cff", text: "#e6b8ff" },
    SLOW:  { bg: "#0e293d", border: "#38c0ff", text: "#9ce3ff" },
    JAM:   { bg: "#382208", border: "#ffaa24", text: "#ffd480" },
    EXP:   { bg: "#3b0c1c", border: "#ff4d6d", text: "#ff9cb0" },
    BLEED: { bg: "#360a12", border: "#ff334b", text: "#ff8896" },
    SHRED: { bg: "#381c08", border: "#ff7847", text: "#ffb396" },
  };

  for (const e of game.enemies) {
    if (e.hp <= 0) continue;
    const ex = cw * e.x, ey = e.hover ? groundY - 46 + Math.sin(now * 0.006 + ex) * 5 : groundY - 4;
    cCtx.save();
    cCtx.fillStyle = "rgba(0,0,0,0.42)";
    cCtx.beginPath(); cCtx.ellipse(ex, groundY + 2, e.w * 0.58, 5, 0, 0, Math.PI * 2); cCtx.fill();

    drawCombatPill(cCtx, ex - e.w * 0.5, ey - e.h, e.w, e.h, 4);
    cCtx.fillStyle = e.hitFlash > 0 ? "#ffffff" : "#211528";
    cCtx.fill();
    cCtx.strokeStyle = e.stun > 0 ? "#c06cff" : e.cripple > 0 ? "#38c0ff" : e.color;
    cCtx.lineWidth = e.isBoss ? 3 : 2;
    cCtx.stroke();

    cCtx.fillStyle = e.color;
    cCtx.fillRect(ex - e.w * 0.35, ey - e.h + 8, e.w * 0.45, 4);

    // Framed Enemy HP bar
    const bw = e.isBoss ? 64 : 38;
    const hpPct = Math.max(0, e.hp / Math.max(1, e.maxHp));
    cCtx.fillStyle = "#0b1120";
    cCtx.fillRect(ex - bw * 0.5 - 1, ey - e.h - 13, bw + 2, 7);
    cCtx.fillStyle = e.isBoss ? "#ff4fa3" : "#ff4d6d";
    cCtx.fillRect(ex - bw * 0.5, ey - e.h - 12, bw * hpPct, 5);

    if (e.isBoss) {
      cCtx.font = `700 10px "Chakra Petch", ui-sans-serif, sans-serif`;
      cCtx.textAlign = "center"; cCtx.textBaseline = "bottom";
      cCtx.fillStyle = "#ff80d0";
      cCtx.fillText("★ BOSS", ex, ey - e.h - 16);
    }

    // Color-Coded Status Effect Badges (Stun, Cripple/Slow, Suppress/Jam, Exposed, Bleed, Armor Shred)
    const tags = [];
    if (e.stun > 0) tags.push("STUN");
    if (e.cripple > 0) tags.push("SLOW");
    if (e.suppress > 0) tags.push("JAM");
    if (e.exposed > 0) tags.push("EXP");
    if (e.bleedTimer > 0) tags.push("BLEED");
    if (e.shred > 0) tags.push("SHRED");

    if (tags.length) {
      const shown = tags.slice(0, 3);
      cCtx.font = `700 9.5px "JetBrains Mono", ui-monospace, monospace`;
      const gap = 3;
      const widths = shown.map(t => cCtx.measureText(t).width + 8);
      const totalW = widths.reduce((a, b) => a + b, 0) + gap * (shown.length - 1);
      let sx = ex - totalW * 0.5;
      const sy = ey - e.h - (e.isBoss ? 44 : 30);
      for (let i = 0; i < shown.length; i++) {
        const st = STATUS_STYLE[shown[i]] || STATUS_STYLE.EXP;
        drawCombatPill(cCtx, sx, sy, widths[i], 14, 4);
        cCtx.fillStyle = st.bg; cCtx.fill();
        cCtx.strokeStyle = st.border; cCtx.lineWidth = 1; cCtx.stroke();
        cCtx.textAlign = "center"; cCtx.textBaseline = "middle";
        cCtx.fillStyle = st.text;
        cCtx.fillText(shown[i], sx + widths[i] * 0.5, sy + 7.5);
        sx += widths[i] + gap;
      }
    }
    cCtx.restore();
  }

  // Projectiles & Beams
  for (const p of game.projectiles) {
    const t = Math.min(1, p.age / p.dur), x1 = cw * p.fromX, x2 = cw * p.toX, py = ch * p.targetY;
    cCtx.save(); cCtx.strokeStyle = p.color; cCtx.shadowColor = p.color; cCtx.shadowBlur = 9;
    if (p.style === "slash") { cCtx.lineWidth = 3.5; cCtx.beginPath(); cCtx.arc(x2 - 8, py, 20, -1.0 + t * 0.6, 0.8 + t * 0.6); cCtx.stroke(); }
    else if (p.style === "beam" || p.style === "arc") { cCtx.lineWidth = p.style === "beam" ? 3.5 : 2.5; cCtx.globalAlpha = 1 - t * 0.7; cCtx.beginPath(); cCtx.moveTo(x1, py); if (p.style === "arc") cCtx.lineTo((x1 + x2) * 0.5, py - 18 + Math.sin(t * 25) * 10); cCtx.lineTo(x2, py); cCtx.stroke(); }
    else { const cx = x1 + (x2 - x1) * t; cCtx.fillStyle = p.color; cCtx.beginPath(); cCtx.arc(cx, py, 4, 0, Math.PI * 2); cCtx.fill(); }
    cCtx.restore();
  }

  // Crisp Floating Damage & Status Numbers
  for (const pop of game.popups) {
    const t = pop.age / pop.dur, px = cw * pop.nx, py = ch * pop.ny - t * 28;
    cCtx.save(); cCtx.globalAlpha = Math.max(0, 1 - t * t);
    cCtx.font = `700 12px "JetBrains Mono", ui-monospace, monospace`;
    cCtx.textAlign = "center"; cCtx.textBaseline = "middle";
    cCtx.fillStyle = "rgba(4, 8, 18, 0.9)"; cCtx.fillText(pop.text, px + 1.2, py + 1.2);
    cCtx.fillStyle = pop.color; cCtx.fillText(pop.text, px, py);
    cCtx.restore();
  }
}
