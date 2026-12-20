//! DARKSIDE desktop prototype: launch, input, the fixed-step loop and camera.
//!
//! Game rules live in the library (`src/lib.rs`); art, lights and HUD live in
//! `presentation.rs`. This file connects them to Bevy.

mod presentation;

use bevy::{
    input::mouse::AccumulatedMouseMotion,
    prelude::*,
    render::view::screenshot::{Screenshot, save_to_disk},
    window::{WindowFocused, WindowResolution},
};
use darkside_prototype::{
    combat::{RANGE, first_wall, hit_target},
    course::practice_targets,
    dark::Darkness,
    player::Input,
    run::Run,
};
use std::time::Duration;

fn main() {
    let smoke = Smoke::from_args();
    App::new()
        .add_plugins(DefaultPlugins.set(WindowPlugin {
            primary_window: Some(Window {
                title: "DARKSIDE Prototype".into(),
                resolution: WindowResolution::new(1280, 720),
                ..default()
            }),
            ..default()
        }))
        .add_plugins(presentation::PresentationPlugin)
        // The simulation always advances in 1/60 s steps.
        .insert_resource(Time::<Fixed>::from_hz(60.0))
        .insert_resource(smoke)
        .init_resource::<Game>()
        .init_resource::<Controls>()
        .init_resource::<Paused>()
        .init_resource::<Orbit>()
        .init_resource::<PreviousFeet>()
        .add_systems(Startup, (limit_catch_up, spawn_camera))
        .add_systems(PreUpdate, (pause_and_focus, restart).chain())
        .add_systems(
            RunFixedMainLoop,
            (
                (orbit_camera, read_controls)
                    .chain()
                    .in_set(RunFixedMainLoopSystems::BeforeFixedMainLoop),
                (follow_camera, fire)
                    .chain()
                    .in_set(RunFixedMainLoopSystems::AfterFixedMainLoop),
            ),
        )
        .add_systems(FixedUpdate, simulate)
        .add_systems(Update, smoke_test)
        .run();
}

/// The current play-through. Replaced wholesale by R.
#[derive(Resource, Default, Deref, DerefMut)]
pub struct Game(pub Run);

/// Where the player stood one fixed step ago, for smooth drawing between steps.
#[derive(Resource, Default)]
pub struct PreviousFeet(pub Vec3);

#[derive(Resource, Default)]
pub struct Paused(pub bool);

/// Input gathered every frame and handed to the next fixed step.
/// Jump and dash are latched so a quick tap between steps is not lost.
#[derive(Resource, Default)]
struct Controls {
    movement: Vec3,
    facing: Vec3,
    jump: bool,
    dash: bool,
}

/// Third-person camera angles. Hold the right mouse button and drag to orbit.
#[derive(Resource)]
pub struct Orbit {
    pub yaw: f32,
    pitch: f32,
    distance: f32,
}

impl Default for Orbit {
    fn default() -> Self {
        Self {
            yaw: 0.0,
            pitch: -0.42,
            distance: 6.5,
        }
    }
}

impl Orbit {
    fn rotation(&self) -> Quat {
        Quat::from_euler(EulerRot::YXZ, self.yaw, self.pitch, 0.0)
    }
}

#[derive(Component)]
pub struct ChaseCamera;

/// After a long hitch or a resume, Bevy runs at most this much catch-up
/// simulation (6 fixed steps) instead of a lethal burst.
fn limit_catch_up(mut time: ResMut<Time<Virtual>>) {
    time.set_max_delta(Duration::from_millis(100));
}

fn spawn_camera(mut commands: Commands) {
    commands.spawn((
        ChaseCamera,
        Camera3d::default(),
        Transform::from_xyz(0.0, 3.0, 6.0).looking_at(Vec3::Y, Vec3::Y),
        presentation::camera_look(),
    ));
}

/// Escape toggles pause; losing window focus pauses. While paused the
/// virtual clock stops, so FixedUpdate does not run and nothing accumulates.
fn pause_and_focus(
    keys: Res<ButtonInput<KeyCode>>,
    mut focus: MessageReader<WindowFocused>,
    mut paused: ResMut<Paused>,
    mut time: ResMut<Time<Virtual>>,
    mut controls: ResMut<Controls>,
    mut exit: MessageWriter<AppExit>,
    smoke: Res<Smoke>,
) {
    if smoke.after.is_some() {
        // An unattended smoke run usually has no focus; do not pause it.
        focus.clear();
    }
    if paused.0 && keys.just_pressed(KeyCode::KeyQ) {
        exit.write(AppExit::Success);
    }
    let mut want = paused.0;
    if keys.just_pressed(KeyCode::Escape) {
        want = !want;
    }
    for event in focus.read() {
        if !event.focused {
            want = true;
        }
    }
    if want == paused.0 {
        return;
    }
    paused.0 = want;
    *controls = Controls::default();
    if want {
        time.pause();
    } else {
        time.unpause();
    }
}

