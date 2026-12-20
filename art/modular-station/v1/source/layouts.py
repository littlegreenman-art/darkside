"""layouts.py - where kit pieces go in the two review assemblies.

GAME coordinates: X right, Y up, forward is -Z, metres. A placement is
(module ID, position, turn about Y in degrees). The same lists drive the Blender
review scenes and the checker, so what gets tested is what gets rendered.

Turn guide: a wall at turn 0 faces -Z with its body toward +Z. Turn 90 faces -X,
turn -90 faces +X, turn 180 faces +Z. A corner pillar at turn 0 sits toward +X and +Z
of its corner point; a strip light takes the same line and turn as the wall it is on.
"""
from itertools import product

# ---------- test bay: 4 x 4 m floor, walls on two sides ----------
# Only the tile in the walled corner keeps open sides; the three with a free edge are closed.
BAY = ([("floor_2m", (1, 0, 1), 0)]
       + [("floor_2m_closed", (x, 0, z), 0) for x, z in ((-1, 1), (1, -1), (-1, -1))]
       + [("wall_2m", (x, 0, 2), 0) for x in (-1, 1)]
       + [("wall_2m", (2, 0, z), 90) for z in (-1, 1)]
       + [("corner_pillar_3m", (2, 0, 2), 0),        # fills the gap behind the inside corner
          ("corner_pillar_3m", (-2, 0, 2), -90),     # caps the free end of the back wall
          ("corner_pillar_3m", (2, 0, -2), 90),      # caps the free end of the side wall
          ("console_2m", (-0.6, 0, 1.5), 0),
          ("strip_light_2m", (1, 2.77, 2), 0)])
# Camera spots a player could reach: inside the bay and outside its two free sides.
BAY_EYES = [(0, 1.5, 0), (-1, 2.4, -1), (1.2, 0.6, -1.2), (-4.2, 3.3, -6.4), (-6, 1.6, 0.5), (0.5, 1.2, -6), (-5, 0.4, -5)]

# ---------- light-pool course (contract layout P1..P4, plus an exit landing) ----------
PLATFORMS = [(0.0, 0.0, 0.0), (0.5, 0.5, -5.0), (-0.5, 1.0, -10.0), (0.0, 1.0, -15.0)]
EXIT_LANDING = (0.0, 1.0, -20.0)
HALL_X, START_Z, EXIT_Z = 4, 4, -22          # wall front lines: an 8 m wide hall, 26 m long
SIDE_ROWS, EXIT_ROWS = (-3, 0, 3), (-5, -2, 1, 4)   # wall tiles stack; the exit sits 1 m higher


def end_wall(z, turn, rows, door_y):
    """A wall across the hall with a doorway in the middle. The doorway sits on the wall's
    mid-thickness (0.125 m behind the front line) so it covers the wall ends on both sides."""
    behind = 0.125 if turn == 0 else -0.125
    pieces = [("doorway_4m", (0, door_y, z + behind), turn)]
    for y, x in product(rows, (-3, -1, 1, 3)):
        if y != door_y or abs(x) == 3:
            pieces.append(("wall_2m", (x, y, z), turn))
    return pieces


CORRIDOR = (
    [("platform_4m", p, 0) for p in PLATFORMS + [EXIT_LANDING]]
    + [("light_pool_ring_3m", (x, y + 0.02, z), 0) for x, y, z in PLATFORMS]
    + [("floor_2m_closed", (x, 0, 3), 0) for x in (-1, 1)]                       # start landing, exposed at both sides
    + [("wall_2m", (side * HALL_X, y, z), side * 90)
       for side, y, z in product((1, -1), SIDE_ROWS, range(START_Z - 1, EXIT_Z, -2))]
    + end_wall(START_Z, 0, SIDE_ROWS, 0)
    + end_wall(EXIT_Z, 180, EXIT_ROWS, 1)
    + [("corner_pillar_3m", (HALL_X, y, START_Z), 0) for y in SIDE_ROWS]
    + [("corner_pillar_3m", (-HALL_X, y, START_Z), -90) for y in SIDE_ROWS]
    + [("corner_pillar_3m", (HALL_X, y, EXIT_Z), 90) for y in EXIT_ROWS]
    + [("corner_pillar_3m", (-HALL_X, y, EXIT_Z), 180) for y in EXIT_ROWS]
    + [("ceiling_rib_4m", (x, 6, z), 0) for x, z in product((-2, 2), range(2, EXIT_Z, -4))]
    + [("strip_light_2m", (side * HALL_X, 2.77, z), side * 90) for side, z in product((1, -1), range(1, EXIT_Z, -4))]
)
# Camera spots: above each landing, chasing behind it, low in each gap, and out over the void.
CORRIDOR_EYES = (
    [(x + dx, y + dy, z + dz) for x, y, z in PLATFORMS + [EXIT_LANDING]
     for dx, dy, dz in ((0, 1.5, 0), (-1.2, 2.4, 1.5), (1.2, 2.4, -1.5))]
    + [((a[0] + b[0]) / 2, min(a[1], b[1]) - 1.5, (a[2] + b[2]) / 2)
       for a, b in zip(PLATFORMS, PLATFORMS[1:] + [EXIT_LANDING])]
    + [(0, 1.5, 3.2), (3.2, 0.5, -2.5), (-3.2, 0.5, -12.5), (3.0, -2.0, -17.5)]
)
# Warm glow panels behind the two doorways (review props, not kit pieces): (corner, opposite corner).
DOOR_GLOWS = [((-1.6, -0.2, 5.0), (1.6, 3.2, 5.0)), ((-1.6, 0.8, -23.0), (1.6, 4.2, -23.0))]
