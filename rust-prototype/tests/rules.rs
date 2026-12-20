//! Rules tests. These drive the real controller and surge code at the real
//! fixed step, without a window. Run with `cargo test --offline --locked`.

use bevy::prelude::*;
use darkside_prototype::{combat::*, course::*, dark::*, player::*, run::*};

const DT: f32 = 1.0 / 60.0;

fn step_n(p: &mut Player, input: Input, solids: &[Solid], n: usize) {
    for _ in 0..n {
        p.step(input, solids, DT);
    }
}

/// A huge flat floor at Y = 0, so long tests never fall out and reset.
fn floor() -> [Solid; 1] {
    [Solid {
        min: Vec3::new(-100.0, -1.0, -100.0),
        max: Vec3::new(100.0, 0.0, 100.0),
    }]
}

fn player_at(feet: Vec3, gauntlet: bool) -> Player {
    let mut p = Player::default();
    p.feet = feet;
    p.gauntlet = gauntlet;
    p
}

fn airborne_at(feet: Vec3) -> Player {
    let mut p = player_at(feet, false);
    p.grounded = false;
    p
}

// ---------------------------------------------------------------- landing

#[test]
fn raised_top_only_catches_descent() {
    assert!(crossed_top(1.2, 0.7, 0.75));
    assert!(!crossed_top(0.6, 0.9, 0.75));
    assert!(!crossed_top(0.2, -0.1, 0.75));
}

#[test]
fn lands_on_actual_raised_platform_and_it_becomes_the_checkpoint() {
    let mut p = airborne_at(Vec3::new(0.5, 2.0, -5.0));
    step_n(&mut p, Input::default(), &course_solids(), 40);
    assert!((p.feet.y - 0.5).abs() < 0.001, "feet at {}", p.feet.y);
    assert!(p.grounded);
    assert_eq!(p.velocity.y, 0.0);
    assert_eq!(p.checkpoint, platforms()[1]);
}

#[test]
fn fast_fall_lands_on_top_instead_of_passing_through() {
    // 30 m/s downward covers 0.5 m per step: more than half the platform.
    let mut p = airborne_at(Vec3::new(0.5, 0.9, -5.0));
    p.velocity.y = -30.0;
    p.step(Input::default(), &course_solids(), DT);
    assert_eq!(p.feet.y, 0.5);
    assert!(p.grounded);
}

#[test]
fn underside_blocks_jump_without_teleporting_on_top() {
    // Start fully below P2 (bottom face at Y = -0.5): head at -1.4.
    let solids = course_solids();
    let underside = platforms()[1].y - 1.0;
    let mut p = airborne_at(Vec3::new(0.5, -3.0, -5.0));
    p.velocity.y = 8.0; // would rise 1.8 m without a ceiling
    let mut highest = p.feet.y;
    let mut bumped = false;
    for _ in 0..30 {
        p.step(Input::default(), &solids, DT);
        highest = highest.max(p.feet.y);
        assert!(!p.grounded, "never stands on anything while under P2");
        if p.feet.y + HEIGHT >= underside - 0.0001 {
            bumped = true;
            assert!(p.velocity.y <= 0.0, "upward speed is cancelled at the ceiling");
        }
    }
    assert!(bumped, "the head reached the underside");
    assert!(highest + HEIGHT <= underside + 0.0001, "head at {}", highest + HEIGHT);
    assert!(p.feet.y < -2.1, "now falling away, not on top");
    assert_ne!(p.checkpoint, platforms()[1]);
}

#[test]
fn underside_clamps_even_with_a_long_step() {
    let mut p = airborne_at(Vec3::new(0.5, -2.3, -5.0));
    p.velocity.y = 8.0;
    p.step(Input::default(), &course_solids(), 0.1);
    assert!((p.feet.y - (-0.5 - HEIGHT)).abs() < 0.0001, "feet at {}", p.feet.y);
    assert_eq!(p.velocity.y, 0.0);
}

#[test]
fn rising_into_a_ledge_side_is_blocked_not_snapped_up() {
    // In the gap in front of P2 (whose near face is Z = -3), rising and
    // pushing forward while the feet are still below its 0.5 m top.
    let mut p = airborne_at(Vec3::new(0.5, 0.3, -2.6));
    p.velocity.y = 3.0;
    let forward = Input {
        movement: Vec3::NEG_Z,
        ..default()
    };
    step_n(&mut p, forward, &course_solids(), 3);
    assert!(!p.grounded);
    assert!(p.feet.y < 0.5);
    assert!((p.feet.z - (-3.0 + RADIUS)).abs() < 0.0001, "z = {}", p.feet.z);
}

