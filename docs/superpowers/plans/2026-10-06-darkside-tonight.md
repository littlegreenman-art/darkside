# DARKSIDE Tonight Prototype and Modular Art Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.
> Portability: if those skills are not installed in Gemini/Claude, follow the task and review sequence directly. Do not install a skill system to execute this handoff.

**Goal:** Deliver a small playable Rust light-pool course and a polished reusable Blender station kit, with a one-phase boss/exit as the next milestone if time allows.
**Architecture:** New desktop Rust prototype alongside the preserved browser game. Game collision and rules stay independent of render meshes; Claude's GLBs replace visuals through a fixed asset contract. One writer owns each lane and Gemini integrates.
**Tech Stack:** Rust stable, Bevy 0.19.0 baseline, Blender, GLB and PNG; no physics/AI/modding plugin needed for this fixed prototype.
**Spec:** docs/superpowers/specs/2026-10-06-darkside-tonight-prototype.md

## Global Constraints

- Selected artwork: art/visual-development/storyboard-v3-action-rev3.png.
- Game output: rust-prototype/. Art output: art/modular-station/v1/.
- Metres; Bevy Y up/forward -Z; 2 m structural grid and 0.5 m placement increments.
- Preserve original HTML game, Blender robot sources and approved images.
- Ask once before required installation; no other repeated permission gates for reversible delegated work.
- Robot RIGHT gauntlet; Roy LEFT mechanical hand; boss HELMET weak point.
- Main deliverable is the course plus eight-module/two-material kit. A complete commercial game is not promised tonight.
- No claim of execution success without logs/files and an actual run.

## Review Focus

1. High speed or falling toward a raised ledge: land on the correct surface without tunnelling through walls or hanging in mid-air. G2 owns tests.
2. Pause/focus loss or a slow frame: timers/damage freeze, resuming does not accumulate a lethal jump. G3 owns checks.
3. Safe-light position with differing platform heights: a pool never protects someone below its platform. G3 owns tests.
4. Closed/occluded boss aperture or death/restart: no invalid damage, duplicate victory or retained progression. G4 owns tests.
5. Exported art with wrong scale, missing textures or delayed load: collision remains aligned and the game remains usable with a visible fallback. A1/G5 own checks.

---

## Files and ownership

Gemini creates a small crate:
    rust-prototype/Cargo.toml          pinned dependencies
    rust-prototype/Cargo.lock          resolved versions
    rust-prototype/src/main.rs        launch/window/system registration
    rust-prototype/src/lib.rs         pure rule modules available to tests
    rust-prototype/src/player.rs      controller and camera
    rust-prototype/src/course.rs      static course, platforms, checkpoints
    rust-prototype/src/dark.rs        warning/surge/attrition rules
    rust-prototype/src/combat.rs      ray hits, boss state, exit
    rust-prototype/src/presentation.rs GLB loading, lights, HUD, effects
    rust-prototype/tests/rules.rs     collision/light/combat/reset invariants
    rust-prototype/README.md          launch, controls, tested scope
    rust-prototype/assets/station/   imported verified Claude exports
    docs/handoffs/2026-10-06-tonight/GEMINI-STATUS.md

Claude creates the directories and filenames in ASSET-CONTRACT.md, plus:
    docs/handoffs/2026-10-06-tonight/CLAUDE-STATUS.md

Do not create all modules as empty scaffolding. Add a file when its task introduces real behavior. Keep the code small enough that Zach can locate movement speed and light timing himself.

## Time and coordination

Use about 20–30 minutes to prove startup/export, 60–90 for the course/kit, 45–60 for integration and optional boss, and 20–30 for testing/handoff. These overlap between the two assistants and remain estimates.
Publish a floor/wall export early. Gemini uses simple geometry until it arrives. Reserve the final testing block even if art or boss work slips.
At each milestone update only your status file: completed files, checks actually run, next task and blockers. Changes to the shared contract must be communicated through Zach before either side depends on them.
No background monitoring or cross-chat access is assumed. A web chat without execution must hand back files and mark checks unrun.

## G1 — Gemini: launch a real desktop scene

Files: Cargo.toml, Cargo.lock, main.rs, README.md, GEMINI-STATUS.md.
Consumes: local tools and prototype brief. Produces: runnable window, a metre-scale floor, proxy hero and camera.

