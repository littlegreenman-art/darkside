'use strict';
const assert = require('assert');
const { Util } = require('../../demo/js/util.js');

module.exports = {
  'rng is deterministic for a given seed': () => {
    const a = Util.rng(1234), b = Util.rng(1234);
    const seqA = [a(), a(), a()], seqB = [b(), b(), b()];
    assert.deepStrictEqual(seqA, seqB);
  },
  'rng differs across seeds': () => {
    const a = Util.rng(1), b = Util.rng(2);
    assert.notStrictEqual(a(), b());
  },
  'rng stays in [0,1)': () => {
    const r = Util.rng(99);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      assert.ok(v >= 0 && v < 1, 'out of range: ' + v);
    }
  },
  'clamp bounds both ends': () => {
    assert.strictEqual(Util.clamp(5, 0, 1), 1);
    assert.strictEqual(Util.clamp(-5, 0, 1), 0);
    assert.strictEqual(Util.clamp(0.5, 0, 1), 0.5);
  },
  'pick is stable for a seeded rng': () => {
    const items = ['a', 'b', 'c', 'd'];
    assert.strictEqual(Util.pick(Util.rng(7), items), Util.pick(Util.rng(7), items));
  }
};
