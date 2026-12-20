"""review_scenes.py - review assemblies, cameras and lights, and the preview renders.

build_kit.py calls build_all(). To render every preview afterwards:
    /Applications/Blender.app/Contents/MacOS/Blender --background ship_kit_v1.blend --python review_scenes.py

Everything here is review only. Lights, cameras, the glow panels behind the doors and the
purple void are not part of the kit and are never exported.
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import layouts  # noqa: E402
from kit_tools import DOOR_GLOW, GREEN, FLOOR, GROUND, KIT, ORANGE, PROXY, UP, VOID, Tile, collection, linear, material, put  # noqa: E402

BAY_AT, CORRIDOR_AT, PLATFORM_AT, TILING_AT = Vector((0, -10, 0)), Vector((40, 0, 0)), Vector((0, 30, 2)), Vector((-30, 0, 0))
DAY, NIGHT = ((0.30, 0.38, 0.42), 1.0), ((0.010, 0.006, 0.030), 1.0)      # world colour, strength
# file: (collections shown, camera, engine, world, pixels)
SHOTS = {
    "previews/kit-overview.png": (("KIT_SOURCE", "REVIEW_overview", "REVIEW_daylight"), "CAM_overview", 'BLENDER_EEVEE', DAY, (1600, 900)),
    "previews/corridor-panel6.png": (("REVIEW_corridor",), "CAM_corridor", 'CYCLES', NIGHT, (1600, 900)),
    "previews/texture-tiling.png": (("REVIEW_tiling",), "CAM_tiling", 'BLENDER_EEVEE', ((0.2, 0.2, 0.2), 1.0), (1600, 780)),
    "checks/bay.png": (("REVIEW_bay", "REVIEW_daylight"), "CAM_bay", 'BLENDER_EEVEE', DAY, (1280, 720)),
    "checks/view-wall-end.png": (("REVIEW_bay", "REVIEW_daylight"), "CAM_wall_end", 'BLENDER_EEVEE', DAY, (1280, 720)),
    "checks/view-platform.png": (("REVIEW_platform", "REVIEW_daylight"), "CAM_platform", 'BLENDER_EEVEE', DAY, (1280, 720)),
    "checks/view-gap-low.png": (("REVIEW_corridor",), "CAM_gap_low", 'CYCLES', NIGHT, (1280, 720)),
}


def blender(position):
    """Game (x, y, z) to Blender (x, -z, y)."""
    x, y, z = position
    return Vector((x, -z, y))


def assemble(name, placements, col, origin):
    """Linked duplicates of the source meshes, parented to one Empty. Nothing is joined."""
    root = put(name, None, col, location=origin)
    for module_id, position, turn in placements:
        put(f"{name}_{module_id}", bpy.data.objects["SRC_" + module_id].data, col, root, blender(position), turn)
    return root


def prop(name, col, bm_or_tile, mat, location=(0, 0, 0), parent=None):
    if isinstance(bm_or_tile, Tile):
        mesh = bm_or_tile.mesh(name)
    else:
        mesh = bpy.data.meshes.new(name)
        bm_or_tile.to_mesh(mesh)
        bm_or_tile.free()
        mesh.materials.append(material(mat))
    return put(name, mesh, col, parent, location)


def quad(mat, corners, facing=UP):
    tile = Tile(mat)
    tile.face(corners, facing, mat)
    return tile


def robot_proxy(name, col, location, parent=None):
    """1.6 m tall, 0.3 m radius: the game's player size."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.3, radius2=0.3, depth=1.6)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, 0.8))
    return prop(name, col, bm, PROXY, location, parent)


def camera(name, col, location, target, lens=28, ortho=None):
    cam = put(name, bpy.data.cameras.new(name), col, location=location)
    cam.data.lens = lens
    if ortho:
        cam.data.type, cam.data.ortho_scale = 'ORTHO', ortho
    cam.rotation_euler = (Vector(target) - Vector(location)).to_track_quat('-Z', 'Y').to_euler()
    return cam


