// js/data/home-bases.js - Four starter home bases
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// 2. FOUR STARTER HOME BASES (Furnish Basic Training + Unique Perks)
// =========================================================================
const HOME_BASES = [
  {
    id: "base_tavern", name: "Neon Tavern", facilityType: "tavern", color: "#ff9e44",
    tagline: "Generalist Crew & Fixer Standing",
    desc: "Start with a lively runner bar. Recruits are ready Day 1, Fixers pay extra Rep, and basic training covers balanced fundamentals.",
    perks: [
      "Starts with Neon Tavern built (hire Neophytes Day 1)",
      "+25% Fixer Rep rewards from all completed Gigs",
      "Basic Training: Street, Target & Tactical Drills",
    ],
    startNuyen: 250, startShards: 70, bonus: { repMult: 0.25 },
    basicDrills: [
      { id: "tav_bal", name: "Street Conditioning", energyCost: 24, nuyenCost: 18, color: "#ff9e44",
        desc: "Tavern Basic Drill: Balanced +2 DMG & +12 Max HP.",
        apply: (r, mult) => { const d = Math.max(2, Math.round(2 * mult)), h = Math.max(10, Math.round(12 * mult)); r.trainDmg += d; r.trainHp += h; return `+${d} DMG, +${h} HP`; } },
      { id: "tav_aim", name: "Back-Room Target Drill", energyCost: 24, nuyenCost: 18, color: "#24ff8a",
        desc: "Tavern Basic Drill: +1.2% Crit & +0.025 AtkSpd.",
        apply: (r, mult) => { const c = +(0.012 * mult).toFixed(3), s = +(0.025 * mult).toFixed(3); r.trainCrit += c; r.trainSpd += s; return `+${(c * 100).toFixed(1)}% Crit, +${s.toFixed(2)} Spd`; } },
      { id: "tav_tac", name: "Tactical Briefing", energyCost: 24, nuyenCost: 18, color: "#1cf2ff",
        desc: "Tavern Basic Drill: +1 Armor & +2 DMG.",
        apply: (r, mult) => { const d = Math.max(2, Math.round(2 * mult)); r.trainDmg += d; r.trainArmor += 1; return `+${d} DMG, +1 ARM`; } },
    ],
  },
  {
    id: "base_ripperdoc", name: "Ripperdoc Clinic", facilityType: "ripperdoc", color: "#24ff8a",
    tagline: "Early Access to Gear Mods",
    desc: "Operate above a cyber-clinic. Unlocks the Gear Mod Splicer on Day 1 so you can graft combat mods early.",
    perks: [
      "Early Mod Splicer unlocked Day 1 in Squad & Gear",
      "Starts with a Chain +1 Mod spliced onto your starter weapon",
      "Basic Training: Sub-Dermal & Neural Sync Drills",
    ],
    startNuyen: 220, startShards: 70, bonus: { hpPct: 0.12, earlyMods: true },
    basicDrills: [
      { id: "rip_sub", name: "Sub-Dermal Calibration", energyCost: 24, nuyenCost: 20, color: "#24ff8a",
        desc: "Ripperdoc Basic Drill: +22 Max HP & +1 Armor.",
        apply: (r, mult) => { const h = Math.max(18, Math.round(22 * mult)); r.trainHp += h; r.trainArmor += 1; return `+${h} HP, +1 ARM`; } },
      { id: "rip_neu", name: "Neural Reflex Sync", energyCost: 24, nuyenCost: 20, color: "#1cf2ff",
        desc: "Ripperdoc Basic Drill: +0.035 AtkSpd & +1.4% Crit.",
        apply: (r, mult) => { const c = +(0.014 * mult).toFixed(3), s = +(0.035 * mult).toFixed(3); r.trainCrit += c; r.trainSpd += s; return `+${(c * 100).toFixed(1)}% Crit, +${s.toFixed(2)} Spd`; } },
    ],
  },
  {
    id: "base_gym", name: "Synth-Gym", facilityType: "gym", color: "#ff8c38",
    tagline: "1 Free Daily Training Session",
    desc: "A gritty chrome fitness loft. Every recruit on your roster gets 1 FREE training session each Day (0 Energy, 0 Nuyen).",
    perks: [
      "Every recruit gets 1 FREE Training Session per Day",
      "+20% stat gains on all Training Drills",
      "Basic Training: Heavy Iron, Agility & Endurance",
    ],
    startNuyen: 210, startShards: 65, bonus: { trainBonus: 0.20, freeDailyTrain: true },
    basicDrills: [
      { id: "gym_iron", name: "Heavy Iron Circuit", energyCost: 22, nuyenCost: 16, color: "#ff8c38",
        desc: "Synth-Gym Basic Drill: +3 DMG & +12 Max HP.",
        apply: (r, mult) => { const d = Math.max(3, Math.round(3 * mult)), h = Math.max(10, Math.round(12 * mult)); r.trainDmg += d; r.trainHp += h; return `+${d} DMG, +${h} HP`; } },
      { id: "gym_agil", name: "Combat Agility Sparring", energyCost: 22, nuyenCost: 16, color: "#24ff8a",
        desc: "Synth-Gym Basic Drill: +0.035 AtkSpd & +1.5% Crit.",
        apply: (r, mult) => { const c = +(0.015 * mult).toFixed(3), s = +(0.035 * mult).toFixed(3); r.trainCrit += c; r.trainSpd += s; return `+${(c * 100).toFixed(1)}% Crit, +${s.toFixed(2)} Spd`; } },
      { id: "gym_end", name: "Endurance Conditioning", energyCost: 22, nuyenCost: 16, color: "#1cf2ff",
        desc: "Synth-Gym Basic Drill: +26 Max HP & +1 Armor.",
        apply: (r, mult) => { const h = Math.max(22, Math.round(26 * mult)); r.trainHp += h; r.trainArmor += 1; return `+${h} HP, +1 ARM`; } },
    ],
  },
  {
    id: "base_noodle", name: "Neon Noodle Shop", facilityType: "noodle", color: "#ffbe2e",
    tagline: "Stronger Basic Recruits & Street Events",
    desc: "A midnight ramen hub where hungry talent gathers. Newly hired Neophytes start stronger, and random Street Events trigger far more often.",
    perks: [
      "Basic Neophyte recruits gain +25% DMG, +20% HP, +2 ARM",
      "2×+ Random Sprawl Event opportunities each Day",
      "Basic Training: Midnight Stamina & Alley Reflex",
    ],
    startNuyen: 240, startShards: 65, bonus: { recruitBoost: true, eventChanceBonus: 0.40 },
    basicDrills: [
      { id: "noo_stam", name: "Midnight Stamina Routine", energyCost: 24, nuyenCost: 18, color: "#ffbe2e",
        desc: "Noodle Shop Basic Drill: +20 Max HP & +2 DMG.",
        apply: (r, mult) => { const h = Math.max(16, Math.round(20 * mult)), d = Math.max(2, Math.round(2 * mult)); r.trainHp += h; r.trainDmg += d; return `+${h} HP, +${d} DMG`; } },
      { id: "noo_ref", name: "Alley Reflex Drill", energyCost: 24, nuyenCost: 18, color: "#24ff8a",
        desc: "Noodle Shop Basic Drill: +1.5% Crit & +0.03 AtkSpd.",
        apply: (r, mult) => { const c = +(0.015 * mult).toFixed(3), s = +(0.03 * mult).toFixed(3); r.trainCrit += c; r.trainSpd += s; return `+${(c * 100).toFixed(1)}% Crit, +${s.toFixed(2)} Spd`; } },
    ],
  },
];

// =========================================================================
