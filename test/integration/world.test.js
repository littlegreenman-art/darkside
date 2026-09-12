'use strict';
const assert = require('assert');
const { launch, gameUrl } = require('../harness.js');

module.exports = {
  'station textures exist and replace the catacomb set': async () => {
    const p = await launch(gameUrl());
    try {
      const keys = await p.eval(`Object.keys(World.TEX).sort().join(',')`);
      ['hull', 'floorPlate', 'ceilPanel', 'conduit'].forEach(k =>
        assert.ok(keys.includes(k), `World.TEX.${k} missing; have: ${keys}`));
      assert.ok(!keys.includes('stone'), 'old catacomb stone texture still present');
    } finally { p.close(); }
  },

  'a segment can be built with a window onto a starfield': async () => {
    const p = await launch(gameUrl());
    try {
      const r = await p.eval(`(() => {
        const seg = World.buildSegment(-500, { window: true });
        const ok = !!seg.window && seg.window.material === World.STAR_MAT;
        scene.remove(seg.group);
        return JSON.stringify({ hasWindow: !!seg.window, usesStarMat: ok });
      })()`);
      const got = JSON.parse(r);
      assert.ok(got.hasWindow, 'buildSegment({window:true}) produced no window');
      assert.ok(got.usesStarMat, 'window does not use World.STAR_MAT');
    } finally { p.close(); }
  },

  'segments without the window option have none': async () => {
    const p = await launch(gameUrl());
    try {
      const has = await p.eval(`(() => {
        const seg = World.buildSegment(-520, {});
        const h = !!seg.window; scene.remove(seg.group); return h;
      })()`);
      assert.strictEqual(has, false);
    } finally { p.close(); }
  },

  'texture count stays bounded after building many segments': async () => {
    const p = await launch(gameUrl());
    try {
      const before = await p.eval(`renderer.info.memory.textures`);
      await p.eval(`(() => {
        const made = [];
        for (let i = 0; i < 40; i++) made.push(World.buildSegment(-600 - i * 10, { window: i % 3 === 0 }));
        made.forEach(s => scene.remove(s.group));
      })()`);
      const after = await p.eval(`renderer.info.memory.textures`);
      assert.ok(after - before <= 1,
        `textures leaked while building segments: ${before} -> ${after}`);
    } finally { p.close(); }
  }
};
