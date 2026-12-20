# DARKSIDE art pipeline

Updated October 6, 2026 after Claude's A1/A2 delivery and Zach's explicit workflow confirmation. The framework supplied in Claude's session is preserved below; the asset contract and Zach's decisions take precedence.

## Entry points and precedence

The workspace's AGENTS.md holds teaching and safety rules. Top-level CLAUDE.md and GEMINI.md route each assistant here and to their assigned handoff prompts. Asset measurements, stable names and exports are governed by docs/handoffs/2026-10-06-tonight/ASSET-CONTRACT.md. Framework examples do not override that contract.

The approved visual reference is art/visual-development/storyboard-v3-action-rev3.png. Existing robot source/proportions remain protected. New environment art is in art/modular-station/v1/.

## Working rules

1. Build reusable modules on the agreed 2 m structural grid, with shared-edge coordinates and stable export pivots. The implementation may construct planes or solids as appropriate; the visible result, boundaries and export checks determine acceptance.
2. Keep detail inside the agreed module envelope. Use recessed detail or properly bounded additions so repeated modules meet without cracks or obstructing the route.
3. Remove truly hidden internal faces only when assembly guarantees that they stay hidden. Exposed floor, platform and wall ends need real closure. Use explicit caps or named closed variants where needed.
4. Use shared materials, now including MAT_FloorPanels for the floor_panels set. Maintain consistent UV scale. Verify texture repeats with actual maps; zero missing images on an untextured asset is not a texture-tiling test.
5. Keep editable source and reusable export copies separate. Use linked instances for review assemblies when useful. Do not modify the original robot to fit an environment test.
6. Export and reimport at the real game scale. Inspect the resulting render, raw export metadata and actual engine import. Passing a geometry checker is one part of review, not proof of final visual quality.

## Current evidence and coordination

Claude has delivered all eight required modules, floor_2m_closed and corner_pillar_3m, both tileable texture sets, the manifest and review images. Codex reread CLAUDE-STATUS.md and the saved check log (259 passed, 0 failed) and inspected corridor-panel6.png. These are saved Blender/export checks, not an independent rerun or proof of Bevy compatibility.

Zach stopped Gemini and asked Codex to take over the desktop game on October 6. Codex now owns rust-prototype gameplay/integration; Claude continues independently in the art lane. Keep Bevy import marked pending until an actual engine test is recorded. Do not rebuild finished modules just because an older prompt says the remaining six are next.

## Zach's confirmed asset workflow

- Keep the 2 m grid and accepted MAT_FloorPanels material.
- Open internal seams only where another piece hides them. Close every visible edge, including platform sides and undersides. Add caps or the corner pillar where needed.
- Preserve AGENTS.md. Keep this framework in Projects/Infinite Shooter_game/docs/ART-PIPELINE.md, reached through the top-level Claude and Gemini files.
- Maintain exposed-boundary checks alongside internal seam checks: standalone platform, underside, wall termination, and low views across gaps.
- Continue art independently of the application. Record Blender export/reimport evidence separately from actual Bevy import evidence.

Each assistant updates their own status file. Handoff ZIPs are dated snapshots; live notes are authoritative for subsequent decisions. Any future art fix should address a specific integration finding while preserving stable dimensions, pivots and module IDs.

## Framework text: Hubert Knoblauch Modular Building Framework

Source: pasted by Zach into the Claude session on October 6, 2026, as the standard procedure for 3D environments in this project. Added here by Claude at Zach's request. It is reproduced as supplied. Where an example in it differs from ASSET-CONTRACT.md (for instance the 2.2 m tile), the contract's numbers apply, as stated under "Entry points and precedence" above.

**I. Core Philosophy & Preparation**
* **The "Plane" Rule:** Never start a building with the "default cube" and extrude/cut it. Build everything using 2D planes that snap together mathematically.
* **Separation of Details:** Keep base textures tiling and separate from decals. Do not bake decals directly onto the wall materials.
* **Break Symmetry:** Perfect symmetry kills believability. Offset doors, windows, and architectural features naturally.

**II. The "Kit of Parts" Dimensions (The Standard Tile)**
* **Base Grid Setup:** Standardize a master tile size (e.g., 2.2m x 2.2m). Every asset must adhere strictly to this dimensional grid.
* **Door Tiles:** Doors are typically ~2m high and 1m wide. Offset the door from the center of the 2.2m tile.
* **Window Tiles:** Top of the window aligns at ~1.8m. Standard windows sit ~900mm from the floor.
* **Corner Logic (Crucial):** Never snap two brick wall tiles directly into a 90-degree corner. Instead, create an intersection corner piece (e.g., a 75mm-100mm concrete extrusion/pillar) to bridge the two wall materials seamlessly.

**III. Modeling Directives**
* **Duplicate, Don't Create:** Never create new objects from scratch and try to resize them to match. Always select the closest existing geometry, duplicate it (`Shift + D`), separate it (`P`), and extrude it. This guarantees vertex alignment.
* **Delete Internal Faces:** Completely delete any flat side-faces that will butt up against another tile to prevent double faces and Z-fighting.
* **Add Depth:** Extrude window sills, add lintels, push window frames inward (e.g., -30mm to -50mm), and slant outdoor concrete ledges slightly downward for realistic rain drainage.

**IV. UV Unwrapping & Materials (Pre-Assembly)**
* **Unwrap Early:** Unwrap the base kit *before* duplicating tiles to assemble the building.
* **Smart Seams:** Add seams where materials naturally separate (e.g., where concrete meets brick). **Do not** add seams on the flat outer boundaries of the tile—this ensures textures flow continuously into the next snapped tile.

**V. Final Assembly Rules**
* **Parent, Don't Merge:** During layout, snap pieces together using Vertex or Median snapping. Parent them (`Ctrl + P`) to a base empty or root object. Do not arbitrarily `Ctrl + J` (join) the building into a single mesh right away, as it destroys the UV layers and modular flexibility.

### How the station kit applies it (art/modular-station/v1/source)

| Framework rule | In the kit |
| --- | --- |
| Plane rule | Each module is flat planes cut on shared grid lines (`Tile.plane`), never a carved cube. |
| Duplicate, don't create | Every corner goes through one vertex cache, so planes that touch share the exact same point. |
| Delete internal faces | Only `floor_2m` (four sides) and `wall_2m` (two ends) leave faces out, and only where a neighbour always covers them. Everything else is closed. |
| Corner logic | `corner_pillar_3m` fills the gap behind a corner and caps a wall end, flush with both wall fronts. |
| Add depth | Panels, lamps and the walking surface are recessed. Nothing sticks out past a module's envelope. |
| Break symmetry | Wall, doorway and platform lamps sit off-centre; the console's screen and buttons are off-centre. The doorway opening stays centred because the game's route runs through it. |
| Unwrap early, smart seams | UVs are laid out when a module is built, measured from the tile edge at one repeat per 2 m, so a texture runs on into the next tile. |
| Separation of details | The two texture sets hold paint and wear only. Lamps and trims are separate materials; there are no decals yet. |
| Parent, don't merge | Review assemblies are linked duplicates parented to an Empty. |