- [ ] Inspect the existing game map, approved image, local Git status and local tools. Use these read-only commands from the game root:
    
        git status --short
        rustc --version
        cargo --version

- [ ] If Rust is absent, ask once to install stable Rust through the official installer and fetch Bevy dependencies. Xcode command-line tools were present during handoff; verify rather than reinstall. Do not install optional optimizers/linkers/plugins.
- [ ] After approval and working tools, create the separate project:
    
        cargo new --bin --name darkside_prototype rust-prototype

  Do not run this over an existing folder; inspect/resume it instead.
- [ ] Use the baseline dependency below, resolve a lockfile and use matching official examples. If this exact version fails for the real host, document the compatibility evidence and select a released supported version before writing game APIs. No nightly or unreleased Git dependency.
    
        [package]
        name = "darkside_prototype"
        version = "0.1.0"
        edition = "2024"

        [dependencies]
        bevy = "=0.19.0"

        [profile.dev]
        opt-level = 1

        [profile.dev.package."*"]
        opt-level = 3

- [ ] Build the smallest scene using the pinned version's official 3D scene pattern: one camera, one light, one plane, one green proxy. Set 1280×720 initial window; simple materials before effects.
- [ ] Run cargo run from rust-prototype/. Confirm an actual visible scene, movement-ready coordinate axes, Escape pause and clean closing. Record compiler/engine versions and initial build outcome. A source listing or cargo check alone does not pass this gate.
- [ ] If setup/build is blocked after a focused diagnosis, report the exact error and preserve source; Claude continues independently. Do not spend the entire evening repeatedly reinstalling.

## A1 — Claude: prove the module pipeline, then build the kit

Files: source/ship_kit_v1.blend, exports/floor_2m.glb, exports/wall_2m.glb, manifest.json and status.
Consumes: shared contract and current references. Produces: two interoperable modules and measured export conventions.

- [ ] Inspect the approved sheet, robot blockout image and latest v6 notes. Work in a new Blender file; do not execute old robot builders or assume a live bridge.
- [ ] Set metres and source collections as specified. Build floor_2m and wall_2m with exact pivots, dimensions, restrained bevels and shared material slots. Use a 1.6 m scale proxy and a 1 m test cube.
- [ ] Save the editable source, export only origin-centred module copies, and reimport both GLBs into a clean scene.
- [ ] Check dimensions, axes, material visibility, normals and four adjoining floor/wall copies. Export/reimport is the test, not merely a file-exists check.
- [ ] Write the two manifest entries with actual bounds/colliders and tell Zach they are ready for Gemini. If export fails, fix it before making six more modules.
- [ ] Build the remaining six exact contract modules. Make a 2 m clear doorway using separate jamb/header collisions and keep the ring noncolliding.
- [ ] Inspect the kit at game camera distance: silhouettes, consistent seam/bevel widths, no z-fighting, no thin protrusions in jump paths. Save and update status.

## G2 — Gemini: complete the raised-platform course

Files: player.rs, course.rs, lib.rs, tests/rules.rs and main.rs registration.
Consumes: module measurements; geometry can be primitive boxes. Produces: movement, landing, dash, falls and checkpoint reset.

- [ ] Represent player position at the feet, height 1.6 m and radius/half-width 0.3 m. Represent platforms as axis-aligned solid boxes with surface position from the shared layout. Do not carry over the old controller's fixed global floor.
- [ ] Use a fixed 60 Hz simulation and normalized input. Horizontal motion sweeps against box sides; clamp each axis at the first surface reached. Resolve vertical movement against upper/lower faces. Compare previous and next feet heights for landing; never snap an ascending player onto a platform above them.
- [ ] Start with P1/P2 and test falling/landing before placing P3/P4. Example support rule and boundary cases to include in the actual test suite:
    
        // Own this pure helper in course.rs; integrate it into vertical resolution.
        pub fn crossed_top(prev_y: f32, next_y: f32, top_y: f32) -> bool {
            next_y <= prev_y && prev_y >= top_y && next_y <= top_y
        }

        #[test]
        fn raised_surface_is_crossed_only_while_descending() {
            assert!(crossed_top(1.2, 0.7, 0.75));
            assert!(!crossed_top(0.6, 0.9, 0.75));
            assert!(!crossed_top(0.2, -0.1, 0.75));
        }

  Landing also requires the footprint to overlap the platform. Passing the helper test alone does not prove the controller.
