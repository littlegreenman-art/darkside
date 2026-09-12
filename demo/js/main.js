(function (root) {
"use strict";
/* ----------------------------------------------------------------------------
   8. GAME STATE
   (v2's game object, extended with the v3 relic-system fields `perks`, `stat`,
   `choosing`, `riteCount` needed by relics.js, and `nextMilestone` seeded from
   relics.js's FIRST_RITE instead of v2's flat 250 — see resetRun() below.)
---------------------------------------------------------------------------- */
const game = {
  running:false, paused:false, over:false,
  combo:0, comboTimer:0, mult:1, bestCombo:0,
  od:0, odActive:false, odTimer:0, timeScale:1, rankIdx:0,
  eBolts:[],
  health:100, ammo:T.magSize, reserve:200,
  score:0, distance:0, kills:0, shots:0, hits:0,
  speed:T.runSpeed, fireTimer:0, reloading:0, iFrames:0,
  vx:0, vy:0, grounded:true, x:0,
  enemies:[], bullets:[], pickups:[],
  lastSpawnAt:0, nextMilestone:FIRST_RITE, stepTimer:0, heartTimer:0,
  shake:0, shakeDecay:6,
  perks:{}, stat:null, choosing:false, riteCount:0,
};
// Exported immediately, not at the bottom of the file with everything else:
// this file's own top-level code below (the trailing updateHUD() call in the
// MAIN LOOP section) runs functions defined in hud.js, which read `game` via
// the global object. If the export waited until the end of the file, that
// call would fire before root.game existed and throw a ReferenceError.
root.game = game;
let best = 0;
try { best = parseInt(localStorage.getItem('darkside_best_v2') || '0', 10) || 0; } catch(e){}

/* ----------------------------------------------------------------------------
   THE DARK — the surge state machine, driven from the corridor's light pools.
   Registered once at load against the initial segment layout; re-synced by
   the recycling loop below whenever a segment's z actually changes.
---------------------------------------------------------------------------- */
const dark = Dark.create({
  rng: Math.random,
  onStateChange: s => {
    if (s === 'TELL')  Sound.surgeTell(dark._plan ? dark._plan.tellTime : 1.5);
    if (s === 'SURGE') { Sound.surgeHit(); addShake(0.2); }
  }
});
window.dark = dark;
World.syncPools(dark);

/* ----------------------------------------------------------------------------
   16. FLOW: start / pause / death / restart
---------------------------------------------------------------------------- */
function startGame(){
  Sound.init(); Sound.resume(); Sound.uiClick(); Sound.startMusic();
  resetRun();
  $('startScreen').classList.add('hidden');
  $('gameOver').classList.add('hidden');
  game.running = true; game.paused = false; game.over = false;
  canvas.requestPointerLock();
  toast('DESCEND', 'good');
}

function resetRun(){
  game.enemies.slice().forEach(e => { scene.remove(e.mesh); e.bodyMat.dispose(); e.headMat.dispose(); });
  game.bullets.forEach(b => b.remove());
  game.pickups.slice().forEach(p => scene.remove(p.mesh));
  game.enemies.length = game.bullets.length = game.pickups.length = 0;
  Particles.clear();

  Object.assign(game, {
    health:100, ammo:T.magSize, reserve:200, score:0, distance:0, kills:0,
    shots:0, hits:0, speed:T.runSpeed, fireTimer:0, reloading:0, iFrames:0,
    vx:0, vy:0, grounded:true, x:0, lastSpawnAt:0, nextMilestone:FIRST_RITE,
    stepTimer:0, heartTimer:0, shake:0, over:false,
    combo:0, comboTimer:0, mult:1, bestCombo:0,
    od:0, odActive:false, odTimer:0, timeScale:1, rankIdx:0,
    choosing:false, riteCount:0,
  });
  // Relic system (ported from v3-requiem): perks reset each run, then the
  // build is recomputed so game.stat exists before anything reads it. With
  // no perks taken yet this yields maxHealth 100 / magSize T.magSize — the
  // same numbers v2 used directly, so a fresh run is unaffected.
  game.perks = {};
  recomputeBuild();
  game.health = game.stat.maxHealth;
  game.ammo = game.stat.magSize;
  $('rite').classList.add('hidden');
  $('relics').style.display = 'flex';
  renderRelicBar();
  game.eBolts.forEach(b => b.remove());
  game.eBolts.length = 0;
  endOverdrive(true);      // restores fog, light colour and the music mix
  updateArcadeHUD();
  rig.position.set(0, T.eyeHeight, 0);
  yaw = pitch = 0;
  camera.position.set(0,0,0);
  camera.rotation.set(0,0,0);
  segments.forEach((s,i)=>{ s.z = -i*T.segLength; s.group.position.z = s.z; });
  Sound.setIntensity(0);
  $('reloadBar').style.display = 'none';
  // Seed the corridor far enough ahead that the first contact happens after
  // the player has had a few seconds to find the controls.
  for (let i=0;i<3;i++){
    game.enemies.push(new Enemy(-70 - i*22, 'crawler'));
  }
  updateHUD();
}

function pauseGame(){
  if (!game.running || game.over || game.paused || game.choosing) return;
  game.paused = true;
  $('pause').classList.remove('hidden');
  document.exitPointerLock();
  if (Sound.ctx) Sound.master.gain.setTargetAtTime(Sound.enabled?0.25:0, Sound.t, 0.1);
}
function resumeGame(){
  if (!game.paused) return;
  game.paused = false;
  $('pause').classList.add('hidden');
  canvas.requestPointerLock();
  Sound.resume();
  if (Sound.ctx) Sound.master.gain.setTargetAtTime(Sound.enabled?0.85:0, Sound.t, 0.1);
}

function gameOver(){
  if (game.over) return;
  game.over = true; game.running = false;
  Sound.death();
  addShake(0.5);
  document.exitPointerLock();
  const acc = game.shots ? Math.round(game.hits/game.shots*100) : 0;
  $('finalScore').textContent    = game.score;
  $('finalDistance').textContent = Math.floor(game.distance) + 'm';
  $('finalKills').textContent    = game.kills;
  $('finalAcc').textContent      = acc + '%';
  // Final rank is earned by the best chain of the run, not the last one.
  let ri = 0;
  for (let i=0;i<ARC.ranks.length;i++) if (game.bestCombo >= ARC.ranks[i][0]) ri = i;
  $('finalChain').textContent = game.bestCombo;
  $('finalRank').textContent  = ARC.ranks[ri][1];
  const isBest = game.score > best;
  if (isBest){ best = game.score; try{ localStorage.setItem('darkside_best_v2', String(best)); }catch(e){} }
  $('bestScore').textContent = best;
  $('newBest').textContent   = isBest ? '★ NEW PERSONAL BEST ★' : '';
  $('lowHealth').classList.remove('on');
  endOverdrive(true);
  $('comboBox').style.opacity = '0';
  setTimeout(()=> $('gameOver').classList.remove('hidden'), 850);
}

$('startButton').addEventListener('click', startGame);
$('retryButton').addEventListener('click', () => { Sound.startMusic(); startGame(); });
$('quitButton').addEventListener('click', () => {
  game.paused = false; game.running = false;
  endOverdrive(true);      // quitting mid-overdrive must not leave the scene pink
  $('pause').classList.add('hidden');
  $('startScreen').classList.remove('hidden');
  Sound.stopMusic();
  if (Sound.ctx) Sound.master.gain.setTargetAtTime(Sound.enabled?0.85:0, Sound.t, 0.1);
});
$('pause').addEventListener('click', e => { if (e.target.id !== 'quitButton') resumeGame(); });

/* ----------------------------------------------------------------------------
   17. PER-FRAME UPDATE
---------------------------------------------------------------------------- */
function updatePlayer(dt){
  // Forward run + gradual speed ramp
  game.speed = Math.min(T.runSpeedMax, T.runSpeed + Math.floor(game.distance/100)*T.runSpeedRamp);
  const sprinting = (keys['ShiftLeft'] || keys['ShiftRight']) && game.grounded;
  const speed = game.speed * (sprinting ? T.sprintMul : 1);
  // Bullet time has to slow the player's MOVEMENT too — only aim, fire rate and
  // reload stay at full speed. Running past the enemies you are trying to chain
  // would defeat the entire point of the power.
  const mdt = dt * game.timeScale;
  rig.position.z -= speed*mdt;
  game.distance  += speed*mdt;

  // Strafe with acceleration so direction changes have weight
  let want = 0;
  if (keys['KeyA'] || keys['ArrowLeft'])  want -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) want += 1;
  const target = want * T.strafeSpeed;
  game.vx += (target - game.vx) * Math.min(1, T.strafeAccel*dt);
  rig.position.x += game.vx*mdt;
  const lim = T.hallWidth/2 - 1;
  if (rig.position.x < -lim){ rig.position.x = -lim; game.vx = 0; }
  if (rig.position.x >  lim){ rig.position.x =  lim; game.vx = 0; }

  // Jump / gravity
  if (!game.grounded){
    game.vy += T.gravity*mdt;
    rig.position.y += game.vy*mdt;
    if (rig.position.y > T.eyeHeight + T.jumpCeiling){
      rig.position.y = T.eyeHeight + T.jumpCeiling;
      game.vy = Math.min(game.vy, 0);
    }
    if (rig.position.y <= T.eyeHeight){
      rig.position.y = T.eyeHeight; game.vy = 0; game.grounded = true; Sound.land(); addShake(0.05);
    }
  }

  // Footsteps, paced to actual speed
  if (game.grounded){
    game.stepTimer -= mdt * (speed/T.runSpeed);
    if (game.stepTimer <= 0){ Sound.step(); game.stepTimer = 0.34; }
  }

  // Camera roll into the strafe + head bob
  const roll = -(game.vx/T.strafeSpeed) * 0.055;
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
  camera.rotation.z += (roll - camera.rotation.z) * Math.min(1, 8*dt);

  const bobAmp = game.grounded ? 0.022 : 0;
  wpn.bobT += dt * (speed*1.5);
  const bobX = Math.cos(wpn.bobT)*bobAmp, bobY = Math.abs(Math.sin(wpn.bobT))*bobAmp;

  // Screen shake decays exponentially; applied as a camera-local offset so it
  // can never contaminate the player's real position.
  game.shake = Math.max(0, game.shake - game.shakeDecay*game.shake*dt - 0.02*dt);
  const sh = game.shake;
  camera.position.set(
    bobX + (Math.random()-0.5)*sh,
    bobY + (Math.random()-0.5)*sh,
    (Math.random()-0.5)*sh*0.5
  );

  // Recycle corridor segments behind the player
  for (const s of segments){
    if (s.z > rig.position.z + T.segLength*1.5){
      let furthest = Infinity;
      for (const o of segments) if (o.z < furthest) furthest = o.z;
      s.z = furthest - T.segLength;
      s.group.position.z = s.z;
      World.syncPools(dark);
    }
  }

  // Lights follow the player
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

  // Animate emergency strip lights in nearby segments only. A stutter, not a
  // flicker: steady most of the time, with brief irregular dips like a
  // failing ballast — reads as electrical, not as a candle.
  const stripTime = performance.now()*0.001;
  for (const s of segments){
    const strips = s.group.userData.strips;
    if (!strips || !strips.length) continue;
    if (Math.abs(s.z - rig.position.z) > 40) continue;
    const t = stripTime + s.z*0.37;
    // Two independent thresholded sine waves at unrelated frequencies:
    // almost always both are below threshold (full brightness), and only
    // rarely does one spike, producing a short, irregular dip rather than a
    // smooth pulse.
    const dip = (Math.sin(t*11.3) > 0.982 || Math.sin(t*27.1 + 1.7) > 0.99);
    const k = dip ? 0.15 + Math.random()*0.25 : 1;
    for (let i=0;i<strips.length;i++) strips[i].scale.y = 0.09*k;
  }
}

function updateWeapon(dt){
  wpn.recoil = Math.max(0, wpn.recoil - dt*7);
  wpn.sway.multiplyScalar(Math.pow(0.002, dt));
  wpn.sway.x = Math.max(-0.06, Math.min(0.06, wpn.sway.x));
  wpn.sway.y = Math.max(-0.06, Math.min(0.06, wpn.sway.y));

  const bobX = Math.cos(wpn.bobT)*0.012;
  const bobY = Math.abs(Math.sin(wpn.bobT))*0.010;

  let dropY = 0, rollZ = 0;
  if (wpn.reloadT > 0){
    wpn.reloadT -= dt;
    const p = 1 - Math.abs(wpn.reloadT/T.reloadTime - 0.5)*2;  // 0→1→0
    dropY = -0.18*p; rollZ = 0.5*p;
  }

  weapon.position.set(
    0.30 - wpn.sway.x + bobX,
    -0.245 - wpn.sway.y + bobY + dropY - wpn.recoil*0.012,
    -0.50 + wpn.recoil*0.05
  );
  weapon.rotation.set(-0.04 + wpn.recoil*0.24, 0.10, 0.02 + rollZ);

  // The orb is the ammo gauge: bright and hot when charged, dead when empty.
  // Fix round 2: use game.stat.magSize, not the flat T.magSize — with Deep
  // Well raising magazine size, the flat denominator pegged the gauge at
  // full brightness before the magazine actually was.
  const charge = game.ammo === 0 ? 0 : 0.45 + 0.55*(game.ammo/game.stat.magSize);
  const heat = Math.min(1, charge + wpn.recoil);
  weapon.userData.orbMat.color.setRGB(0.4 + heat*0.5, 0.85*heat + 0.1, 0.9*heat + 0.1);
  weapon.userData.halo.material.opacity = 0.06 + heat*0.16;
  weapon.userData.halo.scale.setScalar(0.044 + wpn.recoil*0.035);
  weapon.userData.light.intensity = 0.10 + heat*0.22 + wpn.recoil*1.2;
}

function updateWorld(dt){
  const px = rig.position.x, pz = rig.position.z;
  // wdt is world time. Under OVERDRIVE the world crawls while the player's
  // aim, fire rate and reload keep running at full speed — that gap *is* the
  // power fantasy. Everything the player owns uses dt; everything else wdt.
  const wdt = dt * game.timeScale;

  for (let i = game.enemies.length - 1; i >= 0; i--) game.enemies[i].update(wdt, px, pz);
  for (let i = game.bullets.length - 1; i >= 0; i--) if (game.bullets[i].update(dt)) game.bullets.splice(i,1);
  for (let i = game.eBolts.length  - 1; i >= 0; i--) if (game.eBolts[i].update(wdt, px, pz)) game.eBolts.splice(i,1);
  for (let i = game.pickups.length - 1; i >= 0; i--) game.pickups[i].update(wdt, px, pz);
  Particles.update(wdt);

  updateArcade(dt);

  if (game.iFrames > 0) game.iFrames -= dt;
  if (game.fireTimer > 0) game.fireTimer -= dt;
  if (game.reloading > 0){
    game.reloading -= dt;
    $('reloadFill').style.width = (100*(1 - game.reloading/T.reloadTime)) + '%';
    if (game.reloading <= 0){ game.reloading = 0; finishReload(); }
  }
  if (mouseDown && document.pointerLockElement === canvas) shoot();

  // Spawning — density climbs with depth
  if (game.distance - game.lastSpawnAt >= T.spawnEvery){
    game.lastSpawnAt = game.distance;
    spawnEnemy();
    const extra = Math.min(0.7, game.distance/2500);
    if (Math.random() < extra) spawnEnemy();
    if (Math.random() < 0.34){
      const x = (Math.random()-0.5)*(T.hallWidth-2.4);
      spawnPickup(x, rig.position.z - 32 - Math.random()*16, 'ammo');
    }
  }

  // Milestones — ported from v2, but the payoff is v3's Rite (relics.js):
  // every nextMilestone metres the descent stops and offers a relic choice,
  // instead of v2's flat "+500 score, +10 health" toast.
  if (game.distance >= game.nextMilestone) openRite();

  // Low-health heartbeat. Threshold is a fraction of max vitality (fix round
  // 1, ported from v3-requiem) to match updateHUD()'s low-health overlay —
  // both must agree on what "low" means once Grave Ward raises the max.
  if (game.stat && game.health <= game.stat.maxHealth*0.3 && !game.over){
    game.heartTimer -= dt;
    if (game.heartTimer <= 0){ Sound.heartbeat(); game.heartTimer = 1.1; }
  }

  Sound.setIntensity(Math.min(1, game.distance/1500 + game.enemies.length/14 + (game.odActive?0.4:0)));
  updateHUD();
}

/* ----------------------------------------------------------------------------
   18. MAIN LOOP
---------------------------------------------------------------------------- */
let lastT = performance.now();
let fpsAccum = 0, fpsFrames = 0;

function frame(now){
  requestAnimationFrame(frame);
  // Clamped delta: a tab-switch or a hitch must never teleport the player
  // through a wall or fast-forward a second of damage in one step.
  const rawDt = (now - lastT) / 1000;
  let dt = rawDt;
  lastT = now;
  if (dt > 0.05) dt = 0.05;

  fpsAccum += dt; fpsFrames++;
  if (fpsAccum >= 0.5){ $('fps').textContent = Math.round(fpsFrames/fpsAccum) + ' FPS';
                        fpsAccum = 0; fpsFrames = 0; }

  if (game.running && !game.paused && !game.over && !game.choosing){
    updatePlayer(dt);
    // The surge clock runs on the RAW (unclamped) delta, not the movement/
    // damage-safe clamped one: a rendering hitch is a reason to protect the
    // player from a physics glitch (falling through the floor, eating a full
    // second of attrition in one tick), not a reason to stall an
    // environmental hazard that is supposed to run on the wall clock. On a
    // normal frame this is a no-op — rawDt only differs from dt once a frame
    // takes longer than the 50ms clamp threshold to render.
    dark.update(rawDt);
    World.applyDark(dark, dt);
    const bite = dark.tickPlayer(dt, rig.position.x, rig.position.z);
    if (bite > 0) {
      game.health -= bite;
      $('damageFlash').style.opacity = '0.35';
      if (game.health <= 0) { game.health = 0; gameOver(); }
    }
    updateWeapon(dt);
    updateWorld(dt);
  } else if (game.over){
    // Keep the world alive for the death sting: particles settle, shake decays.
    Particles.update(dt);
    game.shake = Math.max(0, game.shake - game.shakeDecay*game.shake*dt - 0.02*dt);
    camera.position.set((Math.random()-0.5)*game.shake, (Math.random()-0.5)*game.shake, 0);
    camera.rotation.x += (-0.5 - camera.rotation.x) * Math.min(1, 1.4*dt);  // slump forward
  }

  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

addEventListener('resize', () => {
  camera.aspect = innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

updateHUD();

// root.game was already exported right after its declaration above.
// `best` is not exported: it is reassigned inside gameOver() and nothing
// outside this file reads it, so a one-time `root.best = best` would only
// ever publish a stale snapshot (see the yaw/pitch/mouseDown note in
// player.js for why that matters when it DOES need to be live).
root.startGame = startGame;
root.resetRun = resetRun;
root.pauseGame = pauseGame;
root.resumeGame = resumeGame;
root.gameOver = gameOver;
root.updatePlayer = updatePlayer;
root.updateWeapon = updateWeapon;
root.updateWorld = updateWorld;
root.frame = frame;
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