// ---------------------------------------------------------------- walls

#[test]
fn dash_cannot_tunnel_through_quarter_metre_wall_either_way() {
    let wall = Solid {
        min: Vec3::new(1.0, -2.0, -3.0),
        max: Vec3::new(1.25, 3.0, 3.0),
    };
    // Standing on a floor so the player cannot drop below the wall's bottom.
    let solids = [floor()[0], wall];
    for (start_x, direction, stop_x) in [(0.0, 1.0, 1.0 - RADIUS), (2.2, -1.0, 1.25 + RADIUS)] {
        let mut p = player_at(Vec3::new(start_x, 0.0, 0.0), true);
        let push = Input {
            movement: Vec3::X * direction,
            dash: true,
            ..default()
        };
        // One huge step, then normal steps holding into the wall.
        p.step(push, &solids, 0.2);
        assert!((p.feet.x - stop_x).abs() < 0.001, "x = {}", p.feet.x);
        step_n(&mut p, Input { dash: false, ..push }, &solids, 30);
        assert!((p.feet.x - stop_x).abs() < 0.001, "x = {}", p.feet.x);
    }
}

#[test]
fn dash_along_z_stops_at_far_wall() {
    let solids = course_solids();
    let mut p = player_at(Vec3::new(0.0, 1.0, -15.0), true);
    let input = Input {
        movement: Vec3::NEG_Z,
        dash: true,
        ..default()
    };
    for _ in 0..60 {
        p.step(input, &solids, DT);
    }
    assert!((p.feet.z - (FAR_WALL_Z + RADIUS)).abs() < 0.001, "z = {}", p.feet.z);
}

#[test]
fn gap_is_not_an_invisible_floor() {
    let solids = course_solids();
    let mut p = player_at(Vec3::new(0.0, 0.0, -2.5), false); // between P1 and P2
    let mut reset = false;
    for _ in 0..120 {
        reset |= p.step(Input::default(), &solids, DT);
        if reset {
            break;
        }
        assert!(!p.grounded);
    }
    assert!(reset, "fell to the kill height and was reset");
    assert_eq!(p.feet, platforms()[0]);
}

// ---------------------------------------------------------------- movement

#[test]
fn diagonal_speed_is_normalized() {
    let mut p = Player::default();
    p.step(
        Input {
            movement: Vec3::new(1.0, 0.0, 1.0),
            ..default()
        },
        &[],
        0.1,
    );
    assert!((Vec2::new(p.feet.x, p.feet.z).length() - 0.5).abs() < 0.001);
}

#[test]
fn no_double_jump_while_airborne() {
    let mut p = Player::default();
    p.step(
        Input {
            jump: true,
            ..default()
        },
        &course_solids(),
        DT,
    );
    let mut highest: f32 = 0.0;
    for _ in 0..60 {
        p.step(
            Input {
                jump: true,
                ..default()
            },
            &course_solids(),
            DT,
        );
        highest = highest.max(p.feet.y);
        if p.grounded {
            break;
        }
    }
    // One jump peaks at v^2 / 2g = 1 m. A second jump would go higher.
    assert!(highest < 1.05, "peak {highest}");
    assert!(highest > 0.9, "peak {highest}");
}

// ---------------------------------------------------------------- dash charges

#[test]
fn dash_is_locked_before_gauntlet_even_after_waiting() {
    let mut p = Player::default();
    let dash_right = Input {
        movement: Vec3::X,
        dash: true,
        ..default()
    };
    for _ in 0..300 {
        assert!(!p.step(dash_right, &floor(), DT));
        assert!(!p.is_dashing());
        assert_eq!(p.charges, DASH_CHARGES);
    }
    assert!((p.feet.x - 5.0 * 300.0 * DT).abs() < 0.01, "walked, never dashed");
}

