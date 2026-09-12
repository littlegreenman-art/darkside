'use strict';
const assert = require('assert');
const { launch, gameUrl } = require('../harness.js');

async function startRun(p) {
  await p.eval(`document.getElementById('startButton').click()`);
  await p.sleep(700);
}

module.exports = {
  'free mode allows backward movement; rails mode does not': async () => {
    const p = await launch(gameUrl());
    try {
      await startRun(p);
      await p.eval(`Player.setMode(Player.MODE_FREE); game.speed = 0;
        rig.position.set(0, 1.6, 0); window.__z = rig.position.z;
        window.__k = { KeyS: true };`);
      await p.eval(`for (let i = 0; i < 30; i++) Player.update(0.016, window.__k)`);
      const movedBack = await p.eval(`rig.position.z - window.__z`);
      assert.ok(movedBack > 0.5, 'free mode did not move backward: ' + movedBack);

      await p.eval(`Player.setMode(Player.MODE_RAILS);
        rig.position.set(0, 1.6, 0); window.__z2 = rig.position.z;`);
      await p.eval(`for (let i = 0; i < 30; i++) Player.update(0.016, { KeyS: true })`);
      const railsDz = await p.eval(`rig.position.z - window.__z2`);
      assert.ok(railsDz <= 0, 'rails mode moved backward: ' + railsDz);
    } finally { p.close(); }
  },

  'dash consumes a charge, grants i-frames, and recharges': async () => {
    const p = await launch(gameUrl());
    try {
      await startRun(p);
      await p.eval(`Player.dashCharges = Player.dashMax`);
      const before = await p.eval(`Player.dashCharges`);
      assert.strictEqual(before, 2);

      await p.eval(`Player.dash()`);
      assert.strictEqual(await p.eval(`Player.dashCharges`), 1);
      assert.ok(await p.eval(`Player.iFrames > 0`), 'dash granted no i-frames');

      await p.eval(`Player.dash()`);
      assert.strictEqual(await p.eval(`Player.dashCharges`), 0);
      await p.eval(`Player.dash()`);   // must be a no-op, not negative
      assert.strictEqual(await p.eval(`Player.dashCharges`), 0);

      // Poll rather than sleeping a fixed wall-clock interval. The recharge
      // accumulates CLAMPED dt, so under headless software rendering (~13fps)
      // game time advances at roughly 0.64x wall time and a flat 1500ms sleep
      // yields only ~0.96s against a 1.2s cooldown — the test would race the
      // framerate rather than test the behaviour. At any playable framerate
      // clamped dt and real dt are the same thing, so this is an artifact of
      // the test environment, not something to "fix" in the game.
      let recharged = false;
      for (let i = 0; i < 20 && !recharged; i++) {
        await p.sleep(250);
        recharged = await p.eval(`Player.dashCharges >= 1`);
      }
      assert.ok(recharged,
        'dash never recharged: ' + await p.eval(`JSON.stringify({
          charges: Player.dashCharges, recharge: +Player._recharge.toFixed(2),
          cooldown: Player.dashCooldown })`));
    } finally { p.close(); }
  },

  'damage is ignored during i-frames': async () => {
    const p = await launch(gameUrl());
    try {
      await startRun(p);
      await p.eval(`game.health = 100; Player.dashCharges = 2; Player.dash();`);
      await p.eval(`damagePlayer(40, true)`);
      const hp = await p.eval(`game.health`);
      assert.strictEqual(hp, 100, 'i-frames did not absorb damage');
    } finally { p.close(); }
  },

  'phase dash suppresses dark attrition while dashing': async () => {
    const p = await launch(gameUrl());
    try {
      await startRun(p);
      await p.eval(`Player.grantPhaseDash(); game.health = 100;
        dark.clearPools(); dark.registerPool({ id:'far', x: 9999, z: 9999, radius: 1 });
        dark.beginSurge(dark.planSurge({ survivorCount: 1, tellTime: 0.1, surgeTime: 3.0 }));
        Player.dashCharges = 2;`);
      await p.sleep(400);
      await p.eval(`Player.dash()`);
      await p.sleep(200);
      const hp = await p.eval(`game.health`);
      assert.ok(hp > 92, 'phase dash did not suppress dark attrition: ' + hp);
    } finally { p.close(); }
  }
};
