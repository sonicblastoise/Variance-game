// js/data/fixers.js - Fixers & reputation system
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// =========================================================================
// 1. FIXERS & REPUTATION SYSTEM
// =========================================================================
const FIXERS = {
  valkyrie: { id: "valkyrie", name: "Valkyrie",  short: "Valkyrie",  title: "Arms & Merc Fixer", color: "#ff5566" },
  ironjaw:  { id: "ironjaw",  name: "Iron-Jaw",  short: "Iron-Jaw",  title: "Street & Pit Fixer", color: "#ff8c38" },
  chrome:   { id: "chrome",   name: "Dr. Chrome",short: "Dr. Chrome",title: "Bio & Mod Fixer",   color: "#24ff8a" },
  zerobyte: { id: "zerobyte", name: "Zero-Byte", short: "Zero-Byte", title: "Matrix Data Fixer", color: "#1cf2ff" },
};
const FIXER_LIST = Object.values(FIXERS);

// =========================================================================
