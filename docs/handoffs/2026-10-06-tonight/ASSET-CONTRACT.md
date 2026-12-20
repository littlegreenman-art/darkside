# Shared asset contract — v1

Owner: this handoff defines v1. Claude authors source art; Gemini integrates. These are proposed production conventions under Zach's delegated choices, not measurements of existing meshes.

## Common coordinates

1 Blender unit = 1 metre. Blender source Z up; glTF/Bevy Y up. New environment modules face Blender +Y, which standard Y-up export maps to game -Z. Validate this with an arrow and a 1 m test cube on the first export.
The existing robot faces Blender -Y; it is an explicit exception. If exported, document the correction and rotate a game wrapper, not the original rig.
Structural grid 2 m; placement increments 0.5 m. Main corridor 4 m clear width, at least 3 m clear height. A 1.6 m character must fit doorways with margin.
Apply object rotation/scale on export copies; no negative/mirrored scale. GLB root identity transform. Export at origin. Keep collisions simple and separate from render detail.

## Eight required modules

Dimensions below are GAME X width × Y height × Z depth. Floor/platform pivot is top centre; their solids extend below Y=0. Other objects use bottom centre unless noted.

| Stable ID / GLB filename | Dimensions in metres | Pivot / purpose |
| --- | --- | --- |
| floor_2m | 2 × 0.25 × 2 | Top centre; four tiles make a 4 m bay |
| wall_2m | 2 × 3 × 0.25 | Bottom centre on room-side baseline; body extends behind plane |
| doorway_4m | 4 × 3 × 0.4 | Bottom centre; 2 m wide × 2.6 m clear opening |
| ceiling_rib_4m | 4 × 0.35 × 0.4 | Bottom centre at underside; placed at ceiling height |
| platform_4m | 4 × 1 × 4 | Top centre; reusable raised landing |
| light_pool_ring_3m | 3 × 0.03 × 3 | Centre on surface; decorative luminous ring, no collision |
| strip_light_2m | 2 × 0.15 × 0.15 | Rear mounting centre; visual only |
| console_2m | 2 × 1.2 × 1 | Bottom centre; rounded CRT/workbench prop |

For wall_2m, local visible front surface is Z=0 and thickness occupies Z=0..0.25, facing -Z. Rotations/placements belong to the assembler. Ceiling root is its lower face; strip root is its mounting plane.
Corner and window variants are optional after these eight. No rail across the playable jump takeoff/landing edges.

## Materials and repeatable textures

Shared names: MAT_GreenEnamel, MAT_FloorPanels, MAT_DarkMetal, MAT_Brass, MAT_CyanEmission, MAT_OrangeEmission, MAT_CRT.
October 6 A1 clarification: MAT_FloorPanels is accepted as the material carrying the floor_panels texture set. This is an additive name; retain all existing module IDs, dimensions and manifest contract_version 1.
Suggested starting swatches: jade #32684D, lighter enamel #579765, dark metal #203039, brass #A47A43, cyan #63F1ED, orange #FFB45D, danger #21152E. Judge them in lighting against the approved sheet; these are implementation choices, not sampled official brand colors.
Two tileable 1024×1024 PNG sets: green_enamel and floor_panels. Each repeats over 2×2 m. Deliver basecolor, roughness, metallic and tangent normal; use Non-Color for data textures. Normal convention +Y. Optional emissive mask stays separate.
Texture file pattern: green_enamel_basecolor.png, green_enamel_roughness.png, green_enamel_metallic.png, green_enamel_normal.png; same suffixes for floor_panels.
Basecolor has no baked pool light/shadows or one-off labels. Repeat at UV edges; inspect 3×3 tiling and mirrored camera angles for obvious seams. Place unique labels as separate optional geometry/decals.
Keep editable procedural materials in source if useful, but connect baked image maps for export. Do not assume arbitrary Blender shader nodes export. Use a small shared material set and minimal transparency. Bloom, mist, pool timing and CRT animation are engine effects.
Budget targets, adjustable with actual measurements: small module under 5k triangles, console under 10k; one visible room under 150k environment triangles. Measure exported counts; never claim these are existing source counts.

## Files and naming

