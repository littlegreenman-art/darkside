# Claude art status

Updated October 6, 2026, about 02:15. Tasks A1 and A2 are done in Blender: all eight contract modules, two helper pieces, both texture sets, previews and manifest. Bevy import has not been tested and stays pending.

## What exists (all paths under art/modular-station/v1/)

- `exports/` — ten GLBs, one root each, named by stable ID.
  - Contract modules: `floor_2m`, `wall_2m`, `doorway_4m`, `ceiling_rib_4m`, `platform_4m`, `light_pool_ring_3m`, `strip_light_2m`, `console_2m`.
  - Helpers (contract, A1 review decisions): `floor_2m_closed`, `corner_pillar_3m`.
- `textures/` — `green_enamel` and `floor_panels`, each 1024 × 1024 for a 2 × 2 m repeat: basecolor, roughness, metallic, normal (+Y).
- `manifest.json` — one entry per GLB with measured size, pivot, collider, open sides, triangles and bytes, plus placement notes. Written only after every check passed.
- `previews/kit-overview.png`, `previews/corridor-panel6.png`, `previews/texture-tiling.png`.
- `checks/` — `check-log.txt` (full test output), `bay.png`, `view-platform.png`, `view-wall-end.png`, `view-gap-low.png`, `axis_test.glb`, `render-log.txt`. `a1-bay.png` is the earlier flat-colour proof.
- `source/ship_kit_v1.blend` (Blender 5.2.0 LTS) and the scripts that build everything: `make_textures.py`, `build_kit.py` (with `kit_tools.py`, `kit_modules.py`, `layouts.py`, `review_scenes.py`), `check_exports.py`. Run order is at the top of `build_kit.py`.

Measured exports: 44 to 1,152 triangles per module (console 560 of its 10,000 budget). GLBs with a texture set are about 1.45 MB each, the platform 2.97 MB (both sets); all ten total about 13.3 MB.

## Checks actually run

`check_exports.py` in a clean background Blender: **259 passed, 0 failed** (`checks/check-log.txt`).

- PASS — raw GLB bytes, per module: contract bounds, one identity root, triangle budget, normals/UVs/tangents, shared material names, no cameras or lights, no glTF extensions needed, textured materials carry embedded colour, roughness/metal and normal maps set to repeat.
- PASS — reimport into an empty scene, per module: name, bounds, facing, no zero-area triangles, no T-junctions, consistent outward faces.
- PASS — open seams: sides declared open carry no faces (`floor_2m` four sides, `wall_2m` two ends).
- PASS — closed boundaries: no open edge anywhere outside a declared seam; the eight closed pieces are sealed solids.
- PASS — doorway: 2 m × 2.6 m opening clear (81 rays), jambs solid, three collision boxes wrap the frame only.
- PASS — test bay (13 pieces) and corridor (153 pieces, 26,316 triangles of the 150,000 room budget): 0 same-facing overlapping faces.
- PASS — exposed boundaries: 3,000 view directions from each of 7 bay and 23 corridor camera spots (on landings, chasing behind, low in each gap, over the void) never see the inside of a piece. A control case confirms the detector does fire on a lone open floor tile.
- PASS — textures: size, left/right and top/bottom edges continue into each other, normal maps are unit length with no overall tilt and follow +Y, basecolor holds no baked shadow or highlight.
- PASS — axis test and robot reference: `robot_v6.blend` MD5 still 70f99830be80e6687924b0c6ec654c21.
- Looked at by eye: all seven renders. The 3 × 3 tiling sheet shows no seam or repeating stain.
- UNRUN — Bevy import, in-engine materials, in-engine scale. Gemini's lane.

Two defects the new checks caught and I fixed: T-junctions on the platform (lamp cuts were not mirrored), and a slot under stacked walls that showed the hollow of the wall above.

## Changes since the A1 report, for Zach and Gemini

1. **`wall_2m` base is now closed.** A1 exported it open. `open_sides` in the manifest is now `+X, -X` only. Size, pivot and collider are unchanged.
2. **`floor_2m` is unchanged in meaning** (open sides, interior use only). The closed tile is the new ID `floor_2m_closed`.
3. **`corner_pillar_3m` is flush** (0.25 × 3 × 0.25 m behind both wall fronts), so it does not narrow a corridor. It fills the gap behind a corner and caps a wall end.
4. **Emission strength is 1.0** on `MAT_OrangeEmission`, `MAT_CyanEmission` and `MAT_CRT`, so the GLBs need no emissive-strength extension. Raise brightness and add bloom in the engine.
5. **Doorway opening stays centred** so the route runs straight through. The framework's "offset the door" is met by an off-centre lamp instead.

## For Gemini

- Read `manifest.json` → `placement_notes`. The one off-grid placement: put `doorway_4m` 0.125 m behind the walls' room-side line so it covers both wall ends.
- `MAT_DarkMetal` and `MAT_Brass` are fully metallic and render near black without an environment map or ambient light. Check them in a neutral scene first.
- Each textured GLB embeds its own copy of the texture set. If memory matters, load the PNGs in `textures/` once and share the material.
- `source/layouts.py` holds the exact corridor I rendered, in game coordinates, as (module, position, turn about Y).
- Do not commit `source/__pycache__/` or `ship_kit_v1.blend1`.

## Not done / limits

- The review renders use Blender lights, a glow panel behind each door and a purple cloud plane as stand-ins. None of that is exported; pool light, mist and bloom are engine work.
- The console is the plainest piece. No decals or labels exist yet.
- UVs are box-projected, so the enamel texture has a small break across rounded corners.
- No robot export was made. The robot file was only measured, read-only.

## Next useful task

Gemini imports `floor_2m`, `wall_2m`, `platform_4m` and `light_pool_ring_3m` into Bevy and reports scale, axes and material appearance. I fix whatever that shows.
