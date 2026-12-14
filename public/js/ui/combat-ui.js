// js/ui/combat-ui.js - UI renderers: combat UI, item formatting, tab switching, refreshAllUi
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

function refreshCombatUi() {
  const run = game.gigRun; if (!run) return;
  const fx = FIXERS[run.def.fixer] || FIXERS.valkyrie;
  document.getElementById("gig-live-title").textContent = run.def.name.toUpperCase();
  const fxEl = document.getElementById("gig-live-fixer");
  fxEl.textContent = fx.short.toUpperCase(); fxEl.style.color = fx.color; fxEl.style.borderColor = `${fx.color}66`;
  document.getElementById("gig-live-wave").textContent = `WAVE ${run.wave} / ${run.maxWaves}`;
  document.getElementById("haul-nuyen").textContent = run.haul.nuyen;
  document.getElementById("haul-shards").textContent = run.haul.shardsPerRunner;
  document.getElementById("haul-cores").textContent = run.haul.coresPerRunner;
  document.getElementById("haul-items").textContent = run.haul.items;
  document.getElementById("combat-dps").textContent = Math.round(game.totalDps);

  const mutEl = document.getElementById("gig-live-mutator");
  if (run.def.mutator) { mutEl.textContent = run.def.mutator.label; mutEl.classList.remove("hidden"); } else mutEl.classList.add("hidden");
  const cpEl = document.getElementById("gig-live-checkpoint");
  if (run.def.category === "takedown") { cpEl.textContent = `Saved CP: F${game.takedownProgress[run.def.id] || 0} • Next: F${Math.ceil(run.wave / 10) * 10}`; cpEl.classList.remove("hidden"); }
  else cpEl.classList.add("hidden");

  const surgeBtn = document.getElementById("btn-tactical-surge");
  if (run.surgeTimer > 0) { surgeBtn.disabled = true; surgeBtn.textContent = `⚡ OVERDRIVE (${run.surgeTimer.toFixed(1)}s)`; surgeBtn.style.borderColor = "#ffaa1c"; surgeBtn.style.color = "#ffaa1c"; surgeBtn.className = "px-3 py-1.5 rounded text-xs font-mono font-bold border bg-[var(--card)]/90"; }
  else if (run.surgeCharge >= 100) { surgeBtn.disabled = false; surgeBtn.textContent = "⚡ TRIGGER OVERDRIVE SURGE!"; surgeBtn.style.borderColor = "#ffaa1c"; surgeBtn.style.color = "#070b15"; surgeBtn.style.background = "#ffaa1c"; surgeBtn.className = "px-3 py-1.5 rounded text-xs font-mono font-bold border cursor-pointer hover:opacity-90"; }
  else { surgeBtn.disabled = true; surgeBtn.textContent = `OVERDRIVE SURGE (${Math.floor(run.surgeCharge)}%)`; surgeBtn.style.borderColor = ""; surgeBtn.style.color = ""; surgeBtn.style.background = ""; surgeBtn.className = "px-3 py-1.5 rounded text-xs font-mono font-bold border cursor-not-allowed opacity-60 bg-[var(--card)]/90 border-[var(--border)]"; }

  document.getElementById("combat-squad-cards").innerHTML = activeRunners().map(r => {
    const rc = RANGE_CLASSES[runnerWeaponRange(r)], hpPct = Math.max(0, Math.round((r.hp / Math.max(1, r.maxHp)) * 100));
    const stance = SKILL_STANCES.find(s => s.id === r.stance) || SKILL_STANCES[0];
    return `<div class="p-2 rounded bg-[var(--content)] border border-[var(--border)] space-y-1 text-xs font-mono">
      <div class="flex items-center justify-between gap-1"><span class="font-bold truncate" style="color:${r.accent}">${r.name}</span><span class="px-1 rounded text-xs" style="background:${rc.color}22;color:${rc.color};">${rc.short}</span></div>
      <div class="w-full h-1.5 rounded bg-[var(--background)] overflow-hidden"><div class="h-full" style="width:${hpPct}%;background:#24ff8a;"></div></div>
      <div class="w-full h-1 rounded bg-[var(--background)] overflow-hidden"><div class="h-full" style="width:${Math.round(r.sigCharge)}%;background:${r.accent};"></div></div>
      <div class="flex justify-between text-[var(--muted-foreground)] tabular-nums"><span>${Math.round(r.hp)}/${r.maxHp}</span><span style="color:${r.accent}">${Math.round(r.dps)}/s</span></div>
      <div class="text-[var(--muted-foreground)] truncate">${r.signature} R${r.skillRank} • ${r.committedElement ? ELEMENTS[r.committedElement].name : stance.name}</div>
    </div>`;
  }).join("");
}

function formatItemStats(it) {
  const p = [];
  if (it.stats.dmg) p.push(`+${it.stats.dmg} DMG`); if (it.stats.hp) p.push(`+${it.stats.hp} HP`);
  if (it.stats.armor) p.push(`+${it.stats.armor} ARM`); if (it.stats.crit) p.push(`+${it.stats.crit}% CRIT`);
  if (it.stats.haste) p.push(`+${it.stats.haste}% HASTE`); if (it.stats.skill) p.push(`+${it.stats.skill}% SKILL`);
  return p.join(" • ");
}

function setManagementTab(tab) {
  game.mtab = tab;
  for (const k of ["district", "training", "boards", "squad", "gigs"]) document.getElementById(`mpanel-${k}`).classList.toggle("hidden", k !== tab);
  document.querySelectorAll(".mtab-btn").forEach(btn => {
    const act = btn.dataset.mtab === tab;
    btn.style.borderColor = act ? "var(--primary)" : "transparent";
    btn.style.color = act ? "var(--primary)" : "var(--muted-foreground)";
  });
  if (tab === "boards") fitClassBoard();
  refreshAllUi();
}

function refreshAllUi() {
  refreshHeader();
  if (game.mode === "combat") { refreshCombatUi(); return; }
  if (game.mtab === "district") renderHubSidebar();
  if (game.mtab === "training") renderTrainingTab();
  if (game.mtab === "boards") renderNodeInspector();
  if (game.mtab === "squad") renderInventoryTab();
  if (game.mtab === "gigs") renderGigBoard();
}