- [ ] Add tests with the actual controller for: landing on P2 at Y=0.50; jumping under a platform without teleporting upward; dashing at 12 m/s into a 0.25 m wall; falling between platforms; diagonal input not exceeding speed; no double jump while airborne. The pure-helper tests above use an arbitrary 0.75 m fixture to ensure support is not hardcoded to the course grid.
- [ ] Add gauntlet acquisition flag before enabling dash/fire. Implement two charges, sequential 1.2 s recharge and checkpoint state.
- [ ] Add falls below -6 m and zero-health reset. Restore velocity, health and safe calm state. Test three consecutive falls without duplicated player entities or stale input.
- [ ] Play the four-platform course with a chase camera. Adjust instance positions or movement values until every jump is reliable; keep module dimensions fixed for Claude. Record changes.
- [ ] Run cargo test. Record manual movement evidence and a screenshot. This milestone is the minimum playable outcome.

## G3 — Gemini: readable light pools and laser targets

Files: dark.rs, combat.rs practice-target portion, presentation.rs, tests/rules.rs.
Consumes: platform IDs/top heights and player/gauntlet state. Produces: harmless opening, warning/surge course rules, visible firing and target hits.

- [ ] Model CALM, BLOT, TELL, SURGE, RECOVERY explicitly with times from the brief. Pool state and visual brightness must share one source of truth.
- [ ] Test safety by platform height as well as XZ radius. A concrete predicate to adapt:
    
        pub fn inside_pool(dx: f32, dz: f32, feet_y: f32, top: f32, radius: f32) -> bool {
            dx * dx + dz * dz <= radius * radius
                && feet_y >= top - 0.1
                && feet_y <= top + 2.0
        }

        #[test]
        fn pool_does_not_protect_falling_player_under_platform() {
            assert!(inside_pool(0.0, 0.0, 0.75, 0.75, 1.45));
            assert!(!inside_pool(0.0, 0.0, -1.0, 0.75, 1.45));
            assert!(!inside_pool(1.46, 0.0, 0.75, 0.75, 1.45));
        }

- [ ] Guarantee the current checkpoint's pool and at least one reachable onward destination remain safe for the teaching course. The small authored layout needs no random generator.
- [ ] Test three seconds continuously in darkness during surge = 44 HP damage (2×12 + 1×20), one second = 12, safety resets ramp, calm/paused state = zero. Compare 30/60/120 Hz sampling within a small tolerance; split timesteps at phase/ramp boundaries rather than rounding away damage.
- [ ] Before the gauntlet, dash/fire remain disabled even after waiting for recharge. After acquisition, raycast from reticle through scene, then display beam from right gauntlet to the actual unobstructed impact. Surface geometry must block targets behind walls.
- [ ] Give three inert targets visible hit feedback. Check near-obstacle aiming, repeated shots and missing-target shots. Remove short-lived beam effects on expiry/reset.
- [ ] Play with audio muted and deliberately miss a safe pool. Warning must be readable; recovery and checkpoint reset must work. Pause during surge for five real seconds and confirm health/timers do not advance.

## A2 — Claude: materials, presentation and publishable kit handoff

Files: two complete texture sets, remaining GLBs, previews and manifest; only new environment files.
Consumes: all eight modules from A1. Produces: repeatable materials and reviewed exports.

- [ ] Author green_enamel and floor_panels as 2 m repeating surfaces, with color/roughness/metallic/normal maps and coherent texel density. Keep lighting out of base color.
- [ ] Render each material as a 3×3 repeat; inspect both opposite edge pairs and corner joins. Fix repeated stains/seams that create obvious grids.
- [ ] Apply shared textures/materials to the modules. Bake Blender-only effects; use engine-supported Principled outputs in the export copies.
- [ ] Assemble the course layout with low contrast green walls and cyan destinations. Match panel 6's rhythm and color hierarchy rather than tracing perspective distortion into dimensions.
- [ ] Render a kit-overview PNG and corridor-panel6 PNG. Keep a practical preview render budget; one render process at a time.
- [ ] Reimport final GLBs and inspect textures, scale and top/baseline pivots. Check neighbouring modules at 0°/90° rotations. Record actual triangle counts and file sizes.
- [ ] Finish manifest and CLAUDE-STATUS.md with source path, export version, passed checks and any unverified engine behavior. Optional corner/window/robot polish comes only after this gate.

