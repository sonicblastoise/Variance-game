// js/data/equipment.js - Equipment subtypes (weapons, accessories, armor)
// Classic script (not an ES module): top-level declarations are shared globals.
// Load order is defined in public/index.html; see AGENTS.md before reordering.

// 4. EQUIPMENT SUBTYPES (Weapons, Accessories & Armor — Licensed Per Class Board!)
// =========================================================================
const RANGE_CLASSES = {
  melee:   { id: "melee",   label: "MELEE",         short: "CLOSE", color: "#24ff8a" },
  firearm: { id: "firearm", label: "FIREARM",       short: "MID",   color: "#ffaa1c" },
  arcane:  { id: "arcane",  label: "DECK / RELIC",  short: "LONG",  color: "#1cf2ff" },
};

const ELEMENTS = {
  volt: { id: "volt", name: "Volt",  color: "#1cf2ff", desc: "+35% Skill Pwr & +2 Lightning Chain bounces" },
  pyro: { id: "pyro", name: "Pyro",  color: "#ff6633", desc: "+35% Skill Pwr & +55% Thermal Burn DoT" },
  cryo: { id: "cryo", name: "Cryo",  color: "#66d9ff", desc: "+35% Skill Pwr & Chills enemies (-30% Spd + Stun proc)" },
  void: { id: "void", name: "Void",  color: "#c06cff", desc: "+35% Skill Pwr, 35% True DMG & 6% Siphon Heal" },
};

const EQUIP_SUBTYPES = {
  // MELEE WEAPONS (Physical & Energy)
  blades:    { id: "blades",    slot: "weapon", board: "melee",   label: "Blades",     rangeClass: "melee",   dmgType: "physical", licenseId: "m_lic_blades",    tier: 1, dmgMult: 1.00, spdBonus: 0.08, names: ["Mono-Katana", "Street Tanto", "Vibro-Blade"] },
  blunt:     { id: "blunt",     slot: "weapon", board: "melee",   label: "Blunt",      rangeClass: "melee",   dmgType: "energy",   licenseId: "m_lic_blunt",     tier: 1, dmgMult: 1.08, spdBonus: -0.04, names: ["Shock Baton", "Arc Mace", "Riot Tonfa"] },
  fist:      { id: "fist",      slot: "weapon", board: "melee",   label: "Fist",       rangeClass: "melee",   dmgType: "physical", licenseId: "m_lic_fist",      tier: 1, dmgMult: 1.02, spdBonus: 0.04, names: ["Pneumatic Knuckles", "Cyber-Spurs", "Hydraulic Cestus"] },
  twohand:   { id: "twohand",   slot: "weapon", board: "melee",   label: "Two-Hand",   rangeClass: "melee",   dmgType: "energy",   licenseId: "m_lic_twohand",   tier: 2, dmgMult: 1.46, spdBonus: -0.10, names: ["Plasma Greataxe", "Thermal Claymore", "Siege Mauler"] },
  dualwield: { id: "dualwield", slot: "weapon", board: "melee",   label: "Dual Wield", rangeClass: "melee",   dmgType: "physical", licenseId: "m_lic_dualwield", tier: 2, dmgMult: 1.24, spdBonus: 0.18, names: ["Twin Mono-Blades", "Akimbo Cyber-Spurs", "Dual Wakizashi"] },

  // FIREARM / RANGED WEAPONS (Physical)
  sidearm:   { id: "sidearm",   slot: "weapon", board: "firearm", label: "Sidearm",    rangeClass: "firearm", dmgType: "physical", licenseId: "f_lic_sidearm",   tier: 1, dmgMult: 0.96, spdBonus: 0.08, names: ["Ares Predator", "Smart-Pistol", "Chrome Revolver"] },
  rifle:     { id: "rifle",     slot: "weapon", board: "firearm", label: "Rifle",      rangeClass: "firearm", dmgType: "physical", licenseId: "f_lic_rifle",     tier: 1, dmgMult: 1.26, spdBonus: -0.14, names: ["Gauss Rail Rifle", "Long-Shot Carbine", "Heavy DMR"] },
  shotgun:   { id: "shotgun",   slot: "weapon", board: "firearm", label: "Shotgun",    rangeClass: "firearm", dmgType: "physical", licenseId: "f_lic_shotgun",   tier: 1, dmgMult: 1.22, spdBonus: -0.08, names: ["Riot Shotgun", "Flechette Breacher", "Auto-Scattergun"] },
  payload:   { id: "payload",   slot: "weapon", board: "firearm", label: "Payload",    rangeClass: "firearm", dmgType: "physical", licenseId: "f_lic_payload",   tier: 2, dmgMult: 1.62, spdBonus: -0.22, names: ["Micro-Missile Pod", "Heavy Rail Cannon", "Ordnance Mortar"] },

  // CYBERDECK & RELIC (Non-Physical — commits to single element!)
  cyberdeck: { id: "cyberdeck", slot: "weapon", board: "arcane",  label: "Cyberdeck",  rangeClass: "arcane",  dmgType: "elemental", licenseId: "a_lic_cyberdeck", tier: 1, dmgMult: 1.02, spdBonus: 0.04, names: ["Novatech Deck", "Black-ICE Splicer", "Renraku Conduit"] },
  relic:     { id: "relic",     slot: "weapon", board: "arcane",  label: "Relic",      rangeClass: "arcane",  dmgType: "elemental", licenseId: "a_lic_relic",     tier: 1, dmgMult: 1.08, spdBonus: 0.00, names: ["Astral Focus", "Voltaic Talisman", "Runic Scepter"] },

  // CLASS ACCESSORIES (slot: "rig")
  street_acc:  { id: "street_acc",  slot: "rig", board: null,      label: "Street Rig",     licenseId: null,              tier: 1, names: ["Basic HUD Link", "Street Co-Processor"] },
  melee_acc:   { id: "melee_acc",   slot: "rig", board: "melee",   label: "Melee Rig",      licenseId: "m_lic_acc",       tier: 2, names: ["Kinetic Bracers", "Riot Shield Emitter", "Optical Cloak"] },
  firearm_acc: { id: "firearm_acc", slot: "rig", board: "firearm", label: "Ballistic Rig",  licenseId: "f_lic_acc",       tier: 2, names: ["Smartlink Scope", "Target Designator", "Gyro Stabilizer"] },
  arcane_acc:  { id: "arcane_acc",  slot: "rig", board: "arcane",  label: "Arcane / Sandy", licenseId: "a_lic_acc",       tier: 2, names: ["Sandevistan Spine", "Astral Amplifier", "Sacred Talisman"] },

  // ARMOR WEIGHTS (slot: "armor")
  light_arm:   { id: "light_arm",   slot: "armor", board: null,      label: "Light Armor",  licenseId: null,              tier: 1, names: ["Kevlar Trench", "Shadow-Weave", "Faraday Coat"] },
  med_arm:     { id: "med_arm",     slot: "armor", board: "firearm", label: "Medium Armor", licenseId: "lic_med_armor",   tier: 2, names: ["Tactical Harness", "Assault Carapace", "Chrome-Weave"] },
  heavy_arm:   { id: "heavy_arm",   slot: "armor", board: "melee",   label: "Heavy Armor",  licenseId: "m_lic_heavy_arm", tier: 2, names: ["Aegis Heavy Shell", "Titan Exo-Bulwark", "Ordnance Plate"] },
};
const WEAPON_SUBTYPE_LIST = Object.values(EQUIP_SUBTYPES).filter(s => s.slot === "weapon");

// =========================================================================
