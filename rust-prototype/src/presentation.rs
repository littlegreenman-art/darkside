//! Everything you see: Claude's station modules, lights, pools, targets,
//! the robot proxy, the laser beam and the HUD.
//!
//! Nothing here decides gameplay. Collision lives in `course.rs`; this file
//! only draws it. Each art module starts as a plain box (the fallback) and
//! swaps to the GLB once it has loaded AND its measured size matches the
//! asset contract. If either fails, the box stays and a warning is logged.

use crate::{Game, Orbit, Paused, PreviousFeet, drawn_feet};
use bevy::{
    camera::primitives::MeshAabb,
    ecs::system::SystemParam,
    gltf::Gltf,
    post_process::bloom::Bloom,
    prelude::*,
    world_serialization::WorldInstanceReady,
};
use darkside_prototype::{
    course::{
        BACK_WALL_Z, FAR_WALL_Z, WALL_INNER_X, bounds_match, contract_bounds, gauntlet_pickup,
        platforms, practice_targets,
    },
    dark::{POOL_RADIUS, Phase},
    player::DASH_CHARGES,
};
use std::collections::{BTreeMap, HashMap};
use std::f32::consts::{FRAC_PI_2, PI};

// Palette from ASSET-CONTRACT.md.
const JADE: Color = Color::srgb(0.196, 0.408, 0.302); // #32684D
const ENAMEL: Color = Color::srgb(0.341, 0.592, 0.396); // #579765
const DARK_METAL: Color = Color::srgb(0.125, 0.188, 0.224); // #203039
const BRASS: Color = Color::srgb(0.643, 0.478, 0.263); // #A47A43
const CYAN: Color = Color::srgb(0.388, 0.945, 0.929); // #63F1ED
const ORANGE: Color = Color::srgb(1.0, 0.706, 0.365); // #FFB45D
const DANGER: Color = Color::srgb(0.129, 0.082, 0.180); // #21152E
const ROBOT_GREEN: Color = Color::srgb(0.25, 0.85, 0.35);

pub struct PresentationPlugin;

impl Plugin for PresentationPlugin {
    fn build(&self, app: &mut App) {
        app.insert_resource(ClearColor(DANGER))
            .init_resource::<Notice>()
            .init_resource::<ArtReport>()
            .add_systems(
                Startup,
                (spawn_station, spawn_effects, spawn_robot, spawn_hud),
            )
            .add_observer(art_instance_ready)
            .add_systems(
                Update,
                (
                    watch_art_failures,
                    check_art_bounds,
                    light_the_room,
                    draw_robot,
                    draw_targets,
                    expire_effects,
                    update_hud,
                ),
            );
    }
}

/// Camera extras: purple-black fog for the void, bloom so emissive cyan glows.
pub fn camera_look() -> impl Bundle {
    (
        DistanceFog {
            color: DANGER,
            falloff: FogFalloff::Linear {
                start: 14.0,
                end: 42.0,
            },
            ..default()
        },
        Bloom::NATURAL,
    )
}

/// The right gauntlet, in world space. The robot faces where the camera
/// looks, so its anatomical right hand is on the screen's right.
pub fn gauntlet_position(feet: Vec3, camera_rotation: Quat) -> Vec3 {
    let (yaw, _, _) = camera_rotation.to_euler(EulerRot::YXZ);
    feet + Quat::from_rotation_y(yaw) * Vec3::new(0.38, 0.95, -0.2)
}

// ------------------------------------------------------------------ station

