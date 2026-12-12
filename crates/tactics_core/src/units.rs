use serde::{Deserialize, Serialize};

use crate::grid::{CardinalDir, GridCoord};

/// Default Action Points granted to each unit at the start of its team's phase.
pub const BASE_AP: u8 = 2;
/// Bonus AP granted while `Overclocked`.
pub const OVERCLOCK_AP_BONUS: u8 = 1;
/// Bonus armor granted while `Fortified`.
pub const FORTIFIED_ARMOR_BONUS: i32 = 4;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
pub struct UnitId(pub u32);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum Team {
    Runners,
    CorpSec,
}

impl Team {
    pub const fn opponent(self) -> Self {
        match self {
            Team::Runners => Team::CorpSec,
            Team::CorpSec => Team::Runners,
        }
    }

    pub const fn label(self) -> &'static str {
        match self {
            Team::Runners => "RUNNERS",
            Team::CorpSec => "CORPSEC",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum Archetype {
    // Runners
    Vesper,
    Cipher,
    Kodiak,
    // CorpSec
    CorpEnforcer,
    SecSniperDrone,
    BlackIceDecker,
}

impl Archetype {
    pub const fn default_name(self) -> &'static str {
        match self {
            Archetype::Vesper => "Vesper",
            Archetype::Cipher => "Cipher",
            Archetype::Kodiak => "Kodiak",
            Archetype::CorpEnforcer => "Corp Enforcer",
            Archetype::SecSniperDrone => "Sec-Sniper Drone",
            Archetype::BlackIceDecker => "Black-ICE Decker",
        }
    }

    pub const fn role_title(self) -> &'static str {
        match self {
            Archetype::Vesper => "Tech-Mage",
            Archetype::Cipher => "Sniper-Hacker",
            Archetype::Kodiak => "Brute-Vanguard",
            Archetype::CorpEnforcer => "Shock Trooper",
            Archetype::SecSniperDrone => "Aerial Recon Drone",
            Archetype::BlackIceDecker => "Black-ICE Decker",
        }
    }

