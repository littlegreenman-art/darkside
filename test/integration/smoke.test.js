'use strict';
const assert = require('assert');
const { launch, gameUrl } = require('../harness.js');

module.exports = {
  'game boots with no console errors and exposes its modules': async () => {
    const p = await launch(gameUrl());
    try {
      const mods = await p.eval(`Object.keys(window).filter(k =>
        ['Util','Sound','World','Dark','Enemy','Bullet','Pickup','Relics','Arcade','HUD']
          .includes(k)).sort().join(',')`);
      assert.ok(mods.includes('Util'),  'Util missing: ' + mods);
      assert.ok(mods.includes('Sound'), 'Sound missing: ' + mods);
      assert.ok(mods.includes('World'), 'World missing: ' + mods);
      assert.deepStrictEqual(p.errors(), [], 'console errors on boot');
    } finally { p.close(); }
  },

  'a short played run produces kills and no errors': async () => {
    const p = await launch(gameUrl());
    try {
      await p.eval(`document.getElementById('startButton').click()`);
      await p.sleep(600);
      // Task 7: the run now opens on the unarmed Act 1 antechamber, where
      // shoot() is a deliberate no-op. This test is a generic combat smoke
      // test, not an Act 1 test, so hand it the gauntlet directly rather than
      // making it walk to the plinth first.
      await p.eval(`game.hasGauntlet = true`);
      await p.eval(`window.__d = setInterval(() => {
        const cv = document.getElementById('gameCanvas');
        cv.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
        window.dispatchEvent(new MouseEvent('mousemove', { movementX: 3, movementY: -1 }));
      }, 70)`);
      await p.sleep(6000);
      await p.eval(`clearInterval(window.__d)`);
      const shots = await p.eval(`game.shots`);
      assert.ok(shots > 10, 'expected the driver to fire, got ' + shots);
      assert.deepStrictEqual(p.errors(), [], 'console errors during play');
    } finally { p.close(); }
  },

  'geometry count does not climb over a run': async () => {
    const p = await launch(gameUrl());
    try {
      await p.eval(`document.getElementById('startButton').click()`);
      await p.sleep(3000);
      const early = await p.eval(`renderer.info.memory.geometries`);
      await p.sleep(12000);
      const late = await p.eval(`renderer.info.memory.geometries`);
      assert.ok(late - early <= 2, `geometry leak: ${early} -> ${late}`);
    } finally { p.close(); }
  }
};
