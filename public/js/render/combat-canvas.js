// js/render/combat-canvas.js - Combat belt canvas
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// =========================================================================
// 16. CANVASES (COMBAT BELT, SPRAWL DISTRICT, 8x8 CARTESIAN CLASS LICENSE BOARD)
// =========================================================================
const cCanvas = document.getElementById("combat-canvas"), cCtx = cCanvas.getContext("2d");
function drawCombatScene(now) {
  if (game.mode !== "combat") return;
  const dpr = window.devicePixelRatio || 1, cw = cCanvas.clientWidth, ch = cCanvas.clientHeight;
  if (!cw || !ch) return;
  if (cCanvas.width !== Math.floor(cw * dpr) || cCanvas.height !== Math.floor(ch * dpr)) { cCanvas.width = Math.floor(cw * dpr); cCanvas.height = Math.floor(ch * dpr); }
  cCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const sky = cCtx.createLinearGradient(0, 0, 0, ch);
  sky.addColorStop(0, "#070b15"); sky.addColorStop(0.66, "#0d162a"); sky.addColorStop(1, "#131c32");
  cCtx.fillStyle = sky; cCtx.fillRect(0, 0, cw, ch);

  const groundY = ch * 0.78, para = (game.scrollOffset * 0.5) % 90;
  cCtx.fillStyle = "#101a30";
  for (let x = -90; x < cw + 90; x += 90) {
    const bx = x - para, bh = 40 + ((Math.abs(Math.floor(x / 90)) * 37) % 72);
    cCtx.fillRect(bx, groundY - bh, 64, bh);
    cCtx.fillStyle = (Math.floor(x / 90) % 2 === 0) ? "rgba(28,242,255,0.22)" : "rgba(255,45,168,0.18)";
    cCtx.fillRect(bx + 8, groundY - bh + 10, 48, 3);
    cCtx.fillStyle = "#101a30";
  }

  const bands = [
    { x0: 0.02, x1: 0.24, label: "LONG: DECK / RELIC", col: "rgba(28,242,255,0.08)", tc: "#1cf2ff" },
    { x0: 0.24, x1: 0.46, label: "MID: FIREARMS",      col: "rgba(255,170,28,0.08)", tc: "#ffaa1c" },
    { x0: 0.46, x1: 0.67, label: "CLOSE: MELEE",       col: "rgba(36,255,138,0.08)", tc: "#24ff8a" },
  ];
  for (const b of bands) {
    cCtx.fillStyle = b.col; cCtx.fillRect(cw * b.x0, groundY, cw * (b.x1 - b.x0), ch - groundY);
    cCtx.font = "bold 12px ui-monospace, monospace"; cCtx.textAlign = "center"; cCtx.fillStyle = b.tc;
    cCtx.fillText(b.label, cw * ((b.x0 + b.x1) * 0.5), ch - 8);
  }

  cCtx.strokeStyle = "rgba(28,242,255,0.26)"; cCtx.lineWidth = 2;
  cCtx.beginPath(); cCtx.moveTo(0, groundY); cCtx.lineTo(cw, groundY); cCtx.stroke();
  cCtx.strokeStyle = "rgba(28,242,255,0.12)"; cCtx.lineWidth = 1;
  for (let x = -48; x < cw + 48; x += 48) { const gx = x - game.scrollOffset; cCtx.beginPath(); cCtx.moveTo(gx, groundY); cCtx.lineTo(gx - 22, ch); cCtx.stroke(); }

  for (const r of activeRunners()) {
    const rx = cw * r.posX + (r.animLunge * (runnerWeaponRange(r) === "melee" ? 14 : 6));
    const ry = groundY - 4, rc = RANGE_CLASSES[runnerWeaponRange(r)];
    cCtx.save(); if (r.hp <= 0) cCtx.globalAlpha = 0.25;
    cCtx.fillStyle = "rgba(0,0,0,0.45)"; cCtx.beginPath(); cCtx.ellipse(rx, ry + 2, 16, 5, 0, 0, Math.PI * 2); cCtx.fill();
    if (r.castGlow > 0) { cCtx.strokeStyle = r.accent; cCtx.lineWidth = 2; cCtx.beginPath(); cCtx.arc(rx, ry - 26, 22 + (1 - r.castGlow) * 14, 0, Math.PI * 2); cCtx.stroke(); }
    cCtx.fillStyle = r.body; cCtx.strokeStyle = r.accent; cCtx.lineWidth = 2;
    cCtx.fillRect(rx - 12, ry - 38, 24, 34); cCtx.strokeRect(rx - 12, ry - 38, 24, 34);
    cCtx.fillStyle = r.accent; cCtx.fillRect(rx - 8, ry - 48, 16, 10);
    cCtx.fillStyle = "#fff"; cCtx.fillRect(rx + 1, ry - 45, 7, 3);
    cCtx.font = "bold 12px ui-monospace, monospace"; cCtx.textAlign = "center"; cCtx.fillStyle = rc.color;
    cCtx.fillText(r.name, rx, ry - 60);
    cCtx.fillStyle = "#162033"; cCtx.fillRect(rx - 18, ry - 56, 36, 4);
    cCtx.fillStyle = "#24ff8a"; cCtx.fillRect(rx - 18, ry - 56, 36 * Math.max(0, r.hp / Math.max(1, r.maxHp)), 4);
    cCtx.restore();
  }

  for (const e of game.enemies) {
    if (e.hp <= 0) continue;
    const ex = cw * e.x, ey = e.hover ? groundY - 46 + Math.sin(now * 0.006 + ex) * 5 : groundY - 4;
    cCtx.save();
    cCtx.fillStyle = "rgba(0,0,0,0.42)"; cCtx.beginPath(); cCtx.ellipse(ex, groundY + 2, e.w * 0.58, 5, 0, 0, Math.PI * 2); cCtx.fill();
    cCtx.fillStyle = e.hitFlash > 0 ? "#fff" : "#221626"; cCtx.strokeStyle = e.stun > 0 ? "#b46eff" : e.cripple > 0 ? "#66d9ff" : e.color; cCtx.lineWidth = e.isBoss ? 3 : 2;
    cCtx.fillRect(ex - e.w * 0.5, ey - e.h, e.w, e.h); cCtx.strokeRect(ex - e.w * 0.5, ey - e.h, e.w, e.h);
    cCtx.fillStyle = e.color; cCtx.fillRect(ex - e.w * 0.35, ey - e.h + 8, e.w * 0.45, 4);
    const bw = e.isBoss ? 58 : 34;
    cCtx.fillStyle = "#181d2c"; cCtx.fillRect(ex - bw * 0.5, ey - e.h - 11, bw, 5);
    cCtx.fillStyle = e.isBoss ? "#ff2da8" : "#ff4466"; cCtx.fillRect(ex - bw * 0.5, ey - e.h - 11, bw * Math.max(0, e.hp / e.maxHp), 5);
    // Status indicator tags above enemies (Cripple / Suppress / Exposed / Stun)
    const tags = [];
    if (e.stun > 0) tags.push("STUN");
    if (e.cripple > 0) tags.push("SLOW");
    if (e.suppress > 0) tags.push("JAM");
    if (e.exposed > 0) tags.push("EXP");
    if (tags.length) {
      cCtx.font = "bold 12px ui-monospace, monospace"; cCtx.textAlign = "center"; cCtx.fillStyle = "#ffbe2e";
      cCtx.fillText(tags.slice(0, 2).join(" "), ex, ey - e.h - 15);
    }
    cCtx.restore();
  }

  for (const p of game.projectiles) {
    const t = Math.min(1, p.age / p.dur), x1 = cw * p.fromX, x2 = cw * p.toX, py = ch * p.targetY;
    cCtx.save(); cCtx.strokeStyle = p.color; cCtx.shadowColor = p.color; cCtx.shadowBlur = 9;
    if (p.style === "slash") { cCtx.lineWidth = 3.5; cCtx.beginPath(); cCtx.arc(x2 - 8, py, 20, -1.0 + t * 0.6, 0.8 + t * 0.6); cCtx.stroke(); }
    else if (p.style === "beam" || p.style === "arc") { cCtx.lineWidth = p.style === "beam" ? 3.5 : 2.5; cCtx.globalAlpha = 1 - t * 0.7; cCtx.beginPath(); cCtx.moveTo(x1, py); if (p.style === "arc") cCtx.lineTo((x1 + x2) * 0.5, py - 18 + Math.sin(t * 25) * 10); cCtx.lineTo(x2, py); cCtx.stroke(); }
    else { const cx = x1 + (x2 - x1) * t; cCtx.fillStyle = p.color; cCtx.beginPath(); cCtx.arc(cx, py, 4, 0, Math.PI * 2); cCtx.fill(); }
    cCtx.restore();
  }

  for (const pop of game.popups) {
    const t = pop.age / pop.dur, px = cw * pop.nx, py = ch * pop.ny - t * 28;
    cCtx.save(); cCtx.globalAlpha = Math.max(0, 1 - t * t);
    cCtx.font = "bold 12px ui-monospace, monospace"; cCtx.textAlign = "center";
    cCtx.fillStyle = "#000"; cCtx.fillText(pop.text, px + 1, py + 1);
    cCtx.fillStyle = pop.color; cCtx.fillText(pop.text, px, py); cCtx.restore();
  }
}
