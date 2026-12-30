# DARKSIDE — Infinite Catacombs

An infinite-corridor runner-shooter in Three.js. Originally one HTML file; now one shared,
rewritten engine and four versions built on it.

**[▶ Play it in your browser](https://littlegreenman-art.github.io/darkside/)**, then
**[tell me how it felt](https://github.com/littlegreenman-art/darkside/issues/new?template=feel.yml)**.
Two minutes of honest feedback is worth more to me than a star. Found a bug?
[Report it](https://github.com/littlegreenman-art/darkside/issues/new?template=bug.yml). Want to change
something? The code is MIT licensed; see [CONTRIBUTING.md](CONTRIBUTING.md).

To run it offline, **open `index.html` to pick a version.** Every build is a single self-contained HTML file —
double-click it, no server, no build step, no asset files.

---

## v4 — Beltline (newest)

A fast belt runs down the middle of a space station. **On the belt** it is loud: speed, chains and a
growing pot of *unbanked* score. **Off the belt** it is quiet: relics, supplies, a breath. Stepping off
banks the pot; dying loses it. The Dark follows at a pace a little faster than walking and slower than the
belt, so a rest is always rented.

- **Calibration level.** Pop-up digital targets, then eyes with closing rings, then the belt itself. Nothing
  can hurt you until the end. `Enter` skips it.
- **Different problems, not one stream.** Hurdles, eye galleries, blocked belt, blackouts, brutes, rest stops.
- **On foot:** `W` `A` `S` `D` to walk, `Shift` to run, walk into the belt to launch. Hold `A` or `D` at the
  belt's edge to step off.
- **The guide.** A small drone by default. Character art is kept out of this repository for now.

Picking the project back up? Start with [`docs/HANDOFF.md`](docs/HANDOFF.md).

## The first three versions

| | **v1 — Remastered** | **v2 — Overdrive** | **v3 — Requiem** |
|---|---|---|---|
| **Fantasy** | The original, done properly | Arcade score attack | Roguelite descent |
| **Pace** | Steady | Fast and loud | Slow and mean |
| **Hook** | Survive the depths | Never drop the chain | Build a run, then lose it |
| **Palette** | Teal / cyan / gold | Magenta / cyan neon | Gold on near-black |

### v1 — Remastered
The original's design, finished. Same corridor, same lightning gauntlet, same lizards — but with
sound, weight, and physics that don't change speed depending on your monitor. Two creature types
(crawler, brute), a health-and-charge economy, distance milestones.

### v2 — Overdrive
Chain kills within 3 seconds to build a multiplier up to **×8**, climbing style ranks **D → SS**.
Kills charge an **OVERDRIVE** meter; at full, press **Q** to slow the world to 38% while your aim,
fire rate and reload stay at full speed — and the magazine stops draining. Adds **spitters**:
ranged enemies that hold station ahead of you and shoot, so you can't stand still and click.

### v3 — Requiem
Slower, heavier, meaner. The first **Rite** lands at **150 metres**, then every **300**: three of
eleven relics, take one, keep it forever. Pierce, fork, ricochet, lifesteal, magnet — and one card
that trades 30 maximum vitality for 70% more damage. Health is genuinely scarce here: green orbs
drop at a fraction of v1's rate and heal only 15, so lifesteal is a decision rather than a bonus.
**Warded elites** shrug off bolts until their ward shatters. The death screen shows you the build
you died with.

---

## Controls

| Key | Action |
|---|---|
| `A` `D` / `←` `→` | Strafe |
| Mouse | Aim |
| Left click (hold) | Fire |
| `Space` | Jump |
| `Shift` | Sprint |
| `R` | Reload |
| `M` | Mute / unmute |
| `Esc` | Pause (click the screen to resume) |
| `Q` | **v2 only** — trigger Overdrive |
| `1` `2` `3` | **v3 only** — pick a relic at a Rite |

---

## What changed from the original

The original is preserved untouched in [`original/`](original/index.html) if you want to compare.

**Engine**
- **Frame-rate independence.** The original moved everything in units-per-*frame*, so it ran roughly
  2.4× faster on a 144Hz display than on a 60Hz one. Everything is now units-per-second with a
  clamped delta, so a tab-switch can't teleport you through a wall.
- **No more unbounded GPU growth.** The original allocated fresh geometry and materials for every
  enemy, bullet and pickup and never disposed of them — in an *infinite* runner that climbs forever.
  Geometry and materials are now created once and shared; verified flat at 44 geometries across a
  30-second run.
- **Swept bullet collision.** At 62 units/second a bolt crosses more than a unit per frame, so the
  original's point test could pass straight through a small enemy. Collision is now a segment test.
- **Shadow casters cut from 11 to 3**, with the rest as cheap unshadowed lights.
- **Camera rig split from the camera**, so screen shake is a local offset that can never corrupt the
  player's real position.

**Design**
- **Enemies actually hunt you.** In the original they bobbed in place while the corridor scrolled
  past; you ran into them. They now chase, weave, and commit to a visible pounce at close range.
- **Contact is a strike, not a drain.** The original did continuous damage while an enemy touched
  you — in an auto-runner where you can never back away, that's a death spiral with no counterplay.
  Each creature now lands one readable hit and is spent.
- **The crosshair tells the truth.** Bolts leave the gauntlet but converge on the reticle, instead of
  running parallel to it and landing consistently to the right.
- Reload with a progress bar, sprint, dry-fire, pickup magnetism, pause, restart without reloading
  the page, persistent best score, and an end-of-run summary with accuracy.

**Audio** — the original had none. All three builds now carry a full procedural Web Audio engine:
weapon discharge, impacts, kills, reload clicks, footsteps paced to your actual speed, jump and
land, pickups, low-health heartbeat, a death sting, and an ambient drone whose filter and pulse
tempo track how much danger you're in. Nothing is sampled; every sound is synthesised at runtime,
which is why these are still single files with no dependencies.

**Feel** — screen shake, hit markers (white for a hit, red for a kill), damage vignette, floating
score popups, a weapon viewmodel that bobs, sways, recoils and plays a reload, torch flicker, and
an ammo gauge built into the gauntlet's orb.

---

## Notes

- Three.js r128 is loaded from cdnjs, so **the first load needs an internet connection.**
- Audio starts on the first click (browsers require a user gesture before playing sound).
- Best score is stored per version in `localStorage`.