    /// Lowercase asset slug used for automatic `.glb` lookup in `assets/models/<slug>.glb`.
    pub const fn model_slug(self) -> &'static str {
        match self {
            Archetype::Vesper => "vesper",
            Archetype::Cipher => "cipher",
            Archetype::Kodiak => "kodiak",
            Archetype::CorpEnforcer => "corp_enforcer",
            Archetype::SecSniperDrone => "sec_sniper_drone",
            Archetype::BlackIceDecker => "black_ice_decker",
        }
    }

    pub const fn default_team(self) -> Team {
        match self {
            Archetype::Vesper | Archetype::Cipher | Archetype::Kodiak => Team::Runners,
            Archetype::CorpEnforcer | Archetype::SecSniperDrone | Archetype::BlackIceDecker => {
                Team::CorpSec
            }
        }
    }

    pub const fn max_hp(self) -> i32 {
        match self {
            Archetype::Vesper => 72,
            Archetype::Cipher => 64,
            Archetype::Kodiak => 96,
            Archetype::CorpEnforcer => 78,
            Archetype::SecSniperDrone => 56,
            Archetype::BlackIceDecker => 62,
        }
    }

    pub const fn move_range(self) -> u32 {
        match self {
            Archetype::Vesper => 5,
            Archetype::Cipher => 5,
            Archetype::Kodiak => 4,
            Archetype::CorpEnforcer => 4,
            Archetype::SecSniperDrone => 6,
            Archetype::BlackIceDecker => 5,
        }
    }

    pub const fn armor(self) -> i32 {
        match self {
            Archetype::Vesper => 2,
            Archetype::Cipher => 1,
            Archetype::Kodiak => 5,
            Archetype::CorpEnforcer => 4,
            Archetype::SecSniperDrone => 2,
            Archetype::BlackIceDecker => 2,
        }
    }

    pub const fn max_climb_height(self) -> u8 {
        match self {
            Archetype::Vesper => 1,
            Archetype::Cipher => 2,
            Archetype::Kodiak => 2,
            Archetype::CorpEnforcer => 1,
            Archetype::SecSniperDrone => 3,
            Archetype::BlackIceDecker => 1,
        }
    }

    pub fn abilities(self) -> Vec<AbilityDef> {
        match self {
            Archetype::Vesper => vec![
                AbilityDef {
                    id: AbilityId::ArcBolt,
                    name: "Arc Bolt".into(),
                    description: "Focused voltaic discharge. 18 DMG, Range 5.".into(),
                    ap_cost: 1,
                    range: 5,
                    base_damage: 18,
                    heal_amount: 0,
                    armor_pierce: 2,
                    aoe_radius: 0,
                    knockback: 0,
                    applies_status: None,
                    target_mode: AbilityTarget::Enemy,
                },
                AbilityDef {
                    id: AbilityId::EmpNova,
                    name: "EMP Nova".into(),
                    description: "3x3 electromagnetic pulse. 14 DMG + Stunned (1T).".into(),
                    ap_cost: 2,
                    range: 4,
                    base_damage: 14,
                    heal_amount: 0,
                    armor_pierce: 4,
                    aoe_radius: 1,
                    knockback: 0,
                    applies_status: Some((StatusKind::Stunned, 1)),
                    target_mode: AbilityTarget::TileAoe,
                },
                AbilityDef {
                    id: AbilityId::NanoMend,
                    name: "Nano-Mend".into(),
                    description: "Restores 20 HP and applies Overclocked (+1 AP, +15% DMG).".into(),
                    ap_cost: 1,
                    range: 4,
                    base_damage: 0,
                    heal_amount: 20,
                    armor_pierce: 0,
                    aoe_radius: 0,
                    knockback: 0,
                    applies_status: Some((StatusKind::Overclocked, 2)),
                    target_mode: AbilityTarget::AllyOrSelf,
                },
            ],
            Archetype::Cipher => vec![
                AbilityDef {
                    id: AbilityId::RailShot,
                    name: "Rail Shot".into(),
                    description: "Long-range Gauss slug. 26 DMG, pierces 4 Armor, Range 7.".into(),
                    ap_cost: 2,
                    range: 7,
                    base_damage: 26,
                    heal_amount: 0,
                    armor_pierce: 4,
                    aoe_radius: 0,
                    knockback: 0,
                    applies_status: None,
                    target_mode: AbilityTarget::Enemy,
                },
                AbilityDef {
                    id: AbilityId::NeuralSpike,
                    name: "Neural Spike".into(),
                    description: "Quick ICE breach. 12 DMG + Exposed (+30% DMG taken, no cover).".into(),
                    ap_cost: 1,
                    range: 6,
                    base_damage: 12,
                    heal_amount: 0,
                    armor_pierce: 2,
                    aoe_radius: 0,
                    knockback: 0,
                    applies_status: Some((StatusKind::Exposed, 2)),
                    target_mode: AbilityTarget::Enemy,
                },
                AbilityDef {
                    id: AbilityId::SystemLock,
                    name: "System Lock".into(),
                    description: "Freezes target cyberware. 8 DMG + Stunned (1T).".into(),
                    ap_cost: 1,
                    range: 5,
                    base_damage: 8,
                    heal_amount: 0,
                    armor_pierce: 4,
                    aoe_radius: 0,
                    knockback: 0,
                    applies_status: Some((StatusKind::Stunned, 1)),
                    target_mode: AbilityTarget::Enemy,
                },
            ],
            Archetype::Kodiak => vec![
                AbilityDef {
                    id: AbilityId::PneumaticSlam,
                    name: "Pneumatic Slam".into(),
                    description: "Hydraulic gauntlet impact. 16 DMG + Knockback 2 (ledge/wall hazard).".into(),
                    ap_cost: 1,
                    range: 1,
                    base_damage: 16,
                    heal_amount: 0,
                    armor_pierce: 2,
                    aoe_radius: 0,
                    knockback: 2,
                    applies_status: None,
                    target_mode: AbilityTarget::Enemy,
                },
                AbilityDef {
                    id: AbilityId::RiotShotgun,
                    name: "Riot Shotgun".into(),
                    description: "Heavy flechette blast. 20 DMG, Range 3, Knockback 1.".into(),
                    ap_cost: 1,
                    range: 3,
                    base_damage: 20,
                    heal_amount: 0,
                    armor_pierce: 0,
                    aoe_radius: 0,
                    knockback: 1,
                    applies_status: None,
                    target_mode: AbilityTarget::Enemy,
                },
                AbilityDef {
                    id: AbilityId::AegisProtocol,
                    name: "Aegis Protocol".into(),
                    description: "Engages reactive plating: +10 HP & Fortified (+4 Armor, 2T).".into(),
                    ap_cost: 1,
                    range: 0,
                    base_damage: 0,
                    heal_amount: 10,
                    armor_pierce: 0,
                    aoe_radius: 0,
                    knockback: 0,
                    applies_status: Some((StatusKind::Fortified, 2)),
                    target_mode: AbilityTarget::SelfOnly,
                },
            ],
            Archetype::CorpEnforcer => vec![
                AbilityDef {
                    id: AbilityId::PulseCarbine,
                    name: "Pulse Carbine".into(),
                    description: "Standard CorpSec burst rifle. 16 DMG, Range 5.".into(),
                    ap_cost: 1,
                    range: 5,
                    base_damage: 16,
                    heal_amount: 0,
                    armor_pierce: 1,
                    aoe_radius: 0,
                    knockback: 0,
                    applies_status: None,
                    target_mode: AbilityTarget::Enemy,
                },
                AbilityDef {
                    id: AbilityId::BreachingBash,
                    name: "Breaching Bash".into(),
                    description: "Riot-shield charge. 14 DMG + Knockback 1.".into(),
                    ap_cost: 1,
                    range: 1,
                    base_damage: 14,
                    heal_amount: 0,
                    armor_pierce: 1,
                    aoe_radius: 0,
                    knockback: 1,
                    applies_status: None,
                    target_mode: AbilityTarget::Enemy,
                },
                AbilityDef {
                    id: AbilityId::RiotShield,
                    name: "Riot Shield".into(),
                    description: "Lock ballistic shield: Fortified (+4 Armor, 2T).".into(),
                    ap_cost: 1,
                    range: 0,
                    base_damage: 0,
                    heal_amount: 6,
                    armor_pierce: 0,
                    aoe_radius: 0,
                    knockback: 0,
                    applies_status: Some((StatusKind::Fortified, 2)),
                    target_mode: AbilityTarget::SelfOnly,
                },
            ],
            Archetype::SecSniperDrone => vec![
                AbilityDef {
                    id: AbilityId::LaserLance,
                    name: "Laser Lance".into(),
                    description: "High-precision beam. 22 DMG, Range 7, pierces 3 Armor.".into(),
                    ap_cost: 2,
                    range: 7,
                    base_damage: 22,
                    heal_amount: 0,
                    armor_pierce: 3,
                    aoe_radius: 0,
                    knockback: 0,
                    applies_status: None,
                    target_mode: AbilityTarget::Enemy,
                },
                AbilityDef {
                    id: AbilityId::TargetPainter,
                    name: "Target Painter".into(),
                    description: "Sensor lock laser. 10 DMG + Exposed (2T).".into(),
                    ap_cost: 1,
                    range: 6,
                    base_damage: 10,
                    heal_amount: 0,
                    armor_pierce: 1,
                    aoe_radius: 0,
                    knockback: 0,
                    applies_status: Some((StatusKind::Exposed, 2)),
                    target_mode: AbilityTarget::Enemy,
                },
            ],
            Archetype::BlackIceDecker => vec![
                AbilityDef {
                    id: AbilityId::BioFeedback,
                    name: "Bio-Feedback".into(),
                    description: "Lethal Black-ICE jolt. 15 DMG, Range 5, pierces 3 Armor.".into(),
                    ap_cost: 1,
                    range: 5,
                    base_damage: 15,
                    heal_amount: 0,
                    armor_pierce: 3,
                    aoe_radius: 0,
                    knockback: 0,
                    applies_status: None,
                    target_mode: AbilityTarget::Enemy,
                },
                AbilityDef {
                    id: AbilityId::NeuralScramble,
                    name: "Neural Scramble".into(),
                    description: "Synaptic overload. 9 DMG + Stunned (1T).".into(),
                    ap_cost: 2,
                    range: 5,
                    base_damage: 9,
                    heal_amount: 0,
                    armor_pierce: 4,
                    aoe_radius: 0,
                    knockback: 0,
                    applies_status: Some((StatusKind::Stunned, 1)),
                    target_mode: AbilityTarget::Enemy,
                },
                AbilityDef {
                    id: AbilityId::IceOverclock,
                    name: "ICE Overclock".into(),
                    description: "Boosts allied unit: +10 HP & Overclocked (2T).".into(),
                    ap_cost: 1,
                    range: 4,
                    base_damage: 0,
                    heal_amount: 10,
                    armor_pierce: 0,
                    aoe_radius: 0,
                    knockback: 0,
                    applies_status: Some((StatusKind::Overclocked, 2)),
                    target_mode: AbilityTarget::AllyOrSelf,
                },
            ],
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum StatusKind {
    /// +30% incoming damage and ignores directional cover.
    Exposed,
    /// Skips actions (0 AP at phase start; cannot act while active).
    Stunned,
    /// +4 Armor against incoming damage.
    Fortified,
    /// +1 AP and +15% outgoing damage.
    Overclocked,
}

impl StatusKind {
    pub const fn label(self) -> &'static str {
        match self {
            StatusKind::Exposed => "EXPOSED",
            StatusKind::Stunned => "STUNNED",
            StatusKind::Fortified => "FORTIFIED",
            StatusKind::Overclocked => "OVERCLOCKED",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct StatusEffect {
    pub kind: StatusKind,
    pub remaining_turns: u8,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum AbilityId {
    // Vesper
    ArcBolt,
    EmpNova,
    NanoMend,
    // Cipher
    RailShot,
    NeuralSpike,
    SystemLock,
    // Kodiak
    PneumaticSlam,
    RiotShotgun,
    AegisProtocol,
    // CorpSec
    PulseCarbine,
    BreachingBash,
    RiotShield,
    LaserLance,
    TargetPainter,
    BioFeedback,
    NeuralScramble,
    IceOverclock,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum AbilityTarget {
    Enemy,
    AllyOrSelf,
    SelfOnly,
    /// 3x3 (or radius-based) area centered on any tile within range.
    TileAoe,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AbilityDef {
    pub id: AbilityId,
    pub name: String,
    pub description: String,
    pub ap_cost: u8,
    pub range: u32,
    pub base_damage: i32,
    pub heal_amount: i32,
    pub armor_pierce: i32,
    /// Chebyshev radius (1 => 3x3 square, 0 => single tile).
    pub aoe_radius: u32,
    /// Knockback distance in tiles away from the caster.
    pub knockback: u8,
    pub applies_status: Option<(StatusKind, u8)>,
    pub target_mode: AbilityTarget,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Unit {
    pub id: UnitId,
    pub name: String,
    pub archetype: Archetype,
    pub team: Team,
    pub pos: GridCoord,
    pub facing: CardinalDir,
    pub hp: i32,
    pub max_hp: i32,
    pub ap: u8,
    pub max_ap: u8,
    pub move_range: u32,
    pub armor: i32,
    pub max_climb_height: u8,
    pub statuses: Vec<StatusEffect>,
    pub abilities: Vec<AbilityDef>,
}

impl Unit {
    pub fn spawn(
        id: UnitId,
        archetype: Archetype,
        custom_name: Option<String>,
        team: Option<Team>,
        pos: GridCoord,
        facing: CardinalDir,
    ) -> Self {
        let max_hp = archetype.max_hp();
        Self {
            id,
            name: custom_name.unwrap_or_else(|| archetype.default_name().to_string()),
            archetype,
            team: team.unwrap_or_else(|| archetype.default_team()),
            pos,
            facing,
            hp: max_hp,
            max_hp,
            ap: BASE_AP,
            max_ap: BASE_AP,
            move_range: archetype.move_range(),
            armor: archetype.armor(),
            max_climb_height: archetype.max_climb_height(),
            statuses: Vec::new(),
            abilities: archetype.abilities(),
        }
    }

    pub fn is_alive(&self) -> bool {
        self.hp > 0
    }

    pub fn has_status(&self, kind: StatusKind) -> bool {
        self.statuses
            .iter()
            .any(|s| s.kind == kind && s.remaining_turns > 0)
    }

    pub fn apply_status(&mut self, kind: StatusKind, duration: u8) {
        if duration == 0 {
            return;
        }
        if let Some(existing) = self.statuses.iter_mut().find(|s| s.kind == kind) {
            existing.remaining_turns = existing.remaining_turns.max(duration);
        } else {
            self.statuses.push(StatusEffect {
                kind,
                remaining_turns: duration,
            });
        }

        // Immediate effect hooks when applied mid-turn.
        match kind {
            StatusKind::Stunned => {
                self.ap = 0;
            }
            StatusKind::Overclocked => {
                self.max_ap = BASE_AP + OVERCLOCK_AP_BONUS;
                self.ap = (self.ap + OVERCLOCK_AP_BONUS).min(self.max_ap);
            }
            StatusKind::Exposed | StatusKind::Fortified => {}
        }
    }

    pub fn effective_armor(&self) -> i32 {
        let bonus = if self.has_status(StatusKind::Fortified) {
            FORTIFIED_ARMOR_BONUS
        } else {
            0
        };
        self.armor + bonus
    }

    pub fn can_act(&self) -> bool {
        self.is_alive() && self.ap > 0 && !self.has_status(StatusKind::Stunned)
    }

    /// Called at the start of this unit's team phase.
    /// Grants 2 AP (or 3 AP if Overclocked, or 0 AP if Stunned).
    pub fn start_team_phase(&mut self) {
        if !self.is_alive() {
            self.ap = 0;
            return;
        }
        if self.has_status(StatusKind::Stunned) {
            self.ap = 0;
            self.max_ap = BASE_AP;
        } else if self.has_status(StatusKind::Overclocked) {
            self.max_ap = BASE_AP + OVERCLOCK_AP_BONUS;
            self.ap = self.max_ap;
        } else {
            self.max_ap = BASE_AP;
            self.ap = BASE_AP;
        }
    }

    /// Called at the end of this unit's team phase to decrement status durations.
    pub fn tick_statuses_end_of_phase(&mut self) {
        for status in &mut self.statuses {
            status.remaining_turns = status.remaining_turns.saturating_sub(1);
        }
        self.statuses.retain(|s| s.remaining_turns > 0);
        if !self.has_status(StatusKind::Overclocked) {
            self.max_ap = BASE_AP;
        }
    }
}