#[test]
fn charges_recharge_one_at_a_time() {
    let mut p = player_at(Vec3::ZERO, true);
    let dash = Input {
        dash: true,
        ..default()
    };
    let mut time = 0.0;
    let charges_at = |p: &mut Player, until: f32, input: Input, time: &mut f32| {
        while *time + DT / 2.0 < until {
            assert!(!p.step(input, &floor(), DT), "no reset refills charges");
            *time += DT;
        }
        p.charges
    };
    p.step(dash, &floor(), DT);
    time += DT;
    assert_eq!(p.charges, 1);
    // A dash cannot start while one is active.
    assert_eq!(charges_at(&mut p, 0.1, dash, &mut time), 1);
    // Second dash once the first has finished.
    assert_eq!(charges_at(&mut p, 0.3, dash, &mut time), 0);
    let idle = Input::default();
    assert_eq!(charges_at(&mut p, 1.15, idle, &mut time), 0);
    assert_eq!(charges_at(&mut p, 1.25, idle, &mut time), 1);
    assert_eq!(charges_at(&mut p, 2.35, idle, &mut time), 1, "not both at once");
    assert_eq!(charges_at(&mut p, 2.45, idle, &mut time), 2);
}

// ---------------------------------------------------------------- checkpoints

#[test]
fn checkpoint_only_moves_on_landing_with_centre_over_platform() {
    let solids = course_solids();
    // Hanging on P2's back lip: footprint overlaps, centre does not.
    let mut p = airborne_at(Vec3::new(0.5, 1.0, -2.8));
    step_n(&mut p, Input::default(), &solids, 30);
    assert!(p.grounded, "supported by the lip");
    assert_eq!(p.checkpoint, platforms()[0], "edge hang is not a checkpoint");
    // Mid-air over P3 is not a checkpoint either.
    let mut p = airborne_at(Vec3::new(-0.5, 3.0, -10.0));
    p.step(Input::default(), &solids, DT);
    assert_eq!(p.checkpoint, platforms()[0]);
}

#[test]
fn three_real_falls_reset_cleanly_to_latest_checkpoint() {
    let solids = course_solids();
    let mut p = airborne_at(Vec3::new(0.5, 1.5, -5.0));
    p.gauntlet = true;
    step_n(&mut p, Input::default(), &solids, 30);
    assert_eq!(p.checkpoint, platforms()[1]);
    for fall in 0..3 {
        // Walk off P2's left side and dash just before the reset, so a
        // dash is still active when the player falls out.
        let mut reset = false;
        for frame in 0..400 {
            let input = Input {
                movement: Vec3::NEG_X,
                dash: frame == 72,
                ..default()
            };
            p.health = 40.0;
            if p.step(input, &solids, DT) {
                reset = true;
                break;
            }
        }
        assert!(reset, "fall {fall} reached the kill height");
        assert_eq!(p.feet, platforms()[1]);
        assert_eq!(p.velocity, Vec3::ZERO);
        assert_eq!(p.health, 100.0);
        assert_eq!(p.charges, DASH_CHARGES);
        assert!(!p.is_dashing(), "no dash carried over");
        assert!(p.gauntlet, "gauntlet kept");
        // Standing still afterwards stays put: no stale momentum.
        step_n(&mut p, Input::default(), &solids, 10);
        assert_eq!(p.feet, platforms()[1]);
    }
}

#[test]
fn scripted_player_can_cross_all_four_platforms() {
    // A simple bot: walk at the next platform, jump near the edge.
    let mut run = Run::default();
    let tops = platforms();
    for (index, target) in tops.iter().enumerate().skip(1) {
        let mut arrived = false;
        for _ in 0..600 {
            let feet = run.player.feet;
            let to_target = Vec3::new(target.x - feet.x, 0.0, target.z - feet.z);
            let input = Input {
                movement: to_target.normalize_or_zero(),
                jump: run.player.grounded && to_target.length() < 3.4,
                ..default()
            };
            let events = run.tick(input, DT);
            assert!(!events.reset, "fell trying to reach P{}", index + 1);
            if run.player.checkpoint == *target {
                arrived = true;
                break;
            }
        }
        assert!(arrived, "reached P{}", index + 1);
    }
    assert!(run.complete());
}

// ---------------------------------------------------------------- light pools

#[test]
fn light_does_not_protect_below_platform() {
    assert!(inside_pool(0.0, 0.0, 0.75, 0.75, 1.45));
    assert!(!inside_pool(0.0, 0.0, -1.0, 0.75, 1.45));
    assert!(!inside_pool(1.46, 0.0, 0.75, 0.75, 1.45));
}

#[test]
fn safety_follows_each_platform_height() {
    let tops = platforms();
    assert!(safe_at(tops[1], &tops));
    assert!(safe_at(tops[2] + Vec3::Y * 1.5, &tops), "mid-jump above P3");
    assert!(!safe_at(tops[2] - Vec3::Y * 1.0, &tops), "below P3");
    assert!(!safe_at(tops[3] - Vec3::Y * 0.2, &tops), "in P4's body");
    assert!(!safe_at(Vec3::new(1.8, 0.0, 1.8), &tops), "P1 corner is outside the pool");
    // The pool and the collision box use the same top.
    for top in tops {
        assert_eq!(platform_solid(top).max.y, top.y);
    }
}

