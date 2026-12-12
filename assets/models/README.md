# Automatic `.glb` Model Override & Mixamo Animation Setup

`tactics_game` automatically renders distinctive procedural 3D cyber-silhouettes for every archetype out of the box.

To replace any unit with a custom rigged `.glb` model, drop a file into this directory (`assets/models/`) matching the archetype's slug:

| Archetype | Team | Filename |
| --- | --- | --- |
| Vesper (Tech-Mage) | Runners | `vesper.glb` |
| Cipher (Sniper-Hacker) | Runners | `cipher.glb` |
| Kodiak (Brute-Vanguard) | Runners | `kodiak.glb` |
| Corp Enforcer | CorpSec | `corp_enforcer.glb` |
| Sec-Sniper Drone | CorpSec | `sec_sniper_drone.glb` |
| Black-ICE Decker | CorpSec | `black_ice_decker.glb` |

## Mixamo Animation Clips

When a `.glb` override is detected, `units_visual.rs` automatically loads its `Gltf` asset, builds a Bevy 0.15 `AnimationGraph`, attaches `AnimationGraphHandle` + `AnimationTransitions` to the scene's `AnimationPlayer`, and binds clips by case-insensitive name match (or fallback index `0..=4`):

1. `idle` (looping)
2. `run` (looping)
3. `attack` (one-shot)
4. `hit` (one-shot)
5. `death` (one-shot)
