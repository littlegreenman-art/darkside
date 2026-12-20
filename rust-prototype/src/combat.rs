//! The gauntlet laser: ray tests against boxes and round targets.
//! The camera boom also uses `ray_box` to stay out of walls.

use crate::course::Solid;
use bevy::prelude::*;

/// How far the laser reaches, in metres.
pub const RANGE: f32 = 60.0;
pub const TARGET_RADIUS: f32 = 0.35;
/// Minimum seconds between accepted shots.
pub const FIRE_INTERVAL: f32 = 0.25;

/// Distance along a unit-length ray to where it enters box `b`, if it does
/// within RANGE. A ray starting inside the box hits at distance 0.
pub fn ray_box(origin: Vec3, direction: Vec3, b: Solid) -> Option<f32> {
    let mut near: f32 = 0.0;
    let mut far: f32 = RANGE;
    for axis in 0..3 {
        if direction[axis].abs() < 0.000001 {
            if origin[axis] < b.min[axis] || origin[axis] > b.max[axis] {
                return None;
            }
            continue;
        }
        let a = (b.min[axis] - origin[axis]) / direction[axis];
        let c = (b.max[axis] - origin[axis]) / direction[axis];
        near = near.max(a.min(c));
        far = far.min(a.max(c));
        if near > far {
            return None;
        }
    }
    Some(near)
}

/// Distance along a unit-length ray to a sphere, if it is ahead of the origin.
pub fn ray_sphere(origin: Vec3, direction: Vec3, center: Vec3, radius: f32) -> Option<f32> {
    let offset = origin - center;
    let b = offset.dot(direction);
    let discriminant = b * b - offset.length_squared() + radius * radius;
    if discriminant < 0.0 {
        return None;
    }
    let t = -b - discriminant.sqrt();
    if t >= 0.0 { Some(t) } else { None }
}

/// Distance to the nearest box along the ray, or RANGE if none.
pub fn first_wall(origin: Vec3, direction: Vec3, solids: &[Solid]) -> f32 {
    solids
        .iter()
        .filter_map(|b| ray_box(origin, direction, *b))
        .fold(RANGE, f32::min)
}

/// The nearest target the ray reaches before any wall: (index, distance).
pub fn hit_target(
    origin: Vec3,
    direction: Vec3,
    targets: &[Vec3],
    solids: &[Solid],
) -> Option<(usize, f32)> {
    let wall = first_wall(origin, direction, solids);
    targets
        .iter()
        .enumerate()
        .filter_map(|(i, t)| {
            ray_sphere(origin, direction, *t, TARGET_RADIUS)
                .filter(|d| *d < wall)
                .map(|d| (i, d))
        })
        .min_by(|a, b| a.1.total_cmp(&b.1))
}

/// The gauntlet's trigger: locked until picked up, then one shot per
/// FIRE_INTERVAL however fast the button is clicked.
#[derive(Default, Debug, Clone)]
pub struct Trigger {
    cooldown: f32,
}

impl Trigger {
    pub fn tick(&mut self, dt: f32) {
        self.cooldown = (self.cooldown - dt).max(0.0);
    }

    /// True if a shot is allowed now; starts the cooldown if so.
    pub fn try_fire(&mut self, has_gauntlet: bool) -> bool {
        if !has_gauntlet || self.cooldown > 0.0 {
            return false;
        }
        self.cooldown = FIRE_INTERVAL;
        true
    }
}

/// Where one shot ends and which target, if any, it hit.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Shot {
    pub end: Vec3,
    pub target: Option<usize>,
}

/// Fire from `origin` (the right gauntlet) toward `aim_point` (what the
/// reticle is over). The beam stops at the first thing in the way, so a
/// wall between the gauntlet and the target still blocks the shot.
pub fn shoot(origin: Vec3, aim_point: Vec3, targets: &[Vec3], solids: &[Solid]) -> Shot {
    let Some(direction) = (aim_point - origin).try_normalize() else {
        return Shot {
            end: origin,
            target: None,
        };
    };
    if let Some((index, distance)) = hit_target(origin, direction, targets, solids) {
        return Shot {
            end: origin + direction * distance,
            target: Some(index),
        };
    }
    Shot {
        end: origin + direction * first_wall(origin, direction, solids),
        target: None,
    }
}
