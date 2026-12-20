"""kit_modules.py - the station kit's modules. Each builder returns one mesh, origin at the contract pivot.

Shared look: dark metal kick plate up to 0.30 m, a brass line to 0.34 m, jade enamel above,
recessed panels, and small off-centre orange lamps. Nothing sticks out past a module's envelope.
"""
import math
from itertools import product

from mathutils import Vector

from kit_tools import (BACK, BRASS, CRT, CYAN, DARK, DOWN, FLOOR, FRONT, GREEN, GRID, ORANGE, UP,
                       Tile, rounded)

WALL_H, WALL_T = 3.0, 0.25
FLOOR_T = 0.25
KICK, BRASS_LINE = 0.30, 0.34


def band_material(i, j):
    """Kick plate, brass line, then enamel, by height row."""
    return (DARK, BRASS)[j] if j < 2 else GREEN


def build_floor(closed=False):
    """floor_2m: 2 x 2 m walking tile, origin top centre, slab below Z=0.

    The plain tile has no side faces and is for spots where neighbours hide all four sides.
    closed=True adds them (floor_2m_closed), for any edge that can be seen.
    """
    half, frame = GRID / 2, 0.04
    cuts = [-half, -half + frame, half - frame, half]

    def top(x, y, d=0):
        return (x, y, -d)

    tile = Tile(FLOOR, DARK)
    tile.plane(cuts, cuts, top, UP, DARK, skip={(1, 1)})                      # flush frame: the seam between tiles
    tile.recess(cuts, cuts, [1], [1], top, UP, 0.012, 0.012, DARK, FLOOR)     # walking panel, set in 12 mm
    tile.plane(cuts, cuts, lambda x, y: top(x, y, FLOOR_T), DOWN, DARK)       # underside
    if closed:
        for (a, b), side in product(zip(cuts, cuts[1:]), (-half, half)):
            tile.face([top(a, side), top(b, side), top(b, side, FLOOR_T), top(a, side, FLOOR_T)], (0, side, 0), DARK)
            tile.face([top(side, a), top(side, b), top(side, b, FLOOR_T), top(side, a, FLOOR_T)], (side, 0, 0), DARK)
    return tile.mesh("SRC_floor_2m_closed" if closed else "SRC_floor_2m")


def build_wall():
    """wall_2m: 2 x 3 m bulkhead. Front is the plane Y=0 facing +Y, origin bottom centre, body behind.

    Both ends are open: the next wall, a doorway or a corner pillar covers each one.
    The base is closed, because stacked walls show it through the chamfer of the wall below.
    """
    half, chamfer = GRID / 2, 0.02
    xs = [-half, -0.88, 0.88, 0.92, 0.97, half]                       # pilaster | panel | pilaster with a lamp slot
    zs = [0, KICK, BRASS_LINE, 1.45, 1.85, 2.56, WALL_H - chamfer]    # kick plate | brass line | panel | header

    def front(x, z, d=0):
        return (x, -d, z)

    tile = Tile(GREEN, DARK, BRASS, ORANGE)
    tile.plane(xs, zs, front, FRONT, band_material, skip={(1, 2), (1, 3), (1, 4), (3, 3)})
    tile.recess(xs, zs, [1], [2, 3, 4], front, FRONT, 0.03, 0.035, GREEN, GREEN)    # recessed enamel panel
    tile.recess(xs, zs, [3], [3], front, FRONT, 0.008, 0.01, DARK, ORANGE)          # off-centre lamp: breaks the symmetry
    around = [(0, WALL_H - chamfer), (-chamfer, WALL_H), (-WALL_T, WALL_H), (-WALL_T, 0), (0, 0)]   # (y, z): chamfer, top, back, base
    tile.loft([[(x, y, z) for y, z in around] for x in xs], GREEN)
    return tile.mesh("SRC_wall_2m")


