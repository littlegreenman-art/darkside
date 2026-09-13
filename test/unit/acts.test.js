'use strict';
const assert = require('assert');
const { Acts } = require('../../demo/js/acts.js');

function machine() {
  const log = [];
  const mk = n => ({
    enter: () => log.push('enter:' + n),
    update: () => {},
    exit:  () => log.push('exit:' + n)
  });
  const m = Acts.create({
    ORDER: ['A', 'B', 'C'],
    A: mk('A'), B: mk('B'), C: mk('C')
  });
  return { m, log };
}

module.exports = {
  'starts with no current act': () => {
    assert.strictEqual(machine().m.current, null);
  },

  'entering fires enter and records the visit': () => {
    const { m, log } = machine();
    m.enter('A');
    assert.strictEqual(m.current, 'A');
    assert.deepStrictEqual(log, ['enter:A']);
    assert.deepStrictEqual(m.visited, ['A']);
  },

  'advance walks ORDER and fires exit then enter': () => {
    const { m, log } = machine();
    m.enter('A'); log.length = 0;
    m.advance();
    assert.strictEqual(m.current, 'B');
    assert.deepStrictEqual(log, ['exit:A', 'enter:B']);
  },

  // A half-entered act leaves the player controller in the wrong mode with no
  // visible cause, so these transitions throw rather than corrupting state.
  'acts cannot be skipped': () => {
    const { m } = machine();
    m.enter('A');
    assert.throws(() => m.enter('C'), /out of order/i);
  },

  'acts cannot be re-entered': () => {
    const { m } = machine();
    m.enter('A'); m.advance();
    assert.throws(() => m.enter('A'), /already visited/i);
  },

  'unknown acts are rejected': () => {
    const { m } = machine();
    assert.throws(() => m.enter('NOPE'), /unknown act/i);
  },

  'advancing past the end is a no-op, not a crash': () => {
    const { m } = machine();
    m.enter('A'); m.advance(); m.advance();
    assert.strictEqual(m.current, 'C');
    m.advance();
    assert.strictEqual(m.current, 'C');
  },

  'update delegates to the current act only': () => {
    let aTicks = 0, bTicks = 0;
    const m = Acts.create({
      ORDER: ['A', 'B'],
      A: { enter(){}, update(){ aTicks++; }, exit(){} },
      B: { enter(){}, update(){ bTicks++; }, exit(){} }
    });
    m.enter('A'); m.update(0.1); m.update(0.1);
    m.advance();  m.update(0.1);
    assert.strictEqual(aTicks, 2);
    assert.strictEqual(bTicks, 1);
  },

  // advance() from nothing must open the first act rather than silently doing
  // nothing — the game calls advance() to begin, not enter('ANTECHAMBER').
  'advance from a fresh machine enters the first act': () => {
    const { m } = machine();
    m.advance();
    assert.strictEqual(m.current, 'A');
  },

  'update before any act has been entered is safe': () => {
    const { m } = machine();
    assert.doesNotThrow(() => m.update(0.1));
  },

  // Retry after a death re-runs the demo from Act 1, so single-visit has to be
  // per RUN, not per page load. reset() must fire the current act's exit()
  // before clearing — exit() is what tears down that act's geometry and
  // cancels anything it owns. Skipping it would leave the old room in the
  // scene and build a second one on top.
  'reset fires exit on the current act and allows starting over': () => {
    const { m, log } = machine();
    m.enter('A'); m.advance();            // now in B; A and B both visited
    log.length = 0;
    m.reset();
    assert.deepStrictEqual(log, ['exit:B']);
    assert.strictEqual(m.current, null);
    assert.deepStrictEqual(m.visited, []);
    m.advance();                          // re-entering the first act must not throw
    assert.strictEqual(m.current, 'A');
  },

  'reset on a fresh machine fires nothing': () => {
    const { m, log } = machine();
    m.reset();
    assert.deepStrictEqual(log, []);
    assert.strictEqual(m.current, null);
  }
};
