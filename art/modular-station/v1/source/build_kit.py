"""build_kit.py - builds the DARKSIDE modular station kit (ASSET-CONTRACT.md v1) and exports its GLBs.

Order of work:
    1. make_textures.py     writes the two tileable texture sets          (only when the look changes)
    2. build_kit.py         builds the modules and review scenes, exports (this file)
    3. check_exports.py     tests the exports and writes manifest.json
    4. review_scenes.py     renders the preview images

Run this file inside Blender from a new empty file or from ship_kit_v1.blend
(Scripting tab > Open > Run Script), or without the window:
    /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python build_kit.py

The rules the kit follows are in docs/ART-PIPELINE.md. The parts live in:
    kit_tools.py      sizes, materials, the Tile builder
    kit_modules.py    one function per module
    layouts.py        where pieces go in the test bay and the corridor
    review_scenes.py  review assemblies, cameras, lights and renders

Re-running rebuilds every object tagged "kit_generated". Remove that tag from an
object in Blender (Object Properties > Custom Properties) to keep a hand edit.
"""
import importlib
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent if "__file__" in globals() else Path(bpy.data.filepath).parent
if HERE.suffix == ".blend":          # run from Blender's text editor: __file__ is inside the .blend
    HERE = HERE.parent
sys.path.insert(0, str(HERE))
kit_tools, kit_modules, layouts, review_scenes = (
    importlib.reload(importlib.import_module(name))      # reload: pick up edits without restarting Blender
    for name in ("kit_tools", "kit_modules", "layouts", "review_scenes"))
from kit_tools import BLEND, KIT, collection, put  # noqa: E402


def open_kit_file():
    """Work in ship_kit_v1.blend, or start it from Blender's untouched startup scene."""
    if bpy.data.filepath and Path(bpy.data.filepath) == BLEND:
        return
    if bpy.data.filepath or bpy.data.is_dirty:
        raise RuntimeError(f"Open a new empty file or {BLEND.name} first. This file holds other work.")
    if BLEND.exists():
        bpy.ops.wm.open_mainfile(filepath=str(BLEND))
        return
    for obj in list(bpy.data.objects):               # the startup cube, camera and light
        bpy.data.objects.remove(obj)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND))  # saved early so texture paths can be relative


def clear_generated():
    for obj in [o for o in bpy.data.objects if o.get("kit_generated")]:
        bpy.data.objects.remove(obj)
    for store in (bpy.data.meshes, bpy.data.cameras, bpy.data.lights):
        for block in [b for b in store if b.users == 0]:
            store.remove(block)


def build_modules():
    """Source modules in the overview row, their collision boxes, and clean export copies at the origin."""
    sources, exports, guides = (collection(n) for n in ("KIT_SOURCE", "EXPORT_MODULES", "COLLISION_GUIDES"))
    exports.hide_render = True                        # the copies overlap at the origin
    for module_id, (builder, slot) in kit_modules.MODULES.items():
        name = "SRC_" + module_id
        src = bpy.data.objects.get(name) or put(name, builder(), sources, location=slot)
        points = [v.co for v in src.data.vertices]
        low, high = (Vector([f(p[i] for p in points) for i in range(3)]) for f in (min, max))
        boxes = kit_modules.COLLIDERS.get(module_id, [((low + high) / 2, (high - low) / 2)])
        for centre, half_size in boxes:
            box = put("COL_" + module_id, None, guides, parent=src, location=centre)
            box.empty_display_type, box.scale = 'CUBE', half_size
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for module_id in kit_modules.MODULES:             # export copy = the source with modifiers applied
        mesh = bpy.data.meshes.new_from_object(bpy.data.objects["SRC_" + module_id].evaluated_get(depsgraph))
        mesh.name = module_id
        bm = bmesh.new()                              # faces with more than four corners become triangles,
        bm.from_mesh(mesh)                            # which the exporter needs to work out tangents
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.to_mesh(mesh)
        bm.free()
        put(module_id, mesh, exports)


def export_glb(path, objects, tangents=True):
    for obj in bpy.context.view_layer.objects:
        obj.select_set(False)
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=True, export_tangents=tangents, export_cameras=False,
                              export_lights=False, export_animations=False)


def export_modules():
    """One GLB per module, holding one root named exactly its stable ID."""
    for folder in ("exports", "checks", "previews"):
        (KIT / folder).mkdir(exist_ok=True)
    layer = bpy.context.view_layer.layer_collection.children["EXPORT_MODULES"]
    layer.hide_viewport = False
    bpy.context.view_layer.update()
    try:
        for module_id in kit_modules.MODULES:
            export_glb(KIT / "exports" / f"{module_id}.glb", [bpy.data.objects[module_id]])
    finally:
        layer.hide_viewport = True                    # the copies all sit at the origin; keep them out of view
    export_glb(KIT / "checks" / "axis_test.glb", [bpy.data.objects["AXIS_arrow"], bpy.data.objects["AXIS_cube_1m"]],
               tangents=False)


def main():
    open_kit_file()
    clear_generated()
    bpy.context.scene.unit_settings.system = 'METRIC'
    build_modules()
    review_scenes.build_all()
    export_modules()
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND))
    print(f"BUILT  {len(kit_modules.MODULES)} modules -> {BLEND}")


if __name__ == "__main__":
    main()