/// Where each Claude module goes. Positions are module pivots (see manifest).
fn station_layout() -> Vec<(&'static str, Transform)> {
    let at = |x: f32, y: f32, z: f32, turn: f32| {
        Transform::from_xyz(x, y, z).with_rotation(Quat::from_rotation_y(turn))
    };
    let mut layout = Vec::new();
    for top in platforms() {
        layout.push(("platform_4m", Transform::from_translation(top)));
        let ring = top + Vec3::Y * 0.02;
        layout.push(("light_pool_ring_3m", Transform::from_translation(ring)));
    }
    // wall_2m faces its local -Z. Turn the left wall to face +X, the right -X.
    // Two rows: the lower one hangs into the void, the upper one is the room.
    for row in [-2.0, 1.0] {
        let mut z = BACK_WALL_Z - 1.0;
        while z > FAR_WALL_Z {
            layout.push(("wall_2m", at(-WALL_INNER_X, row, z, -FRAC_PI_2)));
            layout.push(("wall_2m", at(WALL_INNER_X, row, z, FRAC_PI_2)));
            z -= 2.0;
        }
        for x in [-2.0, 0.0, 2.0] {
            layout.push(("wall_2m", at(x, row, BACK_WALL_Z, 0.0)));
            layout.push(("wall_2m", at(x, row, FAR_WALL_Z, PI)));
        }
    }
    for z in [1.0, -5.0, -11.0] {
        layout.push(("strip_light_2m", at(-WALL_INNER_X, 2.7, z, -FRAC_PI_2)));
        layout.push(("strip_light_2m", at(WALL_INNER_X, 2.7, z, FRAC_PI_2)));
    }
    // The gauntlet bench on P1, facing the middle of the platform.
    layout.push(("console_2m", at(-1.4, 0.0, 0.0, -FRAC_PI_2)));
    layout
}

/// One placed module: tracks its GLB child and the fallback box.
#[derive(Component)]
struct ModuleArt {
    module: &'static str,
    fallback: Entity,
    file: Handle<Gltf>,
    state: ArtState,
}

