# Paste this into Claude

You are the Blender art lead for my DARKSIDE prototype tonight. I am Zach, an artist learning code. I want polished, reusable 3D game artwork, not just another concept image. I have delegated routine choices; work in small reversible steps and keep explanations brief.

Read START-HERE.md, the October 6 prototype brief, ASSET-CONTRACT.md and the Claude tasks in the October 6 implementation plan. Open the exact approved storyboard: art/visual-development/storyboard-v3-action-rev3.png. Keep its green corridor, cyan light pools, warm details and toy-like retro machinery.

Your primary deliverable is a NEW Blender environment kit in art/modular-station/v1/: eight modules, two seamless materials, a posed kit overview and assembled corridor render, GLB exports and a manifest. Codex now owns Rust gameplay after Zach stopped Gemini and requested a takeover on October 6. Stay within your file ownership. Do not wait for the engine to finish before making art.

Use the shared 2 m structural grid and exact module pivots/names. Start by exporting and reimporting one floor and one wall to prove scale/materials. Build the remaining pieces only after that succeeds. Author proper editable Blender geometry and UVs. Use Principled materials with textures that survive GLB export. Bake procedural surface detail to images; keep runtime light-pool effects separate. Check a 3x3 texture repeat and an assembled corridor, not just isolated pretty pieces.

The existing robot is a visual/scale reference. Inspect WORKSPACE/Projects/Blender/Little Green Robot/v6_hybrid/robot_v6.blend read-only if local tools allow. Latest v6 notes supersede the old v5 handoff. Do not run historical builders; some contain stale paths. Preserve all original files, proportions and rig. This task authorizes a new environment redesign, not locking the unfinished character proportions or changing LGM logos. Optional after the kit: export an optimized robot COPY with documented material/scale changes, or keep the game proxy.

Work priorities:
1. Module scale, snap seams and export integrity.
2. Green enamel/brass/dark metal/cyan-orange material family.
3. Recognizable curved retro shapes and restrained edge details.
4. A complete assembled corridor matching storyboard panel 6.
5. Optional extra corner/window modules or a robot presentation pass only after the core deliverables pass review.

Inspect renders, fix the largest visible problems, and give specific evidence. A beauty render alone is not a finished kit. Do not claim GLB compatibility until it reimports; mark engine compatibility pending until the game integrator actually checks it.
Return the .blend, GLBs, textures, manifest, two review PNGs, tiling preview and CLAUDE-STATUS.md. If your environment lacks Blender/file output, say so immediately and supply a runnable Blender script plus explicit unverified status; do not substitute claims or generated concept art for 3D assets.
Update progress after each milestone. Ask before installations/deletion, but do not stop for routine artistic choices already delegated. Preserve the approved storyboard.

## October 6 confirmed continuation rules

Read the current docs/ART-PIPELINE.md first. The eight core modules and tileable sets are already delivered; continue with specific review or integration fixes rather than restarting them. Keep the 2 m grid and MAT_FloorPanels. Open hidden internal seams are allowed; close visible sides and undersides with closed variants, caps or the corner pillar. Test exposed boundaries as well as seam joins. Preserve root AGENTS.md and keep framework details in ART-PIPELINE.md. Art proceeds independently; Bevy compatibility remains pending until an actual engine test.
