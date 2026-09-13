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
  // Act 1 (antechamber.js): true only after the player has taken the
  // gauntlet from its plinth; shoot() (player.js) is a no-op until then.
  // cocoonsShot counts toward the three inert targets Act 1 asks the player
  // to fire on before the act will let them past the gap.
  hasGauntlet:false, cocoonsShot:0,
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
   ACTS — the demo's five-act spine (spec §3). Only ANTECHAMBER is real in
   this task; FORK/RUN/ARENA/ENDING are the stubs later tasks fill in, kept
   here (rather than left out) so Acts' strict-order/single-visit check has
   somewhere legal to advance to once Act 1 ends.
---------------------------------------------------------------------------- */
// The endless corridor (world.js's `segments`, plus its key/torch lights) is
// built once at load and never torn down — Act 3 (Task 10) reuses it as-is.
// It occupies the same z 0..-26 the antechamber sits in, so for the length of
// Act 1 it has to be physically out of the way: parked far below the room by
// a plain y-offset, which also pushes its point lights (finite `distance`)
// out of range of the antechamber, and undone on exit. z bookkeeping (`s.z`,
// used by the recycle logic in Player.update) is untouched throughout.
const CORRIDOR_PARK_Y = -400;
// Idempotent: parking an already-parked corridor does nothing. The move is a
// relative offset (+=), so without this guard two parks in a row — which is
// exactly what a retry from inside Act 1 does — would sink the corridor to
// twice the depth, and unparking once would never bring it back to y=0.
let corridorParked = false;
function parkCorridor(parked) {
  if (parked === corridorParked) return;
  const offset = parked ? CORRIDOR_PARK_Y : -CORRIDOR_PARK_Y;
  segments.forEach(s => { s.group.position.y += offset; });
  keyLights.forEach(l => { l.position.y += offset; });
  torchLights.forEach(t => { t.light.position.y += offset; });
  corridorParked = parked;
}

// Seconds of Act 1 elapsed, for scheduling the omen surge. Advanced only in
// ANTECHAMBER.update, so it inherits that function's two guarantees for free:
// it stops when the act exits, and it freezes while the game is paused.
let omenClock = 0;

