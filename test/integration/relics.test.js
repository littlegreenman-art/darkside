'use strict';
const assert = require('assert');
const { launch, gameUrl } = require('../harness.js');

// Fix round 1: proves relics actually change combat behaviour, not just
// game.stat. See task-1-report.md "Fix report" for context.
module.exports = {
  'split produces 1 + n bullets from one shoot() call': async () => {
    const p = await launch(gameUrl());
    try {
      await p.eval(`document.getElementById('startButton').click()`);
      await p.sleep(600);
      const result = await p.eval(`(function(){
        game.hasGauntlet = true;   // Task 7: shoot() is a no-op until Act 1 hands it over
        game.perks.split = 2; recomputeBuild();
        game.fireTimer = 0; game.reloading = 0; game.ammo = game.stat.magSize;
        const before = game.bullets.length;
        shoot();
        return { added: game.bullets.length - before, expected: 1 + game.stat.split };
      })()`);
      assert.strictEqual(result.added, result.expected,
        'expected split:2 to add ' + result.expected + ' bullets from one shoot() call, got ' + result.added);
      assert.deepStrictEqual(p.errors(), [], 'console errors while testing split');
    } finally { p.close(); }
  },

  'pierce lets a single bolt damage more than one enemy': async () => {
    const p = await launch(gameUrl());
    try {
      await p.eval(`document.getElementById('startButton').click()`);
      await p.sleep(600);
      const result = await p.eval(`(function(){
        game.perks.pierce = 1; recomputeBuild();
        // Clear the seeded crawlers and place two enemies, aligned and deep
        // enough apart, directly in a single bolt's flight path.
        game.enemies.slice().forEach(e => e.dispose());
        const e1 = new Enemy(-10, 'crawler');
        const e2 = new Enemy(-16, 'crawler');
        e1.mesh.position.set(0, 0.8, -10);
        e2.mesh.position.set(0, 0.8, -16);
        game.enemies.push(e1, e2);
        const hp1Before = e1.hp, hp2Before = e2.hp;
        const b = new Bullet(new THREE.Vector3(0, 0.8, 0), new THREE.Vector3(0, 0, -1));
        // 1 full second at T.bulletSpeed (62 u/s) sweeps straight through
        // both enemies in this one update() call.
        b.update(1.0);
        return {
          hp1Before, hp2Before, hp1After: e1.hp, hp2After: e2.hp, pierceLeft: b.pierce
        };
      })()`);
      assert.ok(result.hp1After < result.hp1Before,
        'first enemy in the path was not damaged: ' + JSON.stringify(result));
      assert.ok(result.hp2After < result.hp2Before,
        'a piercing bolt did not damage the second enemy: ' + JSON.stringify(result));
      assert.deepStrictEqual(p.errors(), [], 'console errors while testing pierce');
    } finally { p.close(); }
  },

  // Fix round 2: a Grave Ward build at full health collecting a health orb
  // must stay at game.stat.maxHealth, not drop to a flat 100 — the bug the
  // reviewer caught was `Math.min(100, health+25)` actively REDUCING health
  // for a build whose max was already above 100.
  'a health pickup caps at game.stat.maxHealth, not a flat 100': async () => {
    const p = await launch(gameUrl());
    try {
      await p.eval(`document.getElementById('startButton').click()`);
      await p.sleep(600);
      const result = await p.eval(`(function(){
        applyPerk('bulwark');               // maxHealth 100 -> 125
        game.health = game.stat.maxHealth;  // full health, above the old flat cap
        const before = game.health;
        const pk = new Pickup(0, 0, 'health');
        pk.collect();
        return { maxHealth: game.stat.maxHealth, before, after: game.health };
      })()`);
      assert.strictEqual(result.maxHealth, 125, 'expected one bulwark to raise maxHealth to 125: ' + JSON.stringify(result));
      assert.strictEqual(result.before, 125, 'expected full health to equal maxHealth before collecting: ' + JSON.stringify(result));
      assert.strictEqual(result.after, result.maxHealth,
        'a health pickup at full health must not change health, let alone lower it: ' + JSON.stringify(result));
      assert.deepStrictEqual(p.errors(), [], 'console errors while testing the health pickup cap');
    } finally { p.close(); }
  }
};
