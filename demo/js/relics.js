(function (root) {
"use strict";
/* ----------------------------------------------------------------------------
   1b. THE RITE — v3's run-defining choices, ported from
   prototypes/v3-requiem/index.html.
   Every 300m the descent stops and offers three relics. You take one. The run
   is defined by what you took and, more so, by what you gave up.
---------------------------------------------------------------------------- */
const RITE_INTERVAL = 300;
// The first rite comes early on purpose. A player who dies at 250m never sees
// the mechanic this entire build exists for.
const FIRST_RITE = 150;

// `greed` (Gilded Rot) and `glass` (Thin Vessel) are cut from this pool per
// spec 10.6 — the risk/reward "glass cannon" card and its score-multiplier
// counterpart are dropped from the demo relic pool.
const PERKS = [
  { id:'pierce',  name:'Bone Auger',      icon:'⟶',
    desc:'Bolts punch through one more body before they die.', max:3 },
  { id:'split',   name:'Forked Tongue',   icon:'⋔',
    desc:'Fire an additional bolt on a slight spread.',        max:2 },
  { id:'rapid',   name:'Quicksilver Coil', icon:'⚡',
    desc:'−18% time between shots.',                           max:4 },
  { id:'power',   name:'Executioner\'s Mark', icon:'✖',
    desc:'+1 damage per bolt.',                                max:4 },
  { id:'siphon',  name:'Red Communion',   icon:'✚',
    desc:'Recover 5 vitality for every kill.',                 max:3 },
  { id:'magnet',  name:'Lodestone Heart',  icon:'◎',
    desc:'Orbs are pulled to you from much further away.',     max:2 },
  { id:'well',    name:'Deep Well',       icon:'▮',
    desc:'+14 magazine, +60 reserve charge, refilled now.',    max:3 },
  { id:'bulwark', name:'Grave Ward',      icon:'⬢',
    desc:'+25 maximum vitality, and heal that much.',          max:3 },
  { id:'ricochet',name:'Wall Crawler',    icon:'⤡',
    desc:'Bolts ricochet once off stone instead of dying.',    max:1 },
];

// Derived stats, recomputed from scratch whenever the build changes, so a perk
// can never be applied twice by accident.
function recomputeBuild(){
  const n = id => game.perks[id] || 0;
  game.stat = {
    fireCooldown: T.fireCooldown * Math.pow(0.82, n('rapid')),
    damage:      (1 + n('power')),
    pierce:       n('pierce'),
    split:        n('split'),
    siphon:       n('siphon') * 5,
    magnet:       3.2 + n('magnet') * 3.4,
    magSize:      T.magSize + n('well') * 14,
    maxHealth:    100 + n('bulwark') * 25,
    ricochet:     n('ricochet'),
    scoreMul:     1,
  };
  game.stat.maxHealth = Math.max(25, game.stat.maxHealth);
  game.health = Math.min(game.health, game.stat.maxHealth);
}

function applyPerk(id){
  game.perks[id] = (game.perks[id] || 0) + 1;
  recomputeBuild();
  if (id === 'bulwark') game.health = Math.min(game.stat.maxHealth, game.health + 25);
  if (id === 'well'){ game.ammo = game.stat.magSize; game.reserve += 60; }
  updateHUD();
}

/* ----------------------------------------------------------------------------
   17b. THE RITE
---------------------------------------------------------------------------- */
function relicChip(id){
  const perk = PERKS.find(x => x.id === id);
  const n = game.perks[id] || 0;
  return `<div class="relic"><span class="ic">${perk.icon}</span>` +
         `<span class="n">${perk.name}</span>${n > 1 ? ' ×' + n : ''}</div>`;
}
function renderRelicBar(){
  $('relics').innerHTML = Object.keys(game.perks).map(relicChip).join('');
}

function drawRiteHand(){
  // Only offer relics that can still do something. If the pool is exhausted
  // the rite still has to hand you *something*, so fall back to the repeatables.
  // Never offer a relic past its own cap — a card reading "MAX 3" that hands
  // you a fourth is a bug the player can see. A short hand is honest; an empty
  // one is handled by the caller.
  const pool = PERKS.filter(p => (game.perks[p.id] || 0) < p.max);
  const hand = [];
  const copy = pool.slice();
  while (hand.length < 3 && copy.length){
    hand.push(copy.splice(Math.floor(Math.random()*copy.length), 1)[0]);
  }
  return hand;
}

let _riteHand = [];
function openRite(){
  if (game.choosing) return;
  game.riteCount++;
  game.nextMilestone += RITE_INTERVAL;
  game.score += 500;

  const hand = drawRiteHand();
  if (!hand.length){
    // Every relic in the pool is maxed. Pay out and keep running rather than
    // stalling the player in front of an empty table.
    game.score += 2000;
    Sound.milestone();
    toast('THE TABLE IS BARE  ·  +2000', 'good');
    updateHUD();
    return;
  }
  game.choosing = true;
  _riteHand = hand;
  $('riteTitle').textContent = 'RITE ' + game.riteCount + '  ·  ' + Math.floor(game.distance) + 'M';
  $('riteCards').innerHTML = _riteHand.map((p, i) => {
    const have = game.perks[p.id] || 0;
    return `<div class="card" data-i="${i}">
      <div class="key">${i+1}</div>
      <div class="ic">${p.icon}</div>
      <div class="nm">${p.name}</div>
      <div class="ds">${p.desc}</div>
      <div class="hv">${have ? 'HELD ×' + have : 'NEW'} &nbsp;·&nbsp; MAX ${p.max}</div>
    </div>`;
  }).join('');

  $('rite').classList.remove('hidden');
  document.exitPointerLock();
  Sound.riteOpen();
  updateHUD();
}

function chooseRite(i){
  if (!game.choosing || !_riteHand[i]) return;
  const perk = _riteHand[i];
  applyPerk(perk.id);
  renderRelicBar();
  game.choosing = false;
  $('rite').classList.add('hidden');
  Sound.ritePick();
  toast(perk.name.toUpperCase(), 'good');
  canvas.requestPointerLock();
}

// NOTE: uses document.getElementById directly rather than the `$` helper —
// relics.js loads before hud.js (see index.html script order), and this
// listener registration runs immediately at load time, not lazily. `$` and
// document.getElementById are otherwise identical; see hud.js.
document.getElementById('riteCards').addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (card) chooseRite(+card.dataset.i);
});
addEventListener('keydown', e => {
  if (!game.choosing) return;
  if (e.code === 'Digit1' || e.code === 'Numpad1') chooseRite(0);
  if (e.code === 'Digit2' || e.code === 'Numpad2') chooseRite(1);
  if (e.code === 'Digit3' || e.code === 'Numpad3') chooseRite(2);
});

root.RITE_INTERVAL = RITE_INTERVAL;
root.FIRST_RITE = FIRST_RITE;
root.PERKS = PERKS;
root.recomputeBuild = recomputeBuild;
root.applyPerk = applyPerk;
root.drawRiteHand = drawRiteHand;
root.openRite = openRite;
root.chooseRite = chooseRite;
root.renderRelicBar = renderRelicBar;
root.relicChip = relicChip;
root.Relics = { openRite, applyPerk, recomputeBuild, renderRelicBar };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
