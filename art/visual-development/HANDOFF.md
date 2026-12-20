# DARKSIDE visual development handoff

Updated October 6, 2026 by Codex. This is the current game-art handoff; keep finished outputs, pending work and Zach's choices distinct.

Workspace organization: the canonical game root is now `Projects/Infinite Shooter_game/`; the Blender reference lives at `Projects/Blender/Little Green Robot/`. The earlier workspace paths remain compatibility shortcuts. Top-level `CLAUDE.md` and `GEMINI.md` route to tonight's assignments. Browse selected artwork through `Renders/DARKSIDE/Storyboards/`. Use `Docs/Handoffs/DARKSIDE-tonight-2026-10-06-organized.zip` for the updated portable package. All paths in this note without a workspace prefix remain game-relative.

## Current status

- Latest implementation update: Claude delivered the A1 floor/wall proof in `art/modular-station/v1/`; its saved check log reports 50 passes and Bevy import remains pending. Codex inspected the render, manifest and log, but did not rerun Claude's builder/checker. The Rust prototype folder now exists; its run status was not verified in this review. Current art decisions are in `docs/ART-PIPELINE.md` and the updated shared asset contract. These facts supersede the earlier pre-implementation snapshot below.
- Zach chose the story demo: atmosphere, exploration and a boss.
- He requested storyboards and concept art using his own portfolio, then specifically Glurg, the green robot, Forever Spheres and Pizza MD.
- He is redesigning his identity and likes the latest logo versions. The LGM folder was inspected for context, not changed.
- He loved the first world-mashup concept and requested two more revisions. This is a positive direction choice, not approval to replace a logo or alter model geometry.
- The current Blender v6 robot and its round-6 review images were inspected. The robot's project notes still say proportions are not locked. No Blender file was opened or changed.
- All three concept sheets and the eight-panel storyboard are generated, inspected and saved: `concept-sheet-v1.png`, `concept-sheet-v2.png` (retro lab), `concept-sheet-v3.png` (cosmic observation deck), `storyboard-v1.png`. All are 1536 × 1024 PNGs.
- All exact prompts and reference provenance are in `MASHUP-BRIEF.md`; reference copies are in `references/`.
- Twelve reverse-engineering/modding/mechanics source repositories were downloaded. Catalogue: `tools/reverse-engineering/README.md` at the learning-workspace root. No dependency installations, builds or tool activation were performed.
- Existing game code is unchanged. `PROJECT-MAP.md` explains the game structure; the original test run reported 26 unit checks passing, but full browser gameplay remains unverified.

## Design details to carry forward

The green robot is the hero of the art exploration. Roy is proposed as a guest mechanic; Pizza MD as a medic cameo. The retro ship combines big buttons/curved consoles/CRT waves/green aura with the existing DARKSIDE light-pool and blackout rules. These cameo roles are proposals, not implemented gameplay.

The lamp boss weak-point aperture belongs in its helmet. Concept v1 incorrectly places a luminous opening in the chest; the revision and storyboard prompts correct this. Treat v1 as a draft reference, not a construction blueprint for that detail.

Revisions 02 and 03 visibly move the aperture into the helmet. The storyboard has all eight requested numbered beats and repeats the same robot, gauntlet and station. It is more finished/coloured than the requested rough grey-wash board; keep it as a coloured staging draft. The third-person shots illustrate actions for review, not an implemented camera change to the first-person demo.

Codex recommends concept revision 02 for the opening's readable route and revision 03 for the observation deck's cosmic view. Zach subsequently said he loves the story and mashup and requested two more storyboard drafts. Draft 02 explores cinematic mood; draft 03 makes the action clearer. Exact prompts are in `STORYBOARD-DRAFTS-02-03.md`.

Zach asked to focus on the game, then supplied his Forever Sphere YouTube link and local Glurg animatic as visual references. Sampled frame sheets from both now inform storyboard drafts 02/03. Separate animatic editing is deferred; review scope and source paths are in `STORYBOARD-DRAFTS-02-03.md`.

## Immediate next step

Zach supplied the exact selected path: `Infinite Shooter_game/art/visual-development/storyboard-v3-action-rev3.png`. Use this image as the approved storyboard direction. This exact-path selection supersedes the mistaken interpretation of "v3 aciton" as the original unedited board. He subsequently requested a handoff to Gemini and Claude for tonight, called the game a prototype, requested polished modular/tileable Blender art and delegated routine choices. The new execution package starts at `docs/handoffs/2026-10-06-tonight/START-HERE.md` in the game root. Under that delegation, the plan chooses a separate desktop Rust/Bevy prototype with a third-person camera: Gemini owns game/integration; Claude owns new Blender environment assets. Preserve the existing HTML/JavaScript prototype. Implementation and installation have not started.

