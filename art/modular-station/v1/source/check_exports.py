"""check_exports.py - tests the exported kit against ASSET-CONTRACT.md v1, then writes manifest.json.

Run from anywhere:
    /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python check_exports.py

What it looks at:
  * each GLB as raw bytes (what a game engine sees) and again imported into an empty Blender scene
  * open seams and closed boundaries, as two separate questions per module
  * the test bay and the corridor from layouts.py: clashing faces, and whether any camera spot
    a player could reach can see into a hollow piece
  * the texture PNGs: size, wrap-around seams, normal map sanity

manifest.json is written only when every check passes; a failure exits with code 1.
Everything here is in GAME coordinates: X right, Y up, forward is -Z, metres.
The sizes below are copied from the contract, not from the build scripts, so a
mistake in a builder cannot hide itself.
"""
import json
import math
import struct
import sys
from collections import Counter, defaultdict
from itertools import combinations, product
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
KIT = HERE.parent
sys.path.insert(0, str(HERE))
import layouts  # noqa: E402

EPS = 1e-4
ROOM_TRIS = 150000
X_ENDS = {"-X": (0, -1), "+X": (0, 1)}


def spec(lo, hi, pivot, collider="aabb", seams=None, match=(), faces=None, max_tris=5000, required=True):
    """seams = sides left open on purpose because a neighbour always covers them: {label: (axis, value)}."""
    return dict(lo=lo, hi=hi, pivot=pivot, collider=collider, seams=seams or {}, match=match, faces=faces,
                max_tris=max_tris, required=required)


FLOOR = dict(lo=(-1, -0.25, -1), hi=(1, 0, 1), pivot="top_center", faces=((0, 1, 0), 3.8),
             match=[((0, -1), (0, 1)), ((2, -1), (2, 1)), ((0, 1), (2, 1))])
DOOR_BOXES = [((-1.5, 1.5, 0), (0.5, 1.5, 0.2)), ((1.5, 1.5, 0), (0.5, 1.5, 0.2)), ((0, 2.8, 0), (1, 0.2, 0.2))]
CONTRACT = {
    "floor_2m": spec(**FLOOR, seams={**X_ENDS, "-Z": (2, -1), "+Z": (2, 1)}),
    "wall_2m": spec((-1, 0, 0), (1, 3, 0.25), "bottom_center_room_side", seams=X_ENDS,
                    match=[((0, -1), (0, 1))], faces=((0, 0, -1), 5.5)),
    "doorway_4m": spec((-2, 0, -0.2), (2, 3, 0.2), "bottom_center", collider=DOOR_BOXES),
    "ceiling_rib_4m": spec((-2, 0, -0.2), (2, 0.35, 0.2), "bottom_center_underside"),
    "platform_4m": spec((-2, -1, -2), (2, 0, 2), "top_center", faces=((0, 1, 0), 15.5)),
    "light_pool_ring_3m": spec((-1.5, 0, -1.5), (1.5, 0.03, 1.5), "center_on_surface", collider=None),
    "strip_light_2m": spec((-1, -0.075, -0.15), (1, 0.075, 0), "rear_mounting_center", collider=None),
    "console_2m": spec((-1, 0, -0.5), (1, 1.2, 0.5), "bottom_center", max_tris=10000),
    # helpers added after the eight required modules (contract: A1 review decisions)
    "floor_2m_closed": spec(**FLOOR, required=False),
    "corner_pillar_3m": spec((0, 0, 0), (0.25, 3, 0.25), "bottom_room_side_corner", required=False),
}
MATERIALS = {"MAT_GreenEnamel", "MAT_FloorPanels", "MAT_DarkMetal", "MAT_Brass",
             "MAT_CyanEmission", "MAT_OrangeEmission", "MAT_CRT"}
TEXTURED = {"MAT_GreenEnamel": "green_enamel", "MAT_FloorPanels": "floor_panels"}
CHANNELS = ("basecolor", "roughness", "metallic", "normal")

