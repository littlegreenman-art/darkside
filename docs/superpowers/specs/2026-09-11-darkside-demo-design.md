# DARKSIDE — Demo Level Design

**Date:** 2026-09-11
**Status:** Approved 2026-09-11. Amended with §10 decisions and art direction (§12).
**Supersedes:** nothing. v1/v2/v3 stay as preserved prototypes.

---

## 1. What this is

A single playable demo level with a real beginning and a real ending, built from the
parts of v2 (arcade chain, Overdrive, fast shooting) and v3 (relic upgrades) that
earned their place, plus the one thing neither had: somewhere to arrive.

**The pitch in one line:** the demo quietly teaches you to read the Dark, then asks
you to do it under pressure.

The target player reaction at the boss is **"oh shit, I know what this is"** — never
"here's a new mechanic."

### Pillars

1. **The Dark is one system, taught three times.** Not a corridor hazard in Act 3 and
   a boss gimmick in Act 4. One grammar, introduced harmlessly, practised, then tested.
2. **Authored beats, procedural expression.** The generator varies *what* you meet and
   *where*. It never varies the emotional rhythm.
3. **Contrast over intensity.** Constant pressure is fatigue. The surges must breathe —
   wake up, chase, fall back.
4. **Different journey, same destination.** The route varies; the arena does not.

---

## 2. The Dark — the spine of the whole demo

Everything below hangs off one mechanic. If this section is wrong, nothing else matters.

### The model