def light(name, kind, col, location, energy, colour="#FFFFFF", parent=None, **settings):
    data = bpy.data.lights.new(name, kind)
    data.energy, data.color = energy, linear(colour)[:3]
    for key, value in settings.items():
        setattr(data, key, value)
    return put(name, data, col, parent, location)


def build_bay(review):
    """Joins and capped ends at a glance, plus the axis markers the checker reads."""
    col = collection("REVIEW_bay", review)
    bay = assemble("bay", layouts.BAY, col, BAY_AT)
    robot_proxy("REVIEW_robot_proxy_1p6m", col, blender((-0.3, 0, 0.2)), bay)
    cube = bmesh.new()
    bmesh.ops.create_cube(cube, size=1.0)
    prop("AXIS_cube_1m", col, cube, PROXY, (1, -9, 0.5))
    arrow = quad(ORANGE, [(-0.1, 0, 0), (0.1, 0, 0), (0.1, 0.6, 0), (0.25, 0.6, 0), (0, 1, 0), (-0.25, 0.6, 0), (-0.1, 0.6, 0)])
    prop("AXIS_arrow", col, arrow, ORANGE, (-1, -9, 0.02))          # points along +Y, the way modules face
    camera("CAM_bay", col, (-4.2, -3.6, 3.3), (0.6, -11.2, 1.0))
    camera("CAM_wall_end", col, (-6.2, -10.3, 2.6), (-2.1, -12.1, 1.3))      # the capped free end of the back wall


def build_platform_view(review):
    """One platform standing alone, seen from below its top edge: sides and underside must be finished."""
    col = collection("REVIEW_platform", review)
    assemble("alone", [("platform_4m", (0, 0, 0), 0), ("light_pool_ring_3m", (0, 0.02, 0), 0)], col, PLATFORM_AT)
    camera("CAM_platform", col, PLATFORM_AT + Vector((5.2, 5.6, -1.9)), PLATFORM_AT + Vector((0, 0, -0.5)), lens=32)


def build_corridor(review):
    """The light-pool course in its hall, lit the way storyboard panel 6 reads: green walls, cyan pools, dark gaps."""
    col = collection("REVIEW_corridor", review)
    hall = assemble("course", layouts.CORRIDOR, col, CORRIDOR_AT)
    robot_proxy("REVIEW_hero_proxy", col, blender((0, 0, 0.1)), hall)
    for n, (x, y, z) in enumerate(layouts.PLATFORMS):               # stand-ins for the engine's pool lights
        light(f"REVIEW_pool_{n + 1}", 'SPOT', col, blender((x, y + 4.5, z)), 5000, "#63F1ED", hall,
              spot_size=math.radians(44), spot_blend=0.45, shadow_soft_size=0.3)
    for n, (a, b) in enumerate(layouts.DOOR_GLOWS):                 # the lit rooms beyond the two doors
        corners = [blender(p) for p in (a, (b[0], a[1], a[2]), b, (a[0], b[1], b[2]))]
        prop(f"REVIEW_door_glow_{n + 1}", col, quad(DOOR_GLOW, corners, facing=None), DOOR_GLOW, parent=hall)
        prop(f"REVIEW_door_glow_{n + 1}_back", col, quad(DOOR_GLOW, corners[::-1], facing=None), DOOR_GLOW, parent=hall)
    for n, z in enumerate(range(0, layouts.EXIT_Z, -6)):            # soft overhead fill so the enamel reads green
        light(f"REVIEW_fill_{n + 1}", 'AREA', col, blender((0, 5.7, z)), 300, "#CFE8D8", hall, size=5.0)
    void = [blender(p) for p in ((-40, -12, 20), (40, -12, 20), (40, -12, -45), (-40, -12, -45))]
    prop("REVIEW_void", col, quad(VOID, void), VOID, parent=hall)   # the purple-black drop under the course
    clouds(material(VOID))
    camera("CAM_corridor", col, CORRIDOR_AT + blender((-1.9, 4.6, 3.7)), CORRIDOR_AT + blender((0.5, -0.2, -7.0)), lens=20)
    camera("CAM_gap_low", col, CORRIDOR_AT + blender((3.3, -0.5, -0.6)), CORRIDOR_AT + blender((0.2, 0.0, -3.4)), lens=24)


