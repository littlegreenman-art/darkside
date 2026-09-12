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
  // Dash: KeyE always triggers it. ShiftLeft is dual-bound — in free mode
  // (antechamber/ossuary/arena) it's the dash; in rails mode (corridor) it's
  // read continuously as sprint by Player.update, so it must NOT also fire
  // a dash there or holding it would drain both charges in ~2 seconds.
  if (e.code === 'KeyE') Player.dash();
  if (e.code === 'ShiftLeft' && Player.mode === Player.MODE_FREE) Player.dash();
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
  if (!game.hasGauntlet) return;   // Act 1 is unarmed by design (spec §3, §10.1)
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
  if (Player.iFrames > 0) return;   // dash i-frames absorb everything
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

/* ----------------------------------------------------------------------------
   15. MOVEMENT CONTROLLER — two modes on one object.
   MODE_FREE: camera-relative WASD, for the antechamber, ossuary and the boss
   arena — quiet rooms where being carried forward would be absurd.
   MODE_RAILS: the corridor auto-runner, forward-locked with a strafe throttle
   — this is the original v2 movement, ported verbatim into a branch here.
   The switch between the two is a deliberate story beat (spec 3), not a
   hidden implementation detail.

   Dash: 2 charges, 1.2s recharge per charge, 0.22s of i-frames. It exists
   because Phase 3 of the boss fight gives the player a 0.6s tell to reposition
   into a shrinking pool of light — without a burst of speed and a moment of
   invulnerability that ask is not survivable. Phase-dash (granted by the
   game's ending, Task 14) additionally suppresses Dark attrition for the
   duration of the dash, so a well-timed dash can carry the player through
   darkness a normal dash could not.
---------------------------------------------------------------------------- */
const MODE_FREE = 'free', MODE_RAILS = 'rails';

