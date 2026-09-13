'use strict';
const assert = require('assert');
const { launch, gameUrl } = require('../harness.js');

async function start(p) {
  await p.eval(`document.getElementById('startButton').click()`);
  await p.sleep(800);
}

// Poll until an expression is truthy. The act clock accumulates CLAMPED dt, and
// headless software rendering runs game time at roughly 0.6x wall time, so a
// fixed sleep would race the framerate instead of testing the behaviour.
async function waitFor(p, expr, timeoutMs) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (await p.eval(expr)) return true;
    await p.sleep(150);
  }
  return false;
}

// Everything a run restart has to get right, in one snapshot. Cocoons are
// counted across the whole scene: a room built twice shows up as 6, not 3.
const RUN_STATE = `JSON.stringify({
  act: acts.current, visited: acts.visited, mode: Player.mode,
  gauntlet: game.hasGauntlet, corridorY: World.segments[0].group.position.y,
  cocoons: (() => { let n = 0; scene.traverse(o => { if (o.userData && o.userData.cocoon) n++; }); return n; })()
})`;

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
  },

  // ---- Regression: death -> retry (found in Task 7 verification) ----------
  // The act machine is strictly single-visit. Retry used to skip advance()
  // whenever an act was already current, so a death in the fork left the
  // player in FORK, in rails mode, with hasGauntlet false — and shoot() is a
  // no-op without the gauntlet, so they could never fire again.
  'retry after a death restarts at the antechamber and the player can be re-armed': async () => {
    const p = await launch(gameUrl());
    try {
      await start(p);
      await p.eval(`Antechamber.takeGauntlet(); game.cocoonsShot = 3; acts.advance()`);
      assert.strictEqual(await p.eval(`acts.current`), 'FORK');
      await p.eval(`damagePlayer(9999, false)`);
      await p.sleep(1500);
      await p.eval(`document.getElementById('retryButton').click()`);
      await p.sleep(1200);
      const s = JSON.parse(await p.eval(RUN_STATE));
      assert.strictEqual(s.act, 'ANTECHAMBER', 'retry did not restart the act sequence: ' + JSON.stringify(s));
      assert.deepStrictEqual(s.visited, ['ANTECHAMBER']);
      assert.strictEqual(s.mode, 'free');
      assert.strictEqual(s.gauntlet, false);
      assert.strictEqual(s.corridorY, -400, 'corridor should be parked exactly once');
      await p.eval(`Antechamber.takeGauntlet()`);
      await p.sleep(300);
      await p.eval(`shoot()`);
      assert.ok(await p.eval(`game.shots > 0`), 'player could not fire after re-taking the gauntlet');
      assert.deepStrictEqual(p.errors(), []);
    } finally { p.close(); }
  },

  // A retry from INSIDE the antechamber must tear the room down before
  // rebuilding it, and must not apply the corridor's park offset twice.
  'retry from inside the antechamber rebuilds one room and parks the corridor once': async () => {
    const p = await launch(gameUrl());
    try {
      await start(p);
      await p.eval(`damagePlayer(9999, false)`);
      await p.sleep(1500);
      await p.eval(`document.getElementById('retryButton').click()`);
      await p.sleep(1200);
      const s = JSON.parse(await p.eval(RUN_STATE));
      assert.strictEqual(s.act, 'ANTECHAMBER');
      assert.strictEqual(s.mode, 'free', 'retry left the player in rails mode: ' + JSON.stringify(s));
      assert.strictEqual(s.corridorY, -400, 'corridor parked twice: ' + s.corridorY);
      assert.strictEqual(s.cocoons, 3, 'antechamber built twice (cocoons in scene): ' + s.cocoons);
      assert.deepStrictEqual(p.errors(), []);
    } finally { p.close(); }
  },

  // ---- Regression: the omen surge (found in Task 7 verification) ----------
  // It was a wall-clock setTimeout(12000) from ANTECHAMBER.enter, so it fired
  // after the act had ended and ignored pause. It is now driven by the act's
  // own clock in update(), which stops when the act exits or the game pauses.
  'the omen surge fires from the act clock during act 1': async () => {
    const p = await launch(gameUrl());
    try {
      await start(p);
      await p.eval(`Antechamber.OMEN_AT = 0.6`);
      assert.ok(await waitFor(p, `Antechamber.omenFired === true`, 6000), 'omen never fired');
      assert.strictEqual(await p.eval(`acts.current`), 'ANTECHAMBER');
    } finally { p.close(); }
  },

  'leaving act 1 early means the omen never fires afterwards': async () => {
    const p = await launch(gameUrl());
    try {
      await start(p);
      await p.eval(`window.__surged = false;
        const _o = dark.onStateChange;
        dark.onStateChange = s => { if (s !== 'CALM') window.__surged = true; if (_o) _o(s); };
        Antechamber.takeGauntlet(); game.cocoonsShot = 3; acts.advance();`);
      // Wait past the old wall-clock timer's 12-second mark.
      await p.sleep(13500);
      assert.strictEqual(await p.eval(`window.__surged`), false, 'a surge fired after act 1 had ended');
      assert.strictEqual(await p.eval(`Antechamber.omenFired`), false);
      assert.ok(!(await p.eval(`dark.pools().some(p => p.id === 'ante')`)),
        'the antechamber pool leaked into the next act');
    } finally { p.close(); }
  },

  'leaving act 1 mid-omen cancels the surge and restores the corridor pools': async () => {
    const p = await launch(gameUrl());
    try {
      await start(p);
      await p.eval(`Antechamber.OMEN_AT = 0.3`);
      assert.ok(await waitFor(p, `dark.state !== 'CALM'`, 6000), 'omen never started');
      await p.eval(`Antechamber.takeGauntlet(); game.cocoonsShot = 3; acts.advance()`);
      await p.sleep(300);
      assert.strictEqual(await p.eval(`dark.state`), 'CALM', 'the surge carried over into the next act');
      const ids = await p.eval(`dark.pools().map(p => p.id)`);
      assert.ok(!ids.includes('ante'), 'the antechamber pool leaked: ' + ids);
      assert.ok(ids.length > 0, 'the corridor pools were not restored');
    } finally { p.close(); }
  },

  // The frame loop only calls acts.update while game.paused is false, so the
  // omen's clock must freeze with it. Set the flag directly rather than going
  // through the pause UI: the property under test is the gate, not the menu.
  'pausing freezes the omen clock': async () => {
    const p = await launch(gameUrl());
    try {
      await start(p);
      await p.eval(`Antechamber.OMEN_AT = 2.0; game.paused = true`);
      // Hold the pause past the old wall-clock timer's 12-second mark. A timer
      // that ignored pause would fire inside this window; one frozen by it
      // cannot. (A shorter pause let the old timer fire during the wait AFTER
      // resuming, so this test passed against the broken code.)
      await p.sleep(12500);
      assert.strictEqual(await p.eval(`Antechamber.omenFired`), false, 'the omen fired while paused');
      await p.eval(`game.paused = false`);
      assert.ok(await waitFor(p, `Antechamber.omenFired === true`, 8000), 'the omen never fired after resume');
    } finally { p.close(); }
  }
};