Claude creates:
    art/modular-station/v1/source/ship_kit_v1.blend
    art/modular-station/v1/exports/<stable_id>.glb
    art/modular-station/v1/textures/<set>_<channel>.png
    art/modular-station/v1/previews/kit-overview.png
    art/modular-station/v1/previews/corridor-panel6.png
    art/modular-station/v1/previews/texture-tiling.png
    art/modular-station/v1/manifest.json

Source collections: KIT_SOURCE, EXPORT_MODULES, REVIEW_SCENE, COLLISION_GUIDES. A source object and its export copy may differ to preserve editability. Each GLB contains one root named exactly its stable ID and no review cameras/area lights.
Gemini copies verified exports to rust-prototype/assets/station/. Load the first scene from each GLB with the pinned Bevy version's supported glTF API.

Manifest schema (example of ONE entry, replace measurements with verified output; create an entry for every exported module):
    {
      "contract_version": 1,
      "units": "meters",
      "game_up": "+Y",
      "game_forward": "-Z",
      "modules": [
        {
          "id": "platform_4m",
          "file": "exports/platform_4m.glb",
          "size_xyz_m": [4, 1, 4],
          "pivot": "top_center",
          "collider": {
            "kind": "aabb",
            "center_xyz_m": [0, -0.5, 0],
            "half_extents_xyz_m": [2, 0.5, 2]
          }
        }
      ]
    }

Noncolliding ring/strip entries use collider: null. Door collisions are three boxes around the opening, never one solid box across it; allow collider.kind="compound" with boxes carrying the same center/half-extents fields. Scene effects must not become hidden physical barriers.

## Course shared layout

Gemini owns this tunable layout; Claude uses it for the corridor preview. Position arrays are GAME X,Y,Z and refer to platform TOP-centre pivots:
    P1 [ 0.0, 0.00,   0.0 ]
    P2 [ 0.5, 0.50,  -5.0 ]
    P3 [-0.5, 1.00, -10.0 ]
    P4 [ 0.0, 1.00, -15.0 ]
All four use platform_4m. Put one ring at each surface +0.02 m, safety radius 1.45 m, associated with that platform's height. Start at P1. Initial gaps are about 1 m along travel; tune movement or instance positions after real play, not module dimensions.
No invisible ground plane under the gaps. The arena/exit can reuse the kit at their own positions. Do not make art import a prerequisite for testing collisions.

## Integration gate

Claude: reimport floor, wall, platform and ring into a clean Blender scene; verify metre size, axis, textures, origins and clean repeated joins.
Gemini: import those four in Bevy, compare with simple colliders and verify the camera sees the landing area, ring aligns with actual safety, and doorway opening is passable.
Only then replace other blockout visuals. Retain blockout fallback on missing/corrupt asset with a visible/logged warning; no crash or falsely invisible collision.

## A1 review decisions — October 6

The two exported proof modules are accepted for continued development, not as final art or verified Bevy imports. Codex inspected the saved render, manifest and Claude's check log reporting 50 passes. Textures and engine integration remain separate checks.

- Keep the 2 m structural grid. A framework example using 2.2 m does not change this contract.
- Open internal joining faces are allowed only where a neighbouring module completely hides the opening. Every edge visible from the playable camera must be closed. Do not place the current open floor_2m at an exposed drop and rely on its name to imply that it is solid.
- platform_4m must have finished outer sides and an underside; it is the exposed landing module. End walls require an end cap, closed variant or appropriately fitted pillar. A small corner pillar is accepted as a helper after the required pieces; it must not obstruct the route or alter the 4 m clear corridor width.
- Keep original module IDs/dimensions/pivots. If a separate closed tile variant is useful, publish it under a new clearly named ID and record its actual bounds/collider in the manifest. Do not silently change the meaning of an existing variant.
- Validate hidden joins AND exposed boundaries. Add a standalone platform view, a terminated wall view and a low view of a gap. A checker must not require the absence of a face that a boundary variant needs; keep separate open-seam and closed-boundary assertions.
- Gemini should test metal/roughness and emissive appearance in a neutral integration scene before judging the dark final scene. Keep the gameplay light-pool contrast readable; a globally brighter room is not a substitute for checking materials.
- The framework belongs in docs/ART-PIPELINE.md, reached from the top-level CLAUDE.md and GEMINI.md. Preserve the existing top-level AGENTS.md teaching rules; do not create a case-only agents.md alias or another conflicting instruction file.