## G4 — Gemini: one-phase lamp encounter and exit, if G2/G3 pass

Files: combat.rs, course.rs arena layout, presentation.rs and rules tests.
Consumes: reliable course, pools and ray-hit rules. Produces: a small completable boss loop and walkable ending.

- [ ] Reuse existing primitives or kit pieces for a readable lamp-creature proxy: large glass helmet, small internal green face, thin long legs and asymmetric pincer. Keep body unlit.
- [ ] Add 100 HP and a vulnerable flag only during SURGE. Require helmet hit + open flag + line of sight. Test 10 valid hits kill, body/closed hits do zero and an occluding wall blocks damage.
- [ ] Ensure at least one surviving safe pool has reachable floor AND line of sight to the aperture for every authored cycle. Test the planned configurations; do not randomize geometry tonight.
- [ ] On zero HP, emit victory once, cancel hazards, collapse/fade the proxy safely, reveal stars and enable an exit trigger. Walking into the exit shows a completion panel; R restarts.
- [ ] Test repeated lethal shots produce one exit transition. Restart after death and after victory, checking all progression flags, dash charges, timers and effects reset.
- [ ] Play one complete run without debug skipping. If it cannot be finished, keep the stable course build as delivered milestone and mark the encounter experimental.

## G5 — Gemini: integrate art and package a truthful result

Files: assets/station/, presentation.rs, README.md, QA results and status.
Consumes: Claude's manifest + exports. Produces: playable integrated scene and launch instructions.

- [ ] Copy the approved export bundle into assets/station/. Read the manifest; do not silently rescale modules to hide pivot errors.
- [ ] Import floor, wall, ring and platform first. Compare renderer bounds with collider bounds and pool position. If textures/axes are wrong, show Claude the exact mismatch rather than altering the contract independently.
- [ ] Keep mesh presentation as a child of gameplay transforms. Add new mesh only after it loads; retain a visible placeholder and warning if loading fails.
- [ ] Replace remaining visuals, tune lights and camera, and keep the green robot visible against walls. Cyan pools remain the clearest navigational shapes.
- [ ] From rust-prototype/, run:
    
        cargo fmt --check
        cargo test
        cargo check
        cargo run

- [ ] Follow QA-CHECKLIST.md in an actual window. Record each pass/fail/unrun, observed performance with resolution/hardware if measured, and known defects. Do not claim FPS without measurement.
- [ ] Include README commands, exact tool versions, controls, completed milestone and screenshots. A macOS runnable source build is enough tonight; do not claim Windows distribution, signing or notarization.
- [ ] Inspect Git changes; stage only reviewed output files if committing. Do not commit target/ build output, secrets, giant caches or other assistant work blindly. No push/publish requested.
- [ ] Update GEMINI-STATUS.md and the central art handoff with delivered work and the next bounded task.

## Sources and version policy

Official sources checked October 6, 2026:
- Bevy 0.19 release: https://bevy.org/news/bevy-0-19/
- Bevy setup: https://bevy.org/learn/quick-start/getting-started/setup/
- Minimal 3D scene: https://bevy.org/examples/3d-rendering/3d-scene/
- glTF loading example: https://bevy.org/examples/gltf/load-gltf/
- glTF/Blender exporter guide: https://docs.blender.org/manual/id/5.2/addons/scene_gltf2.html

Bevy's official setup guide requires current stable Rust and platform tools. Use examples matching the selected released version rather than combining old tutorials with new APIs. This research establishes a candidate stack, not a successfully tested local installation.

## Plan self-review

Scope maps to tasks: movement G2; light/laser G3; modular kit A1; tileable finish A2; boss/exit G4; import/launch evidence G5. Five review risks map to tests above. The approved storyboard stays unchanged. Rust and Blender deliverables are clearly future work; current evidence is limited to file inspection, source audit and the old 26-test unit run.