/// One line per module: did the art load and match the contract?
#[derive(Resource, Default)]
pub struct ArtReport(pub BTreeMap<&'static str, String>);

#[derive(PartialEq)]
enum ArtState {
    Loading,
    /// Spawned; wait a couple of frames for transforms before measuring.
    Measuring(u8),
    Done,
}

#[derive(Component)]
struct StripLight;

#[derive(Component)]
struct PoolLight;

#[derive(Resource)]
struct PoolLook(Handle<StandardMaterial>);

fn spawn_station(
    mut commands: Commands,
    asset_server: Res<AssetServer>,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<StandardMaterial>>,
) {
    let mut files: HashMap<&str, Handle<Gltf>> = HashMap::new();
    let mut fallback_looks: HashMap<&str, (Handle<Mesh>, Handle<StandardMaterial>)> =
        HashMap::new();

    for (module, place) in station_layout() {
        let path = format!("station/{module}.glb");
        let file = files
            .entry(module)
            .or_insert_with(|| asset_server.load(path.clone()))
            .clone();
        let (mesh, material) = fallback_looks
            .entry(module)
            .or_insert_with(|| fallback_look(module, &mut meshes, &mut materials))
            .clone();
        let (min, max) = contract_bounds(module).expect("every placed module is in the contract");
        let middle = if module == "light_pool_ring_3m" {
            Vec3::Y * 0.015
        } else {
            (min + max) / 2.0
        };

        let holder = commands
            .spawn((Name::new(module), place, Visibility::default()))
            .id();
        let fallback = commands
            .spawn((
                Mesh3d(mesh),
                MeshMaterial3d(material),
                Transform::from_translation(middle),
                ChildOf(holder),
            ))
            .id();
        commands.spawn((
            WorldAssetRoot(asset_server.load(GltfAssetLabel::Scene(0).from_asset(path))),
            Visibility::Hidden,
            ModuleArt {
                module,
                fallback,
                file,
                state: ArtState::Loading,
            },
            ChildOf(holder),
        ));

        if module == "strip_light_2m" {
            commands.spawn((
                StripLight,
                PointLight {
                    color: ORANGE,
                    intensity: 30_000.0,
                    range: 6.0,
                    ..default()
                },
                Transform::from_xyz(0.0, 0.0, -0.5),
                ChildOf(holder),
            ));
        }
    }

    // The true safety area: a cyan disc of exactly POOL_RADIUS on each top.
    // The decorative ring sits just outside it.
    let pool = materials.add(StandardMaterial {
        base_color: CYAN.with_alpha(0.35),
        emissive: LinearRgba::from(CYAN) * 2.0,
        alpha_mode: AlphaMode::Blend,
        ..default()
    });
    commands.insert_resource(PoolLook(pool.clone()));
    let disc = meshes.add(Circle::new(POOL_RADIUS));
    for top in platforms() {
        commands.spawn((
            Mesh3d(disc.clone()),
            MeshMaterial3d(pool.clone()),
            Transform::from_translation(top + Vec3::Y * 0.012)
                .with_rotation(Quat::from_rotation_x(-FRAC_PI_2)),
        ));
        commands.spawn((
            PoolLight,
            PointLight {
                color: CYAN,
                intensity: 120_000.0,
                range: 5.0,
                ..default()
            },
            Transform::from_translation(top + Vec3::Y * 2.2),
        ));
    }

    // A dim, slightly green key light so shapes read in calm phases.
    commands.spawn((
        DirectionalLight {
            color: Color::srgb(0.85, 1.0, 0.9),
            illuminance: 2_500.0,
            shadow_maps_enabled: true,
            ..default()
        },
        Transform::from_xyz(2.0, 8.0, 4.0).looking_at(Vec3::new(0.0, 0.0, -8.0), Vec3::Y),
    ));
}

/// A plain shape the same size as the module, shown until the GLB is ready.
fn fallback_look(
    module: &str,
    meshes: &mut Assets<Mesh>,
    materials: &mut Assets<StandardMaterial>,
) -> (Handle<Mesh>, Handle<StandardMaterial>) {
    let (min, max) = contract_bounds(module).unwrap_or((Vec3::ZERO, Vec3::ONE));
    let mesh = if module == "light_pool_ring_3m" {
        let flat = Mesh::from(Annulus::new(1.4, 1.5))
            .rotated_by(Quat::from_rotation_x(-FRAC_PI_2));
        meshes.add(flat)
    } else {
        meshes.add(Cuboid::from_size(max - min))
    };
    let material = match module {
        "light_pool_ring_3m" => StandardMaterial {
            base_color: CYAN,
            emissive: LinearRgba::from(CYAN) * 3.0,
            ..default()
        },
        "strip_light_2m" => StandardMaterial {
            base_color: ORANGE,
            emissive: LinearRgba::from(ORANGE) * 3.0,
            ..default()
        },
        "platform_4m" => StandardMaterial {
            base_color: JADE,
            perceptual_roughness: 0.7,
            ..default()
        },
        "console_2m" => StandardMaterial {
            base_color: DARK_METAL,
            ..default()
        },
        _ => StandardMaterial {
            base_color: ENAMEL.darker(0.15),
            perceptual_roughness: 0.6,
            ..default()
        },
    };
    (mesh, materials.add(material))
}

/// The glTF instance exists; measure it on a later frame.
fn art_instance_ready(ready: On<WorldInstanceReady>, mut art: Query<&mut ModuleArt>) {
    if let Ok(mut art) = art.get_mut(ready.entity) {
        art.state = ArtState::Measuring(0);
    }
}

/// A missing or corrupt GLB keeps its fallback box and says so, once per file.
fn watch_art_failures(
    asset_server: Res<AssetServer>,
    mut art: Query<&mut ModuleArt>,
    mut report: ResMut<ArtReport>,
) {
    for mut module in &mut art {
        if module.state != ArtState::Loading {
            continue;
        }
        if let bevy::asset::LoadState::Failed(error) = asset_server.load_state(&module.file) {
            let line = format!("FAILED to load ({error}); fallback box kept");
            report_once(&mut report, module.module, line, true);
            module.state = ArtState::Done;
        }
    }
}

/// Log a module's result the first time only; 56 walls share one line.
fn report_once(report: &mut ArtReport, module: &'static str, line: String, problem: bool) {
    if report.0.contains_key(module) {
        return;
    }
    if problem {
        warn!("art: {module}: {line}");
    } else {
        info!("art: {module}: {line}");
    }
    report.0.insert(module, line);
}

/// Measure the loaded meshes in module space and compare with the contract.
/// Swap to the art only if it matches; never rescale it to fit.
fn check_art_bounds(
    mut art: Query<(Entity, &mut ModuleArt, &GlobalTransform, &mut Visibility)>,
    children: Query<&Children>,
    mesh_parts: Query<(&Mesh3d, &GlobalTransform)>,
    meshes: Res<Assets<Mesh>>,
    mut visibility: Query<&mut Visibility, Without<ModuleArt>>,
    mut report: ResMut<ArtReport>,
) {
    for (entity, mut module, root, mut shown) in &mut art {
        let ArtState::Measuring(frames) = module.state else {
            continue;
        };
        if frames < 2 {
            module.state = ArtState::Measuring(frames + 1);
            continue;
        }
        module.state = ArtState::Done;

        let to_module = root.affine().inverse();
        let mut min = Vec3::splat(f32::MAX);
        let mut max = Vec3::splat(f32::MIN);
        for part in children.iter_descendants(entity) {
            let Ok((mesh, place)) = mesh_parts.get(part) else {
                continue;
            };
            let Some(aabb) = meshes.get(&mesh.0).and_then(|m| m.compute_aabb()) else {
                continue;
            };
            let local = to_module * place.affine();
            let (center, half) = (Vec3::from(aabb.center), Vec3::from(aabb.half_extents));
            for corner in 0..8 {
                let sign = Vec3::new(
                    if corner & 1 == 0 { -1.0 } else { 1.0 },
                    if corner & 2 == 0 { -1.0 } else { 1.0 },
                    if corner & 4 == 0 { -1.0 } else { 1.0 },
                );
                let point = local.transform_point3(center + half * sign);
                min = min.min(point);
                max = max.max(point);
            }
        }

        let expected = contract_bounds(module.module).expect("placed modules are in the contract");
        if min.x > max.x {
            let line = "loaded with no meshes; fallback box kept".to_string();
            report_once(&mut report, module.module, line, true);
            continue;
        }
        if !bounds_match((min, max), expected, 0.01) {
            let line = format!(
                "MISMATCH bounds {min:.3?}..{max:.3?}, contract {:?}..{:?}; fallback box kept",
                expected.0, expected.1
            );
            report_once(&mut report, module.module, line, true);
            continue;
        }
        let line = format!("ok, measured bounds {min:.3?}..{max:.3?} match the contract");
        report_once(&mut report, module.module, line, false);
        *shown = Visibility::Inherited;
        if let Ok(mut fallback) = visibility.get_mut(module.fallback) {
            *fallback = Visibility::Hidden;
        }
    }
}

/// One source of truth: the surge state sets every light and the pool glow.
fn light_the_room(
    game: Res<Game>,
    look: Res<PoolLook>,
    mut ambient: ResMut<GlobalAmbientLight>,
    mut key: Query<&mut DirectionalLight>,
    mut pools: Query<&mut PointLight, (With<PoolLight>, Without<StripLight>)>,
    mut strips: Query<&mut PointLight, (With<StripLight>, Without<PoolLight>)>,
    mut materials: ResMut<Assets<StandardMaterial>>,
) {
    let level = game.darkness.light_level();
    let glow = game.darkness.pool_glow();
    ambient.color = Color::srgb(0.75, 1.0, 0.85);
    ambient.brightness = 10.0 + 250.0 * level;
    for mut light in &mut key {
        light.illuminance = 2_500.0 * level;
    }
    for mut light in &mut pools {
        light.intensity = 120_000.0 * glow;
    }
    for mut light in &mut strips {
        light.intensity = 30_000.0 * level;
    }
    if let Some(mut pool) = materials.get_mut(&look.0) {
        pool.emissive = LinearRgba::from(CYAN) * (2.0 * glow);
    }
}

// ------------------------------------------------------------------ robot

#[derive(Component)]
struct Robot;

#[derive(Component)]
struct ArmGauntlet;

#[derive(Component)]
struct BenchGauntlet;

fn spawn_robot(
    mut commands: Commands,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<StandardMaterial>>,
) {
    // A temporary proxy for scale only: 1.6 m tall, the robot's green.
    let body = materials.add(StandardMaterial {
        base_color: ROBOT_GREEN,
        emissive: LinearRgba::from(ROBOT_GREEN) * 0.15,
        ..default()
    });
    let visor = materials.add(StandardMaterial {
        base_color: DARK_METAL,
        emissive: LinearRgba::from(ROBOT_GREEN) * 0.6,
        ..default()
    });
    let gauntlet_look = materials.add(StandardMaterial {
        base_color: BRASS,
        emissive: LinearRgba::from(CYAN) * 0.8,
        ..default()
    });
    let gauntlet_mesh = meshes.add(Cuboid::new(0.18, 0.18, 0.36));

    commands.spawn((
        Robot,
        Transform::default(),
        Visibility::default(),
        children![
            (
                Mesh3d(meshes.add(Capsule3d::new(0.3, 1.0))),
                MeshMaterial3d(body),
                Transform::from_xyz(0.0, 0.8, 0.0),
            ),
            (
                Mesh3d(meshes.add(Cuboid::new(0.38, 0.14, 0.06))),
                MeshMaterial3d(visor),
                Transform::from_xyz(0.0, 1.3, -0.28),
            ),
            (
                ArmGauntlet,
                Mesh3d(gauntlet_mesh.clone()),
                MeshMaterial3d(gauntlet_look.clone()),
                Transform::from_xyz(0.38, 0.95, -0.1),
                Visibility::Hidden,
            ),
        ],
    ));
    commands.spawn((
        BenchGauntlet,
        Mesh3d(gauntlet_mesh),
        MeshMaterial3d(gauntlet_look),
        Transform::from_translation(gauntlet_pickup()),
    ));
}

fn draw_robot(
    game: Res<Game>,
    previous: Res<PreviousFeet>,
    fixed: Res<Time<Fixed>>,
    time: Res<Time>,
    orbit: Res<Orbit>,
    mut robot: Single<&mut Transform, (With<Robot>, Without<BenchGauntlet>)>,
    mut arm: Single<&mut Visibility, (With<ArmGauntlet>, Without<BenchGauntlet>)>,
    mut bench: Single<(&mut Transform, &mut Visibility), (With<BenchGauntlet>, Without<Robot>)>,
) {
    robot.translation = drawn_feet(&game, &previous, &fixed);
    robot.rotation = Quat::from_rotation_y(orbit.yaw);
    let owned = game.player.gauntlet;
    **arm = if owned { Visibility::Inherited } else { Visibility::Hidden };
    let (bench_place, bench_shown) = &mut *bench;
    **bench_shown = if owned { Visibility::Hidden } else { Visibility::Inherited };
    bench_place.rotation = Quat::from_rotation_y(time.elapsed_secs() * 1.5);
}

// ------------------------------------------------------------------ targets and beam

#[derive(Component)]
struct TargetLook {
    index: usize,
    lit: bool,
    material: Handle<StandardMaterial>,
}

/// Short-lived visuals cleared by restart (beams, impact sparks).
#[derive(Component)]
pub struct Effect {
    expires: f32,
}

#[derive(Resource)]
struct BeamAssets {
    rod: Handle<Mesh>,
    spark: Handle<Mesh>,
    material: Handle<StandardMaterial>,
}

fn spawn_effects(
    mut commands: Commands,
    mut meshes: ResMut<Assets<Mesh>>,
    mut materials: ResMut<Assets<StandardMaterial>>,
) {
    commands.insert_resource(BeamAssets {
        rod: meshes.add(Cylinder::new(0.035, 1.0)),
        spark: meshes.add(Sphere::new(0.12)),
        material: materials.add(StandardMaterial {
            base_color: CYAN,
            emissive: LinearRgba::from(CYAN) * 12.0,
            unlit: true,
            ..default()
        }),
    });
    let sphere = meshes.add(Sphere::new(0.35));
    for (index, place) in practice_targets().into_iter().enumerate() {
        let material = materials.add(unlit_target());
        commands.spawn((
            TargetLook {
                index,
                lit: false,
                material: material.clone(),
            },
            Mesh3d(sphere.clone()),
            MeshMaterial3d(material),
            Transform::from_translation(place),
        ));
    }
}

fn unlit_target() -> StandardMaterial {
    StandardMaterial {
        base_color: BRASS,
        emissive: LinearRgba::from(ORANGE) * 1.5,
        ..default()
    }
}

/// Spawns a beam from the gauntlet to where the shot really stopped.
#[derive(SystemParam)]
pub struct BeamSpawner<'w> {
    assets: Res<'w, BeamAssets>,
    time: Res<'w, Time>,
}

