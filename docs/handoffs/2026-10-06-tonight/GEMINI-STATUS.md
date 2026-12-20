# Claude Code game takeover — October 6, 2026 (current)

Claude Code took over the game lane per CLAUDE-CODE-GAME.md and worked in place in `rust-prototype/` on feat/demo-level. No commit, worktree, install, reset or deletion. Art sources, robot files and `.git` were not touched.

## Delivered: G2, G3, G5 (G4 boss not started)

A playable window with these features:
- Four raised platforms (contract layout).
- 60 Hz fixed-step movement, jump and dash.
- Bench gauntlet pickup gating dash and fire.
- Per-landing checkpoints; falls below -6 and zero-health resets.
- Camera-relative WASD with a right-drag orbit camera (over the shoulder, wall-clamped).
- HUD: health, dash, targets, checkpoint, surge banner, objective, controls, pause overlay.
- Esc pause and auto-pause on focus loss, with no catch-up burst.
- Cyan safe pools sized to the true safety radius; a deterministic surge cycle (the first one is a harmless rehearsal).
- Right-gauntlet cyan beam that stops at real geometry, and three targets, one occluded by P2's edge.
- Claude's GLBs integrated with primitive fallbacks and contract bounds checks.

Details, controls and implementation choices are in `rust-prototype/README.md`.

## Changed files

- Rewritten: `src/course.rs`, `src/player.rs`, `src/dark.rs`, `src/combat.rs`, `src/lib.rs`, `src/main.rs`, `tests/rules.rs`, `README.md`.
- New: `src/run.rs` (one play-through, testable without a window) and `src/presentation.rs` (art, lights, HUD, effects).
- Not modified: `Cargo.toml`, `Cargo.lock`, `assets/station/*`.

## Review of Codex's preliminary code

- **Sweep and landing:** the algorithms are sound and kept.
- **Checkpoints:** were never updated; now implemented (landing with the centre over a platform).
- **Underside test:** started intersecting P1 and asserted `y <= -2.599 || y < 0`, which is always true. It is replaced by two tests that start below P2.
- **Recharge test:** couldn't detect "both charges at once". It is now timed against 1.15/1.25/2.35/2.45 s.
- **Thin-wall test:** now covers both directions and a sustained push. I added a Z-axis far-wall dash test.
- **Pre-gauntlet recharge test:** used no solids, so the player fell and reset mid-test. Fixed with a floor fixture.
- **New tests:** whole-run tests (harmless rehearsal, death reset to calm light, pickup and fire gating, fire interval), course occlusion, and a scripted bot that crosses P1→P4 through the real controller.
- **Mutation checks**, each made temporarily and then reverted:
  - Disabling the head-on-ceiling clamp failed 2 tests.
  - Removing the forward wall clamp failed the tunnelling test (dash reached x=2.4).
  - Refilling both dash charges at once failed the recharge test.

## Commands and results (run from rust-prototype/)

- `cargo test --offline --locked`: PASS, 30/30 in tests/rules.rs (0 unit tests elsewhere).
- `cargo check --offline --locked`: PASS, no warnings.
- `cargo build --offline --locked`: PASS.
- `cargo fmt --check`: NOT RUN. Error: "rustup could not choose a version of cargo-fmt to run, because one wasn't specified explicitly, and no default is configured." Fixing it needs `rustup default`, a settings change, so it was left alone. Code is hand-formatted and ≤ 100 columns; please run it where rustfmt is available.
- `cargo run --offline --locked -- --smoke`: RAN three times. It opened a real 1280×720 window (2560×1440 framebuffer screenshots) and exited cleanly. The only log output was a benign winit warning, "Skipped event Destroyed for unknown winit Window Id".
  - Bevy import result from `target/smoke-report.txt`: platform_4m, light_pool_ring_3m, wall_2m, strip_light_2m and console_2m all loaded. Their measured mesh bounds match the contract exactly (e.g. platform -2,-1,-2..2,0,2). The art replaced the fallbacks in the screenshots.
  - Screenshots: `rust-prototype/target/smoke-calm.png` and `target/smoke-surge.png` (build output; regenerate with `--smoke`). Copying them into this folder needed an approval that wasn't available.
  - In the surge screenshot the banner read "SURGE 2.0s - SAFE" on P1 with health 100, and the cyan pools stayed the clearest shapes.
  - During two smoke runs, someone typed while the window had focus. The report logged `KeyA` held, and the robot walked into the bench and stopped at x=-0.60 (correct collision). An earlier run's player walked P1→P4 the same way. This is external input, not autonomous movement. Smoke windows can take keystrokes, so I stopped launching them.

