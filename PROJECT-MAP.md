# DARKSIDE project map

Inspected October 5, 2026. Zach selected the story demo: atmosphere, exploration and a boss. This map records the existing project before changing its game code.

## What it is

A browser-based 3D game written in JavaScript, with HTML for the page and CSS for the interface. Three.js r128 draws the 3D world. Web Audio generates its sound. The current Git branch is `feat/demo-level`.

HTML is the container, but most of the gameplay is JavaScript. Three.js is a dependency: an existing library the game uses for rendering instead of writing a 3D renderer itself.

## Entry points and important folders

| Location | Purpose |
| --- | --- |
| `index.html` | Launcher linking to three prototypes and the original; currently does not link to the story demo |
| `original/index.html` | Preserved early game |
| `prototypes/v1-remastered/index.html` | Steady runner-shooter |
| `prototypes/v2-overdrive/index.html` | Arcade chains and slow-motion Overdrive |
| `prototypes/v3-requiem/index.html` | Survival and relic choices |
| `demo/index.html` | Story demo page, interface, styles and script loading |
| `demo/js/` | Story demo's gameplay systems |
| `test/unit/` | Logic tests that run without a browser |
| `test/integration/` | Existing browser tests |
| `docs/superpowers/specs/` | Previous story-demo design |
| `docs/superpowers/plans/` | Previous staged implementation plan |

## How the story demo connects

Opening `demo/index.html` loads Three.js from cdnjs, then loads the local scripts in a deliberate order. The files share objects through the browser's `window` object. There is no package manifest or bundler in this game checkout. The previous design explicitly preserves ordinary script tags and desktop double-click operation.

| File | Job |
| --- | --- |
| `util.js` | Small helpers, including reproducible random numbers |
| `audio.js` | Sound effects and ambience |
| `world.js` | Renderer, camera, materials, textures and corridor pieces |
| `dark.js` | Light pools and the warning/surge/recovery cycle |
| `entities.js` | Enemies, projectiles, pickups and particles |
| `relics.js` | Upgrade choices and their effects |
| `arcade.js` | Score chains, ranks and Overdrive |
| `player.js` | Movement, aiming, firing, jumping and dashing |
| `hud.js` | Health, ammunition, upgrade cards and other interface feedback |
| `acts.js` | Keeps story sections in order |
| `antechamber.js` | Builds the opening room and its interactions |
| `main.js` | Starts the game, connects the systems and runs the frame loop |

The frame loop repeats every display frame: read player input, update the active story section, update the world and effects, and render the scene. Movement uses elapsed time so display refresh rate does not directly set game speed.

## Assets and configuration

The inspected game uses geometry and textures generated in code and synthesised audio, rather than a separate art or audio asset folder. Three.js comes from `https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`, so this checkout still depends on that network resource to load.

Gameplay settings live inside the JavaScript files, including the `T` settings object in `world.js`, movement settings in `player.js`, and the relic definitions. Browser `localStorage` stores best scores. There is no separate configuration file or installed dependency manifest in the inspected game tree.

## Current story-demo progress

The opening room is implemented: free movement, an ominous light event, picking up the gauntlet, shooting three cocoons and crossing a dash gap. The subsequent `FORK`, `RUN`, `ARENA` and `ENDING` handlers in `main.js` are empty placeholders. The planned beat generator and boss files are not present in `demo/js/`.

The old README describes the prototype collection and is incomplete as a guide to the modular story demo. The story demo's title and opening instructions still describe Overdrive's automatic runner, although Act 1 uses free movement. Its actual controls include WASD, mouse aiming, clicking to fire after finding the gauntlet, Space to jump, and E or left Shift to dash in free movement.

## Verification and uncertainty

- The existing unit suite ran: **26 passed, 0 failed**. This establishes the checked utility, act-order and Dark-system behaviors, not full gameplay or the boss.
- The preview page loads. Clicking Start in the in-app browser led to a paused run and a Chromium mouse-capture error. This browser check does not establish normal gameplay; further playtesting should use a browser where mouse capture works.
- The full integration suite was not run during this initial mapping step.
- No existing game code was edited during mapping.

## Recommended first change

**Superseded by the October 6 handoff:** Zach has now delegated a separate Rust prototype and modular Blender kit. Start at `docs/handoffs/2026-10-06-tonight/START-HERE.md`. The proposal below records the earlier browser-only next step; it is not tonight's assignment. The existing project map remains useful as a reference to preserve the browser game.

A bounded interface update in `demo/index.html`: give the demo its own story identity and opening text, replace the automatic-running instructions with the verified Act 1 controls, and remove misleading prototype labels from the story page. Keep the mystery of the light event and later boss intact.

Validate by reviewing the start screen in a browser, checking the displayed keys against `player.js`, and verifying that entering the game still works in a browser with mouse capture. This low-impact text update needs no new test framework.

After that, the next gameplay slice is the Fork from the existing design: a small room, two contrasting routes and a clear route-selection transition. The run and boss remain separate later slices. The first change awaits review of this concrete proposal.

## Visual-development work added October 5

`art/visual-development/` now holds portfolio reference copies, three concept-art drafts and a complete eight-panel storyboard draft. Its `HANDOFF.md` records current progress and Zach's choices; `MASHUP-BRIEF.md` records sources and exact imagegen prompts. These sheets are not loaded into the running game yet.

Zach also added `Projects/Blender/Little Green Robot/` to the learning workspace. Its current `v6_hybrid/robot_v6.blend` and review images provide the robot shape reference. A Blender source file cannot be loaded directly by this browser game; game integration will require a separate glTF/GLB export and checking model size, materials and animation. No model export or changes were made during art review.
