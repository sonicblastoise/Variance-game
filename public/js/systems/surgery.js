// js/systems/surgery.js - Cross-board neural surgery
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// 11. CROSS-BOARD NEURAL SURGERY (Mod Slot + Heavy Resources + 6 Days + Random Slot Degradation!)
// =========================================================================
function canStartCrossBoard(r, targetBoardId) {
  if (!r || !CLASS_BOARDS[targetBoardId]) return { ok: false, reason: "Invalid board" };
  if (r.isPreview) return { ok: false, reason: "Recruit to Bench first" };
  if (r.unlockedBoards.has(targetBoardId)) return { ok: false, reason: "Already unlocked" };
  if (r.crossBoardJob) return { ok: false, reason: `In Surgery (${r.crossBoardJob.daysLeft}d left)` };
  if (game.activeIds.includes(r.id) && game.activeIds.length <= 1) return { ok: false, reason: "Need ≥2 Active Runners (surgery benches Runner for 6 Days)" };
  if (runnerFreeModSlots(r) < 1) return { ok: false, reason: "Requires 1 open Mod Slot (Lv.3 Ripperdoc adds +1)" };
  if (game.nuyen < CROSS_BOARD_COST.nuyen) return { ok: false, reason: `Needs ¥${CROSS_BOARD_COST.nuyen} Squad Nuyen` };
  if (r.shards < CROSS_BOARD_COST.shards) return { ok: false, reason: `Needs ${CROSS_BOARD_COST.shards} Personal Shards` };
  if (r.cores < CROSS_BOARD_COST.cores) return { ok: false, reason: `Needs ${CROSS_BOARD_COST.cores} Personal Black-ICE Cores` };
  return { ok: true, reason: "Ready for Neural Surgery" };
}

function startCrossBoardSurgery(r, targetBoardId) {
  const chk = canStartCrossBoard(r, targetBoardId);
  if (!chk.ok) { showToast(chk.reason.toUpperCase(), "#ff5566"); return false; }

  game.nuyen -= CROSS_BOARD_COST.nuyen;
  r.shards -= CROSS_BOARD_COST.shards;
  r.cores -= CROSS_BOARD_COST.cores;
  r.usedModSlotsForCross++;

  // Pick a random equipment slot to suffer permanent Degradation on this Runner!
  const allSlots = ["weapon", "rig", "armor"];
  const nonDeg = allSlots.filter(s => !r.degradedSlots.has(s));
  const chosenSlot = nonDeg.length ? nonDeg[Math.floor(Math.random() * nonDeg.length)] : allSlots[Math.floor(Math.random() * allSlots.length)];
  r.degradedSlots.add(chosenSlot);

  // Bench Runner during 6-day neural rewiring recovery
  game.activeIds = game.activeIds.filter(id => id !== r.id);
  r.crossBoardJob = { targetBoard: targetBoardId, daysLeft: CROSS_BOARD_COST.days, degradedSlot: chosenSlot };

  queueDiscovery(
    "CROSS-BOARD SURGERY INITIATED",
    `${r.name} → ${CLASS_BOARDS[targetBoardId].name}`,
    `${r.name} sacrificed 1 Mod Slot and entered a 6-Day neural rewiring recovery. Trauma side-effect: ${r.name}'s ${chosenSlot.toUpperCase()} slot now suffers combat Degradation and will require periodic repair!`,
    `Complete 6 Days (Gigs) to finish integration • Benched during recovery`,
    "#ff5cc5"
  );
  refreshAllUi();
  return true;
}

// =========================================================================
