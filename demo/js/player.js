(function (root) {
"use strict";
/* ----------------------------------------------------------------------------
   12. WEAPON VIEWMODEL — the original had no on-screen weapon at all.
   A visible gauntlet that recoils, bobs and reloads sells every input.
---------------------------------------------------------------------------- */
const weapon = new THREE.Group();
{
  // Kept deliberately small: at FOV 76 a viewmodel this close fills a quarter
  // of the screen if you let it. It should frame the action, not block it.
  const steelMat = new THREE.MeshStandardMaterial({
    color:0x232d30, roughness:.6, metalness:.8, emissive:0x060c0e, emissiveIntensity:1 });
  const brassMat = new THREE.MeshStandardMaterial({
    color:0x4a3a16, roughness:.5, metalness:.85, emissive:0x0f0b03, emissiveIntensity:1 });

  const arm = new THREE.Mesh(G.box, steelMat);
  arm.scale.set(0.070, 0.062, 0.34); arm.position.set(0, 0, -0.15);
  weapon.add(arm);

  // Brass banding along the forearm, not a disc facing the camera.
  for (const [z, r, h] of [[-0.02, 0.062, 0.030], [-0.15, 0.058, 0.024], [-0.27, 0.050, 0.028]]){
    const band = new THREE.Mesh(G.cyl, brassMat);
    band.scale.set(r, h, r); band.rotation.x = Math.PI/2; band.position.set(0, 0, z);
    weapon.add(band);
  }

  const knuckle = new THREE.Mesh(G.box, steelMat);
  knuckle.scale.set(0.078, 0.058, 0.075); knuckle.position.set(0, -0.004, -0.30);
  weapon.add(knuckle);

  for (const [sx, sy] of [[-0.042, 0.030], [0.042, 0.030], [-0.042, -0.030], [0.042, -0.030]]){
    const prong = new THREE.Mesh(G.cone, steelMat);
    prong.scale.set(0.013, 0.12, 0.013);
    prong.position.set(sx, sy, -0.38); prong.rotation.x = -Math.PI/2;
    weapon.add(prong);
  }

  const orbMat = new THREE.MeshBasicMaterial({ color:0x9cffff });
  const orb = new THREE.Mesh(G.sphere12, orbMat);
  orb.scale.setScalar(0.030); orb.position.set(0, 0.002, -0.41);
  weapon.add(orb);

  const halo = new THREE.Mesh(G.sphere8, new THREE.MeshBasicMaterial({
    color:0x00ffff, transparent:true, opacity:.3, blending:THREE.AdditiveBlending, depthWrite:false }));
  halo.scale.setScalar(0.044); halo.position.copy(orb.position);
  weapon.add(halo);

  // A tiny light rides on the gauntlet so it stays legible in pitch-black
  // stretches of corridor, and throws its own glow on the walls.
  const wLight = new THREE.PointLight(0x55eeff, 0.22, 1.3, 2);
  wLight.position.set(0, 0.03, -0.4);
  weapon.add(wLight);

  // Bottom-right, angled in, deliberately small: it should frame the corridor
  // and sell the recoil without eating a quarter of the viewport.
  weapon.position.set(0.30, -0.245, -0.50);
  weapon.rotation.set(-0.04, 0.10, 0.02);
  weapon.scale.setScalar(0.62);
  weapon.renderOrder = 10;
  weapon.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  weapon.userData = { orb, orbMat, halo, light:wLight };
  camera.add(weapon);
}
const wpn = { recoil:0, bobT:0, sway:new THREE.Vector2(), reloadT:0 };

/* ----------------------------------------------------------------------------
   13. INPUT
---------------------------------------------------------------------------- */
const keys = {};
// yaw/pitch are primitives read and reset from main.js's resetRun(). A plain
// `let` here would only ever export a one-time snapshot (root.yaw = yaw
// copies the *value*, not a live binding), so main.js would see a value that
// never updates. Making them properties of `root` (== window) from the start
// means the bare identifiers below resolve to that same live global in every
// file, exactly like top-level `let` bindings shared across classic scripts.
root.yaw = 0; root.pitch = 0;
const SENS = 0.0021;

addEventListener('keydown', e => {
  if (e.code === 'Space'){ e.preventDefault(); }
  if (keys[e.code]) return;              // ignore auto-repeat
  keys[e.code] = true;
  if (e.code === 'KeyM'){ Sound.init(); setAudioButton(Sound.toggle()); return; }
  if (!game.running) return;
  if (e.code === 'Space') jump();
  if (e.code === 'KeyR')  startReload();
  if (e.code === 'KeyQ')  startOverdrive();
  // ESC only ever pauses. The browser releases pointer lock on ESC too, and a
  // toggle here would re-request the lock in the same tick — which Chrome
  // rejects, leaving the game un-paused with no cursor.
  if (e.code === 'Escape') pauseGame();
});
addEventListener('keyup', e => { keys[e.code] = false; });

addEventListener('mousemove', e => {
  if (document.pointerLockElement !== canvas || !game.running || game.paused) return;
  yaw   -= e.movementX * SENS;
  pitch -= e.movementY * SENS;
  pitch = Math.max(-Math.PI/3, Math.min(Math.PI/3, pitch));
  // Weapon sway trails the mouse a frame behind the camera.
  wpn.sway.x += e.movementX * 0.00035;
  wpn.sway.y += e.movementY * 0.00035;
});

// Same live-binding concern as yaw/pitch above: main.js's updateWorld() reads
// mouseDown every frame, so it must be a real global, not a snapshot.
root.mouseDown = false;
canvas.addEventListener('mousedown', e => { if (e.button === 0) mouseDown = true; });
addEventListener('mouseup',   e => { if (e.button === 0) mouseDown = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseDown = false;
                                 if (game.running && !game.over && !game.choosing) pauseGame(); });

canvas.addEventListener('click', () => {
  if (!game.running || game.over) return;
  if (document.pointerLockElement !== canvas) canvas.requestPointerLock();
});

// Chrome refuses a re-lock for about a second after the user pressed ESC. If
// that happens on resume, drop straight back to the pause screen so the player
// can click again — rather than running with dead mouse-look.
document.addEventListener('pointerlockerror', () => {
  if (game.running && !game.over && !game.paused){
    game.paused = false;
    pauseGame();
  }
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement !== canvas && game.running && !game.over && !game.paused && !game.choosing) pauseGame();
});

document.getElementById('audioBtn').addEventListener('click', e => {
  e.stopPropagation();
  setAudioButton(Sound.toggle());
  canvas.focus();
});
function setAudioButton(on){
  document.getElementById('audioBtn').textContent = on ? '🔊 AUDIO ON' : '🔇 AUDIO OFF';
}

/* ----------------------------------------------------------------------------
   14. PLAYER ACTIONS
---------------------------------------------------------------------------- */
function jump(){
  if (!game.grounded || game.over) return;
  game.grounded = false;
  game.vy = T.jumpVelocity;
  Sound.jump();
}

function startReload(){
  if (game.over || game.reloading > 0) return;
  // Deep Well (fix round 1, ported from v3-requiem): magazine size is a
  // build stat now, not the flat T.magSize.
  if (game.ammo >= game.stat.magSize || game.reserve <= 0) return;
  game.reloading = T.reloadTime;
  wpn.reloadT = T.reloadTime;
  Sound.reload();
  document.getElementById('reloadBar').style.display = 'block';
}
function finishReload(){
  const need = game.stat.magSize - game.ammo;
  const take = Math.min(need, game.reserve);
  game.ammo += take; game.reserve -= take;
  document.getElementById('reloadBar').style.display = 'none';
  updateHUD();
}

function shoot(){
  if (game.over || game.fireTimer > 0 || game.reloading > 0) return;
  if (game.ammo <= 0){
    Sound.dryFire();
    game.fireTimer = 0.28;
    toast('RELOAD', 'warn');
    return;
  }
  // Overdrive doesn't consume the magazine: running dry two seconds into your
  // power window would be the single most deflating thing the game could do.
  if (!game.odActive) game.ammo--;
  game.shots++;
  // Quicksilver Coil (fix round 1, ported from v3-requiem): fire cooldown is
  // a build stat now, not the flat T.fireCooldown. Overdrive's fire-rate
  // multiplier (v2/Arcade, kept as-is) still applies on top of it.
  game.fireTimer = game.stat.fireCooldown * (game.odActive ? ARC.odFireMul : 1);

  // Fire from the gauntlet, but aim at where the crosshair actually points.
  // Firing straight down the muzzle's own axis would put shots ~0.2 units
  // right of the reticle at every range — the crosshair would be a lie.
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const camPos = new THREE.Vector3();
  camera.getWorldPosition(camPos);
  const convergePoint = camPos.addScaledVector(dir, 26);
  const muzzle = new THREE.Vector3();
  weapon.userData.orb.getWorldPosition(muzzle);
  const aim = convergePoint.sub(muzzle).normalize();
  // Spawn clear of the near plane: a glowing sphere born 0.4 units from the
  // eye fills the entire screen on the frame it appears.
  const spawn = muzzle.addScaledVector(aim, 1.4);

  // Forked Tongue (fix round 1, ported from v3-requiem): fire additional
  // bolts on a symmetric spread around the aim line.
  const shots = 1 + game.stat.split;
  const right = new THREE.Vector3().crossVectors(aim, new THREE.Vector3(0,1,0)).normalize();
  for (let i=0;i<shots;i++){
    const offset = shots === 1 ? 0 : (i - (shots-1)/2) * 0.055;
    const d = aim.clone().addScaledVector(right, offset).normalize();
    game.bullets.push(new Bullet(spawn, d));
  }

  wpn.recoil = 1;
  addShake(0.035);
  muzzleLight.position.copy(muzzle);
  muzzleLight.intensity = 7;
  Sound.shoot();

  const ch = document.getElementById('crosshair');
  ch.style.transform = 'translate(-50%,-50%) scale(1.35)';
  setTimeout(()=>{ ch.style.transform = 'translate(-50%,-50%) scale(1)'; }, 70);

  updateHUD();
  if (game.ammo === 0) startReload();
}

function damagePlayer(amount, isContact){
  if (game.over) return;
  // Contact damage is continuous; i-frames only gate the *feedback* so the
  // screen isn't strobing 60 times a second while a crawler chews on you.
  game.health -= amount;
  if (!isContact || game.iFrames <= 0){
    game.iFrames = T.iFrameTime;
    Sound.hurt();
    addShake(isContact ? 0.16 : 0.3);
    flashDamage();
    const hd = document.getElementById('healthDial');
    hd.classList.remove('hurt'); void hd.offsetWidth; hd.classList.add('hurt');
  }
  updateHUD();
  if (game.health <= 0){ game.health = 0; gameOver(); }
}

root.weapon = weapon;
root.wpn = wpn;
root.keys = keys;
root.SENS = SENS;
// yaw, pitch and mouseDown are already live globals (assigned above); nothing
// further to export for them.
root.setAudioButton = setAudioButton;
root.jump = jump;
root.startReload = startReload;
root.finishReload = finishReload;
root.shoot = shoot;
root.damagePlayer = damagePlayer;
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
