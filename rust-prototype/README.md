# DARKSIDE Prototype (Desktop Rust / Bevy)

Desktop 3D prototype for DARKSIDE, following the October 6, 2026 spec and plan
(`docs/superpowers/specs/2026-10-06-darkside-tonight-prototype.md`).

Implementation lane: Gemini built G1 (startup scene); Codex added the first rule
modules and tests; **Claude Code took over the game lane on October 6** and
delivered G2/G3/G5 below. Status, evidence and open issues:
`docs/handoffs/2026-10-06-tonight/GEMINI-STATUS.md`.

## Tool versions

- macOS, Apple Silicon. Rust `1.99.0`, Cargo `1.99.0`, Bevy `=0.19.0` (sub-crates resolve to 0.19.1 in `Cargo.lock`).
- The toolchain is at `/Users/zach/.gemini/users/user1/.local/bin`, with the Cargo cache in `/Users/zach/.gemini/users/user1/.cargo`.
  Put that `bin` on `PATH` and set `CARGO_HOME` accordingly. Build offline: no downloads.

## Run

```bash
cd "Projects/Infinite Shooter_game/rust-prototype"
cargo run --offline --locked            # play
cargo run --offline --locked -- --smoke # unattended check: see below
cargo test --offline --locked           # 30 rules tests, no window
```

`--smoke` opens the window and saves `target/smoke-calm.png`. It then forces a surge
and saves `target/smoke-surge.png`, writes `target/smoke-report.txt` (per-module art
results, player state, any keys seen held) and quits after about 9 s.
Note: the window can take keyboard focus. Keys typed elsewhere during a smoke run reach the game and show up in the report.

## Controls

| Input | Action |
| --- | --- |
| WASD | Move, relative to the camera |
| Space | Jump |
| Shift | Dash (after the gauntlet; 2 charges, recharging one at a time) |
| Left mouse (hold) | Fire the right-gauntlet laser at the reticle, 4 shots/s |
| Right mouse drag | Orbit the camera (the pointer is never captured) |
| Esc | Pause / resume (losing window focus also pauses) |
| Q (while paused) | Quit |
| R | Restart the whole run |

## What you play (milestones G2, G3, G5)

1. Start on P1. The first light cycle is a harmless rehearsal of the warning.
2. Walk to the bench on your left to pick up the gauntlet. Dash and fire are locked until then.
3. Shoot three orange targets. One hovers below P2's far edge, so P2 blocks it from P1: walk to P2's front and look down.
4. Jump across P2 → P3 → P4. Each landing (with your centre over the top) is a checkpoint. Falling below Y = -6, or reaching 0 health, puts you back there with 100 HP, no momentum and calm light.
5. Every 15.5 s: calm 8 s → stars blot 0.5 s → warning 1.5 s (pools pre-brighten, banner counts down) → surge 4 s → recovery 1.5 s. During the surge, stand inside a cyan disc. Outside, you take 12 HP/s, rising to 20 HP/s after 2 s.
6. Standing on P4 shows COURSE COMPLETE. R restarts.

The boss (G4) is not started.

## Where things are (for changing them yourself)

| File | What it owns |
| --- | --- |
| `src/player.rs` | Speed, jump, gravity, dash constants at the top; the swept box controller |
| `src/course.rs` | Platform positions, walls, bench, targets, the art-contract bounds table |
| `src/dark.rs` | Surge phase lengths (`PHASES`), damage, pool radius, light levels |
| `src/combat.rs` | Laser ray tests, fire interval |
| `src/run.rs` | One play-through: pickup, damage, resets, firing |
| `src/main.rs` | Window, 60 Hz loop, input, pause, camera, `--smoke` |
| `src/presentation.rs` | GLB modules + fallbacks, lights, pools, robot proxy, beam, HUD |
| `tests/rules.rs` | The rules tests |

## Implementation choices

- **Rules are separate from Bevy.** Everything in `src/lib.rs` is plain maths, so the tests run with no window. `main.rs` calls `Run::tick` in `FixedUpdate` at 60 Hz. The robot is drawn between the last two steps (interpolation), following Bevy's `physics_in_fixed_timestep` example.
- **Pause** stops `Time<Virtual>`, so `FixedUpdate` does not run and timers, damage and exposure freeze. `Time<Virtual>` max delta is 100 ms, so any hitch catches up at most 6 steps. Resuming never replays the paused time. Latched jump/dash presses are cleared on pause.
- **Collision is boxes from `course.rs`, never meshes.** Horizontal movement is swept per axis (no tunnelling at dash speed). Landing compares previous and next feet height, so a rising player is never snapped up.
- **Layout: 6 m corridor interior.** The contract's platform positions stagger 4 m platforms by ±0.5 m, so they span X = -2.5..2.5 and do not fit a 4 m corridor. Walls stand at X = ±3 (inner faces). Module sizes are unchanged; only instance placement is wider. Walls run Z = +5..-17 in two rows of `wall_2m` (Y = -2..1 and 1..4). There is no floor under the gaps. Ceiling ribs (4 m long) don't span 6 m and are not placed.
- **Art integration (Bevy 0.19 API):** `WorldAssetRoot(asset_server.load(GltfAssetLabel::Scene(0).from_asset(..)))`, as in the cached `examples/gltf/load_gltf.rs`, plus the `WorldInstanceReady` observer from `edit_material_on_gltf.rs`. Each placed module shows a primitive box first. When its GLB is ready, the meshes' measured bounds (in module space) are compared with the contract within 1 cm. Only a match swaps to the art. A mismatch or load failure keeps the box and logs a warning. Nothing is rescaled.
- **Safety you can see:** each pool's cyan disc has exactly the safety radius (1.45 m). The ring decorates just outside it. Light levels and pool glow all come from `Darkness`.
- **Camera:** chase camera over the right shoulder, right-drag orbit. The boom and shoulder offset are ray-tested against the same boxes, so walls do not hide the player.
- **Laser:** the reticle ray picks an aim point. The shot then goes from the right gauntlet to that point and stops at the first box or target, so walls really block shots.

## Not verified / known limits

- `cargo fmt --check` could not run: rustup has no default toolchain for `cargo-fmt` here, and changing rustup settings or downloading was out of scope. Code was hand-kept to rustfmt style and lines ≤ 100 columns, but it is not machine-verified.
- No human has played it yet. Interactive movement, jumping feel, dash, firing/beam, target hits, pause/focus and restart are tested in rules tests, but not by hand in the window.
- No FPS was measured.
- Surge darkness: the walls stay fairly green in the surge screenshot. The brightened pool lights probably wash the nearby walls. Needs a windowed A/B before tuning.
- The missing-asset fallback path is implemented but was not exercised (all GLBs loaded).
- `doorway_4m`, `ceiling_rib_4m`, `floor_2m*` and `corner_pillar_3m` are not placed, so they are not engine-checked.