impl BeamSpawner<'_> {
    pub fn spawn(&mut self, commands: &mut Commands, from: Vec3, to: Vec3, hit: bool) {
        let length = from.distance(to);
        let Some(direction) = (to - from).try_normalize() else {
            return;
        };
        let expires = self.time.elapsed_secs() + 0.12;
        commands.spawn((
            Effect { expires },
            Mesh3d(self.assets.rod.clone()),
            MeshMaterial3d(self.assets.material.clone()),
            Transform::from_translation((from + to) / 2.0)
                .with_rotation(Quat::from_rotation_arc(Vec3::Y, direction))
                .with_scale(Vec3::new(1.0, length, 1.0)),
        ));
        let spark = if hit { 2.5 } else { 1.0 };
        commands.spawn((
            Effect {
                expires: expires + 0.05,
            },
            Mesh3d(self.assets.spark.clone()),
            MeshMaterial3d(self.assets.material.clone()),
            Transform::from_translation(to).with_scale(Vec3::splat(spark)),
        ));
    }
}

fn expire_effects(time: Res<Time>, effects: Query<(Entity, &Effect)>, mut commands: Commands) {
    for (entity, effect) in &effects {
        if time.elapsed_secs() >= effect.expires {
            commands.entity(entity).despawn();
        }
    }
}