/// R starts a fresh run: player, gauntlet, checkpoint, surge, targets, effects.
fn restart(
    keys: Res<ButtonInput<KeyCode>>,
    mut game: ResMut<Game>,
    mut previous: ResMut<PreviousFeet>,
    mut controls: ResMut<Controls>,
    mut paused: ResMut<Paused>,
    mut time: ResMut<Time<Virtual>>,
    mut orbit: ResMut<Orbit>,
    effects: Query<Entity, With<presentation::Effect>>,
    mut commands: Commands,
) {
    if !keys.just_pressed(KeyCode::KeyR) {
        return;
    }
    game.0 = Run::default();
    previous.0 = game.player.feet;
    *controls = Controls::default();
    *orbit = Orbit::default();
    for entity in &effects {
        commands.entity(entity).despawn();
    }
    paused.0 = false;
    time.unpause();
}

fn orbit_camera(
    buttons: Res<ButtonInput<MouseButton>>,
    motion: Res<AccumulatedMouseMotion>,
    paused: Res<Paused>,
    mut orbit: ResMut<Orbit>,
) {
    if paused.0 || !buttons.pressed(MouseButton::Right) {
        return;
    }
    orbit.yaw -= motion.delta.x * 0.005;
    orbit.pitch = (orbit.pitch - motion.delta.y * 0.004).clamp(-1.2, -0.05);
}

/// WASD relative to where the camera looks; Space and Shift are latched.
fn read_controls(
    keys: Res<ButtonInput<KeyCode>>,
    orbit: Res<Orbit>,
    paused: Res<Paused>,
    mut controls: ResMut<Controls>,
) {
    if paused.0 {
        return;
    }
    let mut wanted = Vec2::ZERO;
    for (key, direction) in [
        (KeyCode::KeyW, Vec2::Y),
        (KeyCode::KeyS, Vec2::NEG_Y),
        (KeyCode::KeyA, Vec2::NEG_X),
        (KeyCode::KeyD, Vec2::X),
    ] {
        if keys.pressed(key) {
            wanted += direction;
        }
    }
    let turn = Quat::from_rotation_y(orbit.yaw);
    let forward = turn * Vec3::NEG_Z;
    let right = turn * Vec3::X;
    controls.movement = (right * wanted.x + forward * wanted.y).clamp_length_max(1.0);
    controls.facing = forward;
    controls.jump |= keys.just_pressed(KeyCode::Space);
    controls.dash |=
        keys.just_pressed(KeyCode::ShiftLeft) || keys.just_pressed(KeyCode::ShiftRight);
}

/// One 1/60 s step of the whole game.
fn simulate(
    time: Res<Time<Fixed>>,
    mut game: ResMut<Game>,
    mut controls: ResMut<Controls>,
    mut previous: ResMut<PreviousFeet>,
    mut notices: ResMut<presentation::Notice>,
) {
    previous.0 = game.player.feet;
    let input = Input {
        movement: controls.movement,
        facing: controls.facing,
        jump: std::mem::take(&mut controls.jump),
        dash: std::mem::take(&mut controls.dash),
    };
    let events = game.tick(input, time.delta_secs());
    if events.picked_up {
        notices.show("Gauntlet acquired: Shift dashes, left click fires");
    }
    if events.reset {
        // Do not draw a streak from the fall position to the checkpoint.
        previous.0 = game.player.feet;
        notices.show("Back to your checkpoint");
    }
}

/// Where the player is drawn this frame: between the last two fixed steps.
pub fn drawn_feet(game: &Game, previous: &PreviousFeet, time: &Time<Fixed>) -> Vec3 {
    previous
        .0
        .lerp(game.player.feet, time.overstep_fraction())
}

/// Keep the camera behind the player, and pull it in front of any wall
/// that would otherwise hide them.
fn follow_camera(
    game: Res<Game>,
    previous: Res<PreviousFeet>,
    time: Res<Time<Fixed>>,
    orbit: Res<Orbit>,
    mut camera: Single<&mut Transform, With<ChaseCamera>>,
) {
    let head = drawn_feet(&game, &previous, &time) + Vec3::Y * 1.4;
    let rotation = orbit.rotation();
    // Over the right shoulder, so the robot does not cover the reticle.
    let right = rotation * Vec3::X;
    let shoulder = 0.7_f32.min(first_wall(head, right, &game.solids) - 0.25);
    let pivot = head + right * shoulder.max(0.0);
    let back = rotation * Vec3::Z;
    let clear = first_wall(pivot, back, &game.solids) - 0.25;
    let distance = orbit.distance.min(clear).max(0.4);
    camera.translation = pivot + back * distance;
    camera.rotation = rotation;
}