#[test]
fn phases_follow_the_brief() {
    let at = |t: f32| {
        Darkness {
            elapsed: t,
            ..default()
        }
        .phase()
    };
    assert_eq!(at(0.0), Phase::Calm);
    assert_eq!(at(7.99), Phase::Calm);
    assert_eq!(at(8.0), Phase::Blot);
    assert_eq!(at(8.5), Phase::Tell);
    assert_eq!(at(10.0), Phase::Surge);
    assert_eq!(at(13.99), Phase::Surge);
    assert_eq!(at(14.0), Phase::Recovery);
    let mut d = Darkness {
        elapsed: 15.0,
        ..default()
    };
    d.advance(1.0, true, false);
    assert_eq!(d.phase(), Phase::Calm);
    assert_eq!(d.cycles, 1);
    // Pools are brighter than normal before and during the surge.
    let tell = Darkness {
        elapsed: 9.0,
        ..default()
    };
    assert!(tell.pool_glow() > 1.0);
    assert!(tell.light_level() < 1.0);
}

#[test]
fn surge_damage_is_independent_of_sample_rate() {
    for hz in [30, 60, 120] {
        let mut d = Darkness {
            elapsed: 10.0,
            ..default()
        };
        let damage: f32 = (0..3 * hz).map(|_| d.advance(1.0 / hz as f32, false, false)).sum();
        assert!((damage - 44.0).abs() < 0.02, "{hz} Hz: {damage}");
        let mut d = Darkness {
            elapsed: 10.0,
            ..default()
        };
        let one_second: f32 = (0..hz).map(|_| d.advance(1.0 / hz as f32, false, false)).sum();
        assert!((one_second - 12.0).abs() < 0.01, "{hz} Hz: {one_second}");
    }
}

#[test]
fn stepping_into_safety_resets_the_ramp() {
    let mut d = Darkness {
        elapsed: 10.0,
        ..default()
    };
    let mut damage = 0.0;
    for _ in 0..90 {
        damage += d.advance(DT, false, false);
    }
    damage += d.advance(DT, true, false);
    for _ in 0..90 {
        damage += d.advance(DT, false, false);
    }
    // 1.5 s + 1.5 s at the low rate; never long enough to ramp.
    assert!((damage - 36.0).abs() < 0.02, "{damage}");
}

#[test]
fn safety_pause_and_calm_prevent_damage() {
    let mut d = Darkness {
        elapsed: 10.0,
        exposure: 1.0,
        ..default()
    };
    assert_eq!(d.advance(5.0, false, true), 0.0);
    assert_eq!(d.elapsed, 10.0);
    assert_eq!(d.exposure, 1.0, "pause freezes exposure too");
    assert_eq!(d.advance(1.0, true, false), 0.0);
    assert_eq!(d.exposure, 0.0);
    let mut calm = Darkness::default();
    assert_eq!(calm.advance(3.0, false, false), 0.0);
}

#[test]
fn damage_splits_at_phase_boundary() {
    let mut d = Darkness {
        elapsed: 9.5,
        ..default()
    };
    assert!((d.advance(1.0, false, false) - 6.0).abs() < 0.001);
}

// ---------------------------------------------------------------- whole run

fn run_until(run: &mut Run, seconds: f32, input: Input) -> TickEvents {
    let mut all = TickEvents::default();
    for _ in 0..(seconds / DT).round() as usize {
        let e = run.tick(input, DT);
        all.reset |= e.reset;
        all.picked_up |= e.picked_up;
    }
    all
}

#[test]
fn first_surge_is_a_harmless_rehearsal_then_surges_hurt() {
    let mut run = Run::default();
    run.player.feet = Vec3::new(1.8, 0.0, 1.8); // P1 corner, outside the pool
    run_until(&mut run, CYCLE + 0.5, Input::default());
    assert_eq!(run.player.health, 100.0);
    assert_eq!(run.darkness.cycles, 1);
    // Second surge: 10 s into the cycle, then 1 s exposed = 12 HP.
    run_until(&mut run, 10.0 - 0.5 + 1.0, Input::default());
    assert!((run.player.health - 88.0).abs() < 0.05, "{}", run.player.health);
}