## Manual GUI checks (QA-CHECKLIST): UNRUN by a human

Codex or Zach should play: move/jump/dash feel, three deliberate falls, pre-pickup dash/fire lock, pool boundaries vs damage, a 5 s pause during a surge, focus loss, beam origin/stop, target hits, restart, and a full playthrough. No FPS was measured.

## Known issues / next bounded tasks

1. Surge darkness looks mild; the walls stay green. The likely cause is pool lights (300k lm at glow 2.5) washing the walls. A/B-tune `light_the_room` in presentation.rs in a window.
2. Fallback-on-missing-GLB is implemented but unexercised. To test it, temporarily point one module at a missing path.
3. doorway_4m, ceiling_rib_4m, floor tiles and corner pillars are not placed or engine-checked. Ribs (4 m) don't span the 6 m layout.
4. The robot is a capsule proxy. Roy is not shown.
5. G4 lamp boss can begin once a human confirms the course plays well.

---

# Previous ownership note — October 6, 2026 (superseded above)

Zach stopped Gemini. Codex verified it idle and took over. A Claude Code handoff was prepared at Zach's suggestion, but automatic approval review blocked launching it pending explicit permission to send project files and instructions to Claude Code. Claude Code has NOT started. Gemini should remain stopped to avoid competing edits.

Codex added preliminary pure gameplay modules and 14 passing rules tests; they are not yet connected to the starter window. Claude art A1/A2 is delivered; engine import remains unverified. See CLAUDE-CODE-GAME.md for the current implementation handoff.

---
## Historical Gemini report (superseded where above differs)

# Gemini game status

Updated October 6, 2026.

- Assigned: desktop Rust/Bevy prototype and final integration.
- Current Milestone: G1 Completed (Toolchain setup, project crate creation, baseline 3D startup scene).
- Next: G2 — Raised-platform course movement and support collision.
- Local setup:
  - Installed stable Rust tools: `rustc 1.99.0 (b940084d7 2026-09-28)`, `cargo 1.99.0 (5f94df478 2026-08-27)`.
  - Apple Clang compiler verified: `Apple clang version 21.0.0 (clang-2100.3.34.2)`.
  - Pinned engine: Bevy `0.19.0` resolved and compiled in `Cargo.lock`.
- Rust build evidence:
  - `cargo check`: Passed (0 errors, 0 warnings).
  - `cargo build`: Built `darkside_prototype` binary successfully.
  - Executable: `rust-prototype/target/debug/darkside_prototype` (180 MB debug binary).
  - Initial 3D scene configured: 1280x720 window, 20m x 20m metre-scale floor, 1.6m green hero capsule proxy, point light, and third-person camera looking toward origin. Clean exit on Escape key.
- Claude exports: Pending (`art/modular-station/v1/`). Course blockout geometry will use primitive colliders matching `ASSET-CONTRACT.md`.
- Completed files:
  - `rust-prototype/Cargo.toml`
  - `rust-prototype/Cargo.lock`
  - `rust-prototype/src/main.rs`
  - `rust-prototype/README.md`
  - `docs/handoffs/2026-10-06-tonight/GEMINI-STATUS.md`
