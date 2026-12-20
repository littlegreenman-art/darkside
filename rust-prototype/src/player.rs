//! The player controller: walking, jumping, dashing, landing and falling.
//!
//! Everything here is plain maths on numbers so the tests can drive it
//! without opening a window. `main.rs` calls `Player::step` 60 times a second.

use crate::course::{KILL_Y, Solid, crossed_top, platform_under, platforms};
use bevy::prelude::*;

// Tuning from the October 6 brief. Change these to change the feel.
pub const SPEED: f32 = 5.0;
pub const JUMP_SPEED: f32 = 6.0;
pub const GRAVITY: f32 = 18.0;
pub const DASH_SPEED: f32 = 12.0;
pub const DASH_TIME: f32 = 0.2;
pub const DASH_CHARGES: u8 = 2;
pub const DASH_RECHARGE: f32 = 1.2;

// The player is a 1.6 m tall box, 0.6 m wide, measured from the feet.
pub const HEIGHT: f32 = 1.6;
pub const RADIUS: f32 = 0.3;

/// What the player asked for during one fixed step.
#[derive(Default, Clone, Copy, Debug)]
pub struct Input {
    /// Desired horizontal direction in world space. Length is capped at 1.
    pub movement: Vec3,
    /// Which way the camera faces; used for a dash with no movement keys.
    pub facing: Vec3,
    /// Pressed this step (not held).
    pub jump: bool,
    /// Pressed this step (not held).
    pub dash: bool,
}

#[derive(Debug, Clone)]
pub struct Player {
    pub feet: Vec3,
    pub velocity: Vec3,
    pub grounded: bool,
    pub gauntlet: bool,
    pub charges: u8,
    pub health: f32,
    pub checkpoint: Vec3,
    dash_left: f32,
    recharge: f32,
    dash_direction: Vec3,
}

impl Default for Player {
    fn default() -> Self {
        Self {
            feet: platforms()[0],
            velocity: Vec3::ZERO,
            grounded: true,
            gauntlet: false,
            charges: DASH_CHARGES,
            health: 100.0,
            checkpoint: platforms()[0],
            dash_left: 0.0,
            recharge: 0.0,
            dash_direction: Vec3::NEG_Z,
        }
    }
}

impl Player {
    /// Back to the last checkpoint with full health and no momentum.
    /// The gauntlet is kept: losing it on every fall would be unfair.
    pub fn reset_to_checkpoint(&mut self) {
        self.feet = self.checkpoint;
        self.velocity = Vec3::ZERO;
        self.health = 100.0;
        self.grounded = true;
        self.dash_left = 0.0;
        self.recharge = 0.0;
        self.charges = DASH_CHARGES;
    }

    pub fn is_dashing(&self) -> bool {
        self.dash_left > 0.0
    }

    /// 0..1 progress toward the next dash charge.
    pub fn recharge_progress(&self) -> f32 {
        if self.charges >= DASH_CHARGES {
            1.0
        } else {
            self.recharge / DASH_RECHARGE
        }
    }

    /// Advance one step of `dt` seconds. Returns true if the player was reset
    /// to their checkpoint (fell out or ran out of health).
    pub fn step(&mut self, input: Input, solids: &[Solid], dt: f32) -> bool {
        if dt <= 0.0 {
            return false;
        }
        if self.feet.y < KILL_Y || self.health <= 0.0 {
            self.reset_to_checkpoint();
            return true;
        }

        let direction = Vec3::new(input.movement.x, 0.0, input.movement.z).clamp_length_max(1.0);

        // Dash: locked until the gauntlet is picked up, whatever the charges say.
        if input.dash && self.gauntlet && self.charges > 0 && self.dash_left <= 0.0 {
            self.charges -= 1;
            self.dash_left = DASH_TIME;
            let facing = Vec3::new(input.facing.x, 0.0, input.facing.z);
            self.dash_direction = direction
                .try_normalize()
                .or_else(|| facing.try_normalize())
                .unwrap_or(Vec3::NEG_Z);
        }

        // Charges come back one at a time, DASH_RECHARGE seconds each.
        if self.charges < DASH_CHARGES {
            self.recharge += dt;
            while self.recharge >= DASH_RECHARGE && self.charges < DASH_CHARGES {
                self.recharge -= DASH_RECHARGE;
                self.charges += 1;
            }
        } else {
            self.recharge = 0.0;
        }

        // Part of this step may be dash and the rest ordinary walking.
        let dash_time = self.dash_left.min(dt);
        let travel =
            self.dash_direction * DASH_SPEED * dash_time + direction * SPEED * (dt - dash_time);
        self.dash_left = (self.dash_left - dt).max(0.0);

        if input.jump && self.grounded {
            self.velocity.y = JUMP_SPEED;
            self.grounded = false;
        }
        self.velocity.x = travel.x / dt;
        self.velocity.z = travel.z / dt;

        self.move_horizontally(travel, solids);
        self.move_vertically(solids, dt);

        if let Some(index) = platform_under(self.feet, self.grounded) {
            self.checkpoint = platforms()[index];
        }

        if self.feet.y < KILL_Y {
            self.reset_to_checkpoint();
            return true;
        }
        false
    }

    /// Move along X, then Z. Each axis is swept: the move stops at the first
    /// box face it would cross, so even a 12 m/s dash cannot skip a thin wall.
    fn move_horizontally(&mut self, travel: Vec3, solids: &[Solid]) {
        const EPS: f32 = 0.0001;
        for axis in [0, 2] {
            let other = if axis == 0 { 2 } else { 0 };
            let start = self.feet[axis];
            let mut end = start + travel[axis];
            for b in solids {
                let above_or_below =
                    self.feet.y + HEIGHT <= b.min.y + EPS || self.feet.y >= b.max.y - EPS;
                let beside = self.feet[other] + RADIUS <= b.min[other]
                    || self.feet[other] - RADIUS >= b.max[other];
                if above_or_below || beside {
                    continue;
                }
                let forward = end > start
                    && start + RADIUS <= b.min[axis] + EPS
                    && end + RADIUS > b.min[axis];
                if forward {
                    end = end.min(b.min[axis] - RADIUS);
                }
                let backward = end < start
                    && start - RADIUS >= b.max[axis] - EPS
                    && end - RADIUS < b.max[axis];
                if backward {
                    end = end.max(b.max[axis] + RADIUS);
                }
            }
            self.feet[axis] = end;
        }
    }

    /// Apply gravity, then land on a top or bump a head on an underside.
    /// Landing compares the previous and next feet height, so a player
    /// moving upward is never snapped onto a platform above them.
    fn move_vertically(&mut self, solids: &[Solid], dt: f32) {
        const EPS: f32 = 0.0001;
        self.velocity.y -= GRAVITY * dt;
        let before = self.feet.y;
        let mut next = before + self.velocity.y * dt;
        self.grounded = false;
        for b in solids {
            let beside = self.feet.x + RADIUS <= b.min.x
                || self.feet.x - RADIUS >= b.max.x
                || self.feet.z + RADIUS <= b.min.z
                || self.feet.z - RADIUS >= b.max.z;
            if beside {
                continue;
            }
            if crossed_top(before, next, b.max.y) {
                next = b.max.y;
                self.velocity.y = 0.0;
                self.grounded = true;
            } else if next > before
                && before + HEIGHT <= b.min.y + EPS
                && next + HEIGHT >= b.min.y
            {
                next = b.min.y - HEIGHT;
                self.velocity.y = 0.0;
            }
        }
        self.feet.y = next;
    }
}
