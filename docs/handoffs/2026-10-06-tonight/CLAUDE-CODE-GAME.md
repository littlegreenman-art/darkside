# Claude Code: continue the desktop game

Zach stopped Gemini and requested Codex take over; he then suggested using Claude Code for implementation. This assignment is the GAME lane, overriding the art-lane defaults in the top-level CLAUDE.md for this invocation. Codex coordinates and verifies. Do not touch Claude's art source or original robot files.

Read workspace AGENTS.md (three directories up from this game root), docs/superpowers/specs/2026-10-06-darkside-tonight-prototype.md, docs/superpowers/plans/2026-10-06-darkside-tonight.md, ASSET-CONTRACT.md, docs/ART-PIPELINE.md, and the current Rust code. Work in place in rust-prototype on feat/demo-level; this is uncommitted shared work, so do not create a worktree, commit, reset, delete, install, or change unrelated files.

## Starting evidence

- Bevy 0.19.0, Rust 1.99.0. Gemini only completed the starter main.rs with a floor/capsule/camera. Actual window launch is NOT verified.
- Codex added course.rs/player.rs/dark.rs/combat.rs/lib.rs plus tests/rules.rs. Fourteen tests were observed RED on todo stubs, then GREEN on implementation. The code is preliminary: independently review it and strengthen weak tests, especially underside collision (its current test begins intersecting a platform and the assertion is too loose), sequential charge recharge, checkpoint updates, and thin-wall sweeps. Do not treat passing tests as proof of correctness.
- These modules are NOT wired into main.rs. No playable movement yet.
- Toolchain location differs from Gemini's README: /Users/zach/.gemini/users/user1/.local/bin; Cargo cache /Users/zach/.gemini/users/user1/.cargo. Parent process sets PATH and CARGO_HOME. Use offline locked Cargo, no downloads.
- Claude art A1/A2 delivered: 8 modules plus 2 helpers; saved Blender log reports 259 passes. Bevy import pending. GLBs and manifest already copied to rust-prototype/assets/station for integration; preserve originals.
- Existing course_solids currently uses a six-metre corridor interior to accommodate offset 4m platforms; reconcile presentation/camera with this and document the instance-layout choice. Module sizes must not change.

## Deliver now

Finish primary G2/G3 and G5: a playable window with four raised platforms, 60Hz movement/jump/dash, acquisition before dash/fire, checkpoints/fall/death resets, camera-relative controls, clear HUD, pause/focus-loss behavior, cyan safe pools and deterministic light surge, right-gauntlet cyan beam and three visible practice targets with occlusion. Keep code small and readable. A right-drag orbit camera is acceptable if clearly documented; no need to fight pointer capture. Guarantee no accumulated frame spike after resume.

Integrate Claude's platform/ring/wall/floor GLBs at true scale using the ACTUAL locally cached Bevy 0.19 API examples (WorldAssetRoot replaces older scene examples). Retain visible primitive fallback until loading succeeds; warn on failure. Keep collisions independent. Validate rendered bounds against contract, don't rescale away issues. New files only when needed. Use lights that preserve cyan landing contrast and the green robot proxy. Do not remodel Roy/robot.

The optional boss G4 can wait until the course is actually playable and verified. Do not start a large boss subsystem at the expense of a working course.

Run cargo fmt --check, cargo test --offline --locked, cargo check --offline --locked and cargo build --offline --locked. Fix failures. Mark manual GUI checks unrun if unavailable; Codex can launch and inspect. Do not invent screenshots/performance. Update rust-prototype/README.md and docs/handoffs/2026-10-06-tonight/GEMINI-STATUS.md to clearly state Claude Code takeover, exact tests and any unverified GUI/import results. Save implementation choices and remaining issues there.

Do not send other chats messages, run package installs, alter authentication/settings, execute downloaded reverse-engineering tools, or touch .git. Return concrete changed files, commands/results and limitations.
