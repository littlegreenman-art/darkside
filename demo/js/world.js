(function (root) {
"use strict";
/* ----------------------------------------------------------------------------
   1. TUNING — every gameplay number lives here, in units-per-SECOND.
   The original ran in units-per-FRAME, which made it play ~2.4x faster on a
   144Hz monitor than on a 60Hz one. Everything below is now time-based.

   NOTE ON PLACEMENT: the task brief's port table puts this (v2 section 1) in
   main.js. It cannot live there: world.js's own top-level code below (the
   ENEMY_MATS loop and the initial segment-build loop) runs immediately when
   this file loads and needs T and ENEMY_TYPES synchronously, but main.js is
   the LAST script tag. Moved here — the first file that needs them — so the
   classic <script> load order (util, audio, world, entities, relics, arcade,
   player, hud, main) actually works. Both are exported as plain globals
   (root.T / root.ENEMY_TYPES), same as if they'd loaded from main.js.
---------------------------------------------------------------------------- */
const T = {
  eyeHeight:      1.6,
  runSpeed:       7.4,
  runSpeedMax:    15.5,
  runSpeedRamp:   0.7,    // added per 100m
  sprintMul:      1.45,
  // Free-mode WASD walk speed (antechamber, ossuary, arena) and the throttle
  // multiplier for holding back on the rails (corridor) — added for Task 5's
  // dual-mode controller.
  walkSpeed:      5.2,
  brakeMul:       0.35,
  strafeSpeed:    7.2,
  strafeAccel:    40,     // smoothing, higher = snappier
  jumpVelocity:   9.0,    // was 0.15/frame
  gravity:        -26.0,  // was -0.008/frame^2
  jumpCeiling:    1.25,

  fireCooldown:   0.105,
  bulletSpeed:    62,
  bulletLife:     1.6,    // seconds
  // Hit volume is a capsule, not one fat sphere: tight horizontally, where the
  // player is actually aiming, and forgiving vertically, where a low-slung body
  // genuinely spans most of a metre. See Bullet.update().
  hitRadiusXZ:    0.30,
  hitRadiusY:     0.62,
  hitYOffset:     0.15,
  magSize:        60,
  reloadTime:     0.9,

  // Contact is a single decisive strike, not a drain. In an auto-runner the
  // player can never back away, so a damage-over-time grapple has no
  // counterplay: it just spirals. One readable hit per creature instead.
  iFrameTime:     0.30,   // grace between damage events
  backstabDamage: 6,      // what it costs to let one slip wide past you
  lungeRange:     5.0,    // where a creature commits to its pounce
  lungeBoost:     2.1,

  spawnEvery:     8,      // meters between spawn checks
  hallWidth:      10,
  hallHeight:     5,
  segLength:      10,
  segCount:       12,
};

const ENEMY_TYPES = {
  crawler: { hp:3,  speed:4.2, score:100, scale:1.00, body:0x3d7a4d, head:0x4e8f5d, eye:0xffff00, strike:11 },
  brute:   { hp:9,  speed:2.3, score:260, scale:1.55, body:0x7d3a36, head:0x8f4a44, eye:0xff3300, strike:24 },
  // Ranged. Hangs back and forces you to move instead of standing and clicking.
  spitter: { hp:4,  speed:3.0, score:190, scale:0.9,  body:0x673d7d, head:0x8552a0, eye:0xff44ff, strike:9,
             ranged:true, standoff:15, fireEvery:1.9 },
};

/* ----------------------------------------------------------------------------
   3. RENDERER / SCENE
---------------------------------------------------------------------------- */
const canvas   = document.getElementById('gameCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
scene.fog = new THREE.FogExp2(0x0a0a18, 0.036);

const camera = new THREE.PerspectiveCamera(76, innerWidth/innerHeight, 0.1, 400);
camera.rotation.order = 'YXZ';

// The rig carries the player's world position; the camera keeps only the
// look rotation and a small local offset used for screen shake and head bob.
// Separating the two means shake can never corrupt the player's real position.
const rig = new THREE.Object3D();
rig.position.set(0, T.eyeHeight, 0);
rig.add(camera);
scene.add(rig);

/* --- lighting: 3 shadow casters instead of the original 11 -------------- */
const ambientLight = new THREE.AmbientLight(0x16292b, 0.55);
const AMBIENT_BASE = ambientLight.intensity;
scene.add(ambientLight);
const keyLights = [];
const KEY_BASE = 1.15;        // per-light calm intensity, restored by applyDark
let darkFactor = 1;           // 1 = fully lit, ~0 = the Dark has the corridor

for (let i=0;i<3;i++){
  const l = new THREE.PointLight(0x2bf5ff, 1.15, 34, 2);
  l.position.set(0, 4.5, -10 - i*20);
  if (i < 2){ l.castShadow = true; l.shadow.mapSize.set(512,512); l.shadow.bias = -0.004; }
  scene.add(l); keyLights.push(l);
}
const torchLights = [];
for (let i=0;i<6;i++){
  const l = new THREE.PointLight(0xff6600, 0.85, 13, 2);
  l.position.set(i%2 ? 4 : -4, 2.5, -15 - Math.floor(i/2)*20);
  if (i === 0){ l.castShadow = true; l.shadow.mapSize.set(256,256); }
  scene.add(l);
  torchLights.push({ light:l, base:0.85, phase:Math.random()*7 });
}
// Fired from the weapon on every shot; reused rather than reallocated.
const muzzleLight = new THREE.PointLight(0x66ffff, 0, 22, 2);
scene.add(muzzleLight);

/* ----------------------------------------------------------------------------
   4. TEXTURES (procedural, generated once)
---------------------------------------------------------------------------- */
function makeCanvas(size){
  const c = document.createElement('canvas'); c.width = c.height = size;
  return { c, x:c.getContext('2d'), s:size };
}
function finishTex(c, repX, repY){
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
function hullTexture() {
  const { c, x, s } = makeCanvas(512);
  x.fillStyle = '#39434a'; x.fillRect(0, 0, s, s);

  // Plate seams — the horizontal banding is what sells scale and speed.
  x.strokeStyle = 'rgba(14,18,22,.85)'; x.lineWidth = 3;
  for (let y = 0; y < s; y += 128) {
    x.beginPath(); x.moveTo(0, y); x.lineTo(s, y); x.stroke();
    const off = (y / 128 % 2) * 128;
    for (let px = off; px < s; px += 256) {
      x.beginPath(); x.moveTo(px, y); x.lineTo(px, y + 128); x.stroke();
    }
  }
  // Rivets along every seam.
  x.fillStyle = 'rgba(20,26,30,.9)';
  for (let y = 0; y < s; y += 128)
    for (let px = 8; px < s; px += 22) { x.beginPath(); x.arc(px, y + 6, 2.2, 0, 7); x.fill(); }

  // Stencilled bay markings. Deliberately sparse: two per tile reads as
  // signage, a dozen reads as wallpaper.
  x.fillStyle = 'rgba(190,180,120,.30)';
  x.font = 'bold 26px ui-monospace, Menlo, monospace';
  x.fillText('BAY 07', 26, 84);
  x.fillText('D-19',  300, 340);

  // Scorch and staining.
  for (let i = 0; i < 26; i++) {
    const px = Math.random() * s, py = Math.random() * s, r = 20 + Math.random() * 48;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(8,10,12,.5)'); g.addColorStop(1, 'rgba(8,10,12,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = `rgba(16,20,24,${Math.random() * 0.4})`;
    x.fillRect(Math.random() * s, Math.random() * s, Math.random() * 3, Math.random() * 3);
  }
  return finishTex(c, 2, 2);
}

function floorPlateTexture() {
  const { c, x, s } = makeCanvas(512);
  x.fillStyle = '#2b3237'; x.fillRect(0, 0, s, s);
  // Diamond tread.
  x.strokeStyle = 'rgba(16,20,24,.55)'; x.lineWidth = 2;
  for (let i = -s; i < s * 2; i += 24) {
    x.beginPath(); x.moveTo(i, 0);     x.lineTo(i + s, s); x.stroke();
    x.beginPath(); x.moveTo(i + s, 0); x.lineTo(i, s);     x.stroke();
  }
  x.strokeStyle = 'rgba(10,13,16,.8)'; x.lineWidth = 4;
  for (let i = 0; i < s; i += 128) {
    x.beginPath(); x.moveTo(0, i); x.lineTo(s, i); x.stroke();
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, s); x.stroke();
  }
  for (let i = 0; i < 30; i++) {
    const px = Math.random() * s, py = Math.random() * s, r = 10 + Math.random() * 30;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(0,34,40,.4)'); g.addColorStop(1, 'rgba(0,34,40,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  return finishTex(c, 3, 3);
}

function ceilPanelTexture() {
  const { c, x, s } = makeCanvas(512);
  x.fillStyle = '#14181b'; x.fillRect(0, 0, s, s);
  x.strokeStyle = 'rgba(40,48,54,.5)'; x.lineWidth = 2;
  for (let i = 0; i < s; i += 64) {
    x.beginPath(); x.moveTo(0, i); x.lineTo(s, i); x.stroke();
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, s); x.stroke();
  }
  for (let i = 0; i < 180; i++) {
    x.fillStyle = `rgba(24,30,34,${Math.random() * 0.5})`;
    x.beginPath(); x.arc(Math.random() * s, Math.random() * s, Math.random() * 5, 0, 7); x.fill();
  }
  return finishTex(c, 2, 2);
}

function conduitTexture() {
  const { c, x, s } = makeCanvas(256);
  const g = x.createLinearGradient(0, 0, s, 0);
  g.addColorStop(0, '#2e3940'); g.addColorStop(.5, '#4a565e'); g.addColorStop(1, '#2e3940');
  x.fillStyle = g; x.fillRect(0, 0, s, s);
  x.fillStyle = 'rgba(190,150,40,.45)';
  for (let i = 0; i < s; i += 64) x.fillRect(0, i, s, 3);   // hazard banding
  for (let i = 0; i < 120; i++) {
    x.fillStyle = `rgba(120,70,30,${Math.random() * 0.4})`;
    x.beginPath(); x.arc(Math.random() * s, Math.random() * s, Math.random() * 3, 0, 7); x.fill();
  }
  return finishTex(c, 1, 1);
}

// The starfield is one shared texture on one shared material, so Task 4 can
// blot it for every window in the level with a single mutation.
//
// Revised after a screenshot review: the original 0.25-0.9px stars vanished
// once the ACES tonemapper and the ~150px on-screen window size got done
// with them, and the planet-limb gradient was strong and tall enough to read
// as a pale grey lightbox rather than a view. Fewer, much bigger stars for
// contrast; a true-black sky; a dim, crisp-edged sliver of limb low in
// frame; a faint diagonal streak so the pane reads as glass, not paint.
// STAR_MAT itself is also marked toneMapped:false (see below) so none of
// this gets crushed by the renderer's filmic curve.
function makeStarfield() {
  const { c, x } = (() => {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 512;
    return { c: cv, x: cv.getContext('2d') };
  })();
  x.fillStyle = '#000000'; x.fillRect(0, 0, 1024, 512);

  // Faint dust — near-invisible on its own, just enough that the field
  // between the real stars doesn't look perfectly empty.
  for (let i = 0; i < 500; i++) {
    const px = Math.random() * 1024, py = Math.random() * 512;
    const b = 0.10 + Math.random() * 0.16;
    x.fillStyle = `rgba(${Math.round(180 * b)},${Math.round(195 * b)},255,${b})`;
    x.fillRect(px, py, 1, 1);
  }

  // The real stars: few and large enough to survive being shrunk onto a
  // small on-screen pane. Contrast sells a starfield, not point count.
  for (let i = 0; i < 460; i++) {
    const px = Math.random() * 1024, py = Math.random() * 512;
    const r = 1 + Math.random() * 2;
    const b = 0.55 + Math.random() * 0.45;
    x.fillStyle = `rgba(${Math.round(210 * b)},${Math.round(226 * b)},255,${b})`;
    x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }

  // A handful of bright stars with a soft glow halo so at least a few
  // pinpoints read unmistakably even at a glance.
  for (let i = 0; i < 22; i++) {
    const px = Math.random() * 1024, py = Math.random() * 512;
    const glow = x.createRadialGradient(px, py, 0, px, py, 9);
    glow.addColorStop(0, 'rgba(255,255,255,.9)');
    glow.addColorStop(0.3, 'rgba(200,220,255,.35)');
    glow.addColorStop(1, 'rgba(200,220,255,0)');
    x.fillStyle = glow; x.beginPath(); x.arc(px, py, 9, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, 2.2, 0, 7); x.fill();
  }

  // The limb of whatever this station orbits — a thin, dim sliver low in
  // frame with a crisp lit edge, not a wash across the whole pane.
  const g = x.createLinearGradient(0, 460, 0, 512);
  g.addColorStop(0,    'rgba(50,85,130,0)');
  g.addColorStop(0.65, 'rgba(60,100,150,.10)');
  g.addColorStop(1,    'rgba(90,150,200,.25)');
  x.fillStyle = g; x.beginPath();
  x.ellipse(512, 620, 900, 160, 0, Math.PI, 0); x.fill();
  x.strokeStyle = 'rgba(150,195,235,.35)'; x.lineWidth = 1.5;
  x.beginPath(); x.ellipse(512, 620, 900, 160, 0, Math.PI, 0); x.stroke();

  // A faint diagonal streak — the tell that this is a pane of glass and not
  // a painted panel.
  x.save();
  x.globalCompositeOperation = 'lighter';
  const streak = x.createLinearGradient(0, 0, 300, 220);
  streak.addColorStop(0,   'rgba(255,255,255,.05)');
  streak.addColorStop(0.5, 'rgba(255,255,255,.02)');
  streak.addColorStop(1,   'rgba(255,255,255,0)');
  x.fillStyle = streak;
  x.beginPath();
  x.moveTo(0, 0); x.lineTo(260, 0); x.lineTo(60, 512); x.lineTo(0, 512);
  x.closePath(); x.fill();
  x.restore();

  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  // No mipmaps. Stars are 1-3 pixel dots; each mip level averages them further
  // into flat grey, and as the surface recedes or tilts the renderer swaps
  // between levels — so individual stars pop in and out as you move. That is
  // the twinkling. LinearFilter samples the full-resolution texture always,
  // which costs a little sharpness at distance and buys a stable starfield.
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  // Task 4 screenshot review: viewed from the position a player actually
  // runs past a window in (close, and at a shallow angle — see
  // task-4-report.md), the stars minified into a flat, featureless gradient
  // without this. Every OTHER texture in this file goes through finishTex(),
  // which sets this; the starfield builds its own CanvasTexture by hand and
  // had been left without it.
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

const TEX = {
  hull:       hullTexture(),
  floorPlate: floorPlateTexture(),
  ceilPanel:  ceilPanelTexture(),
  conduit:    conduitTexture(),
  stars:      makeStarfield()
};

// NOT transparent. It was flagged transparent only because the original plan
// blotted the stars by animating opacity; that now animates colour instead, so
// the flag was doing nothing but cost. An opaque material marked transparent
// still goes into Three.js's depth-sorted transparent queue, and the two panes
// of a window sit close enough that their sort order flips frame to frame as
// the camera moves — which reads as flicker. Opaque means depth-tested, which
// is stable.
const STAR_MAT = new THREE.MeshBasicMaterial({ map: TEX.stars, fog: false, toneMapped: false });

/* ----------------------------------------------------------------------------
   5. SHARED GEOMETRY + MATERIALS
   The original allocated fresh geometry and materials for every enemy, bullet
   and pickup and never disposed of them. In an *infinite* runner that leaks
   GPU memory forever. Everything reusable is now built exactly once.
---------------------------------------------------------------------------- */
const G = {
  sphere12: new THREE.SphereGeometry(1, 12, 12),
  sphere8:  new THREE.SphereGeometry(1, 8, 8),
  cone:     new THREE.ConeGeometry(1, 1, 8),
  cone6:    new THREE.ConeGeometry(1, 1, 6),
  box:      new THREE.BoxGeometry(1, 1, 1),
  cyl:      new THREE.CylinderGeometry(1, 1, 1, 12),
  torus:    new THREE.TorusGeometry(0.35, 0.05, 8, 18),
};
const M = {
  wall:    new THREE.MeshStandardMaterial({ map:TEX.hull,       roughness:.92, metalness:.12 }),
  floor:   new THREE.MeshStandardMaterial({ map:TEX.floorPlate, roughness:.95, metalness:.05 }),
  ceil:    new THREE.MeshStandardMaterial({ map:TEX.ceilPanel,  roughness:.9,  metalness:.08 }),
  pipe:    new THREE.MeshStandardMaterial({ map:TEX.conduit,    roughness:.6,  metalness:.8  }),
  metal:   new THREE.MeshStandardMaterial({ color:0x3c4c4c, roughness:.7, metalness:.75 }),
  dark:    new THREE.MeshStandardMaterial({ color:0x2a2a2a, roughness:.85, metalness:.4 }),
  support: new THREE.MeshStandardMaterial({ color:0x36464a, roughness:.85, metalness:.3 }),
  glowCyan:new THREE.MeshStandardMaterial({ color:0x00ffff, emissive:0x00ffff, emissiveIntensity:1.6 }),
  strip:     new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: .9,
                                           blending: THREE.AdditiveBlending, depthWrite: false }),
  bolt:    new THREE.MeshBasicMaterial({ color:0xaaffff }),
  boltGlow:new THREE.MeshBasicMaterial({ color:0x00e5ff, transparent:true, opacity:.30,
                                         blending:THREE.AdditiveBlending, depthWrite:false }),
  boltTrail:new THREE.MeshBasicMaterial({ color:0x0099cc, transparent:true, opacity:.10,
                                         blending:THREE.AdditiveBlending, depthWrite:false }),
};
function orbMats(hex){
  return {
    core: new THREE.MeshBasicMaterial({ color:hex }),
    ring: new THREE.MeshBasicMaterial({ color:hex, transparent:true, opacity:.5, blending:THREE.AdditiveBlending, depthWrite:false }),
    glow: new THREE.MeshBasicMaterial({ color:hex, transparent:true, opacity:.22, blending:THREE.AdditiveBlending, depthWrite:false }),
  };
}
const PICKUP_MATS = { ammo: orbMats(0xFFD700), health: orbMats(0x00c24a) };

// Per-enemy-type material sets, built once and shared by every instance.
const ENEMY_MATS = {};
for (const k in ENEMY_TYPES){
  const t = ENEMY_TYPES[k];
  ENEMY_MATS[k] = {
    // A low self-glow is the cheapest way to keep a dark creature legible against
    // a dark corridor without flooding the scene with more lights.
    body: new THREE.MeshStandardMaterial({ color:t.body, roughness:.82, metalness:.2,
                                           emissive:t.body, emissiveIntensity:.18 }),
    head: new THREE.MeshStandardMaterial({ color:t.head, roughness:.82, metalness:.2,
                                           emissive:t.head, emissiveIntensity:.18 }),
    eye:  new THREE.MeshStandardMaterial({ color:t.eye,  emissive:t.eye, emissiveIntensity:2.8 }),
    spike:new THREE.MeshStandardMaterial({ color:0x4a7a5a, roughness:.6 }),
    // Cloned per instance only for the flash; see Enemy.flash().
  };
}

/* ----------------------------------------------------------------------------
   6. LEVEL — streamed corridor segments, recycled forever
---------------------------------------------------------------------------- */
const segments = [];
function buildSegment(z, opts){
  opts = opts || {};
  const g = new THREE.Group();
  const HW = T.hallWidth, HH = T.hallHeight, SL = T.segLength;

  const floorGeo = new THREE.PlaneGeometry(HW, SL, 12, 12);
  const pos = floorGeo.attributes.position;
  for (let i=0;i<pos.count;i++) pos.setZ(i, pos.getZ(i) + (Math.random()-0.5)*0.07);
  floorGeo.computeVertexNormals();
  const floor = new THREE.Mesh(floorGeo, M.floor);
  floor.rotation.x = -Math.PI/2; floor.receiveShadow = true; g.add(floor);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(HW, SL), M.ceil);
  ceil.rotation.x = Math.PI/2; ceil.position.y = HH; ceil.receiveShadow = true; g.add(ceil);

  const wallGeo = new THREE.PlaneGeometry(SL, HH, 6, 3);
  const wl = new THREE.Mesh(wallGeo, M.wall);
  wl.rotation.y = Math.PI/2; wl.position.set(-HW/2, HH/2, 0);
  wl.receiveShadow = wl.castShadow = true; g.add(wl);
  const wr = new THREE.Mesh(wallGeo, M.wall);
  wr.rotation.y = -Math.PI/2; wr.position.set(HW/2, HH/2, 0);
  wr.receiveShadow = wr.castShadow = true; g.add(wr);

  // --- decoration. Rolled once at build time and kept: recycled segments keep
  // their identity, which reads as a real place rather than random noise.
  if (Math.random() > 0.4){
    const fix = new THREE.Mesh(G.cyl, M.metal);
    fix.scale.set(0.35, 0.15, 0.35);
    fix.position.set(0, HH-0.08, 0); fix.castShadow = true; g.add(fix);
    const glow = new THREE.Mesh(G.cyl, M.glowCyan);
    glow.scale.set(0.25, 0.1, 0.25);
    glow.position.set(0, HH-0.14, 0); g.add(glow);
  }
  if (Math.random() > 0.3){
    for (const side of [-1, 1]){
      const p = new THREE.Mesh(G.cyl, M.pipe);
      p.scale.set(0.18, SL, 0.18); p.rotation.x = Math.PI/2;
      p.position.set(side*(HW/2 - 0.25), 3.8, 0);
      p.castShadow = p.receiveShadow = true; g.add(p);
      const sp = new THREE.Mesh(G.cyl, M.pipe);
      sp.scale.set(0.08, SL, 0.08); sp.rotation.x = Math.PI/2;
      sp.position.set(side*(HW/2 - 0.25), 3.3, 0); g.add(sp);
      for (let j=0;j<3;j++){
        const jt = new THREE.Mesh(G.sphere8, M.metal);
        jt.scale.setScalar(0.22);
        jt.position.set(side*(HW/2 - 0.25), 3.8, -SL/2 + j*SL/2);
        jt.castShadow = true; g.add(jt);
      }
    }
  }
  // Emergency strip lighting, replacing the wall torches. Every strip in a
  // segment shares ONE cloned material (cloned once per segment, not once per
  // strip): Task 4's applyDark() writes one opacity per segment — the
  // pre-brighten on a surviving pool during TELL, versus a dead pool during
  // SURGE — and the two strips in a segment always share that same value.
  // Sharing the clone within a segment (instead of the original global
  // M.strip, or a fresh clone per strip) fixes the real bug — every strip in
  // the corridor sharing one material meant the last segment processed each
  // frame stomped the opacity of every other one — for half the extra
  // materials, which matters on this project's swiftshader-backed headless
  // test runs.
  // Roughly two thirds of segments get lighting. The unlit third is deliberate:
  // gaps are what make "be standing at a lit segment when the surge lands" a
  // real demand rather than a formality. But the roll is un-seeded, so the
  // segment the player SPAWNS on came up dark about a third of the time — and
  // an unlit spawn means taking Dark attrition at 0m, before the player has
  // done anything at all. opts.lit forces the roll for segments that must not
  // be dark.
  const strips = [];
  if (opts.lit === true || (opts.lit !== false && Math.random() > 0.35)) {
    const stripMat = M.strip.clone();
    // A window segment keeps its strip off the glass wall. Screenshot review
    // for Task 4 found the strip housing sitting almost exactly on top of the
    // window in screen space, occluding the earliest and UI-free half of the
    // surge tell (the starfield blotting out).
    const sides = opts.window ? [1] : [-1, 1];
    for (const side of sides) {
      const housing = new THREE.Mesh(G.box, M.dark);
      housing.scale.set(0.12, 0.16, SL * 0.6);
      housing.position.set(side * (HW / 2 - 0.12), 2.65, 0);
      g.add(housing);
      const strip = new THREE.Mesh(G.box, stripMat);
      strip.scale.set(0.05, 0.09, SL * 0.55);
      strip.position.set(side * (HW / 2 - 0.19), 2.65, 0);
      g.add(strip);
      strips.push(strip);
    }

    // The pool's actual light. The strips are MeshBasicMaterial — they glow but
    // illuminate nothing, so without this the floor of a "safe pool" is as black
    // as the dark around it and "stand in the light" has nothing to stand in.
    // Only lit segments get one, so the light count stays tied to the pools the
    // Dark actually knows about.
    const pool = new THREE.PointLight(0xffc98a, 0.85, 15, 2);
    pool.position.set(0, 3.0, 0);
    g.add(pool);
    g.userData.poolLight = pool;
  }
  g.userData.strips = strips;

  if (Math.random() > 0.6){
    for (const side of [-1, 1]){
      const s = new THREE.Mesh(G.box, M.support);
      s.scale.set(0.2, HH, 0.3);
      s.position.set(side*(HW/2 - 0.15), HH/2, 0); s.castShadow = true; g.add(s);
    }
  }

  // The viewport. One wall only, so the corridor keeps an asymmetry that
  // makes direction readable.
  let windowMesh = null;
  if (opts.window) {
    // The frame sits BEHIND the glass, not flush with it. Its front face used
    // to land at exactly the glass plane's x, which is textbook z-fighting:
    // the depth buffer cannot order two coplanar surfaces, so it picks
    // differently patch by patch and frame by frame. On screen that reads as
    // the window dissolving into a flickering blocky mosaic.
    const frame = new THREE.Mesh(G.box, M.metal);
    frame.scale.set(0.22, 2.3, SL * 0.8);
    frame.position.set(-HW / 2 - 0.02, 2.3, 0);   // front face at -HW/2 + 0.09
    g.add(frame);

    // Glass a clear 0.13 in front of that face. Deliberately generous: a hair
    // of separation still fights once the camera is close and the angle is
    // shallow, which is exactly how a player passes a corridor window.
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(SL * 0.74, 1.9), STAR_MAT);
    glass.rotation.y = Math.PI / 2;
    glass.position.set(-HW / 2 + 0.22, 2.3, 0);
    g.add(glass);
    windowMesh = glass;

    // NOTE: a second, angled "chamfer" pane used to sit here, added so a sliver
    // of starfield would be visible from the corridor centreline. It shared
    // STAR_MAT with the flush pane, so the same starfield was drawn twice at
    // two different angles, overlapping — which read as a doubled, wrongly
    // rotated image and gave the two panes yet another chance to fight for
    // depth. Removed. One window, one pane. If the tell needs to be readable
    // from further back, the answer is a bigger window, not a second copy of
    // this one.

    // Starlight spill — the light the Dark must physically cross.
    const spill = new THREE.PointLight(0x9fc4ff, 0.75, 12, 2);
    spill.position.set(-HW / 2 + 1.2, 2.2, 0);
    g.add(spill);
    g.userData.spill = spill;
  }

  g.position.z = z;
  scene.add(g);
  return { group:g, z, window: windowMesh, strips };
}
// Roughly every third segment gets a window onto the starfield, so the Dark's
// earliest tell (the stars blotting out) has real glass to act on. Task 10's
// beat generator will take over placement properly later; this just needs to
// be real and visible now.
// The first two segments are force-lit: the player spawns on segment 0 and
// reaches segment 1 within two seconds, and neither should ever start them in
// the dark. Everything past that rolls normally.
for (let i=0;i<T.segCount;i++)
  segments.push(buildSegment(-i*T.segLength, { window: i % 3 === 0, lit: i < 2 ? true : undefined }));

/* ----------------------------------------------------------------------------
   7. THE DARK — wiring the surge state machine into the corridor.
---------------------------------------------------------------------------- */
// One pool per segment that actually has working lights. Called after every
// recycle, because a recycled segment is at a new z and its pool must follow.
function syncPools(dark) {
  dark.clearPools();
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (!s.strips || !s.strips.length) continue;
    dark.registerPool({ id: 'seg' + i, x: 0, z: s.z, radius: T.segLength * 0.62 });
  }
}

// How much of the corridor's GLOBAL lighting survives, by state. Without this a
// "surge" only dimmed the strip lights while the three key lights and the
// ambient term kept the corridor fully navigable — the light budget never
// actually collapsed, so the Dark was never dark. Spec §2: most sources die.
function globalLightFactor(state) {
  return state === 'SURGE' ? 0.07
       : state === 'TELL'  ? 0.72
       : state === 'RECOVERY' ? 0.55
       : 1.0;
}

function applyDark(dark, dt) {
  const ease = Math.min(1, 6 * dt);

  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (!s.strips || !s.strips.length) continue;
    const b = dark.poolBrightness('seg' + i);
    for (const strip of s.strips) strip.material.opacity = 0.9 * b;
    if (s.group.userData.spill) s.group.userData.spill.intensity = 0.75 * b;
    // The pool light is the whole point of a surviving pool: it is the only
    // thing still lighting floor the player can stand on.
    if (s.group.userData.poolLight) s.group.userData.poolLight.intensity = 0.85 * b;
  }

  // Collapse the global lighting. Eased rather than snapped so the tell reads as
  // the lights failing rather than a cut to black.
  const gf = globalLightFactor(dark.state);
  darkFactor += (gf - darkFactor) * ease;
  ambientLight.intensity = AMBIENT_BASE * darkFactor;
  for (let i = 0; i < keyLights.length; i++) {
    keyLights[i].intensity = KEY_BASE * darkFactor;
  }
  // The stars blacken as the Dark crosses the glass. This is the earliest tell
  // in the game and the only one that needs no UI at all.
  //
  // Drive COLOUR, not opacity. On a MeshBasicMaterial the colour multiplies the
  // map, so fading it toward black genuinely darkens the starfield. Fading
  // opacity instead makes the glass *transparent*, revealing the lit scene
  // behind it — the window would get brighter at exactly the moment the
  // corridor is supposed to be at its darkest. That matters most in the arena,
  // which is an entire wall of this material.
  const k = (dark.state === 'BLOT' || dark.state === 'TELL') ? 0.30
          : (dark.state === 'SURGE') ? 0.03
          : 1.0;
  const c = STAR_MAT.color;
  c.setRGB(c.r + (k - c.r) * ease,
           c.g + (k - c.g) * ease,
           c.b + (k - c.b) * ease);
}

/* --- exports ------------------------------------------------------------- */
root.T = T;
root.ENEMY_TYPES = ENEMY_TYPES;
root.canvas = canvas;
root.renderer = renderer;
root.scene = scene;
root.camera = camera;
root.rig = rig;
root.keyLights = keyLights;
root.ambientLight = ambientLight;
root.torchLights = torchLights;
root.muzzleLight = muzzleLight;
root.TEX = TEX;
root.G = G;
root.M = M;
root.PICKUP_MATS = PICKUP_MATS;
root.ENEMY_MATS = ENEMY_MATS;
root.segments = segments;
root.buildSegment = buildSegment;
root.World = { TEX, G, M, segments, buildSegment, makeStarfield, STAR_MAT, syncPools, applyDark };
// Live getter, not a snapshot: darkFactor is a primitive, so a plain copy across
// the module boundary would read stale forever. Must come AFTER root.World is
// assigned — defining a property on it earlier throws and silently kills every
// export below it.
Object.defineProperty(root.World, 'darkFactor', { get: () => darkFactor });
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
