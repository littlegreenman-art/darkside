'use strict';
const assert = require('assert');
const { Util } = require('../../demo/js/util.js');
const { Dark } = require('../../demo/js/dark.js');

function makeDark(seed, poolCount) {
  const d = Dark.create({ rng: Util.rng(seed || 1) });
  for (let i = 0; i < (poolCount || 4); i++) {
    d.registerPool({ id: 'p' + i, x: i * 6 - 9, z: 0, radius: 3 });
  }
  return d;
}

module.exports = {
  'starts calm and fully lit inside a pool': () => {
    const d = makeDark();
    assert.strictEqual(d.state, 'CALM');
    assert.ok(d.isLit(-9, 0), 'pool centre should be lit when calm');
  },

  'outside every pool is dark even when calm': () => {
    const d = makeDark();
    assert.ok(!d.isLit(500, 500), 'far from any pool must be dark');
  },

  // THE critical invariant. An unwinnable surge is the one bug that would make
  // the boss impossible, and it would only show up on someone else's machine.
  'every planned surge leaves at least one survivor': () => {
    for (let seed = 0; seed < 500; seed++) {
      for (const poolCount of [2, 3, 4, 6]) {
        for (const want of [0, 1, 2, 99]) {
          const d = makeDark(seed, poolCount);
          const plan = d.planSurge({ survivorCount: want });
          assert.ok(plan.survivors.length >= 1,
            `seed ${seed}, ${poolCount} pools, want ${want}: no survivors`);
          assert.ok(plan.survivors.length <= poolCount,
            `seed ${seed}: more survivors than pools`);
          plan.survivors.forEach(id =>
            assert.ok(d.hasPool(id), `survivor ${id} is not a registered pool`));
        }
      }
    }
  },

  'during a surge only survivors are lit': () => {
    const d = makeDark(3, 4);
    const plan = d.planSurge({ survivorCount: 1, tellTime: 1.0, surgeTime: 3.0 });
    d.beginSurge(plan);
    d.update(0.5);                       // still in BLOT
    d.update(0.5);                       // into TELL
    while (d.state !== 'SURGE') d.update(0.1);
    const survivor = d.pool(plan.survivors[0]);
    assert.ok(d.isLit(survivor.x, survivor.z), 'survivor pool must stay lit');
    const doomed = d.pools().find(p => !plan.survivors.includes(p.id));
    assert.ok(!d.isLit(doomed.x, doomed.z), 'non-survivor must go dark');
  },

  'the state machine runs BLOT -> TELL -> SURGE -> RECOVERY -> CALM': () => {
    const d = makeDark(5, 3);
    const seen = [];
    d.onStateChange = s => seen.push(s);
    d.beginSurge(d.planSurge({ survivorCount: 1, tellTime: 1.0, surgeTime: 3.0 }));
    for (let i = 0; i < 200; i++) d.update(0.05);
    assert.deepStrictEqual(seen, ['BLOT', 'TELL', 'SURGE', 'RECOVERY', 'CALM']);
  },

  'blot fires 0.5s before the tell': () => {
    const d = makeDark(5, 3);
    let blotAt = null, tellAt = null, t = 0;
    d.onStateChange = s => {
      if (s === 'BLOT') blotAt = t;
      if (s === 'TELL') tellAt = t;
    };
    d.beginSurge(d.planSurge({ survivorCount: 1, tellTime: 1.5, surgeTime: 3.0 }));
    for (let i = 0; i < 100; i++) { d.update(0.05); t += 0.05; }
    assert.ok(Math.abs((tellAt - blotAt) - 0.5) < 0.06,
      `blot lead was ${(tellAt - blotAt).toFixed(3)}s, expected 0.5s`);
  },

  'survivors pre-brighten during the tell and non-survivors do not': () => {
    const d = makeDark(9, 4);
    const plan = d.planSurge({ survivorCount: 2, tellTime: 1.5, surgeTime: 3.0 });
    d.beginSurge(plan);
    while (d.state !== 'TELL') d.update(0.05);
    d.update(0.7);
    const doomed = d.pools().find(p => !plan.survivors.includes(p.id));
    assert.ok(d.poolBrightness(plan.survivors[0]) > 1.0, 'survivor should exceed base brightness');
    assert.ok(d.poolBrightness(doomed.id) <= 1.0, 'doomed pool must not brighten');
  },

  'attrition damage ramps from 12 to 20 after two seconds': () => {
    const d = makeDark();
    assert.strictEqual(d.damageFor(0), 12);
    assert.strictEqual(d.damageFor(1.9), 12);
    assert.strictEqual(d.damageFor(2.0), 20);
    assert.strictEqual(d.damageFor(10), 20);
  },

  'cancel returns to calm immediately': () => {
    const d = makeDark();
    d.beginSurge(d.planSurge({ survivorCount: 1 }));
    d.update(0.1);
    d.cancel();
    assert.strictEqual(d.state, 'CALM');
    assert.ok(d.isLit(-9, 0), 'all pools lit again after cancel');
  }
};
