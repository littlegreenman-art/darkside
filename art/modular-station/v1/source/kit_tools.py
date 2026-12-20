"""kit_tools.py - shared parts of the station kit scripts: sizes, materials and the Tile builder.

Blender axes: X right, Z up, +Y is the way a module faces (game -Z). 1 unit = 1 metre.
"""
import math
from itertools import product
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
KIT = HERE.parent
BLEND = HERE / "ship_kit_v1.blend"
TEXTURES = KIT / "textures"

GRID = 2.0                # master tile size (contract: 2 m structural grid)
SMOOTH_BELOW = math.radians(30)   # edges gentler than this shade as one curved surface

GREEN, FLOOR, DARK, BRASS = "MAT_GreenEnamel", "MAT_FloorPanels", "MAT_DarkMetal", "MAT_Brass"
ORANGE, CYAN, CRT = "MAT_OrangeEmission", "MAT_CyanEmission", "MAT_CRT"
PROXY, GROUND, DOOR_GLOW, VOID = "REVIEW_Proxy", "REVIEW_Ground", "REVIEW_DoorGlow", "REVIEW_Void"
MATERIALS = {             # name: (sRGB hex, metallic, roughness, emission strength, texture set)
    GREEN: ("#32684D", 0.0, 0.35, 0.0, "green_enamel"),
    FLOOR: ("#46685A", 0.0, 0.55, 0.0, "floor_panels"),
    DARK: ("#203039", 1.0, 0.45, 0.0, None),
    BRASS: ("#A47A43", 1.0, 0.30, 0.0, None),
    ORANGE: ("#FFB45D", 0.0, 0.50, 1.0, None),       # strength 1.0 exports as plain glTF emissive, no extension;
    CYAN: ("#63F1ED", 0.0, 0.50, 1.0, None),         # the engine adds brightness and bloom
    CRT: ("#2BB89E", 0.0, 0.15, 1.0, None),
    PROXY: ("#B4D335", 0.0, 0.50, 0.0, None),        # the four below are review only, never exported
    GROUND: ("#3A3F45", 0.0, 0.80, 0.0, None),
    DOOR_GLOW: ("#FFB877", 0.0, 0.50, 1.5, None),
    VOID: ("#4B1A8A", 0.0, 0.50, 0.8, None),
}
CHANNELS = (("basecolor", "Base Color"), ("roughness", "Roughness"), ("metallic", "Metallic"), ("normal", "Normal"))
UP, DOWN, FRONT, BACK = Vector((0, 0, 1)), Vector((0, 0, -1)), Vector((0, 1, 0)), Vector((0, -1, 0))
_made = {}


