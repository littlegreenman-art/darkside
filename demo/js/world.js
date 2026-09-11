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
scene.add(new THREE.AmbientLight(0x16292b, 0.55));
const keyLights = [];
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
function stoneTexture(){
  const {c,x,s} = makeCanvas(512);
  const g = x.createLinearGradient(0,0,s,s);
  g.addColorStop(0,'#2a4a4a'); g.addColorStop(.5,'#183434'); g.addColorStop(1,'#2a4a4a');
  x.fillStyle = g; x.fillRect(0,0,s,s);
  // Masonry courses — gives the walls a readable sense of scale and speed.
  x.strokeStyle = 'rgba(6,14,14,.65)'; x.lineWidth = 3;
  const bh = 64;
  for (let row=0; row*bh<s; row++){
    const y = row*bh, off = (row%2)*64;
    x.beginPath(); x.moveTo(0,y); x.lineTo(s,y); x.stroke();
    for (let bx=off; bx<s; bx+=128){ x.beginPath(); x.moveTo(bx,y); x.lineTo(bx,y+bh); x.stroke(); }
  }
  for (let i=0;i<3000;i++){
    x.fillStyle = `rgba(10,20,20,${Math.random()*0.4})`;
    x.fillRect(Math.random()*s, Math.random()*s, Math.random()*3, Math.random()*3);
  }
  for (let i=0;i<170;i++){
    x.fillStyle = `rgba(22,66,44,${Math.random()*0.32})`;
    x.beginPath(); x.arc(Math.random()*s, Math.random()*s, Math.random()*9+2, 0, 7); x.fill();
  }
  x.strokeStyle = 'rgba(4,9,9,.6)'; x.lineWidth = 1;
  for (let i=0;i<34;i++){
    x.beginPath(); let px=Math.random()*s, py=Math.random()*s; x.moveTo(px,py);
    for (let k=0;k<4;k++){ px += (Math.random()-.5)*90; py += (Math.random()-.5)*90; x.lineTo(px,py); }
    x.stroke();
  }
  return finishTex(c, 2, 2);
}
function floorTexture(){
  const {c,x,s} = makeCanvas(512);
  x.fillStyle = '#17302f'; x.fillRect(0,0,s,s);
  x.strokeStyle = 'rgba(8,18,18,.55)'; x.lineWidth = 2;
  for (let i=0;i<s;i+=64) for (let j=0;j<s;j+=64) x.strokeRect(i,j,64,64);
  for (let i=0;i<46;i++){
    const px=Math.random()*s, py=Math.random()*s, r=Math.random()*32+10;
    const g = x.createRadialGradient(px,py,0,px,py,r);
    g.addColorStop(0,'rgba(0,46,56,.45)'); g.addColorStop(1,'rgba(0,46,56,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px,py,r,0,7); x.fill();
  }
  for (let i=0;i<2200;i++){
    x.fillStyle = `rgba(5,15,15,${Math.random()*0.5})`;
    x.fillRect(Math.random()*s, Math.random()*s, Math.random()*2, Math.random()*2);
  }
  return finishTex(c, 3, 3);
}
function ceilingTexture(){
  const {c,x,s} = makeCanvas(512);
  x.fillStyle = '#090909'; x.fillRect(0,0,s,s);
  for (let i=0;i<130;i++){
    x.fillStyle = `rgba(24,18,12,${Math.random()*0.3})`;
    x.fillRect(0, Math.random()*s, Math.random()*s, 1);
  }
  for (let i=0;i<220;i++){
    x.fillStyle = `rgba(15,25,20,${Math.random()*0.4})`;
    x.beginPath(); x.arc(Math.random()*s, Math.random()*s, Math.random()*5, 0, 7); x.fill();
  }
  return finishTex(c, 2, 2);
}
function pipeTexture(){
  const {c,x,s} = makeCanvas(256);
  const g = x.createLinearGradient(0,0,s,0);
  g.addColorStop(0,'#3d4d4d'); g.addColorStop(.5,'#5a6b6b'); g.addColorStop(1,'#3d4d4d');
  x.fillStyle = g; x.fillRect(0,0,s,s);
  for (let i=0;i<140;i++){
    x.fillStyle = `rgba(139,69,19,${Math.random()*0.5})`;
    x.beginPath(); x.arc(Math.random()*s, Math.random()*s, Math.random()*4, 0, 7); x.fill();
  }
  return finishTex(c, 1, 1);
}

const TEX = {
  stone: stoneTexture(), floor: floorTexture(),
  ceil:  ceilingTexture(), pipe:  pipeTexture(),
};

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
  wall:    new THREE.MeshStandardMaterial({ map:TEX.stone, roughness:.92, metalness:.12 }),
  floor:   new THREE.MeshStandardMaterial({ map:TEX.floor, roughness:.95, metalness:.05 }),
  ceil:    new THREE.MeshStandardMaterial({ map:TEX.ceil,  roughness:.9,  metalness:.08 }),
  pipe:    new THREE.MeshStandardMaterial({ map:TEX.pipe,  roughness:.6,  metalness:.8  }),
  metal:   new THREE.MeshStandardMaterial({ color:0x3c4c4c, roughness:.7, metalness:.75 }),
  dark:    new THREE.MeshStandardMaterial({ color:0x2a2a2a, roughness:.85, metalness:.4 }),
  support: new THREE.MeshStandardMaterial({ color:0x36464a, roughness:.85, metalness:.3 }),
  glowCyan:new THREE.MeshStandardMaterial({ color:0x00ffff, emissive:0x00ffff, emissiveIntensity:1.6 }),
  flame:   new THREE.MeshBasicMaterial({ color:0xffaa44, transparent:true, opacity:.85,
                                         blending:THREE.AdditiveBlending, depthWrite:false }),
  flameCore:new THREE.MeshBasicMaterial({ color:0xfff0c0, transparent:true, opacity:.9,
                                          blending:THREE.AdditiveBlending, depthWrite:false }),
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
function buildSegment(z){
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
  if (Math.random() > 0.5){
    const flames = [];
    for (const side of [-1, 1]){
      const sc = new THREE.Mesh(G.box, M.dark);
      sc.scale.set(0.3, 0.4, 0.15);
      sc.position.set(side*(HW/2 - 0.2), 2.5, 0); sc.castShadow = true; g.add(sc);
      const fl = new THREE.Mesh(G.cone6, M.flame);
      fl.scale.set(0.10, 0.34, 0.10);
      fl.position.set(side*(HW/2 - 0.26), 2.68, 0); g.add(fl);
      const core = new THREE.Mesh(G.cone6, M.flameCore);
      core.scale.set(0.05, 0.20, 0.05);
      core.position.set(side*(HW/2 - 0.26), 2.62, 0); g.add(core);
      flames.push(fl, core);
    }
    g.userData.flames = flames;
  }
  if (Math.random() > 0.6){
    for (const side of [-1, 1]){
      const s = new THREE.Mesh(G.box, M.support);
      s.scale.set(0.2, HH, 0.3);
      s.position.set(side*(HW/2 - 0.15), HH/2, 0); s.castShadow = true; g.add(s);
    }
  }

  g.position.z = z;
  scene.add(g);
  return { group:g, z };
}
for (let i=0;i<T.segCount;i++) segments.push(buildSegment(-i*T.segLength));

/* --- exports ------------------------------------------------------------- */
root.T = T;
root.ENEMY_TYPES = ENEMY_TYPES;
root.canvas = canvas;
root.renderer = renderer;
root.scene = scene;
root.camera = camera;
root.rig = rig;
root.keyLights = keyLights;
root.torchLights = torchLights;
root.muzzleLight = muzzleLight;
root.TEX = TEX;
root.G = G;
root.M = M;
root.PICKUP_MATS = PICKUP_MATS;
root.ENEMY_MATS = ENEMY_MATS;
root.segments = segments;
root.buildSegment = buildSegment;
root.World = { TEX, G, M, segments, buildSegment };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