def build_doorway():
    """doorway_4m: 4 x 3 m portal, 0.4 m deep, origin bottom centre. Clear opening 2 m wide x 2.6 m high.

    The opening stays centred so the game's route runs straight through; the lamp sits on one jamb only.
    """
    depth = 0.2
    xs = [-2, -1.88, -1.15, -1, 1, 1.15, 1.88, 2]          # pilaster | panel | trim | opening | trim | panel | pilaster
    zs = [0, KICK, BRASS_LINE, 1.2, 1.6, 2.6, 2.75, 3.0]
    opening = {(3, j) for j in range(5)}
    trim = {(i, j) for i, j in product((2, 4), range(6))} | {(3, 5)}
    panels, lamp = {(i, j) for i, j in product((1, 5), (2, 3, 4))}, {(4, 3)}

    def cell_material(i, j):
        return DARK if (i, j) in trim else band_material(i, j)

    tile = Tile(GREEN, DARK, BRASS, ORANGE)
    for sign, facing in ((1, FRONT), (-1, BACK)):          # the same face on both sides of the wall
        def at(x, z, d=0, sign=sign):
            return (x, sign * (depth - d), z)

        tile.plane(xs, zs, at, facing, cell_material, skip=opening | panels | lamp)
        for col in (1, 5):
            tile.recess(xs, zs, [col], [2, 3, 4], at, facing, 0.03, 0.035, GREEN, GREEN)
        tile.recess(xs, zs, [4], [3], at, facing, 0.03, 0.012, DARK, ORANGE)

    def through(p, q, facing, mat):                        # a strip through the wall's thickness
        tile.face([(p[0], depth, p[1]), (q[0], depth, q[1]), (q[0], -depth, q[1]), (p[0], -depth, p[1])], facing, mat)

    for j, (za, zb) in enumerate(zip(zs, zs[1:])):
        for side in (-1, 1):
            through((2 * side, za), (2 * side, zb), (side, 0, 0), band_material(0, j))    # outer ends
            if zb <= 2.6:
                through((side, za), (side, zb), (-side, 0, 0), DARK)                      # inside of the opening
    through((-1, 2.6), (1, 2.6), DOWN, DARK)                                              # underside of the header
    for i, (xa, xb) in enumerate(zip(xs, xs[1:])):
        through((xa, 3.0), (xb, 3.0), UP, GREEN)
        if i != 3:
            through((xa, 0), (xb, 0), DOWN, DARK)                                         # feet of the two jambs
    return tile.mesh("SRC_doorway_4m")


def build_ceiling_rib():
    """ceiling_rib_4m: 4 m arched beam, origin centre of its underside. Deep at the walls, slim mid-span."""
    half_width, top, chamfer, steps = 0.2, 0.35, 0.05, 16
    sections = []
    for k in range(steps + 1):
        x = -2 + 4 * k / steps
        under = 0.17 * (1 - (x / 2) ** 2)              # the arch: 0 at the ends, 0.17 m higher in the middle
        outline = [(-half_width + chamfer, under), (half_width - chamfer, under), (half_width, under + chamfer),
                   (half_width, top), (-half_width, top), (-half_width, under + chamfer)]
        sections.append([(x, y, z) for y, z in outline + outline[:1]])
    tile = Tile(GREEN, DARK, BRASS)
    tile.loft(sections, lambda i, k: (DARK, BRASS, GREEN, GREEN, GREEN, BRASS)[k])
    tile.face(sections[0][:-1], (-1, 0, 0), GREEN)
    tile.face(sections[-1][:-1], (1, 0, 0), GREEN)
    return tile.mesh("SRC_ceiling_rib_4m")