const Player = {
  MODE_FREE, MODE_RAILS,
  mode: MODE_RAILS,
  dashMax: 2,
  dashCharges: 2,
  dashCooldown: 1.2,
  _recharge: 0,
  iFrames: 0,
  phaseDash: false,
  _dashTime: 0,

  setMode(m){ this.mode = m; },
  grantPhaseDash(){ this.phaseDash = true; },

  // Consumes a charge, grants 0.22s of i-frames and a speed burst along
  // whatever direction the player is currently moving (or forward, if none).
  // No-op — not a negative-charge crash — only when no charge is available
  // (per the task-5 interface contract). Calling it again while already
  // mid-dash is allowed: it simply re-arms the burst/i-frame window and
  // spends another charge, so a player with 2 charges can chain them back
  // to back for a longer escape.
  dash(){
    if (this.dashCharges <= 0) return false;
    this.dashCharges--;
    this._dashTime = 0.22;
    this.iFrames = 0.22;
    if (root.Sound && root.Sound.dash) root.Sound.dash();
    return true;
  },

  // True only while the player is mid-dash AND holds the phase-dash upgrade —
  // the sole condition under which the Dark does not bite (see main.js's
  // frame loop, which reads this before calling dark.tickPlayer).
  immuneToDark(){ return this.phaseDash && this._dashTime > 0; },

  update(dt, keys){
    const g = root.game, rig = root.rig, T = root.T;
    keys = keys || root.keys || {};

    // Dash / i-frame timers and charge recharge. Deliberately driven by the
    // raw per-frame dt, not the bullet-time-scaled mdt below: Overdrive slows
    // the world, not the player's own reflexes or their dash's cooldown.
    if (this.iFrames > 0)   this.iFrames -= dt;
    if (this._dashTime > 0) this._dashTime -= dt;
    if (this.dashCharges < this.dashMax){
      this._recharge += dt;
      if (this._recharge >= this.dashCooldown){ this._recharge = 0; this.dashCharges++; }
    }
    const boost = this._dashTime > 0 ? 3.4 : 1;

    // Bullet time has to slow the player's MOVEMENT too — only aim, fire rate
    // and reload stay at full speed (ported from the v2 updatePlayer this
    // replaces).
    const mdt = dt * g.timeScale;

    let wantX = 0, wantZ = 0;
    if (keys['KeyA'] || keys['ArrowLeft'])  wantX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) wantX += 1;

    let moveSpeed = 0;   // used below to pace footsteps / weapon bob

    if (this.mode === MODE_FREE){
      if (keys['KeyW'] || keys['ArrowUp'])   wantZ -= 1;
      if (keys['KeyS'] || keys['ArrowDown']) wantZ += 1;
      const sp = T.walkSpeed * boost;
      // Movement is camera-relative so W always means "the way I'm looking".
      const cyaw = camera.rotation.y;
      const fx = -Math.sin(cyaw), fz = -Math.cos(cyaw);
      const rx =  Math.cos(cyaw), rz = -Math.sin(cyaw);
      const mag = Math.hypot(wantX, wantZ);
      rig.position.x += (fx * -wantZ + rx * wantX) * sp * mdt;
      rig.position.z += (fz * -wantZ + rz * wantX) * sp * mdt;
      moveSpeed = mag * sp;
    } else {
      // Rails: forward run + gradual speed ramp (v2 section 1, unchanged).
      g.speed = Math.min(T.runSpeedMax, T.runSpeed + Math.floor(g.distance/100)*T.runSpeedRamp);
      const sprint = keys['ShiftLeft'] || keys['ShiftRight'];
      const brake  = keys['KeyS'] || keys['ArrowDown'];
      const thr = brake ? T.brakeMul : (sprint ? T.sprintMul : 1);
      const fwd = Math.max(0, g.speed * thr * boost);
      rig.position.z -= fwd * mdt;
      g.distance     += fwd * mdt;
      moveSpeed = fwd;

      // Strafe with acceleration so direction changes have weight.
      const target = wantX * T.strafeSpeed;
      g.vx += (target - g.vx) * Math.min(1, T.strafeAccel * dt);
      rig.position.x += g.vx * mdt;
      const lim = T.hallWidth/2 - 1;
      if (rig.position.x < -lim){ rig.position.x = -lim; g.vx = 0; }
      if (rig.position.x >  lim){ rig.position.x =  lim; g.vx = 0; }
    }

    // Jump / gravity — unchanged, lifted verbatim from the v2 updatePlayer.
    if (!g.grounded){
      g.vy += T.gravity*mdt;
      rig.position.y += g.vy*mdt;
      if (rig.position.y > T.eyeHeight + T.jumpCeiling){
        rig.position.y = T.eyeHeight + T.jumpCeiling;
        g.vy = Math.min(g.vy, 0);
      }
      if (rig.position.y <= T.eyeHeight){
        rig.position.y = T.eyeHeight; g.vy = 0; g.grounded = true; Sound.land(); addShake(0.05);
      }
    }

    // Footsteps, paced to actual speed — unchanged.
    if (g.grounded){
      g.stepTimer -= mdt * (moveSpeed/T.runSpeed);
      if (g.stepTimer <= 0){ Sound.step(); g.stepTimer = 0.34; }
    }

    // Camera roll into the strafe + head bob — unchanged.
    const roll = -(g.vx/T.strafeSpeed) * 0.055;
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
    camera.rotation.z += (roll - camera.rotation.z) * Math.min(1, 8*dt);

    const bobAmp = g.grounded ? 0.022 : 0;
    wpn.bobT += dt * (moveSpeed*1.5);
    const bobX = Math.cos(wpn.bobT)*bobAmp, bobY = Math.abs(Math.sin(wpn.bobT))*bobAmp;

    // Screen shake decays exponentially; applied as a camera-local offset so
    // it can never contaminate the player's real position — unchanged.
    g.shake = Math.max(0, g.shake - g.shakeDecay*g.shake*dt - 0.02*dt);
    const sh = g.shake;
    camera.position.set(
      bobX + (Math.random()-0.5)*sh,
      bobY + (Math.random()-0.5)*sh,
      (Math.random()-0.5)*sh*0.5
    );

    // Recycle corridor segments behind the player — unchanged. In the corridor
    // itself this is a routine bookkeeping pass; in a free-mode room that
    // shares the corridor's z-range (the antechamber, z 0..-26) the player's
    // own walking is enough to cross a segment boundary, so this fires for
    // real here too.
    for (const s of segments){
      if (s.z > rig.position.z + T.segLength*1.5){
        let furthest = Infinity;
        for (const o of segments) if (o.z < furthest) furthest = o.z;
        s.z = furthest - T.segLength;
        s.group.position.z = s.z;
        // Only the rails corridor's own pools live on dark's shared list this
        // way. A free-mode act (antechamber, ossuary, arena) owns dark's
        // pools directly for the length of its own surges (see
        // Antechamber.triggerOmenSurge) — re-syncing here regardless of mode
        // would silently replace an act's surge pool mid-surge with the
        // corridor's per-segment ones the instant the player crossed a
        // segment boundary, which is exactly the kind of two-writers bug
        // that turns a "harmless" surge into a damaging one.
        if (this.mode === MODE_RAILS) World.syncPools(dark);
      }
    }

    // Lights follow the player — unchanged.
    keyLights.forEach((l,i)=> l.position.z = rig.position.z - 10 - i*20);
    torchLights.forEach((t,i)=>{
      t.light.position.z = rig.position.z - 15 - Math.floor(i/2)*20;
      t.phase += dt*(7 + Math.random()*5);
      // main.js owns torch intensity every frame, so the collapse has to be
      // applied here too — otherwise these six lights keep the corridor lit
      // straight through a surge and stomp World.applyDark's work.
      t.light.intensity = Math.max(0.32, t.base + Math.sin(t.phase)*0.2 + (Math.random()-0.5)*0.08)
                          * World.darkFactor;
    });
    muzzleLight.intensity *= Math.pow(0.0015, dt);   // fast, framerate-independent falloff

    // Animate emergency strip lights in nearby segments only — unchanged.
    const stripTime = performance.now()*0.001;
    for (const s of segments){
      const strips = s.group.userData.strips;
      if (!strips || !strips.length) continue;
      if (Math.abs(s.z - rig.position.z) > 40) continue;
      const t = stripTime + s.z*0.37;
      const dip = (Math.sin(t*11.3) > 0.982 || Math.sin(t*27.1 + 1.7) > 0.99);
      const k = dip ? 0.15 + Math.random()*0.25 : 1;
      for (let i=0;i<strips.length;i++) strips[i].scale.y = 0.09*k;
    }
  }
};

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
root.Player = Player;
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
