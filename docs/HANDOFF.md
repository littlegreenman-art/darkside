# Where DARKSIDE stands

Last updated 2026-12-30. Read this first when picking the project back up.

## The short version

v4 **Beltline** is the current direction: `prototypes/v4-beltline/index.html`. v1, v2, v3 and the original
are kept as they were. v4 is a playable prototype that no person has properly playtested yet, only bots.

## Why v4 exists

Playing v1 to v3 with bots, and the owner's own read of them, agreed on the same problems:

- **v2 had the energy but one note.** Something runs at you, you shoot it, repeat.
- **v1 and v3 stayed too slow.** v3's relics were the best idea, but the first took 28 seconds to arrive.
- **Moving was pointless.** A bot that stood still outlived one that dodged (92s against 77s in v2), because
  anything you dodged still hurt you on the way past.
- **Sprinting only got you killed sooner**, and all three looked like the same teal corridor.

The owner's idea was a conveyor, or a rail like a highway median, that you can step off when you want a break.
That became the whole design.

## How v4 plays

| | On the belt | On foot |
|---|---|---|
| Feel | Fast and loud | Slow and quiet |
| Score | Kills build an **unbanked pot** | Stepping off **banks** it |
| Offers | Chains, Overdrive charge | Relics, health, ammo |
| Risk | Dying loses the pot | The Dark catches up |

- **The Dark** moves faster than walking and slower than the belt. You can outrun it for a while.
- **Launching** back onto the belt after 2 seconds off gives a speed burst and a shockwave.
- **Dodging pays:** a close call refreshes the chain and adds to the pot.
- **Beats** replace one endless stream: eyes, rush, hurdles, spitters, gallery, blocked belt, blackout,
  brutes, with rest stops between. The order is `BEATS` in the code.
- **Zones** re-light the station every 420m: transit deck, hydroponics, reactor, observatory.
- **Calibration** is the tutorial, inspired by Japanese arcade cabinet shooters: blue targets, then blue eyes
  with closing rings, then the belt, then red eyes that shoot back. It ends when the eyes turn red and the
  first real creature breaks in. Nothing can hurt you until it is over.

## Finding things in the code

One self-contained file, no build step. Edit it directly. In order, top to bottom:

| Look for | What it is |
|---|---|
| `const T`, `ENEMY_TYPES`, `ZONES`, `PERKS` | Almost every number worth tuning |
| `const Sound` | All audio, synthesised |
| `buildSegment` | The station's walls, windows, floor and props |
| `class Eye`, `Barrier`, `Shrine` | Targets, hurdles, rest stops |
| `const guide` | The robot guide and its animation |
| `BEATS`, `nextBeat` | What you meet, and when |
| `STEPS` | The calibration script |
| `stepOff`, `board` | Banking and launching |

## Character art

**The art is deliberately not in this repository**, because the repository is public. It lives in the
owner's private build, `darkside-v4-nemo.html`, and in the original Blender files. The public page works without it: the
guide is a small drone and the weapon is the original gauntlet.

| Character | Role | State |
|---|---|---|
| **Nemo** | The hero: you play as him. On the title screen, and his hand and ray gun are your view in play | Rigged, with four animations |
| **Wheeled robot** | The guide: teaches calibration, waits at rest stops | Placeholder. The owner is remaking it, hands included |
| **Alien with a Z** | Not used yet | Rigged, but about 180,000 triangles, so it needs reducing first |
| **Purple katana** | Not used yet | Reference picture only |

The ray gun was built in code from Nemo's model sheet. His battery pack is not in the game yet.

**To move the art into a newer version of the page:**

```bash
python tools/art_pack.py darkside-v4-nemo.html prototypes/v4-beltline/index.html new-build.html
```

**To replace the robot with a new Blender version:**

```bash
python tools/export_robot.py robot.blend new-build.html
```

That tool sorts parts by object name. If parts were renamed, update the lists near the top of the file.

## Testing

`tools/playtest.js` has bots that play the game; its header explains how to run it. What to check is the order:
the bot that uses rest stops should do best, then the one that never steps off, then the one that never moves.
On 2026-12-30 the middle results were 169, 108 and 81 seconds.

Sound, feel and real difficulty still need a person.

## Next

1. **The owner plays it.** Is hopping on and off fun? Is the first minute clear?
2. **The environment model.** The owner has one to start from. Build the station around it before generating
   anything, so Meshy credits only go on what is missing.
3. **Meshy.** Its address is allowed in the owner's cloud environment. Signing in worked as far as showing
   a code but was never completed, and no credits were spent. In that environment, put
   `NODE_USE_ENV_PROXY=1` before Meshy commands or they cannot connect.
4. **The boss.** v4 is endless. The arena and boss in the
   [demo spec](superpowers/specs/2026-09-11-darkside-demo-design.md) are still the plan for an ending.

## Decisions waiting on the owner

- Can the character art go in the public repository? Confirm publishing rights for each model first.
- What do the alien and the katana do? Suggestions: the alien as a rival or shopkeeper, the katana as a
  close-range weapon for when you are on foot.
- Stay first-person, or try third-person so players can see Nemo?