def build_platform():
    """platform_4m: 4 x 4 m landing, 1 m deep, origin top centre. Closed all round: it stands in the open."""
    half, skirt, depth, tuck = 2.0, 0.7, 1.0, 0.15
    cuts = [-2, -1.96, -1.8, -1.4, -0.9, 0.9, 1.4, 1.8, 1.96, 2]     # mirrored, so all four sides share the top's points
    heights = [-skirt, -0.5, -0.2, 0]
    walking, band = list(range(1, 8)), list(range(2, 7))

    def top(x, y, d=0):
        return (x, y, -d)

    tile = Tile(FLOOR, DARK, GREEN, ORANGE)
    tile.plane(cuts, cuts, top, UP, DARK, skip=set(product(walking, walking)))
    tile.recess(cuts, cuts, walking, walking, top, UP, 0.012, 0.012, DARK, FLOOR)
    shrink = (half - tuck) / half
    for quarter in range(4):                               # the same skirt on all four sides
        c, s = round(math.cos(quarter * math.pi / 2)), round(math.sin(quarter * math.pi / 2))

        def side(u, h, d=0, c=c, s=s):
            return (u * c - (half - d) * s, u * s + (half - d) * c, h)

        facing = (-s, c, 0)
        tile.plane(cuts, heights, side, facing, GREEN, skip={(i, 1) for i in band})
        tile.recess(cuts, heights, band, [1], side, facing, 0.02, 0.03, DARK,
                    lambda i, j: ORANGE if i == 5 else DARK)                  # dark band with one off-centre lamp
        for a, b in zip(cuts, cuts[1:]):                                      # the skirt tucks in underneath
            tile.face([side(a, -skirt), side(b, -skirt), side(b * shrink, -depth, tuck), side(a * shrink, -depth, tuck)],
                      facing, DARK)
    under = [c * shrink for c in cuts]
    tile.plane(under, under, lambda x, y: (x, y, -depth), DOWN, DARK)
    return tile.mesh("SRC_platform_4m")


def build_light_pool_ring():
    """light_pool_ring_3m: 3 m luminous ring, 30 mm tall, origin at its centre on the surface. Decoration only."""
    outer = [(1.50, 0), (1.47, 0.03), (1.40, 0.03), (1.38, 0.014), (1.27, 0.014), (1.25, 0.03), (1.22, 0.03), (1.20, 0)]
    inner = [(0.90, 0), (0.89, 0.02), (0.81, 0.02), (0.80, 0)]
    tile = Tile(DARK, CYAN)
    tile.spin(outer, lambda i, k: CYAN if k == 3 else DARK)        # cyan channel between two dark rims
    tile.spin(inner, lambda i, k: CYAN if k == 1 else DARK)        # thin inner ring
    return tile.mesh("SRC_light_pool_ring_3m")


def build_strip_light():
    """strip_light_2m: wall lamp, origin centre of its rear mounting face (Y=0), lens pointing along +Y."""
    lens = [(0.07 + 0.08 * math.cos(t), 0.05 * math.sin(t)) for t in (math.radians(-90 + 22.5 * k) for k in range(9))]
    outline = [(0, -0.075), (0.07, -0.075)] + lens + [(0.07, 0.075), (0, 0.075)]
    xs = [-1, -0.94, 0.94, 1]
    tile = Tile(DARK, ORANGE)
    tile.sweep(xs, outline, lambda i, k: ORANGE if i == 1 and 2 <= k < 10 else DARK)
    for x in (-1, 1):
        tile.face([(x, y, z) for y, z in outline], (x, 0, 0), DARK)
    return tile.mesh("SRC_strip_light_2m")


