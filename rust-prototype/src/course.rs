//! The static course: where the platforms, walls and targets are.
//!
//! Collision uses plain boxes defined here, never the art meshes, so the game
//! stays playable even if a GLB fails to load.

use bevy::prelude::*;

/// An axis-aligned solid box, in world metres.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Solid {
    pub min: Vec3,
    pub max: Vec3,
}

impl Solid {
    pub fn centered(center: Vec3, half: Vec3) -> Self {
        Self {
            min: center - half,
            max: center + half,
        }
    }
}

/// Half-size of `platform_4m` in X and Z (the module is 4 x 1 x 4 m).
pub const PLATFORM_HALF: f32 = 2.0;
/// The side walls' room-facing surfaces sit at X = -3 and X = +3.
///
/// The asset contract describes a 4 m corridor, but the shared layout staggers
/// the 4 m platforms by +/-0.5 m in X, so they span X = -2.5..2.5. A 6 m
/// interior keeps every platform clear of the walls. Module sizes are
/// unchanged; only the instance layout is wider.
pub const WALL_INNER_X: f32 = 3.0;
/// Room-facing surface of the wall behind the start.
pub const BACK_WALL_Z: f32 = 5.0;
/// Room-facing surface of the wall past the last platform.
pub const FAR_WALL_Z: f32 = -17.0;
/// Falling below this height resets the player to their checkpoint.
pub const KILL_Y: f32 = -6.0;

/// Platform TOP-centre positions, P1..P4, from ASSET-CONTRACT.md.
pub fn platforms() -> [Vec3; 4] {
    [
        Vec3::new(0.0, 0.0, 0.0),
        Vec3::new(0.5, 0.5, -5.0),
        Vec3::new(-0.5, 1.0, -10.0),
        Vec3::new(0.0, 1.0, -15.0),
    ]
}

/// The bench where the gauntlet waits: a `console_2m` on P1's left side,
/// turned to face the middle of the platform.
pub fn bench() -> Solid {
    Solid::centered(Vec3::new(-1.4, 0.6, 0.0), Vec3::new(0.5, 0.6, 1.0))
}

/// Where the gauntlet pickup floats, just above the bench.
pub fn gauntlet_pickup() -> Vec3 {
    Vec3::new(-1.4, 1.45, 0.0)
}

/// Walking up to the bench picks the gauntlet up.
pub fn can_pick_up(feet: Vec3) -> bool {
    let pickup = gauntlet_pickup();
    let flat = Vec2::new(feet.x - pickup.x, feet.z - pickup.z);
    flat.length() <= 1.2 && feet.y > -0.1 && feet.y < 1.0
}

/// Three practice targets. The first hovers in the gap between P2 and P3,
/// so P2's top edge hides it from P1: you have to walk up and look down.
pub fn practice_targets() -> [Vec3; 3] {
    [
        Vec3::new(0.0, -0.4, -7.5),
        Vec3::new(-2.3, 2.4, -9.0),
        Vec3::new(0.0, 2.6, -16.4),
    ]
}

/// Every box the player, camera and laser collide with.
pub fn course_solids() -> Vec<Solid> {
    let mut boxes: Vec<Solid> = platforms()
        .into_iter()
        .map(|top| platform_solid(top))
        .collect();

    boxes.push(bench());

    // Walls are tall so nobody climbs or shoots over them. They do not reach
    // below the kill height, so there is still no floor under the gaps.
    let wall_half_height = 7.0;
    let length = BACK_WALL_Z - FAR_WALL_Z;
    let middle_z = (BACK_WALL_Z + FAR_WALL_Z) / 2.0;
    for side in [-1.0, 1.0] {
        let center = Vec3::new(side * (WALL_INNER_X + 0.125), 1.0, middle_z);
        boxes.push(Solid::centered(
            center,
            Vec3::new(0.125, wall_half_height, length / 2.0 + 0.25),
        ));
    }
    for (z, outward) in [(BACK_WALL_Z, 1.0), (FAR_WALL_Z, -1.0)] {
        let center = Vec3::new(0.0, 1.0, z + outward * 0.125);
        boxes.push(Solid::centered(
            center,
            Vec3::new(WALL_INNER_X, wall_half_height, 0.125),
        ));
    }
    boxes
}

/// The collision box of one `platform_4m` whose top centre is `top`.
pub fn platform_solid(top: Vec3) -> Solid {
    Solid::centered(
        top - Vec3::Y * 0.5,
        Vec3::new(PLATFORM_HALF, 0.5, PLATFORM_HALF),
    )
}

/// True only while moving down through a surface at height `top`.
pub fn crossed_top(previous: f32, next: f32, top: f32) -> bool {
    next <= previous && previous >= top && next <= top
}

/// Which platform (0 = P1) the player is standing on, if any.
///
/// The player's centre must be over the top, not just the edge of their
/// footprint, so hanging off a lip never becomes a checkpoint.
pub fn platform_under(feet: Vec3, grounded: bool) -> Option<usize> {
    if !grounded {
        return None;
    }
    platforms().iter().position(|top| {
        (feet.y - top.y).abs() < 0.001
            && (feet.x - top.x).abs() <= PLATFORM_HALF
            && (feet.z - top.z).abs() <= PLATFORM_HALF
    })
}

/// The bounds a module should have, from ASSET-CONTRACT.md and manifest.json,
/// in the module's own space. Used to check the actual imported meshes.
pub fn contract_bounds(module: &str) -> Option<(Vec3, Vec3)> {
    let (min, max) = match module {
        "platform_4m" => ([-2.0, -1.0, -2.0], [2.0, 0.0, 2.0]),
        "wall_2m" => ([-1.0, 0.0, 0.0], [1.0, 3.0, 0.25]),
        "light_pool_ring_3m" => ([-1.5, 0.0, -1.5], [1.5, 0.03, 1.5]),
        "floor_2m" | "floor_2m_closed" => ([-1.0, -0.25, -1.0], [1.0, 0.0, 1.0]),
        "strip_light_2m" => ([-1.0, -0.075, -0.15], [1.0, 0.075, 0.0]),
        "console_2m" => ([-1.0, 0.0, -0.5], [1.0, 1.2, 0.5]),
        _ => return None,
    };
    Some((Vec3::from_array(min), Vec3::from_array(max)))
}

/// Whether measured mesh bounds match the contract within `tolerance` metres.
/// A mismatch is reported, never rescaled away.
pub fn bounds_match(measured: (Vec3, Vec3), expected: (Vec3, Vec3), tolerance: f32) -> bool {
    measured.0.abs_diff_eq(expected.0, tolerance) && measured.1.abs_diff_eq(expected.1, tolerance)
}
