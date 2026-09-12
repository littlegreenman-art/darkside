'use strict';
const assert = require('assert');
const { launch, gameUrl } = require('../harness.js');

module.exports = {
  'the run begins in the antechamber, unarmed, in free mode': async () => {
    const p = await launch(gameUrl());
    try {
      await p.eval(`document.getElementById('startButton').click()`);
      await p.sleep(800);
      assert.strictEqual(await p.eval(`acts.current`), 'ANTECHAMBER');
      assert.strictEqual(await p.eval(`Player.mode`), 'free');
      assert.strictEqual(await p.eval(`game.hasGauntlet`), false);
    } finally { p.close(); }
  },

  'shooting is impossible before the gauntlet is taken': async () => {
    const p = await launch(gameUrl());
    try {
      await p.eval(`document.getElementById('startButton').click()`);
      await p.sleep(800);
      await p.eval(`for (let i = 0; i < 10; i++) shoot()`);
      assert.strictEqual(await p.eval(`game.bullets.length`), 0);
      assert.strictEqual(await p.eval(`game.shots`), 0);
    } finally { p.close(); }
  },

  'the harmless surge fires and costs no health': async () => {
    const p = await launch(gameUrl());
    try {
      await p.eval(`document.getElementById('startButton').click()`);
      await p.sleep(800);
      await p.eval(`game.health = 100; Antechamber.triggerOmenSurge()`);
      await p.sleep(5000);
      const hp = await p.eval(`game.health`);
      assert.strictEqual(hp, 100, 'the Act 1 omen surge must never damage the player');
    } finally { p.close(); }
  },

  'taking the gauntlet arms the player, grants the dash, and shows the HUD': async () => {
    const p = await launch(gameUrl());
    try {
      await p.eval(`document.getElementById('startButton').click()`);
      await p.sleep(800);
      assert.strictEqual(await p.eval(`document.getElementById('hud').style.opacity`), '0');
      await p.eval(`Antechamber.takeGauntlet()`);
      await p.sleep(2200);
      assert.strictEqual(await p.eval(`game.hasGauntlet`), true);
      assert.ok(await p.eval(`Player.dashCharges > 0`), 'dash not granted with the gauntlet');
      assert.notStrictEqual(await p.eval(`document.getElementById('hud').style.opacity`), '0');
      await p.eval(`shoot()`);
      assert.ok(await p.eval(`game.shots > 0`), 'still cannot shoot after taking the gauntlet');
    } finally { p.close(); }
  },

  'act 1 advances to the fork once the gauntlet is taken and cocoons are shot': async () => {
    const p = await launch(gameUrl());
    try {
      await p.eval(`document.getElementById('startButton').click()`);
      await p.sleep(800);
      await p.eval(`Antechamber.takeGauntlet(); game.cocoonsShot = 3; acts.advance()`);
      assert.strictEqual(await p.eval(`acts.current`), 'FORK');
    } finally { p.close(); }
  }
};
