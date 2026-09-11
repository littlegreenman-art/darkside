# DARKSIDE — Demo Level Design

**Date:** 2026-09-11
**Status:** Draft for review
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
| **Calm** | varies | Normal lighting. Torches steady. |
| **Tell** | 1.5s (P1) → 0.6s (P3) | Torches flicker in a distinct triple-beat rhythm. A sub-bass swell rises. **The pools that will survive begin to brighten.** |
| **Surge** | 3–5s | Most lights die. Only the pre-brightened pools remain. Dark floor drains health. |
| **Recovery** | 1.5s | Lights return — in the arena, in a *new configuration*. |

The pre-brighten is the discovery. It is never explained in text. A first-time player
panics and runs; a second-time player notices that one pool got warmer a beat before
everything went out. That noticing *is* the skill the demo exists to teach.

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
requires, and the obvious future upgrade axis.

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

Never cut: the harmless Act 1 surge. It is three seconds long and it is the entire
reason the boss works.

---

## 10. Open decisions

These are my recommendations, made so the spec is complete. Overrule any of them.

1. **Player starts unarmed.** Recommended yes — it is what buys the item-get moment.
2. **Dash is granted in Act 1**, not earned as a relic. Recommended — the boss needs it.
3. **Route B scope.** Recommended: three hand-placed chambers, and accept the stub if
   it slips. Flagged in §5.
4. **Dark damage is attrition, not instant death.** Recommended — crossing the dark
   briefly should be a legitimate, costly choice, not a fail state.
5. **Overdrive works in the boss fight.** Recommended yes.
6. **Folder is `demo/`;** v1/v2/v3 stay untouched as reference prototypes.

---

## 11. Not in this spec

Deliberately excluded as premature: multiple levels, a hub, narrative text, save
progression beyond a best-time, enemy variety beyond the three existing types, and
any procedural system more elaborate than the beat generator above. The instruction
was a strong playable prototype over long-term procedural complexity, and this spec
takes that literally.
