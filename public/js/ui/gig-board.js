// js/ui/gig-board.js - UI renderers: gig board
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

function renderGigBoard() {
  if (game.mode !== "management" || game.mtab !== "gigs") return;
  const el = document.getElementById("gig-board-content"), bm = computeTotalMods();

  const visibleStatic = STATIC_GIGS.filter(g => !g.reqMegacorp || game.evolvedMegacorps.has(g.reqMegacorp));
  const staticHtml = visibleStatic.map(g => {
    const cleared = game.clearedGigs.has(g.id), fx = FIXERS[g.fixer], repAmt = Math.round(g.repReward * (1 + bm.repMult));
    return `<div class="p-3 rounded bg-[var(--card)] border flex flex-col justify-between gap-2.5" style="border-color:${g.color}77">
      <div class="space-y-1">
        <div class="flex items-center justify-between gap-1">
          <span class="font-mono text-xs font-bold" style="color:${g.color}">${g.name}</span>
          <span class="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--content)] border border-[var(--border)]">${g.waves}W • T${g.baseThreat}</span>
        </div>
        <div class="text-xs font-mono" style="color:${fx.color}">Fixer: <strong>${fx.name}</strong> (+${repAmt} Rep)</div>
        <p class="text-xs text-[var(--muted-foreground)]">${g.desc}</p>
        <div class="text-xs font-mono" style="color:#ffbe2e;">${g.rewardHint}${cleared ? " • [CLEARED]" : " • [FIRST-CLEAR +1 CORE/EA]"}</div>
      </div>
      <button data-launch-static="${g.id}" class="w-full px-3 py-1.5 rounded text-xs font-mono font-bold bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 cursor-pointer">▶ DEPLOY (${g.waves} Waves)</button>
    </div>`;
  }).join("");

  const dynHtml = game.dynamicGigs.map(g => {
    const fx = FIXERS[g.fixer], repAmt = Math.round(g.repReward * (1 + bm.repMult));
    return `<div class="p-3 rounded bg-[var(--card)] border border-[var(--border)] flex flex-col justify-between gap-2">
      <div class="space-y-1">
        <div class="flex items-center justify-between gap-1">
          <span class="font-mono text-xs font-bold" style="color:${fx.color}">${g.name}</span>
          <span class="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--content)] border border-[var(--border)]">${g.waves}W • T${g.baseThreat}</span>
        </div>
        <div class="text-xs font-mono" style="color:${fx.color}">Fixer: <strong>${fx.name}</strong> (+${repAmt} Rep)</div>
        <div class="text-xs font-mono" style="color:#b46eff;">Mutator: ${g.mutator.label}</div>
        <p class="text-xs text-[var(--muted-foreground)]">${g.mutator.desc}</p>
      </div>
      <button data-launch-dyn="${g.id}" class="w-full px-3 py-1.5 rounded text-xs font-mono font-bold bg-[var(--content)] border border-[var(--warning)] text-[var(--warning)] hover:bg-[var(--warning)]/15 cursor-pointer">▶ ACCEPT CONTRACT</button>
    </div>`;
  }).join("");

  const visibleTakedowns = CORP_TAKEDOWNS.filter(td => game.evolvedMegacorps.size >= td.reqMegacorpCount);
  const takedownHtml = visibleTakedowns.length ? visibleTakedowns.map(td => {
    const best = game.takedownProgress[td.id] || 0, resumeWave = Math.min(td.waves, best + 1);
    const unlockedWings = Math.min(10, Math.floor(best / 100) + 1);
    return `<div class="p-4 rounded bg-[var(--card)] border-2 space-y-3" style="border-color:${td.color}">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div><div class="font-mono text-sm font-bold" style="color:${td.color}">☠ ${td.name} (1,000 WAVES)</div><div class="text-xs text-[var(--muted-foreground)]">${td.desc}</div></div>
        <div class="font-mono text-xs px-2.5 py-1 rounded bg-[var(--content)] border border-[var(--border)] tabular-nums">Progress: <strong style="color:${td.color}">${best} / 1000</strong></div>
      </div>
      <div class="w-full h-2 rounded bg-[var(--background)] border border-[var(--border)] overflow-hidden"><div class="h-full" style="width:${(best / 10).toFixed(1)}%;background:${td.color};"></div></div>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1">${Array.from({ length: unlockedWings }, (_, si) => `<button data-launch-td="${td.id}" data-tdwave="${si * 100 + 1}" class="px-2 py-1 rounded text-xs font-mono bg-[var(--content)] border border-[var(--border)] hover:border-[var(--primary)] cursor-pointer">Wing ${si + 1} (F${si * 100 + 1})</button>`).join("")}</div>
        <button data-launch-td="${td.id}" data-tdwave="${resumeWave}" class="px-4 py-1.5 rounded text-xs font-mono font-bold cursor-pointer hover:opacity-90" style="background:${td.color};color:#fff;">▶ ${best > 0 ? `RESUME (FLOOR ${resumeWave})` : "BREACH FLOOR 1 / 1000"}</button>
      </div>
    </div>`;
  }).join("") : `<div class="p-4 rounded bg-[var(--card)] border border-dashed border-[var(--border)] text-center text-xs font-mono text-[var(--muted-foreground)]">[ENCRYPTED MEGACORP SIGNALS] — Grow your Sprawl organically to uncover 1,000-Wave Endgame Corp Takedowns...</div>`;

  el.innerHTML = `
    <div class="p-3 rounded bg-[var(--card)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
      <span class="font-bold text-[var(--primary)]">FIXER STANDING:</span>
      <div class="flex flex-wrap gap-2">${FIXER_LIST.map(fx => `<span class="px-2 py-0.5 rounded bg-[var(--content)] border border-[var(--border)]" style="color:${fx.color};">${fx.name}: <strong>${game.fixerRep[fx.id] || 0}</strong></span>`).join("")}</div>
    </div>
    <div class="space-y-2"><div class="font-mono text-xs font-bold text-[var(--primary)]">STATIC FIXER GIGS</div><div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">${staticHtml}</div></div>
    <div class="space-y-2"><div class="flex items-center justify-between"><span class="font-mono text-xs font-bold text-[var(--warning)]">DYNAMIC FIXER CONTRACTS</span><button id="btn-refresh-dyn" class="px-2.5 py-1 rounded text-xs font-mono bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)] cursor-pointer">Refresh Feed (¥30)</button></div><div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">${dynHtml}</div></div>
    <div class="space-y-2"><div class="font-mono text-xs font-bold" style="color:#ff5cc5;">ENDGAME CORP TAKEDOWNS (1,000-WAVE RAIDS)</div><div class="space-y-2.5">${takedownHtml}</div></div>`;

  el.querySelectorAll("[data-launch-static]").forEach(b => b.addEventListener("click", () => { const g = STATIC_GIGS.find(x => x.id === b.dataset.launchStatic); if (g) startGig(g, 1); }));
  el.querySelectorAll("[data-launch-dyn]").forEach(b => b.addEventListener("click", () => { const g = game.dynamicGigs.find(x => x.id === b.dataset.launchDyn); if (g) startGig(g, 1); }));
  el.querySelectorAll("[data-launch-td]").forEach(b => b.addEventListener("click", () => { const td = CORP_TAKEDOWNS.find(x => x.id === b.dataset.launchTd); if (td) startGig(td, Number(b.dataset.tdwave) || 1); }));
  document.getElementById("btn-refresh-dyn").addEventListener("click", () => { if (game.nuyen < 30) return; game.nuyen -= 30; game.dynamicGigs = generateDynamicGigs(); renderGigBoard(); refreshHeader(); });
}