results = []


def check(label, ok, detail=""):
    results.append(bool(ok))
    print(f"{'PASS' if ok else 'FAIL'}  {label}  {detail}")
    return ok


def close(a, b, eps=EPS):
    return len(a) == len(b) and all(abs(x - y) <= eps for x, y in zip(a, b))


def rounded(values):
    return [round(v, 4) + 0.0 for v in values]


# ---------- raw GLB: the bytes an engine will load ----------

def read_glb(path):
    data = path.read_bytes()
    if data[:4] != b"glTF":
        raise ValueError("not a GLB file")
    json_length = struct.unpack_from("<I", data, 12)[0]
    return json.loads(data[20:20 + json_length]), len(data)


def raw_mesh(gltf, node):
    """Bounds, triangle count and attribute names of one node's mesh, straight from the file."""
    lo, hi, tris, attributes = [math.inf] * 3, [-math.inf] * 3, 0, set()
    for prim in gltf["meshes"][node["mesh"]]["primitives"]:
        position = gltf["accessors"][prim["attributes"]["POSITION"]]
        lo = [min(a, b) for a, b in zip(lo, position["min"])]
        hi = [max(a, b) for a, b in zip(hi, position["max"])]
        tris += gltf["accessors"][prim["indices"]]["count"] // 3
        attributes |= set(prim["attributes"])
    return lo, hi, tris, attributes


def check_raw(mid, spec, path):
    gltf, size = read_glb(path)
    roots = gltf["scenes"][gltf.get("scene", 0)]["nodes"]
    node = gltf["nodes"][roots[0]]
    check(f"{mid} raw: one root named '{mid}'", len(roots) == 1 and node.get("name") == mid and "children" not in node,
          f"roots={[gltf['nodes'][r].get('name') for r in roots]}")
    check(f"{mid} raw: root transform is identity", not {"translation", "rotation", "scale", "matrix"} & set(node))
    lo, hi, tris, attributes = raw_mesh(gltf, node)
    check(f"{mid} raw: bounds match contract", close(lo, spec["lo"]) and close(hi, spec["hi"]), f"{rounded(lo)}..{rounded(hi)}")
    check(f"{mid} raw: triangle budget", tris <= spec["max_tris"], f"{tris} of {spec['max_tris']}")
    check(f"{mid} raw: has normals, UVs and tangents", {"NORMAL", "TEXCOORD_0", "TANGENT"} <= attributes, sorted(attributes))
    materials = gltf.get("materials", [])
    names = [m.get("name") for m in materials]
    check(f"{mid} raw: materials use shared names", names and set(names) <= MATERIALS, names)
    check(f"{mid} raw: no cameras or lights", "cameras" not in gltf and "KHR_lights_punctual" not in gltf.get("extensions", {}))
    check(f"{mid} raw: needs no glTF extensions", not gltf.get("extensionsRequired"), gltf.get("extensionsUsed", []))
    for m in materials:
        if m.get("name") in TEXTURED:
            pbr = m.get("pbrMetallicRoughness", {})
            check(f"{mid} raw: {m['name']} carries colour, roughness/metal and normal maps",
                  "baseColorTexture" in pbr and "metallicRoughnessTexture" in pbr and "normalTexture" in m)
    images, samplers = gltf.get("images", []), gltf.get("samplers", [])
    check(f"{mid} raw: images are embedded and set to repeat",
          all("bufferView" in i for i in images) and all(s.get("wrapS", 10497) == s.get("wrapT", 10497) == 10497 for s in samplers),
          f"{len(images)} images")
    return dict(lo=lo, hi=hi, tris=tris, bytes=size, materials=names, images=len(images))


# ---------- reimport into an empty Blender scene ----------

def to_game(v):
    return Vector((v.x, v.z, -v.y))