/// Hit targets turn cyan. Restart turns them back.
fn draw_targets(
    game: Res<Game>,
    mut targets: Query<&mut TargetLook>,
    mut materials: ResMut<Assets<StandardMaterial>>,
) {
    for mut target in &mut targets {
        let hit = game.targets_hit[target.index];
        if hit == target.lit {
            continue;
        }
        target.lit = hit;
        if let Some(mut material) = materials.get_mut(&target.material) {
            *material = if hit {
                StandardMaterial {
                    base_color: CYAN,
                    emissive: LinearRgba::from(CYAN) * 4.0,
                    ..default()
                }
            } else {
                unlit_target()
            };
        }
    }
}

// ------------------------------------------------------------------ HUD

/// A short message, e.g. after a reset or pickup.
#[derive(Resource, Default)]
pub struct Notice {
    text: String,
    left: f32,
}

impl Notice {
    pub fn show(&mut self, text: &str) {
        self.text = text.to_string();
        self.left = 2.5;
    }
}

#[derive(Component)]
struct HudStats;
#[derive(Component)]
struct HudBanner;
#[derive(Component)]
struct HudGoal;
#[derive(Component)]
struct HudPause;

fn spawn_hud(mut commands: Commands) {
    let font = |size: f32| TextFont {
        font_size: FontSize::Px(size),
        ..default()
    };
    commands.spawn((
        HudStats,
        Text::new(""),
        font(20.0),
        TextColor(Color::WHITE),
        Node {
            position_type: PositionType::Absolute,
            top: px(14),
            left: px(16),
            ..default()
        },
    ));
    commands.spawn((
        Node {
            position_type: PositionType::Absolute,
            top: px(14),
            width: percent(100),
            justify_content: JustifyContent::Center,
            ..default()
        },
        children![(HudBanner, Text::new(""), font(28.0), TextColor(Color::WHITE))],
    ));
    // Reticle: the aim point for the laser.
    commands.spawn((
        Node {
            position_type: PositionType::Absolute,
            width: percent(100),
            height: percent(100),
            justify_content: JustifyContent::Center,
            align_items: AlignItems::Center,
            ..default()
        },
        children![(Text::new("+"), font(26.0), TextColor(CYAN))],
    ));
    commands.spawn((
        HudGoal,
        Text::new(""),
        font(20.0),
        TextColor(Color::WHITE),
        Node {
            position_type: PositionType::Absolute,
            bottom: px(40),
            left: px(16),
            ..default()
        },
    ));
    commands.spawn((
        Text::new(
            "WASD move   Space jump   Shift dash   Left click fire   \
             Right-drag look   Esc pause   R restart",
        ),
        font(15.0),
        TextColor(Color::srgba(1.0, 1.0, 1.0, 0.7)),
        Node {
            position_type: PositionType::Absolute,
            bottom: px(12),
            left: px(16),
            ..default()
        },
    ));
    commands.spawn((
        HudPause,
        Node {
            position_type: PositionType::Absolute,
            width: percent(100),
            height: percent(100),
            justify_content: JustifyContent::Center,
            align_items: AlignItems::Center,
            ..default()
        },
        BackgroundColor(Color::srgba(0.05, 0.02, 0.08, 0.7)),
        Visibility::Hidden,
        children![(
            Text::new("PAUSED\nEsc resume   R restart   Q quit"),
            font(34.0),
            TextColor(Color::WHITE),
        )],
    ));
}