def build_console():
    """console_2m: 2 m workbench with a CRT, origin bottom centre, front toward +Y. Screen and buttons sit off-centre."""
    corners = [(0.40, 0.00, 0), (0.40, 0.10, 0), (0.40, 0.62, 0.02), (0.50, 0.68, 0.03), (0.50, 0.74, 0.03),
               (0.10, 0.86, 0.03), (0.07, 1.20, 0.06), (-0.50, 1.20, 0.10), (-0.50, 0.00, 0)]
    leg_materials = [DARK, GREEN, GREEN, BRASS, DARK, GREEN, GREEN, GREEN, DARK]     # kick, front, nose, desk, screen wall...
    outline, owner = rounded(corners)

    def leg(corner):                         # the straight run that leaves a corner: (index of its first point, start, end)
        k = max(i for i, o in enumerate(owner) if o == corner)
        return k, outline[k], outline[k + 1]

    k, a, b = leg(5)                         # split the screen wall so the screen's corners are real points
    outline[k + 1:k + 1] = [a.lerp(b, 0.12), a.lerp(b, 0.88)]
    owner[k + 1:k + 1] = [5, 5]
    screen = k + 1
    xs = [-1, -0.8, 0.1, 1]
    tile = Tile(GREEN, DARK, BRASS, ORANGE, CRT)
    tile.sweep(xs, outline, lambda i, k: None if (i, k) == (1, screen) else leg_materials[owner[k]])
    for x in (-1, 1):
        tile.face([(x, y, z) for y, z in outline], (x, 0, 0), GREEN)

    a, b = outline[screen], outline[screen + 1]
    along = (b - a).normalized()
    out = Vector((along.y, -along.x))        # outward normal of a counter-clockwise outline

    def screen_wall(x, v, d=0):
        p = a + along * v - out * d
        return (x, p.x, p.y)

    tile.recess(xs, [0, (b - a).length], [1], [0], screen_wall, (0, out.x, out.y), 0.03, 0.03, GREEN, CRT)

    _, a, b = leg(4)                         # three big buttons on the sloping desk
    along = (b - a).normalized()
    normal, centre = Vector((0, along.y, -along.x)), a.lerp(b, 0.5)
    across = normal.cross(Vector((1, 0, 0)))
    for x, mat in ((0.40, ORANGE), (0.62, BRASS), (0.84, BRASS)):
        base = Vector((x, centre.x, centre.y))
        rings = [[base + normal * h + r * (Vector((1, 0, 0)) * math.cos(t) + across * math.sin(t))
                  for t in (math.tau * n / 16 for n in range(17))]
                 for r, h in ((0.075, 0), (0.075, 0.022), (0.058, 0.036))]
        tile.loft(rings, mat)
        tile.face(rings[0][:-1], -normal, mat)
        tile.face(rings[-1][:-1], normal, mat)
    return tile.mesh("SRC_console_2m")


def build_corner_pillar():
    """corner_pillar_3m: 0.25 m post that fills the gap behind a corner and caps a wall end.

    Origin is the point where the two wall fronts meet. The post sits behind both fronts
    (X 0..0.25, Y -0.25..0), flush, so it never narrows the corridor.
    """
    outline, _ = rounded([(0, -WALL_T, 0), (WALL_T, -WALL_T, 0.06), (WALL_T, 0, 0), (0, 0, 0)])
    loop = outline + outline[:1]
    sections = [[(x, y, z) for x, y in loop] for z in (0, KICK, BRASS_LINE, WALL_H)]
    tile = Tile(GREEN, DARK, BRASS)
    tile.loft(sections, lambda i, k: (DARK, BRASS, GREEN)[i])
    tile.face(sections[0][:-1], DOWN, DARK)
    tile.face(sections[-1][:-1], UP, GREEN)
    return tile.mesh("SRC_corner_pillar_3m")


# stable ID: (builder, where its source sits in the overview row)
MODULES = {
    "floor_2m": (build_floor, (-6, 0, 0.25)),
    "floor_2m_closed": (lambda: build_floor(closed=True), (-3.4, 0, 0.25)),
    "platform_4m": (build_platform, (0.2, 0, 1.0)),
    "light_pool_ring_3m": (build_light_pool_ring, (4.4, 0, 0)),
    "console_2m": (build_console, (7.6, 0, 0)),
    "wall_2m": (build_wall, (-6, -4, 0)),
    "corner_pillar_3m": (build_corner_pillar, (-4.4, -4, 0)),
    "doorway_4m": (build_doorway, (-1.2, -4, 0)),
    "ceiling_rib_4m": (build_ceiling_rib, (3.6, -4, 0)),
    "strip_light_2m": (build_strip_light, (7.6, -4, 0.075)),
}
# Collision boxes shown in COLLISION_GUIDES, as (centre, half size) in Blender axes.
# Missing ID = one box around the whole mesh. Empty list = no collision.
COLLIDERS = {
    "doorway_4m": [((-1.5, 0, 1.5), (0.5, 0.2, 1.5)), ((1.5, 0, 1.5), (0.5, 0.2, 1.5)), ((0, 0, 2.8), (1, 0.2, 0.2))],
    "light_pool_ring_3m": [],
    "strip_light_2m": [],
}
