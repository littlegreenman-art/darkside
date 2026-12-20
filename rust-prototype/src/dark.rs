//! The light surge: a repeating cycle that hurts anyone outside a cyan pool.
//!
//! Both the damage and the on-screen lighting read from `Darkness`, so what
//! you see and what hurts you can never disagree.

use bevy::prelude::*;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Phase {
    Calm,
    Blot,
    Tell,
    Surge,
    Recovery,
}

/// How long each phase lasts, in seconds, in cycle order.
pub const PHASES: [(Phase, f32); 5] = [
    (Phase::Calm, 8.0),
    (Phase::Blot, 0.5),
    (Phase::Tell, 1.5),
    (Phase::Surge, 4.0),
    (Phase::Recovery, 1.5),
];
pub const CYCLE: f32 = 15.5;

/// Horizontal radius of the safe cylinder over each platform.
pub const POOL_RADIUS: f32 = 1.45;
/// Damage per second in the dark, and after two seconds of exposure.
pub const DAMAGE: f32 = 12.0;
pub const DAMAGE_RAMPED: f32 = 20.0;
pub const RAMP_AFTER: f32 = 2.0;

/// Safety is a cylinder from the platform surface -0.1 m to +2 m, so it can
/// never protect someone falling past underneath.
pub fn inside_pool(dx: f32, dz: f32, feet_y: f32, top: f32, radius: f32) -> bool {
    dx * dx + dz * dz <= radius * radius && feet_y >= top - 0.1 && feet_y <= top + 2.0
}

/// Is `feet` inside any platform's pool? Every pool survives every surge in
/// this teaching course, so the checkpoint and the next landing stay safe.
pub fn safe_at(feet: Vec3, tops: &[Vec3]) -> bool {
    tops.iter()
        .any(|top| inside_pool(feet.x - top.x, feet.z - top.z, feet.y, top.y, POOL_RADIUS))
}

#[derive(Default, Debug, Clone)]
pub struct Darkness {
    /// Seconds into the current cycle.
    pub elapsed: f32,
    /// Continuous seconds spent unsafe during this surge.
    pub exposure: f32,
    /// Whole cycles finished since the run started.
    pub cycles: u32,
}

impl Darkness {
    pub fn phase(&self) -> Phase {
        self.phase_and_end().0
    }

    /// Current phase and the cycle time at which it ends.
    fn phase_and_end(&self) -> (Phase, f32) {
        let mut end = 0.0;
        for (phase, length) in PHASES {
            end += length;
            if self.elapsed < end {
                return (phase, end);
            }
        }
        (Phase::Recovery, CYCLE)
    }

    /// Seconds until the current phase ends.
    pub fn phase_remaining(&self) -> f32 {
        self.phase_and_end().1 - self.elapsed
    }

    /// Advance by `dt` and return the damage dealt. Steps are split at phase
    /// and ramp boundaries, so 30, 60 or 120 Hz all deal the same damage.
    pub fn advance(&mut self, dt: f32, safe: bool, paused: bool) -> f32 {
        if paused {
            return 0.0;
        }
        let mut remaining = dt;
        let mut damage = 0.0;
        while remaining > 0.000001 {
            let (phase, end) = self.phase_and_end();
            let step = remaining.min(end - self.elapsed);
            if phase == Phase::Surge && !safe {
                let low = step.min((RAMP_AFTER - self.exposure).max(0.0));
                damage += low * DAMAGE + (step - low) * DAMAGE_RAMPED;
                self.exposure += step;
            } else {
                self.exposure = 0.0;
            }
            self.elapsed += step;
            remaining -= step;
            if self.elapsed >= CYCLE {
                self.elapsed = 0.0;
                self.cycles += 1;
            }
        }
        damage
    }

    /// Room brightness, 1 = normal, near 0 = surge. Drives the lights.
    pub fn light_level(&self) -> f32 {
        match self.phase() {
            Phase::Calm => 1.0,
            // The stars blot out: a quick dip.
            Phase::Blot => 0.45,
            // Warning: stutters down toward dark over 1.5 s.
            Phase::Tell => {
                let progress = 1.0 - self.phase_remaining() / 1.5;
                let flicker = if (self.elapsed * 8.0) as i32 % 2 == 0 { 0.1 } else { 0.0 };
                0.6 - 0.3 * progress + flicker
            }
            Phase::Surge => 0.06,
            Phase::Recovery => 0.06 + 0.94 * (1.0 - self.phase_remaining() / 1.5),
        }
    }

    /// Pool brightness, 1 = normal. Pools pre-brighten during the warning so
    /// the safe places are obvious before the dark arrives.
    pub fn pool_glow(&self) -> f32 {
        match self.phase() {
            Phase::Calm | Phase::Recovery => 1.0,
            Phase::Blot => 1.4,
            Phase::Tell | Phase::Surge => 2.5,
        }
    }
}
