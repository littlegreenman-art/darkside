(function (root) {
"use strict";
/* ----------------------------------------------------------------------------
   15. HUD + FEEDBACK
---------------------------------------------------------------------------- */
const $ = id => document.getElementById(id);
function updateHUD(){
  // Grave Ward (fix round 1, ported from v3-requiem): once maximum vitality
  // is no longer 100, show it alongside current health, and judge "low
  // health" as a fraction of the (possibly raised) max rather than a flat
  // number — a Grave Ward build at 40/125 health is not in the same danger
  // as a stock build at 40/100.
  $('health').textContent   = Math.max(0, Math.ceil(game.health)) +
                              (game.stat && game.stat.maxHealth !== 100 ? '/' + game.stat.maxHealth : '');
  $('ammo').textContent     = `${game.ammo}/${game.reserve}`;
  $('distance').textContent = Math.floor(game.distance) + 'm';
  $('score').textContent    = game.score;
  const frac = game.stat ? game.health/game.stat.maxHealth : game.health/100;
  const c = frac > 0.5 ? '#00ff66' : frac > 0.25 ? '#FFD700' : '#ff3333';
  $('health').style.color = c;
  $('health').style.textShadow = `0 0 10px ${c}`;
  $('ammoDial').classList.toggle('empty', game.ammo === 0);
  $('lowHealth').classList.toggle('on', frac <= 0.3 && !game.over);
}
function flashDamage(){
  const el = $('damageFlash');
  el.style.transition = 'none'; el.style.opacity = '0.9';
  requestAnimationFrame(()=>{ el.style.transition = 'opacity .35s ease-out'; el.style.opacity = '0'; });
}
function hitmarker(isKill){
  const el = $('hitmarker');
  el.classList.remove('show','kill'); void el.offsetWidth;
  el.classList.add('show'); if (isKill) el.classList.add('kill');
}
function addShake(amount){ game.shake = Math.min(0.55, game.shake + amount); }

// The combat HUD is invisible until the player has something worth a HUD
// for. #hud, #crosshair and #rankBox all start at opacity 0 as an INLINE
// attribute in index.html (not a stylesheet rule) so this fade — and the
// test that checks #hud specifically — both read and write the same
// property. Called once, from Antechamber.takeGauntlet().
//
// #comboBox and #odBar are deliberately NOT faded here even though they
// start at the same inline 0: arcade.js's updateArcadeHUD() already writes
// their opacity every single frame from game state (comboBox from
// game.combo, odBar gated on game.hasGauntlet — see its comment there), so
// fading them here would just lose a fight with that per-frame write one
// frame later. One property, one owner.
function revealHUD(){
  ['hud', 'crosshair', 'rankBox'].forEach(id => {
    const el = $(id);
    el.style.transition = 'opacity .6s ease';
    el.style.opacity = '1';
  });
}

let _lastToast = '', _lastToastAt = 0;
function toast(text, kind){
  // Two identical warnings stacked on top of each other reads as a bug, not
  // as emphasis. Suppress repeats and keep at most three on screen.
  const now = performance.now();
  if (text === _lastToast && now - _lastToastAt < 1400) return;
  _lastToast = text; _lastToastAt = now;
  const box = $('toasts');
  while (box.childElementCount >= 3) box.firstChild.remove();
  const el = document.createElement('div');
  el.className = 'toast' + (kind ? ' ' + kind : '');
  el.textContent = text;
  box.appendChild(el);
  setTimeout(()=>el.remove(), 2300);
}
const _projV = new THREE.Vector3();
function showPopup(text, worldPos, color){
  _projV.copy(worldPos).project(camera);
  if (_projV.z > 1) return;                       // behind the camera
  const el = document.createElement('div');
  el.className = 'pop'; el.textContent = text;
  if (color) el.style.color = color;
  el.style.left = ((_projV.x*0.5+0.5)*innerWidth) + 'px';
  el.style.top  = ((-_projV.y*0.5+0.5)*innerHeight) + 'px';
  $('popups').appendChild(el);
  setTimeout(()=>el.remove(), 1050);
}

root.$ = $;
root.updateHUD = updateHUD;
root.flashDamage = flashDamage;
root.hitmarker = hitmarker;
root.addShake = addShake;
root.toast = toast;
root.showPopup = showPopup;
root.HUD = { updateHUD, flashDamage, hitmarker, addShake, toast, showPopup, reveal: revealHUD };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