#[test]
fn dying_in_the_dark_resets_with_calm_light_and_full_health() {
    let mut run = Run::default();
    run.darkness.cycles = 1;
    run.player.feet = Vec3::new(1.8, 0.0, 1.8);
    run.player.health = 10.0;
    run.darkness.elapsed = 10.0;
    let events = run_until(&mut run, 1.0, Input::default());
    assert!(events.reset);
    assert_eq!(run.player.health, 100.0);
    assert_eq!(run.player.feet, platforms()[0]);
    assert_eq!(run.darkness.phase(), Phase::Calm);
    assert!(run.darkness.elapsed < 1.0);
    assert_eq!(run.darkness.cycles, 1, "the rehearsal does not repeat");
}

#[test]
fn gauntlet_gates_firing_and_bench_grants_it() {
    let mut run = Run::default();
    let aim = practice_targets()[1];
    let origin = Vec3::new(-1.0, 2.4, -6.0);
    // Locked: no shot, even after a long wait.
    run_until(&mut run, 3.0, Input::default());
    assert!(run.fire(origin, aim).is_none());
    // Walk to the bench on P1's left.
    let events = run_until(
        &mut run,
        0.5,
        Input {
            movement: Vec3::NEG_X,
            ..default()
        },
    );
    assert!(events.picked_up);
    assert!(run.player.gauntlet);
    let shot = run.fire(origin, aim).expect("armed");
    assert_eq!(shot.target, Some(1));
    assert!(run.targets_hit[1]);
    // Fire interval: a second shot in the same instant is refused.
    assert!(run.fire(origin, aim).is_none());
    run_until(&mut run, FIRE_INTERVAL + DT, Input::default());
    assert!(run.fire(origin, aim).is_some());
}

// ---------------------------------------------------------------- laser

#[test]
fn target_behind_wall_cannot_be_hit() {
    let targets = [Vec3::new(0.0, 1.0, -5.0)];
    let wall = Solid {
        min: Vec3::new(-2.0, 0.0, -3.0),
        max: Vec3::new(2.0, 3.0, -2.75),
    };
    assert!(hit_target(Vec3::Y, Vec3::NEG_Z, &targets, &[]).is_some());
    assert!(hit_target(Vec3::Y, Vec3::NEG_Z, &targets, &[wall]).is_none());
    // The beam stops at the wall's face.
    let shot = shoot(Vec3::Y, targets[0], &targets, &[wall]);
    assert_eq!(shot.target, None);
    assert!((shot.end.z - (-2.75)).abs() < 0.001, "{:?}", shot.end);
}

#[test]
fn low_target_is_hidden_from_p1_and_visible_from_p2() {
    let solids = course_solids();
    let targets = practice_targets();
    let gauntlet_height = Vec3::Y * 1.0;
    let from_p1 = shoot(platforms()[0] + gauntlet_height, targets[0], &targets, &solids);
    assert_eq!(from_p1.target, None, "P2's edge is in the way");
    let p2_front = Vec3::new(0.0, 0.5, -6.8) + gauntlet_height;
    let from_p2 = shoot(p2_front, targets[0], &targets, &solids);
    assert_eq!(from_p2.target, Some(0));
}

#[test]
fn every_target_can_be_hit_from_somewhere_on_the_course() {
    let solids = course_solids();
    let targets = practice_targets();
    let gauntlet_height = Vec3::Y * 1.0;
    for (i, target) in targets.iter().enumerate() {
        let hit = platforms().iter().any(|top| {
            [-1.5, 0.0, 1.5].iter().any(|dz| {
                let origin = *top + Vec3::new(0.0, 0.0, *dz) + gauntlet_height;
                shoot(origin, *target, &targets, &solids).target == Some(i)
            })
        });
        assert!(hit, "target {i} is reachable");
    }
}

// ---------------------------------------------------------------- art contract

#[test]
fn contract_bounds_match_manifest_and_mismatch_is_reported() {
    let platform = contract_bounds("platform_4m").unwrap();
    assert_eq!(platform, (Vec3::new(-2.0, -1.0, -2.0), Vec3::new(2.0, 0.0, 2.0)));
    // Same box as the collider used for play.
    let solid = platform_solid(Vec3::ZERO);
    assert_eq!((solid.min, solid.max), platform);
    assert!(bounds_match(platform, platform, 0.01));
    let doubled = (platform.0 * 2.0, platform.1 * 2.0);
    assert!(!bounds_match(doubled, platform, 0.01));
    assert!(contract_bounds("unknown_module").is_none());
}