def linear(hex_colour):
    """'#RRGGBB' as the linear RGBA Blender expects."""
    srgb = [int(hex_colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb] + [1.0]


def material(name):
    """A Principled material: plain values, plus the four baked image maps when its texture set exists."""
    if name in _made:
        return _made[name]
    hex_colour, metallic, roughness, glow, texture_set = MATERIALS[name]
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    output = nodes.new("ShaderNodeOutputMaterial")
    output.location = (300, 0)
    links.new(bsdf.outputs["BSDF"], output.inputs["Surface"])
    colour = linear(hex_colour)
    bsdf.inputs["Base Color"].default_value = colour
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Emission Strength"].default_value = glow
    if glow:
        bsdf.inputs["Emission Color"].default_value = colour
    mat.diffuse_color = colour           # the colour shown in Solid viewport mode
    files = [TEXTURES / f"{texture_set}_{channel}.png" for channel, _ in CHANNELS]
    if texture_set and all(f.exists() for f in files):
        for row, (file, (channel, socket)) in enumerate(zip(files, CHANNELS)):
            image = bpy.data.images.get(file.name) or bpy.data.images.load(str(file))
            image.filepath = bpy.path.relpath(str(file))
            image.reload()
            if channel != "basecolor":
                image.colorspace_settings.name = "Non-Color"     # numbers, not colours
            texture = nodes.new("ShaderNodeTexImage")
            texture.image, texture.location = image, (-700, 300 - 300 * row)
            source = texture.outputs["Color"]
            if channel == "normal":
                bump = nodes.new("ShaderNodeNormalMap")
                bump.location = (-350, -600)
                links.new(source, bump.inputs["Color"])
                source = bump.outputs["Normal"]
            links.new(source, bsdf.inputs[socket])
    _made[name] = mat
    return mat


def rounded(corners, steps=4):
    """Round the corners of a closed outline. corners = [(u, v, radius)], going counter-clockwise.

    Returns the new points and, for each point, the index of the corner it came from, so the
    segment that starts at point k belongs to corner owner[k] (its arc, then the leg leaving it).
    """
    points, owner = [], []
    for i, (u, v, radius) in enumerate(corners):
        here = Vector((u, v))
        if not radius:
            points.append(here)
            owner.append(i)
            continue
        to_prev = (Vector(corners[i - 1][:2]) - here).normalized()
        to_next = (Vector(corners[(i + 1) % len(corners)][:2]) - here).normalized()
        half = to_prev.angle(to_next) / 2
        centre = here + (to_prev + to_next).normalized() * (radius / math.sin(half))
        start = here + to_prev * (radius / math.tan(half)) - centre
        end = here + to_next * (radius / math.tan(half)) - centre
        a0 = math.atan2(start.y, start.x)
        turn = (math.atan2(end.y, end.x) - a0 + math.pi) % math.tau - math.pi
        for k in range(steps + 1):
            angle = a0 + turn * k / steps
            points.append(centre + radius * Vector((math.cos(angle), math.sin(angle))))
            owner.append(i)
    return points, owner


class Tile:
    """One module, assembled from planes whose corners snap through a shared vertex cache."""

    def __init__(self, *material_names):
        self.bm, self.cache, self.mats = bmesh.new(), {}, material_names

    def vert(self, co):
        key = tuple(round(c, 5) + 0.0 for c in co)
        if key not in self.cache:
            self.cache[key] = self.bm.verts.new(key)
        return self.cache[key]

    def face(self, corners, facing, mat):
        """facing=None trusts the order the corners were given in."""
        face = self.bm.faces.new([self.vert(c) for c in corners])
        face.normal_update()
        if facing is not None and face.normal.dot(facing) < 0:
            face.normal_flip()
        face.material_index = self.mats.index(mat)

    def plane(self, us, vs, at, facing, mat, skip=()):
        """A plane cut along the lines us x vs. `mat` is a name, or a function of the cell (i, j)."""
        for i, j in product(range(len(us) - 1), range(len(vs) - 1)):
            if (i, j) not in skip:
                corners = [at(us[i], vs[j]), at(us[i + 1], vs[j]), at(us[i + 1], vs[j + 1]), at(us[i], vs[j + 1])]
                self.face(corners, facing, mat(i, j) if callable(mat) else mat)

    def recess(self, us, vs, cols, rows, at, facing, slope, depth, rim_mat, inner_mat):
        """Push the block of cells cols x rows back by `depth`, behind a sloped rim `slope` wide."""
        u0, u1, v0, v1 = us[cols[0]], us[cols[-1] + 1], vs[rows[0]], vs[rows[-1] + 1]

        def inner(u, v):                 # the same grid point, pulled in from the block's edge
            u = u0 + slope if u == u0 else u1 - slope if u == u1 else u
            v = v0 + slope if v == v0 else v1 - slope if v == v1 else v
            return at(u, v, depth)

        for i, j in product(cols, rows):
            a, b, c, d = (us[i], vs[j]), (us[i + 1], vs[j]), (us[i + 1], vs[j + 1]), (us[i], vs[j + 1])
            self.face([inner(*p) for p in (a, b, c, d)], facing, inner_mat(i, j) if callable(inner_mat) else inner_mat)
            block_edges = ((a, b, j == rows[0]), (b, c, i == cols[-1]), (c, d, j == rows[-1]), (d, a, i == cols[0]))
            for p, q, on_block_edge in block_edges:
                if on_block_edge:
                    self.face([at(*p), at(*q), inner(*q), inner(*p)], facing, rim_mat)

    def loft(self, sections, mat):
        """Skin between consecutive outlines. `mat` is a name or a function of (section i, segment k);
        returning None leaves that cell open. Faces point outward when each outline runs
        counter-clockwise and the sections advance along the third axis (X then Y, Z; or Z then X, Y)."""
        for i, (a, b) in enumerate(zip(sections, sections[1:])):
            for k in range(len(a) - 1):
                name = mat(i, k) if callable(mat) else mat
                if name:
                    self.face([a[k], a[k + 1], b[k + 1], b[k]], None, name)

    def sweep(self, xs, outline, mat):
        """Extrude a closed (y, z) outline along X, cut at each x in xs."""
        loop = list(outline) + [outline[0]]
        self.loft([[(x, y, z) for y, z in loop] for x in xs], mat)

    def spin(self, outline, mat, segments=48):
        """Revolve a closed (radius, z) outline around the Z axis."""
        loop = list(outline) + [outline[0]]
        angles = [-math.tau * k / segments for k in range(segments + 1)]
        self.loft([[(r * math.cos(a), r * math.sin(a), z) for r, z in loop] for a in angles], mat)

    def mesh(self, name):
        """Lay out UVs (one texture repeat per GRID metres, measured from the tile's edge) and finish."""
        uv = self.bm.loops.layers.uv.new("UVMap")
        low = [min(v.co[i] for v in self.bm.verts) for i in (0, 1)] + [0.0]
        for face in self.bm.faces:
            face.smooth = True
            flat_axis = max(range(3), key=lambda i: abs(face.normal[i]))
            a, b = [i for i in range(3) if i != flat_axis]
            for loop in face.loops:
                loop[uv].uv = ((loop.vert.co[a] - low[a]) / GRID, (loop.vert.co[b] - low[b]) / GRID)
        for edge in self.bm.edges:
            edge.smooth = len(edge.link_faces) == 2 and edge.calc_face_angle() < SMOOTH_BELOW
        mesh = bpy.data.meshes.new(name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        for mat in self.mats:
            mesh.materials.append(material(mat))
        return mesh


def collection(name, parent=None):
    col = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    children = (parent or bpy.context.scene.collection).children
    if col.name not in children:
        children.link(col)
    return col


def put(name, data, col, parent=None, location=(0, 0, 0), turn=0):
    """Add a generated object. data=None makes an Empty; sharing `data` makes a linked duplicate."""
    obj = bpy.data.objects.new(name, data)
    obj["kit_generated"] = True
    col.objects.link(obj)
    obj.parent, obj.location, obj.rotation_euler.z = parent, location, math.radians(turn)
    return obj
