//! One play-through: the player, the surge, the gauntlet and the targets,
//! tied together. `main.rs` owns one `Run` and replaces it on restart.

use crate::combat::{Shot, Trigger, shoot};
use crate::course::{Solid, can_pick_up, course_solids, platforms, practice_targets};
use crate::dark::{Darkness, safe_at};
use crate::player::{Input, Player};
use bevy::prelude::*;

#[derive(Debug, Clone)]
pub struct Run {
    pub player: Player,
    pub darkness: Darkness,
    pub trigger: Trigger,
    pub targets_hit: [bool; 3],
    pub solids: Vec<Solid>,
}

/// Things that happened during one tick, for the HUD and effects.
#[derive(Default, Debug, Clone, Copy, PartialEq)]
pub struct TickEvents {
    pub reset: bool,
    pub picked_up: bool,
}

impl Default for Run {
    fn default() -> Self {
        Self {
            player: Player::default(),
            darkness: Darkness::default(),
            trigger: Trigger::default(),
            targets_hit: [false; 3],
            solids: course_solids(),
        }
    }
}

impl Run {
    /// The first cycle's warning is a harmless rehearsal.
    pub fn surge_is_harmless(&self) -> bool {
        self.darkness.cycles == 0
    }

    pub fn safe(&self) -> bool {
        safe_at(self.player.feet, &platforms())
    }

    /// Standing on P4 finishes the course.
    pub fn complete(&self) -> bool {
        self.player.grounded && self.player.checkpoint == platforms()[3]
    }

    /// Advance the whole game by one fixed step. Never called while paused.
    pub fn tick(&mut self, input: Input, dt: f32) -> TickEvents {
        let mut events = TickEvents::default();
        self.trigger.tick(dt);

        if !self.player.gauntlet && can_pick_up(self.player.feet) {
            self.player.gauntlet = true;
            events.picked_up = true;
        }

        events.reset = self.player.step(input, &self.solids, dt);
        if !events.reset {
            let protected = self.surge_is_harmless() || self.safe();
            self.player.health -= self.darkness.advance(dt, protected, false);
            if self.player.health <= 0.0 {
                self.player.reset_to_checkpoint();
                events.reset = true;
            }
        }
        if events.reset {
            // Reset to safe, calm light. Keep the cycle count so the
            // harmless rehearsal does not repeat.
            self.darkness = Darkness {
                cycles: self.darkness.cycles,
                ..default()
            };
        }
        events
    }

    /// Try to fire from the gauntlet toward `aim_point`. Returns the shot if
    /// the trigger allowed one.
    pub fn fire(&mut self, gauntlet: Vec3, aim_point: Vec3) -> Option<Shot> {
        if !self.trigger.try_fire(self.player.gauntlet) {
            return None;
        }
        let shot = shoot(gauntlet, aim_point, &practice_targets(), &self.solids);
        if let Some(index) = shot.target {
            self.targets_hit[index] = true;
        }
        Some(shot)
    }
}