The world has a **light budget**. Light sources (torches, ceiling fixtures, the
gauntlet, and in the arena the boss's own helmet-lamp) project pools onto the floor.

- **Standing in light:** safe, and you can see.
- **Standing in dark:** vision collapses to a few metres, and you take steady
  attrition damage — **12 health/second, ramping to 20 after 2 continuous seconds.**
  Not instant death: at full health you can cross roughly four seconds of dark and
  live. Dark is a place you can choose to enter, at a price, not a fail state.

A **surge** is a timed event where the light budget collapses: most sources die, a
few survive, and the safe floor area shrinks to those few pools.

### The grammar the player must learn

This is the teachable thing, and it must be identical in every act:

| Stage | Duration | What the player perceives |
|---|---|---|
| **Calm** | varies | Normal lighting. Strip lights steady, stars visible through the glass. |
| **Stars go out** | +0.5s before tell | Patches of the starfield blacken as the Dark crosses the window. Earliest warning; window rooms only. |
| **Tell** | 1.5s (P1) → 0.6s (P3) | Strip lights stutter in a distinct triple-beat rhythm. A sub-bass swell rises. **The pools that will survive begin to brighten.** |
| **Surge** | 3–5s | Most lights die. Only the pre-brightened pools remain. Dark floor drains health. |
| **Recovery** | 1.5s | Lights return — in the arena, in a *new configuration*. |

The pre-brighten is the discovery. It is never explained in text. A first-time player
panics and runs; a second-time player notices that one pool got warmer a beat before
everything went out. That noticing *is* the skill the demo exists to teach.

**The window is the earliest tell.** Any room with a viewport to space gets a fourth
channel, and it fires *before* the other three: the stars blot out in patches as the
Dark crosses the glass. Roughly half a second of warning that nothing else gives, it
requires no UI and no explanation, and it rewards the specific behaviour we want —
a player who learns to glance at the window is a player who has understood the game.
Rooms without a window fall back to the three channels below.

The tell is **redundantly encoded**, and this is a requirement rather than a nicety:
the pre-brighten is the visual channel and the flicker rhythm plus sub-bass swell is
the audio one. Either alone must be sufficient to read a surge. Sound-off play should
be harder to react to, never impossible — so the pre-brighten must be visible on its
own merits, not a subtle tint that only reads once you already know to look.

### Where it appears

- **Act 1 (Antechamber):** exactly one surge. Harmless — no damage, nothing to dodge.
  The lights dim, and in the gloom you see something very long-legged cross a doorway
  at the far end of the room. Lights return. It is gone. Pure foreshadowing.
- **Act 3 (The Run):** surges are a hazard. In the rails corridor, a surge kills all
  lighting except a few segments; you must be *at* one when it lands. This is where
  the tell gets practised, dozens of times, without ever being named.
- **Act 4 (Arena):** the surge *is* the boss fight. See §6.

---

## 3. Structure

```
[AUTHORED ANTECHAMBER] → [AUTHORED FORK] → [PROCEDURAL RUN] → [AUTHORED ARENA] → [ENDING]
       free walk            choice          rails or ossuary      free move       real
```

### Act 1 — The Antechamber (authored, ~90s)

Free movement. No enemies. No HUD except a depth reading.

The player walks. There is nothing to shoot with, which is the point — the first
ninety seconds of this game are quiet, and the quiet is what makes Act 3 land.

**The gauntlet.** On a plinth at the far end, lit by a single shaft. Picking it up
triggers the item-get: time slows, the music drops out, the gauntlet's orb ignites,
light blooms outward, and the HUD dials fade in for the first time. Zelda rules —
the player holds it up, the game holds its breath, and then hands control back.

**Teaching, in order, without text:**
1. Walk. (Nothing else is possible.)
2. The harmless surge. (Plants the grammar.)
3. Take the gauntlet. (Item-get.)
4. Shoot three inert hanging cocoons that cannot hurt you. (Learn fire + reload.)
5. Dash through a gap that is too far to walk. (Learn dash, and learn it is mobility.)

### Act 2 — The Fork (authored, ~20s)

Two doors in a small chamber, each lit differently. A brief, wordless read of what
lies beyond each — one corridor recedes in orderly torchlight, the other exhales
cold air and has no lights at all.

The chosen door seals behind the player. No backtracking, by design: the demo is a
descent, not a hub.

### Act 3 — The Run (procedural fill, authored rhythm, ~90–120s)

See §4 and §5.

### Act 4 — The Arena (authored, deterministic)

See §6.

### The ending

Not a score screen. The boss collapses, the Dark recedes *visibly* — light floods back
along the corridor you came from — and a door opens that was not there before. You
walk through it under your own control. Then, and only then, the run summary: route
taken, relics held, time, accuracy, phase deaths.

---

## 4. The beat generator

Act 3's content is procedural. Its **rhythm is not.**

The generator consumes a fixed authored beat sequence and fills each beat from a
content pool. Geometry, enemy composition, relic identity, and hazard placement vary
run to run. The emotional shape never does.

```
BEAT SEQUENCE (authored, fixed per route)

  QUIET → SKIRMISH → RELIC → PRESSURE → POCKET → SURGE → MAJOR → QUIET → GATE
```

| Beat | Length | What it is | Light |
|---|---|---|---|
| `QUIET` | 40–70m | No spawns. Environmental detail, a readable landmark. Breathing room. | Full |
| `SKIRMISH` | 50–80m | 3–5 crawlers, light pressure. Teaches nothing new. | Full |
| `RELIC` | 30m | A small chamber, a Rite: 3 cards, take 1. Player is safe here. | Full |
| `PRESSURE` | 80–120m | Sustained spawns, brutes and spitters, chain opportunity. | Full |
| `POCKET` | 30–50m | Hard safe zone. Ammo, health, no spawns. Recovery valley. | Full |
| `SURGE` | 60–90m | The Dark wakes. 2–3 surges. Sparse light. Few enemies — the Dark *is* the encounter. | Surging |
| `MAJOR` | 100–140m | Elites plus a surge overlapping. The act's peak. | Mixed |
| `GATE` | 40m | The corridor widens, torches line up, the arena doors appear. Dread. | Full |

**Content pools** per beat type supply: segment decoration set, enemy composition,
hazard type, relic pool slice. These are the only things the RNG touches.

**Rule:** the generator may never insert, remove, or reorder beats. A `POCKET` always
follows a `PRESSURE`. If a future version wants variable sequences, they get authored
as named alternate sequences — never assembled at random.

---

## 5. The Fork

The fork is the main source of run-to-run variety, and it is a fork between **control
schemes**, not just difficulty. This is the Star Fox move: the branch changes how the
game is played, not only how hard it is.

### Route A — The Pilgrim's Road (rails)

On-rails corridor. The player is carried forward; speed is modulated by a throttle
(brake / run / dash) but never stops. This is v2's identity, refined.

- Full beat sequence as above.
- 2 Rites.
- Fewer, gentler surges.
- Familiar, fast, confident.

### Route B — The Ossuary (free movement)

Free movement through 3–4 connected chambers. Slower, quieter, more dangerous.

- Compressed beat sequence: `QUIET → SURGE → RELIC → MAJOR → SURGE → GATE`.
- 3 Rites, and one **weapon mod** not available on the Rails.
- Surges are frequent and the chambers have far less light.
- You arrive at the arena with a better build and less health.

**Scope note.** Route B is roughly double the work of Route A because it needs
free-movement level geometry rather than streamed corridor. For the prototype,
Route B should be built as a *small* pocket — three chambers, hand-placed — not a
full parallel act. If that proves too much, cut Route B to a stub for the first
playable and ship the fork as a difficulty/loot choice on the same rails. **Flagged
for your call.**

---

## 6. The Boss — The Dark, Given Form

### Concept

Something that has lived inside the Dark long enough that the Dark has learned its
shape. It is not a monster wearing a suit; it is what happens when the two stop being
distinguishable.

### Visual direction

Per the reference art:

- A large enclosed, lamp-shaped **helmet** — the dominant focal point — with a strange
  green face-like entity visible inside it, not filling it.
- Industrial containment-suit torso: panels, latches, stencilled markings.
- **Very long, very thin legs.** Far too long for the body. Spider-like, insectile,
  badly proportioned on purpose.
- **Asymmetrical limbs:** one heavy pincer/claw, one articulated mechanical arm.
- Ambiguous throughout. Never clarify what the entity is.
- It should read as alien, unsettling, and faintly **pathetic** — not a badass.
  Nothing about it should look triumphant.

The helmet is the lamp. That is the mechanical hook: the boss is itself a light
source, and it controls when it can be seen.

### The arena

A wide chamber with one wall entirely of glass, looking out on the starfield. The
starlight is a light source the Dark cannot switch off — it can only *stand in front
of it*. So the window is simultaneously the safest ground in the room, the earliest
tell (the stars blot out as it crosses), and the place the boss will eventually come
to block. Late in the fight, the silhouette against the stars is how you find it.

### Core loop

The arena is the boss mechanic. The creature does not chase.

```
CALM (~8s)
  Arena lit by N pools. The boss is outside them — you see legs
  at the edge of visibility, nothing more. It cannot be hurt.
  This is your repositioning window.
      ↓
TELL (1.5s → 0.6s by phase)
  Flicker rhythm. Sub-bass swell.
  The pools that will SURVIVE begin to brighten.
      ↓
SURGE (3–5s)
  Most light dies. Outside the surviving pools, you bleed.
  The boss moves — and its helmet-lamp opens.
  THE APERTURE IS THE ONLY THING VISIBLE AND THE ONLY THING VULNERABLE.
      ↓
RECOVERY
  Light returns in a NEW configuration. The boss is somewhere else.
```

The surge is simultaneously the threat and the only opportunity. The player must be
standing in the right small pool *and* be able to see the aperture from it. That is
what makes positioning matter: not all safe pools have line of sight.

**Concretely:** the boss has 100 integument per phase. An open aperture takes full
weapon damage; the body takes none. An aperture stays open for the duration of the
surge (3–5s), which at base fire rate is roughly 30–45 bolts if every one lands —
so a phase is beatable in three clean surges and forgiving of two wasted ones.
Missing a window costs time, never progress: integument does not regenerate.

### The discovery ladder

The fight should be learned in this order, without instruction:

1. *Where is it?* — you see legs, not a body.
2. *When can I see it?* — the aperture only opens in darkness.
3. *Where do I need to be before it opens?* — the pre-brighten tell.
4. *Can I hit what's only briefly exposed?* — execution.

### Phases

**Phase 1 — Movement.** 4 large pools, 2 survive each surge. Long tell. One aperture,
generously placed with line of sight from both surviving pools. Goal: the player
works out the relationship at all.

**Phase 2 — Spatial reading.** 3 medium pools, 1–2 survive. Shorter tell. The aperture
opens where only *one* of the surviving pools can see it — choosing the wrong safe
pool means surviving the surge but losing the damage window. The boss sweeps a leg
through the arena as a positional hazard.

**Phase 3 — Nerve.** 1–2 small pools. Very short tell. Two or three apertures opening
in sequence, requiring the player to re-aim under time pressure. Minions spawn during
calm windows so the calm stops being restful. Nothing new is introduced — Phase 3 is
Phase 1 with the margins removed.

### What the boss must not be

Not a chase. Not a bullet-hell dodge. Not a health bar with attack patterns you learn
by rote. If a player can beat it by circle-strafing and holding fire, the design has
failed.

---

## 7. Progression carried over

**From v2:** chain multiplier, style rank, OVERDRIVE (kills charge it; Q slows the
world while your aim and fire rate stay full). Overdrive is deliberately *available*
in the boss fight — spending it to buy a longer damage window on an aperture is the
intended expert play.

**From v3:** the Rite. 3 cards, take 1, keep it forever. Relics persist through the
boss. The relic pool is trimmed to those that interact with the Dark or the arena —
`pierce`, `split`, `rapid`, `power`, `siphon`, `magnet`, `well`, `bulwark`,
`ricochet`. Cut: `greed` (score-only, meaningless in a demo with a real ending) and
`glass` (a max-health trade is too punishing when the boss is the only thing that
matters).

**New:** the **dash** — short burst, i-frames, ~1.2s cooldown, two charges. Granted
with the gauntlet in Act 1 and taught immediately. It is the mobility verb the boss
requires; without it, positioning under a 0.6s tell in Phase 3 is not reasonable.

### Overdrive as a spendable resource — amendment, 2026-09-12

**Status: agreed in playtesting, not yet implemented. Needs its own task.**

As specced, Overdrive is binary: the meter fills, and at 100% you dump the whole
thing for a fixed six seconds. That makes the meter a countdown to a button
prompt rather than a resource, and it means a player who has 40% banked has
nothing at all — the meter is either a full answer or dead weight.

The amendment, from playtesting: **slowing time is a partial Overdrive spend, at
the player's discretion.** Braking draws continuously from the meter rather than
being free. A player with a sliver banked can buy half a second of slow to read a
surge tell or line up one shot; a player saving for the full window simply does
not brake. The decision "spend a little now or save for a lot later" belongs to
the player, moment to moment, and it exists at every meter level instead of only
at 100%.

Why this is the right change:

- It converts the meter from a timer into an economy. Every point has a use, so
  every kill matters slightly rather than only the kill that tops the bar off.
- It gives braking a cost. Right now braking is free, which in an auto-runner
  makes "go slow" strictly safer than "go fast" and flattens the pace the whole
  design depends on. The original spec worried about exactly this failure mode
  (§ movement discussion) and solved it with the chasing dark; this solves it a
  second way, with the player's own resource.
- It connects two systems that currently do not touch. Overdrive is v2's arcade
  layer; the Dark is the demo's spine. Spending Overdrive to buy time to read a
  tell makes them one mechanic instead of two.

Open questions for whoever implements it:

- Drain rate while braking, and whether a full-dump Overdrive remains a separate
  bound action or is just "brake with a full meter".
- Whether the slow applies to the world only (as Overdrive does now — player aim
  and fire rate stay at full speed) or to everything.
- What the meter looks like when partially spent, so a player can read how much
  they have left at a glance without taking their eyes off the corridor.

### Killing the boss

The ending currently gives the player nothing, which is a waste of the only moment in
the demo that has earned a reward. Two drops, both at the kill:

- **The Supershot.** A single charged shot, held in reserve, that pierces everything in
  a line. One charge, no refill. It exists to be carried out of the demo unspent — the
  player leaves holding something.
- **The Phase Dash.** The dash now carries you *through* darkness without taking
  attrition. Thematically exact: you beat the thing the Dark had learned the shape of,
  and you leave slightly shaped by it. Mechanically it is the Pseudoregalia beat —
  movement ability as reward — and it is the hook into a second level without having
  to build one. In this demo it has nowhere to be used, and that is the point: it is
  a promise, not a tool.

---

## 8. Technical architecture

### Files

The current builds are single 1,700-line HTML files. That was right for a prototype
and is wrong for something we iterate on. The demo splits:

```
demo/
  index.html          markup, styles, script tags
  js/
    audio.js          Sound — procedural SFX + music (lifted from v1, extended)
    dark.js           NEW. The light budget, surge scheduler, tell, damage
    world.js          textures, shared geometry/materials, corridor streaming
    beats.js          NEW. Beat sequence definitions + content pools
    entities.js       Enemy, Bullet, Pickup, particles
    player.js         controller — free movement AND rails throttle, dash
    boss.js           NEW. The Dark, Given Form; arena; phase machine
    acts.js           NEW. Act state machine, transitions, item-get, ending
    hud.js            HUD, Rite cards, toasts, run summary
    main.js           bootstrap + frame loop
```

**Hard constraint:** classic `<script src>` tags only, **no ES modules.** The game must
run by double-clicking `index.html` off the desktop, and `file://` blocks module
loading via CORS. Everything shares one global namespace; no bundler, no server.

### Reuse

`audio.js`, `world.js`, `entities.js` and `hud.js` are largely lifts from v1/v2/v3 with
the fixes from the producer pass already in them (capsule hitboxes, pooled geometry,
frame-rate independence, no per-pickup lights, particle sprites). `dark.js`, `beats.js`,
`boss.js` and `acts.js` are new.

### The player controller

One controller, two modes:

- `MODE_FREE` — WASD, used in Acts 1, 2, the Ossuary, and the arena.
- `MODE_RAILS` — forced forward with a throttle, used on the Pilgrim's Road.

Both share aim, fire, jump and dash. The mode switch happens at act boundaries and is
dramatised (the camera settles, the corridor narrows) rather than hidden.

### Testing

The headless-Chrome harness from the previous pass gets extended and kept in-repo
rather than in scratch, since it is now load-bearing:

- Act transitions fire in order and no act can be skipped or entered twice.
- The beat generator emits the authored sequence exactly, over 100 seeded runs.
- A surge always leaves at least one survivable pool, in every phase, over 500 surges.
  **This is the one bug that would make the boss unbeatable, and it must be a test.**
- Relics persist across act transitions; nothing leaks across a restart.
- Boss phase transitions at the right thresholds; the fight is completable.
- Still zero uncaught errors, flat geometry/texture/program counts.

---

## 9. Scope and cut order

Prototype first. If time runs short, cut in this order — the earlier items are the
demo, the later ones are polish:

1. **Keep:** the Dark system, Act 1 + item-get, the Rails route, the arena, all three
   boss phases, the real ending.
2. **Cut first:** Route B (the Ossuary) → stub it; the fork becomes a loot/difficulty
   choice on the same rails.
3. **Cut second:** boss Phase 3 → ship with two phases.
4. **Cut third:** the beat generator's content pools → a single fixed composition per
   beat type.
5. **Reduce, do not cut, the reskin.** The hull-plate wall texture and the arena window
   are required — the first is what makes the boss read as crew, the second is a
   mechanic. Corridor windows can drop to one per beat, or to the `SURGE` beats only.

Never cut: the harmless Act 1 surge. It is three seconds long and it is the entire
reason the boss works.

---

## 10. Decisions (resolved 2026-09-11)

1. **Player starts unarmed.** Yes.
2. **Dash granted in Act 1.** Yes — and the boss drops a *dash upgrade*, not the dash.
   See §7, "Killing the boss".
3. **Route B scope.** Three hand-placed chambers; stub fallback accepted if it slips.
4. **Dark damage is attrition, not instant death.** Yes — 12/s ramping to 20.
5. **Overdrive works in the boss fight.** Yes. Plus the Supershot as a kill reward.
6. **Folder is `demo/`.** v1/v2/v3 archived to `prototypes/`, still playable from the
   launcher. They are also in git history, so nothing is lost by moving them.

---

## 11. Art direction — a derelict station

The current build is tonally confused: rusted pipes and industrial light fixtures
*and* medieval wall torches *and* a Georgia serif wordmark. It is half dungeon and
half spacecraft and commits to neither.

**It is a dead ship.** Committing to that resolves the confusion, costs no more than a
half-measure would (the wall textures are being rewritten either way), and — the real
reason — it is what makes the boss art make sense. That thing is wearing a containment
suit with stencilled markings. It reads as *crew*.

| Now | Becomes |
|---|---|
| Grungy teal masonry | Riveted hull plate, panel seams, stencilled bay numbers, scorch |
| Wall torches | Failing emergency strip lights; sodium-orange, stuttering |
| Cyan ceiling fixtures | Recessed housings behind cracked diffusers |
| Rusted pipes | Conduit runs, cable looms, exposed bundles where plate has torn away |
| "Catacombs", Georgia serif | Station designation; the serif stays only on the wordmark |

**The window** is the centrepiece and the reason this section exists. Long viewports
set into one wall, opening onto a starfield and the limb of whatever the station
orbits. Mechanically it is a light source, a tell channel (§2), and the only thing in
the demo that suggests a world outside the corridor. The arena gets the largest one:
a full wall of glass, and the fight happens in the light coming through it.

Keep the existing palette relationships — cold key light, warm accent, heavy fog —
so the mood survives the reskin. The catacomb was atmospheric; it just wasn't a place.

## 12. Not in this spec

Deliberately excluded as premature: multiple levels, a hub, narrative text, save
progression beyond a best-time, enemy variety beyond the three existing types, and
any procedural system more elaborate than the beat generator above. The instruction
was a strong playable prototype over long-term procedural complexity, and this spec
takes that literally.
