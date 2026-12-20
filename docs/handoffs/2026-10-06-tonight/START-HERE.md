# DARKSIDE — handoff for tonight

Prepared October 6, 2026. This package is a plan plus inspected source/reference files. It does not contain a newly completed Rust game or Blender kit.

## Use it

1. Give CLAUDE-ART.md and the attached handoff ZIP to Claude with local Blender access.
2. Give GEMINI-GAME.md and the same ZIP to Gemini with local file/terminal access.
3. Both read the shared brief and ASSET-CONTRACT.md before starting.
4. If using web chats, upload the ZIP. A chat without local execution must return actual downloadable source/assets and state what it could not run. Pasting a local path alone does not grant access.
5. Claude delivers exports; Gemini imports them and owns the final playable build and integration report. Zach can pass the export folder between chats. No automatic cross-chat messaging is assumed.

All paths in these documents are relative to the game root Projects/Infinite Shooter_game/ unless explicitly prefixed WORKSPACE. Use the organized ZIP for the current Projects/... layout. The earlier ZIP retains the old layout as a historical snapshot. Top-level CLAUDE.md and GEMINI.md are entry points to the same assignments.

## Read in this order

- docs/superpowers/specs/2026-10-06-darkside-tonight-prototype.md — exact scope and rules.
- art/visual-development/storyboard-v3-action-rev3.png — THE SELECTED IMAGE.
- docs/handoffs/2026-10-06-tonight/ASSET-CONTRACT.md — dimensions, pivots, naming and exports.
- docs/superpowers/plans/2026-10-06-darkside-tonight.md — milestones, tasks and checks.
- Your role prompt, then QA-CHECKLIST.md.
- PROJECT-MAP.md and art/visual-development/HANDOFF.md for existing state.

## Choices made under Zach's delegation

Desktop Rust/Bevy prototype; third-person camera; Gemini builds/integrates the game; Claude builds modular Blender environment art. Focus on the light-pool course first. Boss/ending is a stretch after the course works. Browser export can follow another night.

Bevy is a Rust game engine; a GLB is a portable 3D asset file that can carry a mesh and its materials. Modular means reusable pieces that snap together. Tileable means a surface repeats without a visible border.

## Current facts, freshly inspected

- Game branch: feat/demo-level. Before this handoff, only PROJECT-MAP.md and art/ were untracked; no tracked game code was changed.
- Browser demo: vanilla JavaScript/Three.js r128; demo/index.html is the entry. Opening exists; FORK/RUN/ARENA/ENDING are empty.
- node test/run.js unit ran on October 6: 26 passed, 0 failed. This is evidence for the old JavaScript only.
- Raised platforms need real collision/landing logic; the old controller always lands on a fixed world floor.
- rustc, cargo and rustup were not found on PATH; ~/.cargo/bin/rustc and cargo were also absent. Rust may require setup; do not claim it is already installed.
- Xcode command-line tools path exists. Blender executable exists at /Applications/Blender.app/Contents/MacOS/Blender; live bridge/version not tested in this handoff.
- Current robot input: WORKSPACE/Projects/Blender/Little Green Robot/v6_hybrid/robot_v6.blend. Latest blockout proportions are not locked.
- Older robot handoff opens with stale v5/path information. Use its newest NEXT UP section, V6_NOTES and the v6 design spec. Do not run old robot builders for station work.

## Division of files

Gemini writes rust-prototype/ and GEMINI-STATUS.md, QA results and integration README.
Claude writes art/modular-station/v1/ and CLAUDE-STATUS.md.
Gemini copies Claude's finalized exports into rust-prototype/assets/station/ after validation. Claude does not edit game source; Gemini does not edit the source Blender kit. Both read the contract without independently changing it. If dimensions/names must change, record one contract revision and tell Zach before the other lane consumes it.
In a shared checkout, do not reset branches or commit the other assistant's files. Only the integrator Gemini makes scoped commits after inspection if Git is available.

## Tonight's checkpoints

- First 20–30 minutes: game setup/window and one exported art module prove the pipeline.
- Next 60–90 minutes: complete movement/course and reusable kit independently.
- Next 45–60 minutes: import art, tune camera/light, then add simple boss/exit if stable.
- Last 20–30 minutes: playtest, screenshots, launch instructions, honest handoff.
- If time is short: keep the course playable and the kit clean; cut boss complexity, cameos and decorative extras first.

These are budgets for the work, not a delivery promise.

## Setup policy

The current task created documentation and a portable archive only. No installations or external messages were sent.
The implementing game assistant should propose one consolidated setup request for stable Rust plus the pinned Bevy dependencies if absent. The existing user rule requires asking before installation. Art and planning can continue while that approval is pending.