/// Hold the left mouse button to fire. The reticle (screen centre) picks the
/// aim point; the beam then travels from the right gauntlet to it and stops
/// at whatever is really in the way.
fn fire(
    buttons: Res<ButtonInput<MouseButton>>,
    paused: Res<Paused>,
    mut game: ResMut<Game>,
    previous: Res<PreviousFeet>,
    fixed: Res<Time<Fixed>>,
    camera: Single<&Transform, With<ChaseCamera>>,
    mut commands: Commands,
    mut beams: presentation::BeamSpawner,
) {
    if paused.0 || !buttons.pressed(MouseButton::Left) {
        return;
    }
    let eye = camera.translation;
    let look = camera.forward().as_vec3();
    let wall = first_wall(eye, look, &game.solids);
    let reach = hit_target(eye, look, &practice_targets(), &game.solids)
        .map(|(_, distance)| distance)
        .unwrap_or(wall)
        .min(RANGE);
    let aim_point = eye + look * reach;
    let feet = drawn_feet(&game, &previous, &fixed);
    let gauntlet = presentation::gauntlet_position(feet, camera.rotation);
    if let Some(shot) = game.fire(gauntlet, aim_point) {
        beams.spawn(&mut commands, gauntlet, shot.end, shot.target.is_some());
    }
}

/// `cargo run -- --smoke` opens the game, saves two in-game screenshots
/// (`target/smoke-calm.png`, then `target/smoke-surge.png` with the surge
/// forced on) and quits. For QA without a human at the keyboard.
#[derive(Resource)]
struct Smoke {
    after: Option<f32>,
    taken: u8,
    /// Every key/button seen held, and where the player was each second.
    log: String,
    next_sample: f32,
}

impl Smoke {
    fn from_args() -> Self {
        let after = std::env::args().any(|a| a == "--smoke").then_some(6.0);
        Self {
            after,
            taken: 0,
            log: String::new(),
            next_sample: 0.0,
        }
    }
}

fn smoke_test(
    keys: Res<ButtonInput<KeyCode>>,
    buttons: Res<ButtonInput<MouseButton>>,
    time: Res<Time<Real>>,
    mut smoke: ResMut<Smoke>,
    mut game: ResMut<Game>,
    art: Res<presentation::ArtReport>,
    mut commands: Commands,
    mut exit: MessageWriter<AppExit>,
) {
    let Some(after) = smoke.after else {
        return;
    };
    let now = time.elapsed_secs();
    let held: Vec<String> = keys
        .get_pressed()
        .map(|k| format!("{k:?}"))
        .chain(buttons.get_pressed().map(|b| format!("{b:?}")))
        .collect();
    if now >= smoke.next_sample || !held.is_empty() {
        smoke.next_sample = now.floor() + 1.0;
        let line = format!(
            "t={now:.2} feet={:.2?} held={held:?}\n",
            game.player.feet
        );
        smoke.log += &line;
    }
    let mut capture = |path: &'static str| {
        info!("smoke: saving {path}");
        commands
            .spawn(Screenshot::primary_window())
            .observe(save_to_disk(path));
    };
    if now >= after && smoke.taken == 0 {
        smoke.taken = 1;
        capture("target/smoke-calm.png");
        // Jump one second into a real (second-cycle) surge.
        game.darkness = Darkness {
            elapsed: 11.0,
            cycles: 1,
            ..default()
        };
    }
    if now >= after + 1.0 && smoke.taken == 1 {
        smoke.taken = 2;
        capture("target/smoke-surge.png");
    }
    if now >= after + 3.0 && smoke.taken == 2 {
        smoke.taken = 3;
        let mut text = format!(
            "after {now:.1} s real time: health {:.1}, phase {:?}, safe {}, feet {:?}\n",
            game.player.health,
            game.darkness.phase(),
            game.safe(),
            game.player.feet
        );
        for (module, line) in &art.0 {
            text += &format!("{module}: {line}\n");
        }
        if art.0.is_empty() {
            text += "no art results yet (still loading?)\n";
        }
        text += &smoke.log;
        if let Err(error) = std::fs::write("target/smoke-report.txt", text) {
            warn!("smoke: could not write report: {error}");
        }
        exit.write(AppExit::Success);
    }
}