def reimport(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    return [o for o in bpy.data.objects if o not in before]


def triangles(obj):
    mesh = obj.data
    mesh.calc_loop_triangles()
    points = [to_game(obj.matrix_world @ v.co) for v in mesh.vertices]
    return [tuple(points[i] for i in tri.vertices) for tri in mesh.loop_triangles]


def normal(tri):
    return (tri[1] - tri[0]).cross(tri[2] - tri[0])


def key(p):
    return tuple(round(c, 4) + 0.0 for c in p)


def on_plane(points, plane):
    axis, value = plane
    return all(abs(p[axis] - value) <= EPS for p in points)


def profile(tris, plane):
    """The outline a module shows on one of its sides: a set of (height, position along the side)."""
    along = 2 - plane[0]                 # an X side runs along Z, a Z side runs along X
    return {(round(p.y, 4) + 0.0, round(p[along], 4) + 0.0)
            for tri in tris for p in tri if on_plane([p], plane)}


def topology(tris):
    """Open edges (used by one triangle), edges shared by more than two, and edges whose two
    triangles disagree about which way is out."""
    directed = Counter()
    for tri in tris:
        a, b, c = (key(p) for p in tri)
        if len({a, b, c}) == 3:
            directed.update(((a, b), (b, c), (c, a)))
    shared = Counter(frozenset(edge) for edge in directed.elements())
    open_edges = [tuple(edge) for edge, n in shared.items() if n == 1]
    return open_edges, sum(n > 2 for n in shared.values()), sum(n > 1 for n in directed.values())


def t_junctions(tris):
    """Corners that sit in the middle of another face's edge. These show as hairline cracks."""
    points = {key(p): p for tri in tris for p in tri}
    edges = {frozenset((a, b)) for tri in tris for a, b in combinations([key(p) for p in tri], 2) if a != b}
    found = 0
    for edge in edges:
        a, b = (points[k] for k in edge)
        ab = b - a
        lo, hi = Vector(map(min, a, b)), Vector(map(max, a, b))
        for k, p in points.items():
            if k in edge or any(p[i] < lo[i] - EPS or p[i] > hi[i] + EPS for i in range(3)):
                continue
            t = (p - a).dot(ab) / ab.length_squared
            if EPS < t < 1 - EPS and (a + t * ab - p).length < EPS:
                found += 1
    return found


def bvh(tris):
    points = [p for tri in tris for p in tri]
    return BVHTree.FromPolygons(points, [(i, i + 1, i + 2) for i in range(0, len(points), 3)], all_triangles=True)


def check_reimport(mid, spec, path):
    objects = reimport(path)
    if not check(f"{mid} reimport: one mesh object named '{mid}'",
                 len(objects) == 1 and objects[0].type == 'MESH' and objects[0].name == mid, [o.name for o in objects]):
        return None
    obj = objects[0]
    check(f"{mid} reimport: object transform is identity",
          close(obj.location, (0, 0, 0)) and close(obj.rotation_euler, (0, 0, 0)) and close(obj.scale, (1, 1, 1)))
    tris = triangles(obj)
    points = [p for tri in tris for p in tri]
    lo, hi = ([f(p[i] for p in points) for i in range(3)] for f in (min, max))
    check(f"{mid} reimport: bounds match contract", close(lo, spec["lo"]) and close(hi, spec["hi"]), f"{rounded(lo)}..{rounded(hi)}")
    if spec["faces"]:
        direction, least = spec["faces"]
        area = sum(normal(t).length / 2 for t in tris if normal(t).normalized().dot(direction) > 0.999)
        check(f"{mid} reimport: main surface faces {direction}", area >= least, f"{area:.3f} m2")
    check(f"{mid} reimport: no zero-area triangles", all(normal(t).length > 1e-9 for t in tris))
    check(f"{mid} reimport: no T-junctions", t_junctions(tris) == 0)

    seams = spec["seams"]
    for label, plane in seams.items():                       # open seams: nothing may sit in a seam plane
        covered = sum(on_plane(t, plane) for t in tris)
        check(f"{mid} open seam {label}: carries no faces", covered == 0, f"{covered} triangles")
    open_edges, crowded, disagree = topology(tris)           # closed boundary: open edges only inside declared seams
    stray = [e for e in open_edges if not any(on_plane([Vector(p) for p in e], plane) for plane in seams.values())]
    check(f"{mid} closed boundary: no open edges outside its declared seams", not stray,
          f"{len(open_edges)} open edges, {len(stray)} outside seams" + (f", first at {stray[0]}" if stray else ""))
    check(f"{mid} reimport: every edge joins at most two faces, all facing the same way out", crowded == 0 and disagree == 0,
          f"{crowded} crowded, {disagree} disagreeing")
    if not seams:
        volume = sum(t[0].dot(t[1].cross(t[2])) for t in tris) / 6
        check(f"{mid} closed boundary: sealed solid with outward faces", volume > 0, f"{volume:.4f} m3")
    for a, b in spec["match"]:
        check(f"{mid} reimport: side outlines {a} and {b} match", profile(tris, a) == profile(tris, b))
    broken = [m.name for m in obj.data.materials
              if not any(n.type == 'BSDF_PRINCIPLED' for n in m.node_tree.nodes)]
    missing = [i.name for i in bpy.data.images if i.source == 'FILE' and not i.has_data and i.size[0] == 0]
    check(f"{mid} reimport: materials arrive as Principled, no missing images", not broken and not missing, broken + missing)
    return tris


def check_doorway(tris):
    """The opening must be clear, and the three collision boxes must wrap the frame, not the gap."""
    tree = bvh(tris)
    grid = [(x, y) for x in np.linspace(-0.95, 0.95, 9) for y in np.linspace(0.05, 2.55, 9)]
    blocked = sum(tree.ray_cast(Vector((x, y, -1)), Vector((0, 0, 1)))[0] is not None for x, y in grid)
    check("doorway_4m: 2 m x 2.6 m opening is clear", blocked == 0, f"{blocked} of {len(grid)} rays blocked")
    solid = sum(tree.ray_cast(Vector((x, 1.5, -1)), Vector((0, 0, 1)))[0] is not None for x in (-1.5, 1.5))
    check("doorway_4m: jambs are solid either side", solid == 2)
    lo = [min(c[i] - h[i] for c, h in DOOR_BOXES) for i in range(3)]
    hi = [max(c[i] + h[i] for c, h in DOOR_BOXES) for i in range(3)]
    inside_gap = any(abs(c[0]) - h[0] < 1 - EPS and c[1] - h[1] < 2.6 - EPS for c, h in DOOR_BOXES)
    check("doorway_4m: collision boxes cover the frame and leave the opening free",
          close(lo, CONTRACT["doorway_4m"]["lo"]) and close(hi, CONTRACT["doorway_4m"]["hi"]) and not inside_gap)


# ---------- assemblies: do the pieces meet cleanly, and is anything hollow on show? ----------

def placed(tris, position, turn):
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    offset = Vector(position)
    return [tuple(Vector((p.x * c + p.z * s, p.y, -p.x * s + p.z * c)) + offset for p in tri) for tri in tris]


def overlap(a, b):
    """True when two triangles in one plane share real area. Call only for triangles facing the same way."""
    u = (a[1] - a[0]).normalized()
    v = normal(a).normalized().cross(u)
    flat = [[(p.dot(u), p.dot(v)) for p in tri] for tri in (a, b)]
    for tri in flat:
        for (x0, y0), (x1, y1) in zip(tri, tri[1:] + tri[:1]):
            axis = (y0 - y1, x1 - x0)
            length = math.hypot(*axis)
            spans = [[(x * axis[0] + y * axis[1]) / length for x, y in t] for t in flat]
            if max(spans[0]) <= min(spans[1]) + EPS or max(spans[1]) <= min(spans[0]) + EPS:
                return False
    return True


def by_plane(tris):
    """Triangles grouped by the plane they lie in and the way they face."""
    groups = defaultdict(list)
    for tri in tris:
        n = normal(tri).normalized()
        groups[(*(round(c, 3) + 0.0 for c in n), round(n.dot(tri[0]), 3) + 0.0)].append(tri)
    return groups


def fighting_faces(pieces):
    """Pairs of triangles from different pieces that share a plane, face the same way and overlap.
    Faces pressed together back to back are hidden contact, not a clash, and are not counted."""
    boxes = [([min(p[i] for t in tris for p in t) for i in range(3)], [max(p[i] for t in tris for p in t) for i in range(3)])
             for tris in pieces]
    planes = [by_plane(tris) for tris in pieces]
    clashes = 0
    for i, j in combinations(range(len(pieces)), 2):
        (alo, ahi), (blo, bhi) = boxes[i], boxes[j]
        if any(alo[k] > bhi[k] + EPS or blo[k] > ahi[k] + EPS for k in range(3)):
            continue
        for plane in planes[i].keys() & planes[j].keys():
            clashes += sum(overlap(a, b) for a in planes[i][plane] for b in planes[j][plane])
    return clashes


def sphere(count):
    golden = math.pi * (3 - math.sqrt(5))
    for k in range(count):
        y = 1 - 2 * (k + 0.5) / count
        r = math.sqrt(1 - y * y)
        yield Vector((r * math.cos(golden * k), y, r * math.sin(golden * k)))


def back_faces_seen(pieces, eyes, blockers=(), rays=3000):
    """Look in every direction from each eye. Seeing the back of a face first means a hollow piece is on show."""
    kit = [tri for tris in pieces for tri in tris]
    owner = [n for n, tris in enumerate(pieces) for _ in tris]
    tree = bvh(kit + list(blockers))
    seen, slips = Counter(), []

    def back_face(eye, direction):
        _, face_normal, index, _ = tree.ray_cast(eye, direction)
        return index if index is not None and index < len(kit) and face_normal.dot(direction) > 1e-6 else None

    for eye in map(Vector, eyes):
        for direction in sphere(rays):
            index = back_face(eye, direction)
            if index is None:
                continue
            # A ray can slip exactly along the line where two tiles meet. Count the sighting only
            # if rays nudged about 1 mm per 2 m to each side see a back face too.
            side = direction.orthogonal().normalized() * 5e-4
            up = direction.cross(side)
            if sum(back_face(eye, direction + nudge) is not None for nudge in (side, -side, up, -up)) >= 3:
                seen[owner[index]] += 1
            else:
                slips.append(tree.ray_cast(eye, direction)[0])
    return seen, slips


def glow_panels():
    for a, b in layouts.DOOR_GLOWS:
        p = [Vector(a), Vector((b[0], a[1], a[2])), Vector(b), Vector((a[0], b[1], b[2]))]
        yield (p[0], p[1], p[2])
        yield (p[0], p[2], p[3])


def check_assembly(name, layout, eyes, meshes, blockers=()):
    pieces = [placed(meshes[mid], position, turn) for mid, position, turn in layout]
    total = sum(len(p) for p in pieces)
    check(f"{name}: {len(layout)} pieces fit the one-room triangle budget", total <= ROOM_TRIS, f"{total} of {ROOM_TRIS}")
    clashes = fighting_faces(pieces)
    check(f"{name} hidden joins: no overlapping faces that would flicker", clashes == 0, f"{clashes} pairs")
    seen, slips = back_faces_seen(pieces, eyes, blockers)
    worst = ", ".join(f"{layout[n][0]} at {layout[n][1]} ({hits} rays)" for n, hits in seen.most_common(4))
    check(f"{name} exposed boundaries: no hollow piece visible from {len(eyes)} camera spots", not seen, worst)
    if slips:
        print(f"INFO  {name}: {len(slips)} single rays slipped along a line between two tiles and were not counted, e.g. at "
              + "; ".join(str(rounded(p)) for p in slips[:3]))


def check_joins(meshes):
    floor_rim = [p for tri in meshes["floor_2m"] for p in tri if abs(abs(p.x) - 1) <= EPS or abs(abs(p.z) - 1) <= EPS]
    check("join: floor edge is flush with the walking height", all(min(abs(p.y), abs(p.y + 0.25)) <= EPS for p in floor_rim))
    wall_base = [p for tri in meshes["wall_2m"] for p in tri if abs(p.y) <= EPS]
    check("join: wall base sits on its room-side line", all(min(abs(p.z), abs(p.z - 0.25)) <= EPS for p in wall_base))
    lone, _ = back_faces_seen([meshes["floor_2m"]], [(3, -0.1, 0.3)])
    check("control: the detector does see inside a lone open-sided floor tile", bool(lone), f"{sum(lone.values())} rays")
    check_assembly("bay", layouts.BAY, layouts.BAY_EYES, meshes)
    check_assembly("corridor", layouts.CORRIDOR, layouts.CORRIDOR_EYES, meshes, list(glow_panels()))


# ---------- textures ----------

def check_textures():
    for name, channel in product(sorted(set(TEXTURED.values())), CHANNELS):
        path = KIT / "textures" / f"{name}_{channel}.png"
        if not check(f"texture {path.name}: file exists", path.exists()):
            continue
        image = bpy.data.images.load(str(path))
        image.colorspace_settings.name = "Non-Color"                   # read the stored numbers untouched
        width, height = image.size
        if not check(f"texture {path.name}: 1024 x 1024", (width, height) == (1024, 1024), f"{width} x {height}"):
            continue
        pixels = np.empty(width * height * 4, dtype=np.float32)
        image.pixels.foreach_get(pixels)
        pixels = pixels.reshape(height, width, 4)[..., :3]
        inside = max(np.abs(np.diff(pixels, axis=1)).mean(), np.abs(np.diff(pixels, axis=0)).mean(), 1e-6)
        across = max(np.abs(pixels[:, 0] - pixels[:, -1]).mean(), np.abs(pixels[0] - pixels[-1]).mean())
        check(f"texture {path.name}: left/right and top/bottom edges continue into each other", across <= 2 * inside,
              f"edge step {across:.4f} vs usual step {inside:.4f}")
        if channel == "normal":
            n = pixels * 2 - 1
            lengths = np.linalg.norm(n, axis=2)
            check(f"texture {path.name}: unit vectors pointing out of the surface, no overall tilt",
                  abs(lengths.mean() - 1) < 0.02 and n[..., 2].min() > 0 and abs(n[..., 0].mean()) < 0.01 and abs(n[..., 1].mean()) < 0.01,
                  f"length {lengths.mean():.3f}, mean xy ({n[..., 0].mean():.4f}, {n[..., 1].mean():.4f})")
        if (name, channel) == ("floor_panels", "normal"):
            # A raised stud sits 0.1875 m in from the tile's left and bottom edges. Its right flank must
            # lean toward +X (red above half) and its upper flank toward +Y (green above half).
            col = row = 96                                             # Blender hands back image rows bottom-up
            right, upper = n[row, col + 7, 0], n[row + 7, col, 1]
            check(f"texture {path.name}: +Y convention (stud flanks lean the right way)", right > 0.05 and upper > 0.05,
                  f"right flank x {right:.2f}, upper flank y {upper:.2f}")
        if channel == "basecolor":
            lo, hi = np.percentile(pixels, 1), np.percentile(pixels, 99)
            check(f"texture {path.name}: paint only, no baked black shadow or blown highlight", lo > 0.08 and hi < 0.95,
                  f"1%..99% = {lo:.2f}..{hi:.2f}")


def check_axis_test(path):
    """An arrow drawn pointing along Blender +Y must point along game -Z; a 1 m cube must stay 1 m."""
    if not check("axis test: file exists", path.exists(), path.name):
        return
    gltf, _ = read_glb(path)
    nodes = {n.get("name"): n for n in gltf["nodes"]}
    lo, hi, _, _ = raw_mesh(gltf, nodes["AXIS_arrow"])
    check("axis test: arrow points along game -Z", close((lo[2], hi[2]), (-1, 0)) and hi[1] - lo[1] <= EPS, f"z {rounded((lo[2], hi[2]))}")
    lo, hi, _, _ = raw_mesh(gltf, nodes["AXIS_cube_1m"])
    check("axis test: cube measures 1 m", close([h - l for l, h in zip(lo, hi)], (1, 1, 1)))
    check("axis test: Blender (1, -9, 0.5) lands at game (1, 0.5, 9)", close(nodes["AXIS_cube_1m"].get("translation", ()), (1, 0.5, 9)),
          nodes["AXIS_cube_1m"].get("translation"))


def box(centre, half):
    return {"center_xyz_m": rounded(centre), "half_extents_xyz_m": rounded(half)}


def write_manifest(measured):
    modules = []
    for mid, m in measured.items():
        spec, lo, hi = CONTRACT[mid], Vector(m["lo"]), Vector(m["hi"])
        if spec["collider"] == "aabb":
            collider = {"kind": "aabb", **box((lo + hi) / 2, (hi - lo) / 2)}
        elif spec["collider"]:
            collider = {"kind": "compound", "boxes": [box(c, h) for c, h in spec["collider"]]}
        else:
            collider = None
        modules.append({
            "id": mid,
            "file": f"exports/{mid}.glb",
            "size_xyz_m": rounded(hi - lo),
            "pivot": spec["pivot"],
            "collider": collider,
            "required_by_contract": spec["required"],
            "bounds_min_xyz_m": rounded(lo),
            "bounds_max_xyz_m": rounded(hi),
            "open_sides": sorted(spec["seams"]),
            "materials": m["materials"],
            "embedded_images": m["images"],
            "triangles": m["tris"],
            "bytes": m["bytes"],
        })
    manifest = {
        "contract_version": 1, "units": "meters", "game_up": "+Y", "game_forward": "-Z",
        "exported_with": f"Blender {bpy.app.version_string}",
        "engine_check": "pending (Bevy import by Gemini)",
        "placement_notes": {
            "open_sides": "A side listed under open_sides has no faces. Use that module only where a neighbour covers the side: "
                          "wall ends take the next wall, a doorway or corner_pillar_3m; floor_2m needs neighbours on all four "
                          "sides, otherwise use floor_2m_closed or platform_4m.",
            "doorway_4m": "Centred on its own thickness. In a wall_2m run, place it 0.125 m behind the walls' room-side line so it covers both wall ends.",
            "corner_pillar_3m": "Origin is the point where two wall fronts meet; the post lies toward +X and +Z, flush with both fronts.",
            "light_pool_ring_3m": "Decoration only. Place at the platform surface + 0.02 m.",
        },
        "textures": {name: {"tile_m": 2.0, "size_px": 1024, "normal_convention": "+Y",
                            "files": [f"textures/{name}_{c}.png" for c in CHANNELS]} for name in sorted(set(TEXTURED.values()))},
        "modules": modules,
    }
    (KIT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    measured, meshes = {}, {}
    for mid, spec in CONTRACT.items():
        path = KIT / "exports" / f"{mid}.glb"
        if not check(f"{mid}: file exists", path.exists(), f"exports/{path.name}"):
            continue
        measured[mid] = check_raw(mid, spec, path)
        meshes[mid] = check_reimport(mid, spec, path)
    if len(meshes) == len(CONTRACT) and all(meshes.values()):
        check_doorway(meshes["doorway_4m"])
        check_joins(meshes)
    check_textures()
    check_axis_test(KIT / "checks" / "axis_test.glb")
    failed = results.count(False)
    print(f"\nRESULT  {results.count(True)} passed, {failed} failed")
    if failed:
        sys.exit(1)
    write_manifest(measured)
    print("WROTE  manifest.json")


main()