## Latest storyboard decisions — October 6

- Zach loves the story/mashup and selected the action-oriented third storyboard direction. Draft 02 and the original draft 03 are saved as `storyboard-v2-cinematic.png` and `storyboard-v3-action.png`.
- He requested brighter Roy in panel 3 and an energy blast in panel 7; then explicitly liked the brighter colors and updated laser. Preserve both.
- He said Roy looked off. The retry uses `references/roy-turnaround.png` and `references/roy-expressions.png` directly: black swept hair, huge round blue glasses, red vest/purple hood, teal alien shirt, ochre trousers, and cyan mechanical LEFT hand. The latest drawing is closer, but tiny face/pupil details need a dedicated close-up check before production.
- He requested a green corridor and a cooler light-pool obstacle course like a platformer. Panel 6 now shows green retro bulkheads, raised staggered platforms, dark gaps and cyan safe-pool jump destinations. Green environment coloring also carries into panels 7/8. These are staging proposals; jump distances, collision and timing are not implemented or tested.
- Panel 7 retains the cyan fired blast hitting the boss's HELMET aperture. Panel 8 now has the robot's cyan gauntlet on its right arm. Earlier drafts remain intact.
- Selected file: **`storyboard-v3-action-rev3.png`** (1536 × 1024 PNG), confirmed by Zach providing its exact path. Carry forward its brighter Roy, updated cyan laser, green corridor and raised light-pool platform course. The original `storyboard-v3-action.png` and intermediate `storyboard-v3-action-rev2.png` remain preserved alternatives.
- Subjective Codex review: draft 02 **8.0/10**, original draft 03 **8.5/10**, brighter/blast intermediate **8.9/10**, latest retry **9.1/10**. The increase reflects stronger character matching, platform route readability, blast clarity and improved gauntlet continuity. Exact prompts and limitations: `STORYBOARD-03-REVISION-REVIEW.md`.
- Zach prefers Rust and deferred routine technical choices. The October 6 handoff chooses desktop Rust/Bevy for a new prototype alongside the existing HTML/JavaScript/Three.js demo. This is the plan, not an implemented port.

## Tonight's Gemini / Claude handoff

- A1 review decision: accept MAT_FloorPanels; keep 2 m grid; allow open seams only where hidden by a neighbour; require finished visible boundaries/platform sides. Claude continues the remaining modules/materials while Gemini builds the app. Framework content lives in `docs/ART-PIPELINE.md`, linked from the top-level AI files. Existing AGENTS.md stays intact.
- Start: `docs/handoffs/2026-10-06-tonight/START-HERE.md` (paths relative to the game root).
- Brief: `docs/superpowers/specs/2026-10-06-darkside-tonight-prototype.md`.
- Task plan: `docs/superpowers/plans/2026-10-06-darkside-tonight.md`.
- Claude's work: eight reusable green retro station modules, two seamless material sets, new editable Blender source, GLBs, manifest and review renders in `art/modular-station/v1/`. Original robot source and unapproved proportions remain preserved.
- Gemini's work: new `rust-prototype/`, movement/raised-platform course/light-pool rules/laser first, then a simple one-phase lamp encounter and exit if the course is stable. Gemini integrates Claude's exports using the shared asset contract.
- Expected evening work is a bounded prototype and reusable kit, not a complete game. Engine setup, rendering and playtesting may limit delivery.
- Read-only setup check found Blender and Xcode command-line tools; Rust tools were not found on PATH or at the checked default cargo locations. Installing tools still requires the user's permission under project instructions.
- Existing JavaScript unit checks re-run October 6: **26 passed, 0 failed**. New Rust/Blender implementation is not present or tested yet.

The new storyboard drafts and latest retry were generated using built-in imagegen, visually inspected and copied into this project. All earlier images and source art remain preserved. No work continues in the background after this turn ends.

## Completed-art check

All four outputs were viewed after generation and checked for robot identity, recognizable portfolio ingredients, station continuity, legible headings and story beats. File types/dimensions and game Git status were checked: only new art and the project-map document were added; existing tracked game files remain unchanged. The raw imagegen outputs are retained at their original generated-image paths as well as these project copies.