def clouds(mat):
    """Turn the flat void colour into drifting purple patches on black, so the drop does not read as a floor."""
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    coords, noise, ramp = (nodes.new(kind) for kind in ("ShaderNodeTexCoord", "ShaderNodeTexNoise", "ShaderNodeValToRGB"))
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 0.12, 6.0
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.48, 0.80
    ramp.color_ramp.elements[1].color = bsdf.inputs["Emission Color"].default_value[:]
    links.new(coords.outputs["Object"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Base Color"].default_value = (0, 0, 0, 1)


def build_overview(review):
    """Ground, scale figure and camera for the row of source modules."""
    col = collection("REVIEW_overview", review)
    prop("REVIEW_ground", col, quad(GROUND, [(-20, -16, 0), (22, -16, 0), (22, 10, 0), (-20, 10, 0)]), GROUND)
    robot_proxy("REVIEW_scale_proxy", col, (-1.2, -2.6, 0))                  # stands in the doorway for scale
    camera("CAM_overview", col, (0.8, 12.5, 5.8), (0.8, -2.0, 0.9), lens=26)
    day = collection("REVIEW_daylight", review)
    sun = light("REVIEW_sun", 'SUN', day, (-4, -6, 12), 3.5)
    sun.rotation_euler = (math.radians(50), 0, math.radians(-125))


def build_tiling(review):
    """Each texture set repeated 3 x 3 on a 6 m square, lit from a low angle so any seam would show."""
    col = collection("REVIEW_tiling", review)
    for mat, left in ((GREEN, -6.4), (FLOOR, 0.4)):
        square = [(left, -3, 0), (left + 6, -3, 0), (left + 6, 3, 0), (left, 3, 0)]
        prop(f"REVIEW_tiling_{mat}", col, quad(mat, square), mat, TILING_AT)
    camera("CAM_tiling", col, TILING_AT + Vector((0, 0, 10)), TILING_AT, ortho=13.4)
    sun = light("REVIEW_tiling_sun", 'SUN', col, TILING_AT + Vector((0, 0, 8)), 4.0)
    sun.rotation_euler = (math.radians(62), 0, math.radians(-40))


def build_all():
    review = collection("REVIEW_SCENE")
    build_overview(review)
    build_bay(review)
    build_platform_view(review)
    build_corridor(review)
    build_tiling(review)
    frame("previews/kit-overview.png")      # leave the file set up so F12 gives the overview


def frame(file):
    """Set up one shot: what is visible, which camera, engine, sky and size."""
    shown, cam, engine, (sky, strength), size = SHOTS[file]
    scene = bpy.context.scene
    for col in bpy.data.collections:
        col.hide_render = col.name not in shown + ("REVIEW_SCENE",)
    scene.camera = bpy.data.objects[cam]
    scene.render.engine = engine
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = 'Standard'   # shows the swatch colours without a filmic curve
    if engine == 'CYCLES':
        scene.cycles.samples, scene.cycles.use_denoising = 128, True
        gpu = bpy.context.preferences.addons["cycles"].preferences.compute_device_type != 'NONE'
        scene.cycles.device = 'GPU' if gpu else 'CPU'
    background = next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND')
    background.inputs["Color"].default_value = (*sky, 1)
    background.inputs["Strength"].default_value = strength
    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = str(KIT / file)


def render(file):
    frame(file)
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED  {file}")


def render_all(files=None):
    """One render at a time, in order."""
    for file in files or SHOTS:
        render(file)
    frame("previews/kit-overview.png")


if __name__ == "__main__":
    render_all()