const acts = Acts.create({
  ORDER: ['ANTECHAMBER', 'FORK', 'RUN', 'ARENA', 'ENDING'],
  ANTECHAMBER: {
    enter() {
      // Free walk, unarmed, no dash — everything Act 1 hands the player has
      // to be earned inside it. dashCharges is forced to 0 here rather than
      // trusted to already be there: resetRun() (which just ran) sets it to
      // dashMax for the corridor's benefit, and the gap ahead only teaches
      // anything if the dash truly isn't available until the gauntlet is.
      Player.setMode(Player.MODE_FREE);
      Player.dashCharges = 0;
      parkCorridor(true);
      Antechamber.build();
      rig.position.set(0, T.eyeHeight, 0);
      game.hasGauntlet = false; game.cocoonsShot = 0;
      // The omen surge (spec §3 beat 1) runs on this act's own clock, not a
      // setTimeout — see ANTECHAMBER.update and Antechamber.OMEN_AT.
      omenClock = 0;
      Antechamber.omenFired = false;
    },
    update(dt) {
      // The omen's clock. The frame loop only calls acts.update while this act
      // is current AND the game is unpaused, so leaving Act 1 early cancels the
      // omen and pausing holds it. The wall-clock setTimeout this replaced did
      // neither: it fired into the next act, and straight through a pause.
      if (!Antechamber.omenFired) {
        omenClock += dt;
        if (omenClock >= Antechamber.OMEN_AT) Antechamber.triggerOmenSurge();
      }

      // The room's own dim fixtures (antechamber.js) collapse with the same
      // World.darkFactor the corridor's key lights use, so the omen surge
      // dims the WHOLE room, not just the parts World.applyDark already
      // knows about. World.applyDark itself can't do this — it has no idea
      // the antechamber's lights exist.
      if (Antechamber.roomLights) {
        for (const l of Antechamber.roomLights) l.intensity = l.userData.baseIntensity * World.darkFactor;
      }

      // The gap can only be crossed while dashing. Player.dash() is a
      // separate system that knows nothing about room geometry, so this is
      // the one place that enforces it: stepping into the void on foot just
      // holds the player at the near edge, same as walking into a wall.
      const gap = Antechamber.gap;
      if (gap && rig.position.z < gap.near && rig.position.z > gap.far && Player._dashTime <= 0) {
        rig.position.z = gap.near;
      }

      // Proximity pickup: the gauntlet is taken by walking up to it, not by
      // a keypress that would need a prompt on screen to discover.
      if (!game.hasGauntlet) {
        const p = Antechamber.plinthPos;
        const dx = rig.position.x - p.x, dz = rig.position.z - p.z;
        if (dx*dx + dz*dz < Antechamber.PICKUP_RADIUS*Antechamber.PICKUP_RADIUS) Antechamber.takeGauntlet();
      }

      // Advance once the player has the gauntlet, has shot all three
      // cocoons, and has crossed the gap under their own power.
      if (game.hasGauntlet && game.cocoonsShot >= 3 && rig.position.z < -24) acts.advance();
    },
    exit() {
      Antechamber.teardown();
      parkCorridor(false);
      // The omen surge belongs to this room. If the player leaves — or dies
      // and retries — while it is still running, end it here instead of
      // letting its room-sized pool carry into whatever comes next, and give
      // the corridor back its own per-segment pools, which the omen replaced.
      if (dark.state !== 'CALM') dark.cancel();
      World.syncPools(dark);
    }
  },
  FORK:  { enter() {}, update() {}, exit() {} },   // Task 8
  RUN:   { enter() {}, update() {}, exit() {} },   // Task 10
  ARENA: { enter() {}, update() {}, exit() {} },   // Task 12
  ENDING:{ enter() {}, update() {}, exit() {} }    // Task 14
});
window.acts = acts;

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
  // Every start — the first run or a retry after a death — begins at Act 1.
  // reset() fires the current act's exit() (tearing down its geometry,
  // unparking the corridor, cancelling any surge it owns) and clears the
  // visited list, so the single-visit rule holds per run, not per page load.
  // This replaced a guard that skipped advance() whenever an act was already
  // current: a death in the fork then left the player in FORK, in rails mode,
  // without the gauntlet — and unable to ever fire again.
  acts.reset();
  acts.advance();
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
    hasGauntlet:false, cocoonsShot:0,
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
  // Rails is the mode the corridor always opens in; a later task switches to
  // MODE_FREE for the antechamber/ossuary/arena beats. Dash state resets too,
  // so dying mid-cooldown never carries a missing charge into the next run.
  Player.setMode(Player.MODE_RAILS);
  Player.dashCharges = Player.dashMax;
  Player.iFrames = 0; Player._dashTime = 0; Player._recharge = 0;
  yaw = pitch = 0;
  camera.position.set(0,0,0);
  camera.rotation.set(0,0,0);
  segments.forEach((s,i)=>{ s.z = -i*T.segLength; s.group.position.z = s.z; });
  Sound.setIntensity(0);
  $('reloadBar').style.display = 'none';
  // No enemy seeding here any more (spec §3, Act 1: "No enemies"). The run
  // now opens on the antechamber, not the corridor, and resetRun() is called
  // once at the very start of every run — seeding crawlers here would have
  // them pathing toward the player (Enemy.update chases rig position every
  // frame regardless of which act is current) while Act 1 is still supposed
  // to be completely safe. Corridor enemy spawns belong to the RUN act
  // (Task 10); ongoing spawns during that act are unaffected — they're
  // already gated on game.distance, which only advances in rails mode.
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
   Player movement (both modes) and the dash now live in Player.update()
   (player.js) — see the call in frame() below. This file keeps only the
   weapon viewmodel and world/enemy/pickup update passes.
---------------------------------------------------------------------------- */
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
    Player.update(dt, keys);
    // Act logic (gap clamp, gauntlet pickup, act-advance checks) reads the
    // player's just-updated position, so it runs immediately after movement
    // and before anything else — including the surge tick below, so a surge
    // that lands mid-act sees the current act's own pools already in effect.
    acts.update(dt);
    // The surge clock runs on the RAW (unclamped) delta, not the movement/
    // damage-safe clamped one: a rendering hitch is a reason to protect the
    // player from a physics glitch (falling through the floor, eating a full
    // second of attrition in one tick), not a reason to stall an
    // environmental hazard that is supposed to run on the wall clock. On a
    // normal frame this is a no-op — rawDt only differs from dt once a frame
    // takes longer than the 50ms clamp threshold to render.
    dark.update(rawDt);
    World.applyDark(dark, dt);
    // Phase dash (Task 14 reward) suppresses Dark attrition for the duration
    // of the dash only — see Player.immuneToDark().
    const bite = Player.immuneToDark() ? 0 : dark.tickPlayer(dt, rig.position.x, rig.position.z);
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
root.updateWeapon = updateWeapon;
root.updateWorld = updateWorld;
root.frame = frame;
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
