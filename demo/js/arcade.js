(function (root) {
"use strict";
/* ----------------------------------------------------------------------------
   8 (part). v2 ARCADE TUNING
---------------------------------------------------------------------------- */
const ARC = {
  comboWindow: 3.2,     // seconds before a chain drops
  comboMax:    8,       // multiplier ceiling
  perChain:    4,       // kills per multiplier step
  odPerKill:   7,       // overdrive charge per kill
  odDuration:  6.0,
  odTimeScale: 0.38,    // how far the world slows during overdrive
  odFireMul:   0.42,    // how much faster you fire during it
  ranks: [[0,'D'],[8,'C'],[20,'B'],[40,'A'],[70,'S'],[110,'SS']],
};

/* ----------------------------------------------------------------------------
   17b. ARCADE LAYER — chain, rank, overdrive
---------------------------------------------------------------------------- */
function currentRank(){
  let idx = 0;
  for (let i=0;i<ARC.ranks.length;i++) if (game.combo >= ARC.ranks[i][0]) idx = i;
  return idx;
}

function updateArcade(dt){
  // The chain decays on a real-time clock — hiding inside overdrive must not
  // freeze your combo timer, or the meter would be a free multiplier.
  if (game.combo > 0){
    game.comboTimer -= dt;
    if (game.comboTimer <= 0){
      if (game.combo >= ARC.perChain) toast('CHAIN LOST  ·  x' + game.mult + ' GONE', 'warn');
      game.combo = 0; game.mult = 1; Sound.chainDrop();
    }
  }
  const r = currentRank();
  if (r !== game.rankIdx){
    if (r > game.rankIdx) Sound.rankUp();
    game.rankIdx = r;
  }

  if (game.odActive){
    game.odTimer -= dt;
    game.od = Math.max(0, (game.odTimer / ARC.odDuration) * 100);
    // Ease back to normal speed over the last half-second so the handoff
    // doesn't feel like the game dropped a frame.
    const tail = Math.min(1, game.odTimer / 0.5);
    game.timeScale = ARC.odTimeScale + (1 - ARC.odTimeScale)*(1 - tail);
    if (game.odTimer <= 0) endOverdrive();
  } else {
    game.timeScale += (1 - game.timeScale) * Math.min(1, 6*dt);
  }
  updateArcadeHUD();
}

function startOverdrive(){
  if (game.odActive || game.od < 100 || game.over) return;
  game.odActive = true; game.odTimer = ARC.odDuration;
  document.body.classList.add('od');
  scene.fog.color.setHex(0x2a0a2a);
  keyLights.forEach(l => l.color.setHex(0xff3ba7));
  Sound.overdrive();
  toast('OVERDRIVE', 'good');
  addShake(0.3);
  flashWhite();
}
// `silent` is for teardown paths (quit, reset, death) that must undo the scene
// changes without firing the wind-down sting. startOverdrive() edits global
// scene state, so exactly one function is allowed to put it back.
function endOverdrive(silent){
  game.odActive = false; game.od = 0; game.odTimer = 0; game.timeScale = 1;
  document.body.classList.remove('od');
  scene.fog.color.setHex(0x0a0a18);
  keyLights.forEach(l => l.color.setHex(0x2bf5ff));
  if (Sound.ok()) Sound.music.gain.setTargetAtTime(0.34, Sound.t, silent ? 0.05 : 0.4);
  if (!silent) Sound.overdriveEnd();
}

function updateArcadeHUD(){
  const mEl = $('comboMult'), cEl = $('comboCount'), box = $('comboBox');
  if (!mEl) return;
  if (game.combo > 0){
    box.style.opacity = '1';
    mEl.textContent = 'x' + game.mult;
    cEl.textContent = game.combo + ' CHAIN';
    $('comboFill').style.width = (100*Math.max(0, game.comboTimer/ARC.comboWindow)) + '%';
    mEl.style.fontSize = (22 + game.mult*3) + 'px';
  } else {
    box.style.opacity = '0';
  }
  $('rank').textContent = ARC.ranks[game.rankIdx][1];
  $('rank').className = 'r' + game.rankIdx;
  $('odFill').style.width = game.od + '%';
  // This runs every frame regardless of act, so it — not HUD.reveal() — is
  // the single owner of odBar's opacity. Forced to 0 until the player has
  // the gauntlet (Act 1 has no overdrive to charge), then the pre-Task-7
  // behaviour: dim while charging, full once ready or active.
  $('odBar').style.opacity = !game.hasGauntlet ? '0' : (game.od < 1 && !game.odActive) ? '0.35' : '1';
  $('odBar').classList.toggle('ready', game.od >= 100 && !game.odActive);
  $('odBar').classList.toggle('active', game.odActive);
}

function flashWhite(){
  const el = $('flashbang');
  el.style.transition='none'; el.style.opacity='0.55';
  requestAnimationFrame(()=>{ el.style.transition='opacity .5s ease-out'; el.style.opacity='0'; });
}

root.ARC = ARC;
root.currentRank = currentRank;
root.updateArcade = updateArcade;
root.startOverdrive = startOverdrive;
root.endOverdrive = endOverdrive;
root.updateArcadeHUD = updateArcadeHUD;
root.flashWhite = flashWhite;
root.Arcade = { ARC, updateArcade, startOverdrive, endOverdrive, updateArcadeHUD, currentRank, flashWhite };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