fn update_hud(
    game: Res<Game>,
    paused: Res<Paused>,
    time: Res<Time>,
    mut notice: ResMut<Notice>,
    mut stats: Single<&mut Text, (With<HudStats>, Without<HudBanner>, Without<HudGoal>)>,
    mut banner: Single<(&mut Text, &mut TextColor), (With<HudBanner>, Without<HudGoal>)>,
    mut goal: Single<&mut Text, (With<HudGoal>, Without<HudStats>, Without<HudBanner>)>,
    mut pause: Single<&mut Visibility, With<HudPause>>,
) {
    let player = &game.player;
    let hits = game.targets_hit.iter().filter(|hit| **hit).count();
    let dash = if !player.gauntlet {
        "locked".to_string()
    } else {
        // ASCII only: the default font may not have box glyphs.
        let full = "[#] ".repeat(player.charges as usize);
        let empty = "[ ] ".repeat((DASH_CHARGES - player.charges) as usize);
        format!("{full}{empty}")
    };
    let checkpoint = platforms()
        .iter()
        .position(|top| *top == player.checkpoint)
        .map_or("-".to_string(), |i| format!("P{}", i + 1));
    stats.0 = format!(
        "HEALTH {:>3.0}\nDASH   {dash}\nTARGETS {hits}/3\nCHECKPOINT {checkpoint}",
        player.health.max(0.0)
    );

    let darkness = &game.darkness;
    let left = darkness.phase_remaining();
    let rehearsal = if game.surge_is_harmless() { "  (rehearsal: harmless)" } else { "" };
    let (text, color) = match darkness.phase() {
        Phase::Calm => (String::new(), Color::WHITE),
        Phase::Blot => ("THE STARS GO OUT".to_string(), ORANGE),
        Phase::Tell => (
            format!("SURGE IN {left:.1}s  -  GET INTO CYAN LIGHT{rehearsal}"),
            ORANGE,
        ),
        Phase::Surge if game.safe() => (format!("SURGE {left:.1}s  -  SAFE{rehearsal}"), CYAN),
        Phase::Surge => (
            format!("SURGE {left:.1}s  -  EXPOSED!{rehearsal}"),
            Color::srgb(1.0, 0.35, 0.35),
        ),
        Phase::Recovery => ("light returning".to_string(), Color::WHITE),
    };
    let (banner_text, banner_color) = &mut *banner;
    banner_text.0 = text;
    banner_color.0 = color;

    notice.left -= time.delta_secs();
    goal.0 = if notice.left > 0.0 {
        notice.text.clone()
    } else if game.complete() {
        format!("COURSE COMPLETE  -  targets {hits}/3  -  R to restart")
    } else if !player.gauntlet {
        "Pick up the gauntlet on the bench to your left".to_string()
    } else if hits < 3 {
        "Shoot the three orange targets (one hides below P2's far edge); cross to P4".to_string()
    } else {
        "Cross to the last platform".to_string()
    };

    **pause = if paused.0 { Visibility::Inherited } else { Visibility::Hidden };
}
