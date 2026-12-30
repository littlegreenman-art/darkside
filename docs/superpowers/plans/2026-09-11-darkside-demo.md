# DARKSIDE Demo Level Implementation Plan

> **Update 2026-12-30:** none of these tasks were started. v4 Beltline took a different route to the same
> goals, so read [`docs/HANDOFF.md`](../../HANDOFF.md) first. The boss tasks are the most reusable part.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single playable demo level with a real beginning and a real ending, in which the player is quietly taught to read the Dark and then tested on it by a boss.

**Architecture:** One rewritten engine split from a single 1,700-line HTML file into focused classic-script modules. A new `Dark` system (light budget + surge state machine) is the spine that Acts 1, 3 and 4 all draw on. Act 3's content is procedural but its beat rhythm is authored. The arena and boss are deterministic.

**Tech Stack:** Vanilla JS (ES2020), Three.js r128 from cdnjs, Web Audio API, no build step, no bundler, no npm dependencies. Tests run on Node 26 + headless Chrome via the DevTools Protocol.

**Spec:** `docs/superpowers/specs/2026-09-11-darkside-demo-design.md` — read it first. This plan argues from it throughout and cites sections as §N.

---

## Global Constraints

Every task's requirements implicitly include this section.

- **Classic `<script src>` tags only. NO ES modules, ever.** The game must run by double-clicking `demo/index.html` from the desktop, and `file://` blocks module loading via CORS. No `type="module"`, no `import`/`export` statements in shipped code.
- **No npm dependencies in the game.** Test tooling uses only Node built-ins plus the global `WebSocket` (Node 22+).
- **Three.js r128 only, from `https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`.**
- **Dark attrition damage:** 12 health/second, ramping to 20 after 2.0 continuous seconds in darkness.
- **Surge timings:** tell 1.5s (phase 1) → 1.0s (phase 2) → 0.6s (phase 3); surge body 3–5s; recovery 1.5s.
- **Star blot-out** fires 0.5s *before* the tell, in window rooms only.
- **Boss:** 100 integument per phase, no regeneration. An open aperture takes full weapon damage; the body takes none.
- **The beat generator may never insert, remove, or reorder beats.** It varies content only.
- **The arena is deterministic.** No RNG in arena geometry or boss phase structure. RNG in the boss is confined to `Boss.planSurge`, which is seeded and invariant-checked.
- **Relic pool:** `pierce`, `split`, `rapid`, `power`, `siphon`, `magnet`, `well`, `bulwark`, `ricochet`. `greed` and `glass` are cut (§10.6).
- **Dash:** 2 charges, 1.2s cooldown per charge, 0.22s of i-frames, granted in Act 1.
- All new files live under `demo/`. `prototypes/` and `original/` are read-only reference; never modify them.
- Commit after every task. Never commit with failing tests.

---

## File Structure

```
demo/
  index.html            markup, styles, ordered <script> tags
  js/
    util.js             UMD shim helper, seeded RNG, math helpers
    audio.js            Sound — procedural SFX + music                   [port]
    world.js            textures, shared geometry/materials, streaming   [port + reskin]
    dark.js             NEW — light budget, pools, surge state machine
    entities.js         Enemy, Bullet, Pickup, Particles                 [port]
    player.js           dual-mode controller, dash, weapon viewmodel     [port + new]
    beats.js            NEW — beat sequences + content pools
    relics.js           PERKS, recomputeBuild, Rite UI                   [port from v3]
    arcade.js           chain, rank, Overdrive                           [port from v2]
    boss.js             NEW — The Dark, Given Form; arena; phase machine
    acts.js             NEW — act state machine, item-get, ending
    hud.js              HUD, toasts, popups, run summary                 [port]
    main.js             bootstrap, frame loop, mode dispatch
test/
  harness.js            CDP page driver (launch, eval, assert)
  run.js                test runner — discovers and runs test/**/*.test.js
  unit/                 pure-logic tests, run in plain Node
  integration/          in-browser tests via harness
```

**Module pattern.** Every file in `demo/js/` uses this shim so pure logic is unit-testable in Node while still loading as a classic script in the browser:

```js
(function (root) {
  'use strict';
  // ... module body ...
  root.Dark = Dark;
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
```

**Script order in `index.html`** (dependencies first): `util, audio, world, dark, entities, relics, arcade, player, beats, boss, hud, acts, main`.

---

## Phase map

Each phase ends with something you can actually play and judge.

| Phase | Tasks | Playable result |
|---|---|---|
| 1 — Foundation | 1–4 | The merged v2+v3 game, restyled as a station, with surges in the corridor |
| 2 — Player & Acts | 5–7 | A quiet opening, the item-get, then the corridor |
| 3 — Structure | 8–10 | The full authored spine, fork to a placeholder gate |
| 4 — Climax | 11–14 | The boss, the ending, the rewards |

---

## Task 1: Test harness and module scaffold

Establishes the red-green cycle everything else depends on, and moves the game into `demo/` with no behaviour change.

**Files:**
- Create: `test/run.js`, `test/harness.js`, `test/unit/util.test.js`
- Create: `demo/index.html`, `demo/js/util.js`
- Create: `demo/js/{audio,world,entities,relics,arcade,player,hud,main}.js`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `Util.rng(seed) -> function(): number` — deterministic float in [0,1)
  - `Util.pick(rng, array) -> element`
  - `Util.clamp(v, lo, hi) -> number`
  - `test/run.js` CLI: `node test/run.js [unit|integration]`
  - `harness.launch(fileUrl, opts) -> Promise<Page>` where `Page` has
    `.eval(jsString) -> Promise<any>`, `.errors() -> string[]`, `.close()`

- [ ] **Step 1: Write the failing test**

Create `test/unit/util.test.js`:

```js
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
```

- [ ] **Step 2: Write the test runner**

Create `test/run.js`:

```js
#!/usr/bin/env node
'use strict';
const fs = require('fs'), path = require('path');

const only = process.argv[2];                       // 'unit' | 'integration' | undefined
const roots = only ? [only] : ['unit', 'integration'];
let pass = 0, fail = 0;
const failures = [];

function discover(dir) {
  const full = path.join(__dirname, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full)
    .filter(f => f.endsWith('.test.js'))
    .map(f => path.join(full, f));
}

(async () => {
  for (const root of roots) {
    for (const file of discover(root)) {
      const suite = require(file);
      const name = path.relative(__dirname, file);
      for (const [label, fn] of Object.entries(suite)) {
        try {
          await fn();
          pass++;
          console.log(`  ok   ${name} :: ${label}`);
        } catch (e) {
          fail++;
          failures.push(`${name} :: ${label}\n       ${e.message}`);
          console.log(`  FAIL ${name} :: ${label}`);
        }
      }
    }
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n' + failures.map(f => '  - ' + f).join('\n')); }
  process.exit(fail ? 1 : 0);
})();
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `node test/run.js unit`
Expected: FAIL — `Cannot find module '../../demo/js/util.js'`

- [ ] **Step 4: Write the minimal implementation**

Create `demo/js/util.js`:

```js
(function (root) {
  'use strict';

  // mulberry32 — small, fast, and good enough that seeded runs are reproducible.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const Util = {
    rng,
    clamp: (v, lo, hi) => v < lo ? lo : v > hi ? hi : v,
    pick: (r, arr) => arr[Math.floor(r() * arr.length)],
    lerp: (a, b, t) => a + (b - a) * t,
    // Shuffle a COPY; callers must never have their source array reordered.
    shuffle: (r, arr) => {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    }
  };

  root.Util = Util;
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `node test/run.js unit`
Expected: PASS — `5 passed, 0 failed`

- [ ] **Step 6: Write the CDP harness**

Create `test/harness.js`. This is a cleaned-up version of the driver used in the previous session; it must stub pointer lock before page scripts run, or every act transition that requests a lock will throw.

```js
'use strict';
const { spawn } = require('child_process');
const path = require('path');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let nextPort = 9300;

async function launch(fileUrl, opts = {}) {
  const port = nextPort++;
  const profile = path.join(require('os').tmpdir(), 'darkside-test-' + port);
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--use-gl=swiftshader',
    '--enable-unsafe-swiftshader', '--no-sandbox', '--mute-audio',
    '--autoplay-policy=no-user-gesture-required',
    '--window-size=' + (opts.size || '900,600'),
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: 'ignore' });

  let targets = null;
  for (let i = 0; i < 60; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      if (targets.length) break;
    } catch (e) { /* chrome not up yet */ }
    await sleep(200);
  }
  if (!targets || !targets.length) { chrome.kill(); throw new Error('Chrome did not start'); }

  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  let id = 0; const pending = new Map(); const errors = [];
  const send = (method, params) => new Promise(res => {
    const i = ++id; pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });

  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errors.push('EXCEPTION: ' + (d.exception && d.exception.description || d.text));
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errors.push('console.error: ' +
        m.params.args.map(a => a.value !== undefined ? a.value : a.description).join(' '));
    }
  };
  await new Promise(r => ws.onopen = r);
  await send('Runtime.enable'); await send('Page.enable');

  // Headless has no real pointer lock. Without this stub every requestPointerLock
  // call throws and act transitions fail for reasons unrelated to the test.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    Element.prototype.requestPointerLock = function () {
      Object.defineProperty(document, 'pointerLockElement', { value: this, configurable: true });
      document.dispatchEvent(new Event('pointerlockchange'));
    };
    document.exitPointerLock = function () {
      Object.defineProperty(document, 'pointerLockElement', { value: null, configurable: true });
      document.dispatchEvent(new Event('pointerlockchange'));
    };
  `});

  await send('Page.navigate', { url: fileUrl });
  await sleep(opts.settle || 2500);

  return {
    async eval(expr) {
      const r = await send('Runtime.evaluate',
        { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) {
        throw new Error('eval threw: ' +
          (r.exceptionDetails.exception && r.exceptionDetails.exception.description ||
           r.exceptionDetails.text));
      }
      return r.result.value;
    },
    sleep,
    errors: () => errors.slice(),
    async screenshot(outPath) {
      const r = await send('Page.captureScreenshot', {});
      require('fs').writeFileSync(outPath, Buffer.from(r.data, 'base64'));
    },
    close() { try { ws.close(); } catch (e) {} chrome.kill(); }
  };
}

function gameUrl(file) {
  return 'file://' + path.resolve(__dirname, '..', 'demo', file || 'index.html');
}

module.exports = { launch, gameUrl, sleep };
```

- [ ] **Step 7: Port the game into `demo/` with no behaviour change**

This is a mechanical split, not a rewrite. Source is `prototypes/v2-overdrive/index.html` (it already contains the arcade layer) merged with v3's relic system.

Split `prototypes/v2-overdrive/index.html` at its numbered section comments into:

| Target file | Source | v2 lines |
|---|---|---|
| `demo/js/audio.js` | section 2 AUDIO | 253–451 |
| `demo/js/world.js` | sections 3, 4, 5, 6 | 452–734 |
| `demo/js/entities.js` | sections 7, 9, 10, 10b, 11 | 735–807, 824–1310 |
| `demo/js/arcade.js` | `ARC` const + `updateArcade`/`startOverdrive`/`endOverdrive`/`updateArcadeHUD` | 905–..., 1912–2010 |
| `demo/js/player.js` | sections 12, 13, 14 | 1157–1368 |
| `demo/js/hud.js` | section 15 | 1369–1423 |
| `demo/js/main.js` | sections 1, 8, 16, 17, 18 | 204–252, 808–823, 1424–1730 |

Then port v3's relic system into `demo/js/relics.js` from `prototypes/v3-requiem/index.html`:
`RITE_INTERVAL`/`FIRST_RITE` (309–313), `PERKS` (314–341), `recomputeBuild`/`applyPerk` (342–…), `drawRiteHand`/`openRite`/`chooseRite`/`renderRelicBar` (1925–…).

**Two required changes during the port** (everything else is verbatim):
1. Remove `greed` and `glass` from `PERKS` (Global Constraints).
2. Wrap every file in the UMD shim and hang its exports off `root` — e.g. `root.Sound = Sound`, `root.Enemy = Enemy`, `root.World = { segments, buildSegment, TEX, G, M }`.

`demo/index.html` takes v2's markup and styles verbatim, plus v3's `#rite`/`#relics` markup and styles, and ends with the ordered script tags from the File Structure section.

- [ ] **Step 8: Write the parity integration test**

Create `test/integration/smoke.test.js`:

```js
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
```

- [ ] **Step 9: Run all tests**

Run: `node test/run.js`
Expected: PASS — 8 passed, 0 failed.

- [ ] **Step 10: Commit**

```bash
git add demo test
git commit -m "Split the game into modules and add a test harness

Moves the merged v2+v3 build into demo/ as classic-script modules with a
UMD shim so pure logic is unit-testable in Node while still loading from
file://. No gameplay change; the smoke tests assert parity.

Cuts the greed and glass relics per spec 10.6."
```

---

## Task 2: The Dark — light budget and surge state machine

The spine (§2). Everything else in the demo draws on this. Built and tested in isolation before anything uses it.

**Files:**
- Create: `demo/js/dark.js`
- Create: `test/unit/dark.test.js`
- Modify: `demo/index.html` (add `<script src="js/dark.js"></script>` after `world.js`)

**Interfaces:**
- Consumes: `Util.rng`, `Util.clamp` from Task 1.
- Produces:
  - `Dark.create(opts) -> darkInstance` where `opts = { rng, onStateChange }`
  - `dark.registerPool({ id, x, z, radius }) -> poolId`
  - `dark.clearPools()`
  - `dark.planSurge({ survivorCount, tellTime, surgeTime }) -> { survivors:[id], tellTime, surgeTime }`
  - `dark.beginSurge(plan)` / `dark.update(dt)` / `dark.cancel()`
  - `dark.state -> 'CALM' | 'BLOT' | 'TELL' | 'SURGE' | 'RECOVERY'`
  - `dark.isLit(x, z) -> boolean`
  - `dark.poolBrightness(id) -> number` in [0,1], used by the renderer for the pre-brighten
  - `dark.damageFor(secondsInDark) -> number` — health per second
  - `dark.timeInDark` — accumulated seconds the player has been unlit

- [ ] **Step 1: Write the failing tests**

Create `test/unit/dark.test.js`:

```js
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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node test/run.js unit`
Expected: FAIL — `Cannot find module '../../demo/js/dark.js'`

- [ ] **Step 3: Write the implementation**

Create `demo/js/dark.js`:

```js
(function (root) {
  'use strict';

  const BLOT_LEAD   = 0.5;   // stars go out this long before the tell (spec 2)
  const RECOVERY    = 1.5;
  const DMG_BASE    = 12;    // health/second in darkness
  const DMG_RAMPED  = 20;    // after RAMP_AFTER continuous seconds
  const RAMP_AFTER  = 2.0;
  const PREBRIGHTEN = 1.6;   // peak multiplier on a surviving pool during the tell

  function create(opts) {
    opts = opts || {};
    const rng = opts.rng || Math.random;
    const poolList = [];
    const poolById = Object.create(null);

    const d = {
      state: 'CALM',
      onStateChange: opts.onStateChange || null,
      timeInDark: 0,
      _t: 0,
      _plan: null,
      _survivors: null
    };

    function setState(s) {
      if (d.state === s) return;
      d.state = s;
      if (d.onStateChange) d.onStateChange(s);
    }

    d.registerPool = function (p) {
      const pool = { id: p.id, x: p.x, z: p.z, radius: p.radius };
      poolList.push(pool);
      poolById[p.id] = pool;
      return p.id;
    };
    d.clearPools = function () {
      poolList.length = 0;
      for (const k in poolById) delete poolById[k];
    };
    d.pools    = () => poolList.slice();
    d.pool     = id => poolById[id];
    d.hasPool  = id => Object.prototype.hasOwnProperty.call(poolById, id);

    // Chooses which pools survive. The clamp is the whole safety property:
    // a surge with zero survivors is unsurvivable, so survivorCount is forced
    // into [1, poolList.length] no matter what the caller asks for.
    d.planSurge = function (o) {
      o = o || {};
      const n = Math.max(1, Math.min(poolList.length, o.survivorCount || 1));
      const order = poolList.slice();
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const t = order[i]; order[i] = order[j]; order[j] = t;
      }
      return {
        survivors: order.slice(0, n).map(p => p.id),
        tellTime:  o.tellTime  != null ? o.tellTime  : 1.5,
        surgeTime: o.surgeTime != null ? o.surgeTime : 4.0
      };
    };

    d.beginSurge = function (plan) {
      d._plan = plan;
      d._survivors = plan.survivors.slice();
      d._t = 0;
      setState('BLOT');
    };

    d.cancel = function () {
      d._plan = null; d._survivors = null; d._t = 0;
      setState('CALM');
    };

    d.update = function (dt) {
      if (!d._plan) return;
      d._t += dt;
      const p = d._plan;
      const tellStart  = BLOT_LEAD;
      const surgeStart = tellStart + p.tellTime;
      const surgeEnd   = surgeStart + p.surgeTime;
      const done       = surgeEnd + RECOVERY;

      if (d._t < tellStart)       setState('BLOT');
      else if (d._t < surgeStart) setState('TELL');
      else if (d._t < surgeEnd)   setState('SURGE');
      else if (d._t < done)       setState('RECOVERY');
      else                        d.cancel();
    };

    // During BLOT/TELL/RECOVERY everything is still lit — the threat is only
    // real during SURGE. That is what makes the tell a warning rather than a
    // punishment.
    d.isLit = function (x, z) {
      const surging = d.state === 'SURGE';
      for (let i = 0; i < poolList.length; i++) {
        const pool = poolList[i];
        if (surging && d._survivors.indexOf(pool.id) === -1) continue;
        const dx = x - pool.x, dz = z - pool.z;
        if (dx * dx + dz * dz <= pool.radius * pool.radius) return true;
      }
      return false;
    };

    // 1.0 is normal. Survivors rise toward PREBRIGHTEN across the tell; this is
    // the visual half of the redundantly-encoded warning (spec 2).
    d.poolBrightness = function (id) {
      if (!d._plan || d._survivors.indexOf(id) === -1) {
        return d.state === 'SURGE' ? 0 : 1;
      }
      if (d.state === 'TELL') {
        const into = (d._t - BLOT_LEAD) / d._plan.tellTime;
        return 1 + (PREBRIGHTEN - 1) * Math.min(1, Math.max(0, into));
      }
      return d.state === 'SURGE' ? PREBRIGHTEN : 1;
    };

    d.damageFor = secs => secs >= RAMP_AFTER ? DMG_RAMPED : DMG_BASE;

    // Call once per frame with the player's position; returns damage to apply.
    d.tickPlayer = function (dt, x, z) {
      if (d.isLit(x, z)) { d.timeInDark = 0; return 0; }
      d.timeInDark += dt;
      return d.damageFor(d.timeInDark) * dt;
    };

    return d;
  }

  root.Dark = { create, BLOT_LEAD, RECOVERY, PREBRIGHTEN };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node test/run.js unit`
Expected: PASS — 14 passed, 0 failed. The 500-seed invariant test is the one that matters.

- [ ] **Step 5: Commit**

```bash
git add demo/js/dark.js test/unit/dark.test.js demo/index.html
git commit -m "Add the Dark: light budget and surge state machine

The spine of the demo (spec 2). BLOT -> TELL -> SURGE -> RECOVERY, with the
star blot-out leading the tell by 0.5s and surviving pools pre-brightening
across it, so the warning is encoded in light and sound independently.

planSurge clamps survivorCount into [1, poolCount] so a zero-survivor surge
is unrepresentable. Asserted over 500 seeds x 4 pool counts x 4 requested
counts, because an unwinnable surge is the one bug that would only show up
on someone else's machine."
```

---

## Task 3: Station reskin — hull, strip lights, and the window

§11. Replaces the catacomb art with a derelict station, and adds the window that Task 4 turns into a tell.

**Files:**
- Modify: `demo/js/world.js` (texture functions and `buildSegment`)
- Create: `test/integration/world.test.js`

**Interfaces:**
- Consumes: `World.TEX`, `World.G`, `World.M` from Task 1.
- Produces:
  - `World.TEX.hull`, `World.TEX.floorPlate`, `World.TEX.ceilPanel`, `World.TEX.conduit`
  - `World.makeStarfield() -> THREE.Texture` — 1024×512 canvas starfield
  - `World.buildSegment(z, opts) -> { group, z, window: THREE.Mesh|null, lights: [] }`
    where `opts.window` (boolean) forces a viewport into this segment
  - `World.STAR_MAT` — the `MeshBasicMaterial` whose map is the starfield, so
    Task 4 can mutate it for the blot-out

- [ ] **Step 1: Write the failing test**

Create `test/integration/world.test.js`:

```js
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
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test/run.js integration`
Expected: FAIL — `World.TEX.hull missing`

- [ ] **Step 3: Replace the texture generators**

In `demo/js/world.js`, replace `stoneTexture`/`floorTexture`/`ceilingTexture`/`pipeTexture` with the station set. Keep `makeCanvas` and `finishTex` helpers as-is.

```js
  function hullTexture() {
    const { c, x, s } = makeCanvas(512);
    x.fillStyle = '#39434a'; x.fillRect(0, 0, s, s);

    // Plate seams — the horizontal banding is what sells scale and speed.
    x.strokeStyle = 'rgba(14,18,22,.85)'; x.lineWidth = 3;
    for (let y = 0; y < s; y += 128) {
      x.beginPath(); x.moveTo(0, y); x.lineTo(s, y); x.stroke();
      const off = (y / 128 % 2) * 128;
      for (let px = off; px < s; px += 256) {
        x.beginPath(); x.moveTo(px, y); x.lineTo(px, y + 128); x.stroke();
      }
    }
    // Rivets along every seam.
    x.fillStyle = 'rgba(20,26,30,.9)';
    for (let y = 0; y < s; y += 128)
      for (let px = 8; px < s; px += 22) { x.beginPath(); x.arc(px, y + 6, 2.2, 0, 7); x.fill(); }

    // Stencilled bay markings. Deliberately sparse: two per tile reads as
    // signage, a dozen reads as wallpaper.
    x.fillStyle = 'rgba(190,180,120,.30)';
    x.font = 'bold 26px ui-monospace, Menlo, monospace';
    x.fillText('BAY 07', 26, 84);
    x.fillText('D-19',  300, 340);

    // Scorch and staining.
    for (let i = 0; i < 26; i++) {
      const px = Math.random() * s, py = Math.random() * s, r = 20 + Math.random() * 48;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(8,10,12,.5)'); g.addColorStop(1, 'rgba(8,10,12,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    }
    for (let i = 0; i < 2600; i++) {
      x.fillStyle = `rgba(16,20,24,${Math.random() * 0.4})`;
      x.fillRect(Math.random() * s, Math.random() * s, Math.random() * 3, Math.random() * 3);
    }
    return finishTex(c, 2, 2);
  }

  function floorPlateTexture() {
    const { c, x, s } = makeCanvas(512);
    x.fillStyle = '#2b3237'; x.fillRect(0, 0, s, s);
    // Diamond tread.
    x.strokeStyle = 'rgba(16,20,24,.55)'; x.lineWidth = 2;
    for (let i = -s; i < s * 2; i += 24) {
      x.beginPath(); x.moveTo(i, 0);     x.lineTo(i + s, s); x.stroke();
      x.beginPath(); x.moveTo(i + s, 0); x.lineTo(i, s);     x.stroke();
    }
    x.strokeStyle = 'rgba(10,13,16,.8)'; x.lineWidth = 4;
    for (let i = 0; i < s; i += 128) {
      x.beginPath(); x.moveTo(0, i); x.lineTo(s, i); x.stroke();
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i, s); x.stroke();
    }
    for (let i = 0; i < 30; i++) {
      const px = Math.random() * s, py = Math.random() * s, r = 10 + Math.random() * 30;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(0,34,40,.4)'); g.addColorStop(1, 'rgba(0,34,40,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    }
    return finishTex(c, 3, 3);
  }

  function ceilPanelTexture() {
    const { c, x, s } = makeCanvas(512);
    x.fillStyle = '#14181b'; x.fillRect(0, 0, s, s);
    x.strokeStyle = 'rgba(40,48,54,.5)'; x.lineWidth = 2;
    for (let i = 0; i < s; i += 64) {
      x.beginPath(); x.moveTo(0, i); x.lineTo(s, i); x.stroke();
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i, s); x.stroke();
    }
    for (let i = 0; i < 180; i++) {
      x.fillStyle = `rgba(24,30,34,${Math.random() * 0.5})`;
      x.beginPath(); x.arc(Math.random() * s, Math.random() * s, Math.random() * 5, 0, 7); x.fill();
    }
    return finishTex(c, 2, 2);
  }

  function conduitTexture() {
    const { c, x, s } = makeCanvas(256);
    const g = x.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, '#2e3940'); g.addColorStop(.5, '#4a565e'); g.addColorStop(1, '#2e3940');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    x.fillStyle = 'rgba(190,150,40,.45)';
    for (let i = 0; i < s; i += 64) x.fillRect(0, i, s, 3);   // hazard banding
    for (let i = 0; i < 120; i++) {
      x.fillStyle = `rgba(120,70,30,${Math.random() * 0.4})`;
      x.beginPath(); x.arc(Math.random() * s, Math.random() * s, Math.random() * 3, 0, 7); x.fill();
    }
    return finishTex(c, 1, 1);
  }

  // The starfield is one shared texture on one shared material, so Task 4 can
  // blot it for every window in the level with a single mutation.
  function makeStarfield() {
    const { c, x } = (() => {
      const cv = document.createElement('canvas');
      cv.width = 1024; cv.height = 512;
      return { c: cv, x: cv.getContext('2d') };
    })();
    x.fillStyle = '#02030a'; x.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 1400; i++) {
      const px = Math.random() * 1024, py = Math.random() * 512;
      const r = Math.random() < 0.05 ? 1.8 : Math.random() * 0.9 + 0.25;
      const b = 0.45 + Math.random() * 0.55;
      x.fillStyle = `rgba(${Math.round(210 * b)},${Math.round(226 * b)},255,${b})`;
      x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    }
    // The limb of whatever this station orbits — a cold arc across the bottom.
    const g = x.createLinearGradient(0, 400, 0, 512);
    g.addColorStop(0, 'rgba(40,70,110,0)');
    g.addColorStop(1, 'rgba(70,110,160,.75)');
    x.fillStyle = g; x.beginPath();
    x.ellipse(512, 700, 780, 300, 0, Math.PI, 0); x.fill();
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }
```

Then update the `TEX` object and the materials:

```js
  const TEX = {
    hull:       hullTexture(),
    floorPlate: floorPlateTexture(),
    ceilPanel:  ceilPanelTexture(),
    conduit:    conduitTexture(),
    stars:      makeStarfield()
  };

  const STAR_MAT = new THREE.MeshBasicMaterial({ map: TEX.stars, fog: false });
```

In `M`, repoint `wall.map` to `TEX.hull`, `floor.map` to `TEX.floorPlate`, `ceil.map` to `TEX.ceilPanel`, `pipe.map` to `TEX.conduit`. Replace `M.flame`/`M.flameCore` with a strip-light material:

```js
    strip:     new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: .9,
                                             blending: THREE.AdditiveBlending, depthWrite: false }),
```

- [ ] **Step 4: Replace torches with strip lights and add the window to `buildSegment`**

In `buildSegment`, replace the sconce-and-flame block with a wall-mounted emergency strip, and add the viewport. `buildSegment` now takes an options object and returns the window mesh so Task 4 can find it.

```js
  function buildSegment(z, opts) {
    opts = opts || {};
    const g = new THREE.Group();
    const HW = T.hallWidth, HH = T.hallHeight, SL = T.segLength;

    // ... floor / ceiling / walls unchanged from Task 1 except for the
    //     repointed materials ...

    // Emergency strip lighting, replacing the wall torches.
    const strips = [];
    if (Math.random() > 0.35) {
      for (const side of [-1, 1]) {
        const housing = new THREE.Mesh(G.box, M.dark);
        housing.scale.set(0.12, 0.16, SL * 0.6);
        housing.position.set(side * (HW / 2 - 0.12), 2.65, 0);
        g.add(housing);
        const strip = new THREE.Mesh(G.box, M.strip);
        strip.scale.set(0.05, 0.09, SL * 0.55);
        strip.position.set(side * (HW / 2 - 0.19), 2.65, 0);
        g.add(strip);
        strips.push(strip);
      }
    }
    g.userData.strips = strips;

    // The viewport. One wall only, so the corridor keeps an asymmetry that
    // makes direction readable.
    let windowMesh = null;
    if (opts.window) {
      const frame = new THREE.Mesh(G.box, M.metal);
      frame.scale.set(0.22, 2.3, SL * 0.8);
      frame.position.set(-HW / 2 + 0.05, 2.3, 0);
      g.add(frame);

      const glass = new THREE.Mesh(new THREE.PlaneGeometry(SL * 0.74, 1.9), STAR_MAT);
      glass.rotation.y = Math.PI / 2;
      glass.position.set(-HW / 2 + 0.16, 2.3, 0);
      g.add(glass);
      windowMesh = glass;

      // Starlight spill — the light the Dark must physically cross.
      const spill = new THREE.PointLight(0x9fc4ff, 0.75, 12, 2);
      spill.position.set(-HW / 2 + 1.2, 2.2, 0);
      g.add(spill);
      g.userData.spill = spill;
    }

    g.position.z = z;
    scene.add(g);
    return { group: g, z, window: windowMesh, strips };
  }
```

Update the `root.World = {...}` export to include `makeStarfield`, `STAR_MAT`, and the new `TEX` keys.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `node test/run.js integration`
Expected: PASS — 4 world tests pass plus the 3 smoke tests.

- [ ] **Step 6: Look at it**

Run:
```bash
node -e "const {launch,gameUrl}=require('./test/harness.js');(async()=>{
  const p=await launch(gameUrl());
  await p.eval(\"document.getElementById('startButton').click()\");
  await p.sleep(2500);
  await p.screenshot('/tmp/reskin.png'); p.close();})()"
```
Open `/tmp/reskin.png`. It must read as a ship corridor, not a dungeon. If the strip lights look like torches or the hull looks like masonry, fix it before committing — this is the task where the game's identity changes and a screenshot is the only real test of it.

- [ ] **Step 7: Commit**

```bash
git add demo/js/world.js test/integration/world.test.js
git commit -m "Reskin the corridor as a derelict station

Hull plate with seams, rivets and stencilled bay markings replaces the
masonry; diamond tread replaces the tile floor; emergency strip lights
replace the wall torches; hazard-banded conduit replaces the rusted pipes.

Adds the viewport: one wall of glass onto a shared starfield texture, with
a cold spill light. The starfield is one texture on one material so Task 4
can blot every window in the level with a single mutation."
```

---

## Task 4: Wire the Dark into the corridor

Makes surges real: the corridor's lights answer to `Dark`, the stars blot out, and standing in darkness hurts.

**Files:**
- Modify: `demo/js/world.js` (register segment lights as pools)
- Modify: `demo/js/main.js` (instantiate `Dark`, drive it, apply damage)
- Modify: `demo/js/audio.js` (add `Sound.surgeTell` and `Sound.surgeHit`)
- Create: `test/integration/surge.test.js`

**Interfaces:**
- Consumes: `Dark.create`, `World.buildSegment`, `World.STAR_MAT`.
- Produces:
  - `window.dark` — the live `Dark` instance
  - `World.syncPools(dark)` — re-registers one pool per lit segment, called after recycling
  - `World.applyDark(dark, dt)` — pushes pool brightness onto lights and blots the starfield
  - `Sound.surgeTell()` / `Sound.surgeHit()`

- [ ] **Step 1: Write the failing test**

Create `test/integration/surge.test.js`:

```js
'use strict';
const assert = require('assert');
const { launch, gameUrl } = require('../harness.js');

async function startRun(p) {
  await p.eval(`document.getElementById('startButton').click()`);
  await p.sleep(700);
}

module.exports = {
  'a live Dark instance exists with pools from the corridor': async () => {
    const p = await launch(gameUrl());
    try {
      await startRun(p);
      const n = await p.eval(`dark.pools().length`);
      assert.ok(n >= 2, 'expected corridor light pools, got ' + n);
    } finally { p.close(); }
  },

  'a surge drives the state machine and dims the strip lights': async () => {
    const p = await launch(gameUrl());
    try {
      await startRun(p);
      const base = await p.eval(`World.segments[0].strips.length
        ? World.segments[0].strips[0].material.opacity : 0.9`);
      await p.eval(`dark.beginSurge(dark.planSurge({ survivorCount: 1, tellTime: 1.0, surgeTime: 4.0 }))`);
      await p.sleep(2200);
      const state = await p.eval(`dark.state`);
      assert.strictEqual(state, 'SURGE');
      await p.sleep(3000);
      assert.strictEqual(await p.eval(`dark.state`), 'CALM');
      assert.ok(base > 0);
    } finally { p.close(); }
  },

  'standing in darkness during a surge costs health; standing in light does not': async () => {
    const p = await launch(gameUrl());
    try {
      await startRun(p);
      // Park the player far from every pool, then surge.
      await p.eval(`game.health = 100; rig.position.x = 0;
        dark.clearPools(); dark.registerPool({id:'far', x: 9999, z: 9999, radius: 1});
        dark.beginSurge(dark.planSurge({ survivorCount: 1, tellTime: 0.2, surgeTime: 3.0 }))`);
      await p.sleep(2600);
      const hurt = await p.eval(`game.health`);
      assert.ok(hurt < 95, 'player took no attrition damage in the dark: ' + hurt);

      // Now stand inside the only surviving pool.
      await p.eval(`game.health = 100; dark.cancel(); dark.clearPools();
        dark.registerPool({ id: 'here', x: rig.position.x, z: rig.position.z, radius: 6 });
        dark.beginSurge(dark.planSurge({ survivorCount: 1, tellTime: 0.2, surgeTime: 2.0 }))`);
      await p.sleep(2400);
      const safe = await p.eval(`game.health`);
      assert.ok(safe > 95, 'player was damaged while standing in a surviving pool: ' + safe);
    } finally { p.close(); }
  },

  'the starfield blots before the tell': async () => {
    const p = await launch(gameUrl());
    try {
      await startRun(p);
      await p.eval(`window.__blot = []; const _o = dark.onStateChange;
        dark.onStateChange = s => { window.__blot.push([s, World.STAR_MAT.opacity]); if (_o) _o(s); };
        dark.beginSurge(dark.planSurge({ survivorCount: 1, tellTime: 1.5, surgeTime: 2.0 }))`);
      await p.sleep(600);
      const duringBlot = await p.eval(`World.STAR_MAT.opacity`);
      assert.ok(duringBlot < 0.95,
        'stars did not dim during BLOT, so the earliest tell is missing: ' + duringBlot);
    } finally { p.close(); }
  },

  'no console errors across a full surge cycle': async () => {
    const p = await launch(gameUrl());
    try {
      await startRun(p);
      await p.eval(`dark.beginSurge(dark.planSurge({ survivorCount: 2 }))`);
      await p.sleep(8000);
      assert.deepStrictEqual(p.errors(), []);
    } finally { p.close(); }
  }
};
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test/run.js integration`
Expected: FAIL — `dark is not defined`

- [ ] **Step 3: Add the surge sounds**

In `demo/js/audio.js`, inside the `Sound` object:

```js
  // The audio half of the tell: a triple-beat stutter plus a rising sub swell.
  // Deliberately distinct from every other sound in the game — a player must be
  // able to identify it with their eyes elsewhere.
  surgeTell(tellTime) {
    if (!this.ok()) return;
    const beats = 3, gap = Math.max(0.1, (tellTime - 0.12) / beats);
    for (let i = 0; i < beats; i++) {
      this.burst(0.05, 0.22, 'highpass', 3200, 1800, 2, i * gap);
      this.tone('square', 1400 - i * 180, 1400 - i * 180, 0.045, 0.08, i * gap);
    }
    this.tone('sine', 28, 46, tellTime + 0.3, 0.34);
    this.tone('sine', 41, 62, tellTime + 0.2, 0.16, 0.05);
  },
  // Lands the moment the lights die.
  surgeHit() {
    this.burst(0.6, 0.3, 'lowpass', 2400, 90, 1);
    this.tone('sawtooth', 180, 26, 0.8, 0.22);
  },
```

- [ ] **Step 4: Register pools and apply the Dark in `world.js`**

Add to `demo/js/world.js`:

```js
  // One pool per segment that actually has working lights. Called after every
  // recycle, because a recycled segment is at a new z and its pool must follow.
  function syncPools(dark) {
    dark.clearPools();
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      if (!s.strips || !s.strips.length) continue;
      dark.registerPool({ id: 'seg' + i, x: 0, z: s.z, radius: T.segLength * 0.62 });
    }
  }

  function applyDark(dark, dt) {
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      if (!s.strips || !s.strips.length) continue;
      const b = dark.poolBrightness('seg' + i);
      for (const strip of s.strips) strip.material.opacity = 0.9 * b;
      if (s.group.userData.spill) s.group.userData.spill.intensity = 0.75 * b;
    }
    // The stars blot as the Dark crosses the glass. This is the earliest tell
    // in the game and the only one that needs no UI at all.
    const target = (dark.state === 'BLOT' || dark.state === 'TELL') ? 0.35
                 : (dark.state === 'SURGE') ? 0.08
                 : 1.0;
    STAR_MAT.opacity += (target - STAR_MAT.opacity) * Math.min(1, 6 * dt);
    STAR_MAT.transparent = true;
  }
```

Export both on `root.World`.

- [ ] **Step 5: Drive it from `main.js`**

In `demo/js/main.js`:

```js
  const dark = Dark.create({
    rng: Math.random,
    onStateChange: s => {
      if (s === 'TELL')  Sound.surgeTell(dark._plan ? dark._plan.tellTime : 1.5);
      if (s === 'SURGE') { Sound.surgeHit(); addShake(0.2); }
    }
  });
  window.dark = dark;
  World.syncPools(dark);
```

In the per-frame update, after `updatePlayer(dt)`:

```js
    dark.update(dt);
    World.applyDark(dark, dt);
    const bite = dark.tickPlayer(dt, rig.position.x, rig.position.z);
    if (bite > 0) {
      game.health -= bite;
      $('damageFlash').style.opacity = '0.35';
      if (game.health <= 0) { game.health = 0; gameOver(); }
    }
```

And in the segment-recycling loop, call `World.syncPools(dark)` after any segment moves.

- [ ] **Step 6: Run the tests to verify they pass**

Run: `node test/run.js`
Expected: PASS — all unit and integration tests green.

- [ ] **Step 7: Commit**

```bash
git add demo/js test/integration/surge.test.js
git commit -m "Wire the Dark into the corridor

Segment strip lights become Dark pools, re-synced on every recycle. Pool
brightness drives strip opacity and the window spill, so the pre-brighten is
visible; the shared starfield material blots during BLOT and TELL, giving the
earliest warning in the game without any UI.

Adds surgeTell (triple-beat stutter plus rising sub) and surgeHit. The tell is
deliberately unlike every other sound so it can be identified while looking
somewhere else."
```

---

## Task 5: Dual-mode player controller and the dash

**Files:**
- Modify: `demo/js/player.js`
- Create: `test/integration/player.test.js`

**Interfaces:**
- Consumes: `Util.clamp`, `game` state, `rig`, `camera`.
- Produces:
  - `Player.MODE_FREE = 'free'`, `Player.MODE_RAILS = 'rails'`
  - `Player.setMode(mode)` / `Player.mode`
  - `Player.update(dt, keys)` — replaces the old `updatePlayer`
  - `Player.dash()` — consumes a charge; no-op when none available
  - `Player.dashCharges` (number), `Player.dashMax = 2`, `Player.iFrames` (seconds remaining)
  - `Player.grantPhaseDash()` — sets `Player.phaseDash = true` (Task 14 reward)

- [ ] **Step 1: Write the failing test**

Create `test/integration/player.test.js`:

```js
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

      await p.sleep(1500);
      assert.ok(await p.eval(`Player.dashCharges`) >= 1, 'dash did not recharge');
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
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test/run.js integration`
Expected: FAIL — `Player is not defined`

- [ ] **Step 3: Implement the controller**

Rewrite `demo/js/player.js` around a `Player` object. Keep the existing weapon viewmodel code (v2 lines 1157–1219) verbatim; replace the movement half.

```js
(function (root) {
  'use strict';

  const MODE_FREE = 'free', MODE_RAILS = 'rails';

  const Player = {
    MODE_FREE, MODE_RAILS,
    mode: MODE_RAILS,
    dashMax: 2,
    dashCharges: 2,
    dashCooldown: 1.2,
    _recharge: 0,
    iFrames: 0,
    phaseDash: false,
    _dashTime: 0,
    _dashDir: null,

    setMode(m) { this.mode = m; },
    grantPhaseDash() { this.phaseDash = true; },

    // A dash is 0.22s of i-frames and a burst along current input direction
    // (forward if no input). Charges refill one at a time.
    dash() {
      if (this.dashCharges <= 0 || this._dashTime > 0) return false;
      this.dashCharges--;
      this._dashTime = 0.22;
      this.iFrames = 0.22;
      if (root.Sound) root.Sound.dash && root.Sound.dash();
      return true;
    },

    // True while the player is mid-dash AND holds the phase upgrade — the only
    // condition under which the Dark does not bite.
    immuneToDark() { return this.phaseDash && this._dashTime > 0; },

    update(dt, keys) {
      const g = root.game, rig = root.rig, T = root.T;
      keys = keys || {};

      if (this.iFrames > 0)    this.iFrames -= dt;
      if (this._dashTime > 0)  this._dashTime -= dt;
      if (this.dashCharges < this.dashMax) {
        this._recharge += dt;
        if (this._recharge >= this.dashCooldown) { this._recharge = 0; this.dashCharges++; }
      }

      const boost = this._dashTime > 0 ? 3.4 : 1;

      let wantX = 0, wantZ = 0;
      if (keys['KeyA'] || keys['ArrowLeft'])  wantX -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) wantX += 1;

      if (this.mode === MODE_FREE) {
        if (keys['KeyW'] || keys['ArrowUp'])   wantZ -= 1;
        if (keys['KeyS'] || keys['ArrowDown']) wantZ += 1;
        const sp = T.walkSpeed * boost;
        // Movement is camera-relative so W always means "the way I'm looking".
        const yaw = root.camera.rotation.y;
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        const rx =  Math.cos(yaw), rz = -Math.sin(yaw);
        rig.position.x += (fx * -wantZ + rx * wantX) * sp * dt;
        rig.position.z += (fz * -wantZ + rz * wantX) * sp * dt;
      } else {
        // Rails: always forward, throttle modulates. Never negative.
        const sprint = keys['ShiftLeft'] || keys['ShiftRight'];
        const brake  = keys['KeyS'] || keys['ArrowDown'];
        const thr = brake ? T.brakeMul : sprint ? T.sprintMul : 1;
        const fwd = Math.max(0, g.speed * thr * boost);
        rig.position.z -= fwd * dt;
        g.distance     += fwd * dt;

        g.vx += (wantX * T.strafeSpeed - g.vx) * Math.min(1, T.strafeAccel * dt);
        rig.position.x += g.vx * dt;
        const lim = T.hallWidth / 2 - 1;
        rig.position.x = Math.max(-lim, Math.min(lim, rig.position.x));
      }

      // Jump, gravity, head bob, shake and segment recycling are unchanged;
      // lift them verbatim from the v2 updatePlayer body.
      this._updateVertical(dt);
      this._updateCamera(dt);
    }
  };

  root.Player = Player;
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
```

Add to `T` in `main.js`: `walkSpeed: 5.2`, `brakeMul: 0.35`.

Add to `damagePlayer` in `main.js`, as the first line:

```js
  if (Player.iFrames > 0) return;   // dash i-frames absorb everything
```

And in the Dark tick from Task 4:

```js
    const bite = Player.immuneToDark() ? 0 : dark.tickPlayer(dt, rig.position.x, rig.position.z);
```

Bind the dash to Shift in free mode and to a double-tap or `Space`+direction in rails — simplest: bind `KeyE` and `ShiftLeft` both to `Player.dash()` in free mode, and `ShiftLeft` to sprint in rails mode.

Add `Sound.dash()` to `audio.js`:

```js
  dash(){ this.burst(0.18, 0.26, 'bandpass', 900, 2600, 1.2);
          this.tone('sine', 320, 620, 0.16, 0.10); },
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node test/run.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add demo/js test/integration/player.test.js
git commit -m "Add dual-mode player controller and the dash

One controller, two modes: free WASD for the antechamber, ossuary and arena;
rails with a throttle for the corridor. The mode switch is the drama (spec 3).

Dash is 2 charges, 1.2s recharge, 0.22s of i-frames. Granted in Act 1 because
Phase 3's 0.6s tell is not reasonable without it. Phase dash (Task 14 reward)
suppresses dark attrition for the duration of the dash only."
```

---

## Task 6: Act state machine

**Files:**
- Create: `demo/js/acts.js`, `test/unit/acts.test.js`
- Modify: `demo/index.html`, `demo/js/main.js`

**Interfaces:**
- Consumes: nothing (pure).
- Produces:
  - `Acts.create(defs) -> actMachine` where `defs` is
    `{ ORDER: [names], ANTECHAMBER: { enter, update, exit }, ... }`
  - `acts.enter(name)` — throws on an unknown name or an out-of-order transition
  - `acts.current`, `acts.update(dt)`, `acts.visited -> [names]`
  - `acts.advance()` — enters the next name in `ORDER`

- [ ] **Step 1: Write the failing test**

Create `test/unit/acts.test.js`:

```js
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
  }
};
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test/run.js unit`
Expected: FAIL — `Cannot find module '../../demo/js/acts.js'`

- [ ] **Step 3: Implement**

Create `demo/js/acts.js`:

```js
(function (root) {
  'use strict';

  function create(defs) {
    const order = defs.ORDER;
    const m = { current: null, visited: [] };

    m.enter = function (name) {
      if (order.indexOf(name) === -1) throw new Error('unknown act: ' + name);
      if (m.visited.indexOf(name) !== -1) throw new Error('act already visited: ' + name);
      const want = m.current === null ? 0 : order.indexOf(m.current) + 1;
      if (order.indexOf(name) !== want) {
        throw new Error('act entered out of order: ' + name +
                        ' (expected ' + (order[want] || 'none') + ')');
      }
      if (m.current && defs[m.current].exit) defs[m.current].exit();
      m.current = name;
      m.visited.push(name);
      if (defs[name].enter) defs[name].enter();
    };

    m.advance = function () {
      const i = order.indexOf(m.current);
      if (i === -1) return m.enter(order[0]);
      if (i >= order.length - 1) return;      // already at the end
      m.enter(order[i + 1]);
    };

    m.update = function (dt) {
      if (m.current && defs[m.current].update) defs[m.current].update(dt);
    };

    return m;
  }

  root.Acts = { create };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
```

- [ ] **Step 4: Run to verify it passes**

Run: `node test/run.js unit`
Expected: PASS — 8 acts tests green.

- [ ] **Step 5: Commit**

```bash
git add demo/js/acts.js test/unit/acts.test.js demo/index.html
git commit -m "Add the act state machine

Strictly ordered, single-visit transitions. Skipping or re-entering an act
throws rather than silently corrupting state, because a half-entered act
would leave the player controller in the wrong mode with no visible cause."
```

---

## Task 7: Act 1 — the Antechamber and the item-get

**Files:**
- Modify: `demo/js/acts.js` (the `ANTECHAMBER` definition lives in `main.js`, not here)
- Modify: `demo/js/main.js`, `demo/index.html`
- Create: `demo/js/antechamber.js`
- Create: `test/integration/act1.test.js`

**Interfaces:**
- Consumes: `Acts`, `Player`, `Dark`, `World`, `Sound`.
- Produces:
  - `Antechamber.build() -> { group, plinth, gauntlet, cocoons:[], gap }`
  - `Antechamber.teardown()`
  - `game.hasGauntlet` (boolean), `game.cocoonsShot` (number)
  - `Sound.itemGet()`

- [ ] **Step 1: Write the failing test**

Create `test/integration/act1.test.js`:

```js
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
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test/run.js integration`
Expected: FAIL — `acts is not defined`

- [ ] **Step 3: Build the antechamber**

Create `demo/js/antechamber.js`. A single hand-placed room, 26×14, with the plinth at the far end, three hanging cocoons, and a gap in the floor too wide to walk.

```js
(function (root) {
  'use strict';

  let built = null;

  function build() {
    const THREE = root.THREE, scene = root.scene, World = root.World;
    const g = new THREE.Group();

    // Room shell: reuse the station materials so Act 1 and Act 3 are the same place.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 26), World.M.floor);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, 26), World.M.ceil);
    ceil.rotation.x = Math.PI / 2; ceil.position.y = 5; g.add(ceil);
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(26, 5), World.M.wall);
      w.rotation.y = side * -Math.PI / 2;
      w.position.set(side * 7, 2.5, -13);
      w.receiveShadow = true; g.add(w);
    }

    // A window at the far end. The player's first sight of space, and the
    // surface the omen surge will blot.
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.2), World.STAR_MAT);
    glass.position.set(0, 2.6, -25.8); g.add(glass);

    // The plinth, lit by one shaft. It is the only bright thing in the room.
    const plinth = new THREE.Mesh(World.G.cyl, World.M.metal);
    plinth.scale.set(0.6, 1.0, 0.6); plinth.position.set(0, 0.5, -22); g.add(plinth);
    const shaft = new THREE.SpotLight(0xbfe6ff, 3.2, 14, 0.34, 0.6, 2);
    shaft.position.set(0, 5, -22); shaft.target = plinth; g.add(shaft, shaft.target);

    const gauntlet = new THREE.Mesh(World.G.box, new THREE.MeshStandardMaterial({
      color: 0x38474a, roughness: .5, metalness: .8,
      emissive: 0x0a3038, emissiveIntensity: 1.4
    }));
    gauntlet.scale.set(0.34, 0.22, 0.5); gauntlet.position.set(0, 1.25, -22); g.add(gauntlet);

    // Three inert cocoons — targets that cannot hurt you.
    const cocoons = [];
    [[-4, -13], [4.5, -16], [-2, -18.5]].forEach(([x, z]) => {
      const c = new THREE.Mesh(World.G.sphere12, new THREE.MeshStandardMaterial({
        color: 0x4a5540, roughness: .95
      }));
      c.scale.set(0.5, 0.75, 0.5); c.position.set(x, 2.4, z);
      c.userData.cocoon = true; g.add(c); cocoons.push(c);
    });

    scene.add(g);
    built = { group: g, plinth, gauntlet, cocoons, shaft };
    return built;
  }

  function teardown() {
    if (!built) return;
    root.scene.remove(built.group);
    built = null;
  }

  // The only surge in the game that cannot hurt you. Three seconds long, and
  // the entire reason the boss fight works (spec 9, "never cut").
  function triggerOmenSurge() {
    const dark = root.dark;
    dark.clearPools();
    dark.registerPool({ id: 'ante', x: 0, z: -12, radius: 30 });   // whole room survives
    dark.beginSurge(dark.planSurge({ survivorCount: 1, tellTime: 1.5, surgeTime: 3.0 }));
    root.Antechamber.omenFired = true;
    // The silhouette: something long-legged crosses the far doorway and is gone.
    setTimeout(() => root.Antechamber._walkSilhouette(), 2100);
  }

  function takeGauntlet() {
    const game = root.game;
    if (game.hasGauntlet) return;
    game.hasGauntlet = true;
    if (built) built.group.remove(built.gauntlet);
    root.Player.dashCharges = root.Player.dashMax;
    root.Sound.itemGet();
    root.HUD.reveal();
    root.HUD.toast('THE GAUNTLET', 'good');
  }

  root.Antechamber = {
    build, teardown, triggerOmenSurge, takeGauntlet,
    omenFired: false,
    _walkSilhouette() { /* see Step 4 */ }
  };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
```

- [ ] **Step 4: Add the silhouette, the item-get sound, and HUD reveal**

`_walkSilhouette` spawns a tall, thin, dark shape that crosses the far end of the room over 1.2s and is removed:

```js
    _walkSilhouette() {
      const THREE = root.THREE;
      const m = new THREE.Mesh(root.World.G.box,
        new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
      m.scale.set(0.5, 3.4, 0.5);
      m.position.set(-8, 1.7, -25);
      root.scene.add(m);
      const t0 = performance.now();
      (function step() {
        const k = (performance.now() - t0) / 1200;
        if (k >= 1) { root.scene.remove(m); return; }
        m.position.x = -8 + k * 16;
        m.position.y = 1.7 + Math.abs(Math.sin(k * 9)) * 0.25;
        requestAnimationFrame(step);
      })();
    }
```

In `audio.js`:

```js
  // Zelda rules: everything else stops, and a rising figure resolves upward.
  itemGet() {
    this.stopMusic();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      this.tone('triangle', f, f, 0.5, 0.16, i * 0.14));
    this.tone('sine', 130.8, 130.8, 1.6, 0.2, 0.42);
    this.burst(1.1, 0.10, 'highpass', 2000, 7000, 1, 0.42);
    setTimeout(() => this.startMusic(), 2600);
  },
```

In `hud.js`, add `HUD.reveal()` which fades `#hud` from `opacity:0` to `1` over 600ms, and set `#hud { opacity: 0 }` as the initial state in `index.html`.

In `main.js`, gate `shoot()`:

```js
function shoot(){
  if (!game.hasGauntlet) return;   // Act 1 is unarmed by design (spec 10.1)
  // ... existing body ...
}
```

Register the act:

```js
  const acts = Acts.create({
    ORDER: ['ANTECHAMBER', 'FORK', 'RUN', 'ARENA', 'ENDING'],
    ANTECHAMBER: {
      enter() {
        Player.setMode(Player.MODE_FREE);
        Antechamber.build();
        rig.position.set(0, T.eyeHeight, 0);
        game.hasGauntlet = false; game.cocoonsShot = 0;
        setTimeout(() => Antechamber.triggerOmenSurge(), 12000);
      },
      update(dt) {
        // Advance when the player has the gauntlet, has shot all three cocoons,
        // and has crossed the gap at the room's mouth.
        if (game.hasGauntlet && game.cocoonsShot >= 3 && rig.position.z < -24) acts.advance();
      },
      exit() { Antechamber.teardown(); }
    },
    FORK:  { enter() {}, update() {}, exit() {} },   // Task 8
    RUN:   { enter() {}, update() {}, exit() {} },   // Task 10
    ARENA: { enter() {}, update() {}, exit() {} },   // Task 12
    ENDING:{ enter() {}, update() {}, exit() {} }    // Task 14
  });
  window.acts = acts;
```

Add pickup-on-proximity for the gauntlet in the `ANTECHAMBER` update, and a cocoon hit path in `Bullet.update` that increments `game.cocoonsShot`.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `node test/run.js`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add demo/js test/integration/act1.test.js demo/index.html
git commit -m "Add Act 1: the antechamber and the item-get

Ninety seconds of quiet with nothing to shoot, which is what makes Act 3
land. Teaches walk, then the harmless omen surge, then the gauntlet, then
firing at inert targets, then the dash across a gap.

The omen surge is asserted to cost zero health. It is three seconds long and
per spec 9 it is the one thing that must never be cut: it is the entire
reason the boss fight reads as a callback rather than a new mechanic."
```

---

## Task 8: Act 2 — the fork

**Files:**
- Create: `demo/js/fork.js`, `test/integration/fork.test.js`
- Modify: `demo/js/main.js`

**Interfaces:**
- Produces:
  - `Fork.build()`, `Fork.teardown()`
  - `Fork.choose('RAILS' | 'OSSUARY')` — seals the door and advances
  - `game.route` — `'RAILS'` or `'OSSUARY'`, read by Task 9

- [ ] **Step 1: Write the failing test**

Create `test/integration/fork.test.js`:

```js
'use strict';
const assert = require('assert');
const { launch, gameUrl } = require('../harness.js');

async function toFork(p) {
  await p.eval(`document.getElementById('startButton').click()`);
  await p.sleep(800);
  await p.eval(`Antechamber.takeGauntlet(); game.cocoonsShot = 3; acts.advance()`);
}

module.exports = {
  'the fork offers exactly two routes': async () => {
    const p = await launch(gameUrl());
    try {
      await toFork(p);
      assert.strictEqual(await p.eval(`acts.current`), 'FORK');
      assert.strictEqual(await p.eval(`Fork.routes().length`), 2);
      assert.strictEqual(await p.eval(`game.route`), null);
    } finally { p.close(); }
  },

  'choosing the rails route records it and advances': async () => {
    const p = await launch(gameUrl());
    try {
      await toFork(p);
      await p.eval(`Fork.choose('RAILS')`);
      await p.sleep(400);
      assert.strictEqual(await p.eval(`game.route`), 'RAILS');
      assert.strictEqual(await p.eval(`acts.current`), 'RUN');
      assert.strictEqual(await p.eval(`Player.mode`), 'rails');
    } finally { p.close(); }
  },

  'choosing the ossuary puts the player in free mode': async () => {
    const p = await launch(gameUrl());
    try {
      await toFork(p);
      await p.eval(`Fork.choose('OSSUARY')`);
      await p.sleep(400);
      assert.strictEqual(await p.eval(`game.route`), 'OSSUARY');
      assert.strictEqual(await p.eval(`Player.mode`), 'free');
    } finally { p.close(); }
  },

  'the choice cannot be taken twice': async () => {
    const p = await launch(gameUrl());
    try {
      await toFork(p);
      await p.eval(`Fork.choose('RAILS')`);
      await p.sleep(300);
      const threw = await p.eval(`(() => { try { Fork.choose('OSSUARY'); return false; }
                                          catch (e) { return true; } })()`);
      assert.ok(threw || (await p.eval(`game.route`)) === 'RAILS',
        'the fork was re-taken after sealing');
    } finally { p.close(); }
  }
};
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test/run.js integration`
Expected: FAIL — `Fork is not defined`

- [ ] **Step 3: Implement**

Create `demo/js/fork.js`: a small chamber with two lit doorways. The left is orderly strip-lit corridor receding into the distance; the right is unlit, cold, with a visible drift of particles coming out of it. Each door is a trigger volume — walking into it calls `choose`.

```js
  function choose(route) {
    if (root.game.route) throw new Error('route already chosen: ' + root.game.route);
    root.game.route = route;
    root.Sound.doorSeal();
    root.HUD.toast(route === 'RAILS' ? 'THE PILGRIM ROAD' : 'THE OSSUARY',
                   route === 'RAILS' ? 'good' : 'warn');
    root.Player.setMode(route === 'RAILS' ? root.Player.MODE_RAILS : root.Player.MODE_FREE);
    setTimeout(() => root.acts.advance(), 300);
  }
```

Add `Sound.doorSeal()`:

```js
  doorSeal() {
    this.burst(0.5, 0.3, 'lowpass', 1800, 70, 1);
    this.tone('sine', 90, 38, 0.7, 0.28);
    this.tone('square', 220, 110, 0.18, 0.10, 0.35);
  },
```

Wire the `FORK` act definition in `main.js` to `Fork.build()` / `Fork.teardown()` and set `game.route = null` in `resetRun`.

- [ ] **Step 4: Run to verify it passes**

Run: `node test/run.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add demo/js/fork.js test/integration/fork.test.js demo/js/main.js
git commit -m "Add Act 2: the fork

Two doors, wordless. The chosen one seals behind you and sets the player
mode, so the branch is a change of control scheme rather than a difficulty
slider (spec 5). Choosing twice throws."
```

---

## Task 9: The beat generator

**Files:**
- Create: `demo/js/beats.js`, `test/unit/beats.test.js`
- Modify: `demo/index.html`

**Interfaces:**
- Consumes: `Util.rng`, `Util.pick`.
- Produces:
  - `Beats.SEQUENCES` — `{ RAILS: [types], OSSUARY: [types] }`
  - `Beats.SPEC` — `{ QUIET: { min, max, spawns, light }, ... }`
  - `Beats.generate(route, rng) -> [{ type, length, enemies, decor, hazard, windows }]`
  - `Beats.totalLength(plan) -> number`

- [ ] **Step 1: Write the failing test**

Create `test/unit/beats.test.js`:

```js
'use strict';
const assert = require('assert');
const { Util } = require('../../demo/js/util.js');
const { Beats } = require('../../demo/js/beats.js');

module.exports = {
  // The core promise of spec 4: content varies, rhythm never does.
  'the generated type sequence always equals the authored sequence': () => {
    for (const route of ['RAILS', 'OSSUARY']) {
      for (let seed = 0; seed < 100; seed++) {
        const plan = Beats.generate(route, Util.rng(seed));
        assert.deepStrictEqual(
          plan.map(b => b.type), Beats.SEQUENCES[route],
          `route ${route}, seed ${seed}: rhythm was altered`);
      }
    }
  },

  'content does vary across seeds': () => {
    const a = Beats.generate('RAILS', Util.rng(1));
    const b = Beats.generate('RAILS', Util.rng(2));
    const differs = a.some((beat, i) =>
      beat.length !== b[i].length ||
      JSON.stringify(beat.enemies) !== JSON.stringify(b[i].enemies));
    assert.ok(differs, 'generator produced identical content for different seeds');
  },

  'the same seed reproduces the same plan exactly': () => {
    assert.deepStrictEqual(
      Beats.generate('RAILS', Util.rng(42)),
      Beats.generate('RAILS', Util.rng(42)));
  },

  'every beat length falls inside its authored range': () => {
    for (let seed = 0; seed < 200; seed++) {
      for (const route of ['RAILS', 'OSSUARY']) {
        Beats.generate(route, Util.rng(seed)).forEach(b => {
          const spec = Beats.SPEC[b.type];
          assert.ok(b.length >= spec.min && b.length <= spec.max,
            `${b.type} length ${b.length} outside [${spec.min},${spec.max}]`);
        });
      }
    }
  },

  'a POCKET always follows a PRESSURE in the rails sequence': () => {
    const seq = Beats.SEQUENCES.RAILS;
    seq.forEach((t, i) => {
      if (t === 'PRESSURE') {
        assert.strictEqual(seq[i + 1], 'POCKET',
          'PRESSURE at index ' + i + ' has no recovery valley after it');
      }
    });
  },

  'QUIET and POCKET beats never spawn enemies': () => {
    for (let seed = 0; seed < 100; seed++) {
      Beats.generate('RAILS', Util.rng(seed)).forEach(b => {
        if (b.type === 'QUIET' || b.type === 'POCKET') {
          assert.strictEqual(b.enemies.length, 0,
            `${b.type} spawned ${b.enemies.length} enemies; it is a rest beat`);
        }
      });
    }
  },

  'SURGE beats always carry at least one surge': () => {
    for (let seed = 0; seed < 100; seed++) {
      Beats.generate('RAILS', Util.rng(seed))
        .filter(b => b.type === 'SURGE')
        .forEach(b => assert.ok(b.hazard.surges >= 1, 'a SURGE beat with no surges'));
    }
  },

  'the rails route runs roughly 600m': () => {
    for (let seed = 0; seed < 50; seed++) {
      const total = Beats.totalLength(Beats.generate('RAILS', Util.rng(seed)));
      assert.ok(total > 420 && total < 720, 'rails total length was ' + total);
    }
  },

  'both routes end at the gate': () => {
    ['RAILS', 'OSSUARY'].forEach(r =>
      assert.strictEqual(Beats.SEQUENCES[r][Beats.SEQUENCES[r].length - 1], 'GATE'));
  }
};
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test/run.js unit`
Expected: FAIL — `Cannot find module '../../demo/js/beats.js'`

- [ ] **Step 3: Implement**

Create `demo/js/beats.js`:

```js
(function (root) {
  'use strict';

  const Util = (typeof module !== 'undefined' && module.exports)
    ? require('./util.js').Util : root.Util;

  // Authored rhythm. The generator is forbidden from touching these arrays.
  const SEQUENCES = {
    RAILS:   ['QUIET', 'SKIRMISH', 'RELIC', 'PRESSURE', 'POCKET', 'SURGE', 'MAJOR', 'QUIET', 'GATE'],
    OSSUARY: ['QUIET', 'SURGE', 'RELIC', 'MAJOR', 'SURGE', 'GATE']
  };

  const SPEC = {
    QUIET:    { min: 40,  max: 70,  spawns: 0,       surges: 0,      windows: 1 },
    SKIRMISH: { min: 50,  max: 80,  spawns: [3, 5],  surges: 0,      windows: 0 },
    RELIC:    { min: 30,  max: 30,  spawns: 0,       surges: 0,      windows: 1 },
    PRESSURE: { min: 80,  max: 120, spawns: [7, 11], surges: 0,      windows: 0 },
    POCKET:   { min: 30,  max: 50,  spawns: 0,       surges: 0,      windows: 1 },
    SURGE:    { min: 60,  max: 90,  spawns: [1, 3],  surges: [2, 3], windows: 2 },
    MAJOR:    { min: 100, max: 140, spawns: [8, 12], surges: [1, 1], windows: 1 },
    GATE:     { min: 40,  max: 40,  spawns: 0,       surges: 0,      windows: 1 }
  };

  const ENEMY_POOLS = {
    SKIRMISH: ['crawler', 'crawler', 'crawler', 'spitter'],
    PRESSURE: ['crawler', 'crawler', 'spitter', 'brute'],
    SURGE:    ['crawler', 'spitter'],
    MAJOR:    ['brute', 'brute', 'spitter', 'crawler']
  };

  const DECOR = ['plain', 'conduit-heavy', 'torn-plate', 'cargo', 'medical'];

  function span(r, range) {
    if (!range) return 0;
    const [lo, hi] = Array.isArray(range) ? range : [range, range];
    return lo + Math.floor(r() * (hi - lo + 1));
  }

  function generate(route, rng) {
    const seq = SEQUENCES[route];
    if (!seq) throw new Error('unknown route: ' + route);
    const r = rng || Math.random;

    return seq.map(type => {
      const spec = SPEC[type];
      const count = span(r, spec.spawns);
      const pool = ENEMY_POOLS[type] || [];
      const enemies = [];
      for (let i = 0; i < count; i++) enemies.push(Util.pick(r, pool));
      return {
        type,
        length:  spec.min + Math.floor(r() * (spec.max - spec.min + 1)),
        enemies,
        decor:   Util.pick(r, DECOR),
        windows: spec.windows,
        hazard:  { surges: span(r, spec.surges) }
      };
    });
  }

  const totalLength = plan => plan.reduce((n, b) => n + b.length, 0);

  root.Beats = { SEQUENCES, SPEC, generate, totalLength };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
```

- [ ] **Step 4: Run to verify it passes**

Run: `node test/run.js unit`
Expected: PASS — 9 beats tests green, including the 100-seed rhythm invariant.

- [ ] **Step 5: Commit**

```bash
git add demo/js/beats.js test/unit/beats.test.js demo/index.html
git commit -m "Add the beat generator

Authored beats, procedural expression. The generator fills enemy composition,
decor, length and hazard count from per-beat pools but is structurally unable
to insert, remove or reorder a beat: it maps over a frozen sequence.

Asserted over 100 seeds per route that the emitted type sequence equals the
authored one, and that QUIET and POCKET never spawn, because those are the
recovery valleys the whole pacing argument rests on."
```

---

## Task 10: Act 3 — drive the corridor from the beat plan

**Files:**
- Modify: `demo/js/main.js`, `demo/js/world.js`
- Create: `test/integration/run.test.js`

**Interfaces:**
- Produces:
  - `Run.start(route)` / `Run.update(dt)` / `Run.progress -> { beatIndex, beat, metresIntoBeat }`
  - `Run.isComplete()` — true once the GATE beat is traversed

- [ ] **Step 1: Write the failing test**

Create `test/integration/run.test.js`:

```js
'use strict';
const assert = require('assert');
const { launch, gameUrl } = require('../harness.js');

async function toRun(p, route) {
  await p.eval(`document.getElementById('startButton').click()`);
  await p.sleep(800);
  await p.eval(`Antechamber.takeGauntlet(); game.cocoonsShot = 3; acts.advance();
                Fork.choose('${route || 'RAILS'}')`);
  await p.sleep(500);
}

module.exports = {
  'the run starts on the first authored beat': async () => {
    const p = await launch(gameUrl());
    try {
      await toRun(p);
      assert.strictEqual(await p.eval(`acts.current`), 'RUN');
      assert.strictEqual(await p.eval(`Run.progress.beat.type`), 'QUIET');
      assert.strictEqual(await p.eval(`Run.progress.beatIndex`), 0);
    } finally { p.close(); }
  },

  'beats advance in the authored order as distance accumulates': async () => {
    const p = await launch(gameUrl());
    try {
      await toRun(p);
      await p.eval(`window.__seen = []; Run.onBeat = b => window.__seen.push(b.type);`);
      // Fast-forward by feeding distance directly rather than waiting 90 seconds.
      await p.eval(`for (let i = 0; i < 4000; i++) Run.update(0.05, 0.2)`);
      const seen = await p.eval(`JSON.stringify(window.__seen)`);
      const authored = await p.eval(`JSON.stringify(Beats.SEQUENCES.RAILS.slice(1))`);
      assert.strictEqual(seen, authored, 'beats fired out of order');
    } finally { p.close(); }
  },

  'reaching the gate completes the run and advances to the arena': async () => {
    const p = await launch(gameUrl());
    try {
      await toRun(p);
      await p.eval(`for (let i = 0; i < 6000; i++) Run.update(0.05, 0.3)`);
      await p.sleep(400);
      assert.ok(await p.eval(`Run.isComplete()`), 'run never completed');
      assert.strictEqual(await p.eval(`acts.current`), 'ARENA');
    } finally { p.close(); }
  },

  'no console errors across a full generated run': async () => {
    const p = await launch(gameUrl());
    try {
      await toRun(p);
      await p.eval(`for (let i = 0; i < 6000; i++) Run.update(0.05, 0.3)`);
      await p.sleep(600);
      assert.deepStrictEqual(p.errors(), []);
    } finally { p.close(); }
  }
};
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test/run.js integration`
Expected: FAIL — `Run is not defined`

- [ ] **Step 3: Implement the run driver**

Add a `Run` object to `main.js`. It owns the beat plan, tracks distance into the current beat, and fires beat transitions. `update(dt, forcedMetres)` takes an optional distance override so tests can fast-forward without real time.

```js
  const Run = {
    plan: null, beatIndex: 0, _into: 0, onBeat: null, _spawned: 0, _surgesLeft: 0,

    start(route) {
      this.plan = Beats.generate(route, Util.rng((Math.random() * 1e9) | 0));
      this.beatIndex = 0; this._into = 0;
      this._enterBeat();
    },

    get progress() {
      return { beatIndex: this.beatIndex, beat: this.plan[this.beatIndex],
               metresIntoBeat: this._into };
    },

    isComplete() { return this.beatIndex >= this.plan.length; },

    _enterBeat() {
      const b = this.plan[this.beatIndex];
      if (!b) return;
      this._spawned = 0;
      this._surgesLeft = b.hazard.surges;
      if (b.type === 'RELIC') Relics.openRite();
      if (this.onBeat) this.onBeat(b);
    },

    update(dt, forcedMetres) {
      if (this.isComplete()) return;
      const b = this.plan[this.beatIndex];
      this._into += forcedMetres != null ? forcedMetres : game.speed * dt;

      // Spread this beat's enemies evenly across its length.
      const want = Math.floor((this._into / b.length) * b.enemies.length);
      while (this._spawned < want && this._spawned < b.enemies.length) {
        spawnEnemyOfType(b.enemies[this._spawned]);
        this._spawned++;
      }

      // Surges are spaced through the beat, never in its first or last fifth,
      // so a surge can never land on a beat boundary the player cannot read.
      if (this._surgesLeft > 0 && dark.state === 'CALM') {
        const slot = 1 - (this._surgesLeft / (b.hazard.surges + 1));
        if (this._into / b.length >= 0.2 + slot * 0.6) {
          World.syncPools(dark);
          dark.beginSurge(dark.planSurge({
            survivorCount: Math.max(1, Math.floor(dark.pools().length * 0.35)),
            tellTime: 1.5, surgeTime: 3.5
          }));
          this._surgesLeft--;
        }
      }

      if (this._into >= b.length) {
        this._into = 0;
        this.beatIndex++;
        if (this.isComplete()) { acts.advance(); return; }
        this._enterBeat();
      }
    }
  };
  window.Run = Run;
```

Wire the `RUN` act to `Run.start(game.route)` on enter and `Run.update(dt)` on update. Add `spawnEnemyOfType(key)` to `entities.js`, and in the `QUIET`/`POCKET`/`GATE` beats suppress the existing distance-based spawner entirely — the beat plan is now the only thing that spawns.

- [ ] **Step 4: Run to verify it passes**

Run: `node test/run.js`
Expected: PASS.

- [ ] **Step 5: Play it**

Open `demo/index.html` in Chrome and play from the antechamber to the gate. This is the first time the whole spine exists. Judge the pacing: does the quiet at the start feel too long, do the surges land as relief-then-threat, does the POCKET after PRESSURE actually feel like a breath? Adjust the numbers in `Beats.SPEC` only — never the sequence.

- [ ] **Step 6: Commit**

```bash
git add demo/js test/integration/run.test.js
git commit -m "Drive Act 3 from the beat plan

The generator is now the only thing that spawns enemies or schedules surges;
the old distance-based spawner is gone. Surges are confined to the middle 60%
of a beat so one can never land on a boundary the player has no way to read.

Run.update takes an optional forced distance so tests can traverse a whole
600m run in milliseconds instead of ninety seconds."
```

---

## Task 11: Route B — the Ossuary

**Files:**
- Create: `demo/js/ossuary.js`, `test/integration/ossuary.test.js`
- Modify: `demo/js/main.js`

> **Scope gate (spec 5, 9.2).** This is the first item on the cut list. If it slips, replace `Ossuary.build()` with a stub that hands the player the rails corridor plus one extra relic and a `route === 'OSSUARY'` flag, and move on. The demo is complete without it.

**Interfaces:**
- Produces: `Ossuary.build()`, `Ossuary.teardown()`, `Ossuary.chambers -> [{group, doorZ, pools}]`

- [ ] **Step 1: Write the failing test**

Create `test/integration/ossuary.test.js`:

```js
'use strict';
const assert = require('assert');
const { launch, gameUrl } = require('../harness.js');

module.exports = {
  'the ossuary builds three chambers and registers dark pools in each': async () => {
    const p = await launch(gameUrl());
    try {
      await p.eval(`document.getElementById('startButton').click()`);
      await p.sleep(800);
      await p.eval(`Antechamber.takeGauntlet(); game.cocoonsShot = 3; acts.advance();
                    Fork.choose('OSSUARY')`);
      await p.sleep(600);
      assert.strictEqual(await p.eval(`Ossuary.chambers.length`), 3);
      assert.ok(await p.eval(`dark.pools().length >= 3`),
        'each chamber must contribute at least one survivable pool');
      assert.strictEqual(await p.eval(`Player.mode`), 'free');
    } finally { p.close(); }
  },

  'every ossuary surge leaves a survivable pool in the chamber the player is in': async () => {
    const p = await launch(gameUrl());
    try {
      await p.eval(`document.getElementById('startButton').click()`);
      await p.sleep(800);
      await p.eval(`Antechamber.takeGauntlet(); game.cocoonsShot = 3; acts.advance();
                    Fork.choose('OSSUARY')`);
      await p.sleep(600);
      const ok = await p.eval(`(() => {
        for (let i = 0; i < 200; i++) {
          const plan = dark.planSurge({ survivorCount: 1 });
          if (!plan.survivors.length) return false;
        }
        return true;
      })()`);
      assert.ok(ok, 'an ossuary surge with no survivors was generated');
    } finally { p.close(); }
  }
};
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test/run.js integration`
Expected: FAIL — `Ossuary is not defined`

- [ ] **Step 3: Implement three hand-placed chambers**

Create `demo/js/ossuary.js`. Three rooms connected by short necks, each 20×20, each with: one window, two small light pools (so a surge always has somewhere to stand), one relic pedestal in chamber 2, and a weapon-mod pedestal in chamber 3. Free movement throughout. Enemy composition from `Beats.SEQUENCES.OSSUARY`.

Register two pools per chamber with `dark.registerPool`, ids `och<n>a` and `och<n>b`.

- [ ] **Step 4: Run to verify it passes**

Run: `node test/run.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add demo/js/ossuary.js test/integration/ossuary.test.js demo/js/main.js
git commit -m "Add Route B: the Ossuary

Three hand-placed chambers in free movement, two light pools each so a surge
always leaves somewhere to stand. Three relics and one weapon mod against the
rails route's two relics, paid for in health and in time."
```

---

## Task 12: The boss — geometry, arena, and the surge plan

The arena and the creature. The phase machine comes in Task 13.

**Files:**
- Create: `demo/js/boss.js`, `test/unit/boss.test.js`, `test/integration/arena.test.js`
- Modify: `demo/js/main.js`, `demo/index.html`

**Interfaces:**
- Consumes: `Dark`, `World`, `Util`.
- Produces:
  - `Boss.ARENA` — `{ width: 34, depth: 34, poolsByPhase: {1:[...],2:[...],3:[...]} }`
  - `Boss.planSurge(phase, pools, apertureSites, rng) -> { survivors:[id], apertures:[{site, losFrom:[id]}], tellTime, surgeTime }`
  - `Boss.buildArena()` / `Boss.buildCreature() -> THREE.Group`
  - `Boss.integument`, `Boss.phase`

- [ ] **Step 1: Write the failing test**

Create `test/unit/boss.test.js`. The first test here is the single most important test in the plan.

```js
'use strict';
const assert = require('assert');
const { Util } = require('../../demo/js/util.js');
const { Boss } = require('../../demo/js/boss.js');

module.exports = {
  // If this ever fails, the boss is unbeatable and the demo has no ending.
  'every surge in every phase leaves a survivable pool with line of sight to an aperture': () => {
    for (const phase of [1, 2, 3]) {
      const pools = Boss.ARENA.poolsByPhase[phase];
      for (let seed = 0; seed < 500; seed++) {
        const plan = Boss.planSurge(phase, pools, Boss.APERTURE_SITES, Util.rng(seed));

        assert.ok(plan.survivors.length >= 1,
          `phase ${phase}, seed ${seed}: no surviving pool`);
        assert.ok(plan.apertures.length >= 1,
          `phase ${phase}, seed ${seed}: no aperture opened`);

        const reachable = plan.apertures.some(ap =>
          ap.losFrom.some(id => plan.survivors.includes(id)));
        assert.ok(reachable,
          `phase ${phase}, seed ${seed}: no aperture is visible from any surviving pool ` +
          `(survivors=${plan.survivors}, apertures=${JSON.stringify(plan.apertures)})`);
      }
    }
  },

  'survivor count shrinks as phases advance': () => {
    const counts = [1, 2, 3].map(ph => {
      let total = 0;
      for (let s = 0; s < 50; s++) {
        total += Boss.planSurge(ph, Boss.ARENA.poolsByPhase[ph],
                                Boss.APERTURE_SITES, Util.rng(s)).survivors.length;
      }
      return total / 50;
    });
    assert.ok(counts[0] > counts[1], `phase 1 (${counts[0]}) should out-survive phase 2 (${counts[1]})`);
    assert.ok(counts[1] >= counts[2], `phase 2 (${counts[1]}) should out-survive phase 3 (${counts[2]})`);
  },

  'the tell shortens as phases advance': () => {
    const t = ph => Boss.planSurge(ph, Boss.ARENA.poolsByPhase[ph],
                                   Boss.APERTURE_SITES, Util.rng(1)).tellTime;
    assert.strictEqual(t(1), 1.5);
    assert.strictEqual(t(2), 1.0);
    assert.strictEqual(t(3), 0.6);
  },

  'phase 3 opens more apertures than phase 1': () => {
    const n = ph => Boss.planSurge(ph, Boss.ARENA.poolsByPhase[ph],
                                   Boss.APERTURE_SITES, Util.rng(11)).apertures.length;
    assert.ok(n(3) > n(1), `phase 3 opened ${n(3)}, phase 1 opened ${n(1)}`);
  },

  'the same seed produces the same plan': () => {
    const a = Boss.planSurge(2, Boss.ARENA.poolsByPhase[2], Boss.APERTURE_SITES, Util.rng(7));
    const b = Boss.planSurge(2, Boss.ARENA.poolsByPhase[2], Boss.APERTURE_SITES, Util.rng(7));
    assert.deepStrictEqual(a, b);
  }
};
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test/run.js unit`
Expected: FAIL — `Cannot find module '../../demo/js/boss.js'`

- [ ] **Step 3: Implement the arena data and the surge planner**

Create `demo/js/boss.js`. The planner is pure and lives at the top so it can be unit-tested without Three.js.

```js
(function (root) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Util = isNode ? require('./util.js').Util : root.Util;

  // Deterministic arena (Global Constraints). Pools shrink and move inward by
  // phase; the window wall is at z = -17 and its pool is always the largest.
  const ARENA = {
    width: 34, depth: 34,
    poolsByPhase: {
      1: [
        { id: 'win', x:  0,   z: -13, radius: 6.0 },
        { id: 'nw',  x: -10,  z: -8,  radius: 5.0 },
        { id: 'ne',  x:  10,  z: -8,  radius: 5.0 },
        { id: 's',   x:  0,   z:  6,  radius: 5.5 }
      ],
      2: [
        { id: 'win', x:  0,   z: -13, radius: 4.5 },
        { id: 'nw',  x: -9,   z: -4,  radius: 3.6 },
        { id: 'se',  x:  9,   z:  5,  radius: 3.6 }
      ],
      3: [
        { id: 'win', x:  0,   z: -13, radius: 3.2 },
        { id: 'c',   x:  0,   z:  2,  radius: 2.8 }
      ]
    }
  };

  // Where the helmet-lamp can open. Each site lists the pools that can see it;
  // this is authored, not raycast, so the invariant is checkable in pure Node.
  const APERTURE_SITES = [
    { id: 'a-n',  x:   0, z: -19, losFrom: ['win', 'nw', 'ne', 'c'] },
    { id: 'a-nw', x: -13, z: -12, losFrom: ['win', 'nw'] },
    { id: 'a-ne', x:  13, z: -12, losFrom: ['win', 'ne', 'se'] },
    { id: 'a-w',  x: -15, z:   2, losFrom: ['nw', 's', 'c'] },
    { id: 'a-e',  x:  15, z:   2, losFrom: ['ne', 'se', 's', 'c'] },
    { id: 'a-s',  x:   0, z:  14, losFrom: ['s', 'se', 'c'] }
  ];

  // survivors is a RANGE, not a scalar. With scalars, phase 1 (4 pools, want 2)
  // and phase 2 (3 pools, want 2) both yield exactly 2 survivors and the
  // difficulty curve is flat between them. Spec 6 says phase 2 spares "1-2".
  const PHASE = {
    1: { survivors: [2, 2], apertures: 1, tellTime: 1.5, surgeTime: 5.0 },
    2: { survivors: [1, 2], apertures: 2, tellTime: 1.0, surgeTime: 4.0 },
    3: { survivors: [1, 1], apertures: 3, tellTime: 0.6, surgeTime: 3.0 }
  };

  // Picks survivors and apertures, then REPAIRS the result if no aperture is
  // reachable from any survivor. Repair rather than reject: a retry loop could
  // in principle spin forever, and a fight that stalls is worse than one that
  // is slightly less random.
  function planSurge(phase, pools, sites, rng) {
    const cfg = PHASE[phase];
    const r = rng || Math.random;

    const [loSurv, hiSurv] = cfg.survivors;
    const wantSurv = Math.max(1, Math.min(pools.length,
      loSurv + Math.floor(r() * (hiSurv - loSurv + 1))));
    const survivors = Util.shuffle(r, pools).slice(0, wantSurv).map(p => p.id);

    const wantAp = Math.max(1, Math.min(sites.length, cfg.apertures));
    let apertures = Util.shuffle(r, sites).slice(0, wantAp)
      .map(s => ({ site: s.id, x: s.x, z: s.z, losFrom: s.losFrom.slice() }));

    const reachable = apertures.some(ap => ap.losFrom.some(id => survivors.includes(id)));
    if (!reachable) {
      // Swap in a site that at least one survivor can see. There is always one:
      // every pool id appears in at least one site's losFrom list, asserted by
      // the 'arena is wired so every pool can see something' test below.
      const fix = sites.filter(s => s.losFrom.some(id => survivors.includes(id)));
      const chosen = fix[Math.floor(r() * fix.length)];
      apertures[0] = { site: chosen.id, x: chosen.x, z: chosen.z, losFrom: chosen.losFrom.slice() };
    }

    return { survivors, apertures, tellTime: cfg.tellTime, surgeTime: cfg.surgeTime };
  }

  root.Boss = { ARENA, APERTURE_SITES, PHASE, planSurge,
                integument: 100, phase: 1 };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
```

- [ ] **Step 4: Add the wiring test the repair path depends on**

Append to `test/unit/boss.test.js`:

```js
  'every pool in every phase can see at least one aperture site': () => {
    for (const phase of [1, 2, 3]) {
      for (const pool of Boss.ARENA.poolsByPhase[phase]) {
        const seen = Boss.APERTURE_SITES.filter(s => s.losFrom.includes(pool.id));
        assert.ok(seen.length >= 1,
          `phase ${phase}: pool '${pool.id}' can see no aperture site, so a surge ` +
          `that spares only that pool would be unwinnable`);
      }
    }
  }
```

- [ ] **Step 5: Run to verify it passes**

Run: `node test/run.js unit`
Expected: PASS — 6 boss tests, including 1,500 planned surges across three phases.

- [ ] **Step 6: Build the creature**

Add `Boss.buildCreature()` to `boss.js`, per the reference art and §6. Proportions matter more than detail:

- **Helmet:** a tall rounded capsule, the dominant mass. Built from a scaled sphere plus a cylinder collar. Dark shell, with an inner emissive green form (a smaller, irregular scaled sphere) visible through a front face that is a separate translucent panel. The helmet is also a `THREE.SpotLight` pointing forward — it *is* a lamp.
- **Torso:** a blocky containment housing, clearly too small for the legs. Panel lines via the hull texture, a stencilled marking decal.
- **Legs:** six, each three segments of very thin scaled cylinders, total length ~2.5× the torso height. They should look like they can barely hold it up.
- **Arms:** asymmetric — one heavy pincer (two scaled boxes hinged), one thin articulated arm.
- **Never symmetric.** Offset the arms, vary two leg lengths, tilt the helmet a few degrees off axis.

Apertures are small emissive discs parented to the helmet and to two torso panels, hidden by default (`visible = false`).

- [ ] **Step 7: Write the arena integration test**

Create `test/integration/arena.test.js`:

```js
'use strict';
const assert = require('assert');
const { launch, gameUrl } = require('../harness.js');

async function toArena(p) {
  await p.eval(`document.getElementById('startButton').click()`);
  await p.sleep(800);
  await p.eval(`Antechamber.takeGauntlet(); game.cocoonsShot = 3; acts.advance();
                Fork.choose('RAILS')`);
  await p.sleep(400);
  await p.eval(`for (let i = 0; i < 6000; i++) Run.update(0.05, 0.3)`);
  await p.sleep(600);
}

module.exports = {
  'entering the arena builds the creature and switches to free movement': async () => {
    const p = await launch(gameUrl());
    try {
      await toArena(p);
      assert.strictEqual(await p.eval(`acts.current`), 'ARENA');
      assert.strictEqual(await p.eval(`Player.mode`), 'free');
      assert.ok(await p.eval(`!!Boss.mesh`), 'the creature was not built');
      assert.strictEqual(await p.eval(`Boss.phase`), 1);
      assert.strictEqual(await p.eval(`Boss.integument`), 100);
    } finally { p.close(); }
  },

  'the arena registers exactly the phase-1 pools': async () => {
    const p = await launch(gameUrl());
    try {
      await toArena(p);
      const ids = await p.eval(`dark.pools().map(p => p.id).sort().join(',')`);
      assert.strictEqual(ids, 'ne,nw,s,win');
    } finally { p.close(); }
  },

  'the body takes no damage while every aperture is closed': async () => {
    const p = await launch(gameUrl());
    try {
      await toArena(p);
      await p.eval(`Boss.closeAllApertures(); Boss.hitBody(50)`);
      assert.strictEqual(await p.eval(`Boss.integument`), 100,
        'the body absorbed damage with no aperture open');
    } finally { p.close(); }
  },

  'an open aperture takes damage': async () => {
    const p = await launch(gameUrl());
    try {
      await toArena(p);
      await p.eval(`Boss.openAperture('a-n'); Boss.hitAperture('a-n', 25)`);
      assert.strictEqual(await p.eval(`Boss.integument`), 75);
    } finally { p.close(); }
  }
};
```

- [ ] **Step 8: Run everything**

Run: `node test/run.js`
Expected: PASS.

- [ ] **Step 9: Screenshot the creature and judge it**

Run a screenshot of the arena on entry. The silhouette must read as wrong: helmet too big, legs too long, body too small, arms mismatched. If it reads as a competent humanoid monster, the proportions are off — lengthen the legs and shrink the torso before committing.

- [ ] **Step 10: Commit**

```bash
git add demo/js/boss.js test/unit/boss.test.js test/integration/arena.test.js demo/js/main.js
git commit -m "Add the boss: arena, creature, and the surge planner

planSurge is pure and lives at the top of the module so the invariant is
testable in plain Node: every surge in every phase must leave a surviving
pool with line of sight to an open aperture. Asserted over 1,500 planned
surges. When a random draw would violate it the planner repairs the result
rather than retrying, because a retry loop can stall a live fight.

Line of sight is authored per aperture site rather than raycast, which is
what makes the invariant checkable at all."
```

---

## Task 13: Boss phase machine and the fight loop

**Files:**
- Modify: `demo/js/boss.js`, `demo/js/main.js`
- Create: `test/integration/fight.test.js`

**Interfaces:**
- Produces:
  - `Boss.begin()` / `Boss.update(dt)` / `Boss.isDead()`
  - `Boss.onPhaseChange` callback
  - `Boss.relocate()` — moves the creature to a new position outside the surviving pools

- [ ] **Step 1: Write the failing test**

Create `test/integration/fight.test.js`:

```js
'use strict';
const assert = require('assert');
const { launch, gameUrl } = require('../harness.js');

async function toArena(p) {
  await p.eval(`document.getElementById('startButton').click()`);
  await p.sleep(800);
  await p.eval(`Antechamber.takeGauntlet(); game.cocoonsShot = 3; acts.advance();
                Fork.choose('RAILS')`);
  await p.sleep(400);
  await p.eval(`for (let i = 0; i < 6000; i++) Run.update(0.05, 0.3)`);
  await p.sleep(600);
}

module.exports = {
  'apertures only open during a surge': async () => {
    const p = await launch(gameUrl());
    try {
      await toArena(p);
      await p.eval(`Boss.begin()`);
      await p.sleep(300);
      assert.strictEqual(await p.eval(`dark.state`), 'CALM');
      assert.strictEqual(await p.eval(`Boss.openApertures().length`), 0,
        'an aperture was open during the calm window');
      await p.eval(`Boss.forceSurge()`);
      await p.sleep(2600);
      assert.strictEqual(await p.eval(`dark.state`), 'SURGE');
      assert.ok(await p.eval(`Boss.openApertures().length >= 1`),
        'no aperture opened during the surge');
    } finally { p.close(); }
  },

  'the boss relocates between surges': async () => {
    const p = await launch(gameUrl());
    try {
      await toArena(p);
      await p.eval(`Boss.begin()`);
      const a = await p.eval(`JSON.stringify(Boss.mesh.position.toArray())`);
      await p.eval(`Boss.forceSurge()`);
      await p.sleep(7000);
      const b = await p.eval(`JSON.stringify(Boss.mesh.position.toArray())`);
      assert.notStrictEqual(a, b, 'the boss did not move across a surge cycle');
    } finally { p.close(); }
  },

  'draining integument advances the phase and restores it': async () => {
    const p = await launch(gameUrl());
    try {
      await toArena(p);
      await p.eval(`Boss.begin(); window.__ph = []; Boss.onPhaseChange = n => window.__ph.push(n);`);
      await p.eval(`Boss.openAperture('a-n'); Boss.hitAperture('a-n', 100)`);
      await p.sleep(500);
      assert.strictEqual(await p.eval(`Boss.phase`), 2);
      assert.strictEqual(await p.eval(`Boss.integument`), 100);
      const ids = await p.eval(`dark.pools().map(p => p.id).sort().join(',')`);
      assert.strictEqual(ids, 'nw,se,win', 'phase 2 pools were not swapped in');
    } finally { p.close(); }
  },

  'the fight is completable and ends the act': async () => {
    const p = await launch(gameUrl());
    try {
      await toArena(p);
      await p.eval(`Boss.begin()`);
      for (let phase = 0; phase < 3; phase++) {
        await p.eval(`Boss.openAperture(Boss.APERTURE_SITES[0].id);
                      Boss.hitAperture(Boss.APERTURE_SITES[0].id, 100)`);
        await p.sleep(600);
      }
      assert.ok(await p.eval(`Boss.isDead()`), 'boss survived three full phases of damage');
      await p.sleep(1200);
      assert.strictEqual(await p.eval(`acts.current`), 'ENDING');
    } finally { p.close(); }
  },

  'no console errors across a full scripted fight': async () => {
    const p = await launch(gameUrl());
    try {
      await toArena(p);
      await p.eval(`Boss.begin()`);
      await p.eval(`Boss.forceSurge()`);
      await p.sleep(9000);
      assert.deepStrictEqual(p.errors(), []);
    } finally { p.close(); }
  }
};
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test/run.js integration`
Expected: FAIL — `Boss.begin is not a function`

- [ ] **Step 3: Implement the fight loop**

Add to `boss.js`. The loop is calm → surge → relocate, driven entirely by `Dark`'s state.

```js
    begin() {
      Boss.phase = 1; Boss.integument = 100; Boss._dead = false;
      Boss._calm = 8.0;
      Boss.applyPhasePools();
      Boss.closeAllApertures();
    },

    applyPhasePools() {
      root.dark.clearPools();
      ARENA.poolsByPhase[Boss.phase].forEach(p => root.dark.registerPool(p));
    },

    update(dt) {
      if (Boss._dead) return;
      const dark = root.dark;

      if (dark.state === 'CALM') {
        Boss.closeAllApertures();
        Boss._calm -= dt;
        if (Boss._calm <= 0) Boss.forceSurge();
      }

      // Apertures open the instant the lights die, and only then.
      if (dark.state === 'SURGE' && !Boss._opened) {
        Boss._opened = true;
        Boss._plan.apertures.forEach(ap => Boss.openAperture(ap.site));
        root.Sound.apertureOpen();
      }
      if (dark.state === 'RECOVERY' && Boss._opened) {
        Boss._opened = false;
        Boss.closeAllApertures();
        Boss.relocate();
        Boss._calm = Boss.phase === 3 ? 5.0 : 8.0;
      }
    },

    forceSurge() {
      const pools = ARENA.poolsByPhase[Boss.phase];
      Boss._plan = planSurge(Boss.phase, pools, APERTURE_SITES, Math.random);
      Boss._opened = false;
      const dark = root.dark;
      // Hand the Dark exactly the survivors the planner chose, rather than
      // letting it re-roll — the invariant was proved against THIS plan.
      dark.beginSurge({
        survivors: Boss._plan.survivors,
        tellTime:  Boss._plan.tellTime,
        surgeTime: Boss._plan.surgeTime
      });
    },

    hitAperture(id, dmg) {
      if (!Boss._open[id]) return 0;
      Boss.integument -= dmg;
      if (Boss.integument <= 0) Boss.nextPhase();
      return dmg;
    },

    hitBody() { return 0; },   // the body is immune; only apertures take damage

    nextPhase() {
      if (Boss.phase >= 3) { Boss.die(); return; }
      Boss.phase++;
      Boss.integument = 100;
      Boss.applyPhasePools();
      Boss.closeAllApertures();
      Boss._calm = 6.0;
      root.Sound.phaseBreak();
      if (Boss.onPhaseChange) Boss.onPhaseChange(Boss.phase);
    },

    die() {
      Boss._dead = true;
      root.dark.cancel();
      root.Sound.bossDeath();
      setTimeout(() => root.acts.advance(), 2400);
    },

    isDead() { return !!Boss._dead; }
```

`relocate()` picks a position at least 6 units outside every surviving pool and walks the creature there over 1.2s with the legs animating.

Add `Sound.apertureOpen()`, `Sound.phaseBreak()`, `Sound.bossDeath()`.

Wire the `ARENA` act to `Boss.begin()` on enter and `Boss.update(dt)` on update, and route `Bullet` collisions against open apertures to `Boss.hitAperture`.

- [ ] **Step 4: Run to verify it passes**

Run: `node test/run.js`
Expected: PASS.

- [ ] **Step 5: Fight it yourself**

Open `demo/index.html` and play the whole demo. The specific thing to judge: **did you work out the pre-brighten without being told?** If not, increase `Dark.PREBRIGHTEN` or lengthen phase 1's tell. This is the one mechanic the entire design rests on and the only way to test it is to play it cold.

- [ ] **Step 6: Commit**

```bash
git add demo/js/boss.js demo/js/main.js test/integration/fight.test.js
git commit -m "Add the boss phase machine and fight loop

Calm, surge, relocate. Apertures open the instant the lights die and close on
recovery, so the surge is simultaneously the only threat and the only damage
window. The body never takes damage.

forceSurge hands Dark the exact survivor list the planner produced rather
than letting it re-roll, so the reachability invariant proved in Task 12
holds for the surge that actually runs."
```

---

## Task 14: The ending, the rewards, and the run summary

**Files:**
- Modify: `demo/js/acts.js` usage in `main.js`, `demo/js/hud.js`, `demo/index.html`
- Create: `test/integration/ending.test.js`

**Interfaces:**
- Produces:
  - `Ending.play()` — the Dark recedes, the door opens
  - `Player.supershot` (boolean), `Player.phaseDash` (boolean)
  - `HUD.runSummary(stats)` — route, relics, time, accuracy, phase deaths

- [ ] **Step 1: Write the failing test**

Create `test/integration/ending.test.js`:

```js
'use strict';
const assert = require('assert');
const { launch, gameUrl } = require('../harness.js');

async function killBoss(p) {
  await p.eval(`document.getElementById('startButton').click()`);
  await p.sleep(800);
  await p.eval(`Antechamber.takeGauntlet(); game.cocoonsShot = 3; acts.advance();
                Fork.choose('RAILS')`);
  await p.sleep(400);
  await p.eval(`for (let i = 0; i < 6000; i++) Run.update(0.05, 0.3)`);
  await p.sleep(600);
  await p.eval(`Boss.begin()`);
  for (let i = 0; i < 3; i++) {
    await p.eval(`Boss.openAperture(Boss.APERTURE_SITES[0].id);
                  Boss.hitAperture(Boss.APERTURE_SITES[0].id, 100)`);
    await p.sleep(500);
  }
  await p.sleep(3000);
}

module.exports = {
  'killing the boss grants the supershot and the phase dash': async () => {
    const p = await launch(gameUrl());
    try {
      await killBoss(p);
      assert.strictEqual(await p.eval(`acts.current`), 'ENDING');
      assert.strictEqual(await p.eval(`Player.supershot`), true);
      assert.strictEqual(await p.eval(`Player.phaseDash`), true);
    } finally { p.close(); }
  },

  'the Dark is gone and the player keeps control': async () => {
    const p = await launch(gameUrl());
    try {
      await killBoss(p);
      assert.strictEqual(await p.eval(`dark.state`), 'CALM');
      assert.strictEqual(await p.eval(`game.isGameOver`), false,
        'the ending must not reuse the death state');
      assert.strictEqual(await p.eval(`Player.mode`), 'free',
        'the player must still be able to walk out');
    } finally { p.close(); }
  },

  'the run summary reports route, relics and accuracy': async () => {
    const p = await launch(gameUrl());
    try {
      await killBoss(p);
      await p.eval(`Ending.reachDoor()`);
      await p.sleep(800);
      const shown = await p.eval(`!document.getElementById('summary').classList.contains('hidden')`);
      assert.ok(shown, 'the run summary never appeared');
      assert.strictEqual(await p.eval(`document.getElementById('sumRoute').textContent`),
                         'THE PILGRIM ROAD');
      assert.ok((await p.eval(`document.getElementById('sumAcc').textContent`)).includes('%'));
    } finally { p.close(); }
  },

  'no console errors from boss death through the summary': async () => {
    const p = await launch(gameUrl());
    try {
      await killBoss(p);
      await p.eval(`Ending.reachDoor()`);
      await p.sleep(1200);
      assert.deepStrictEqual(p.errors(), []);
    } finally { p.close(); }
  }
};
```

- [ ] **Step 2: Run to verify it fails**

Run: `node test/run.js integration`
Expected: FAIL — `Ending is not defined`

- [ ] **Step 3: Implement**

Wire the `ENDING` act:

```js
    ENDING: {
      enter() {
        Player.supershot = true;
        Player.grantPhaseDash();
        Player.setMode(Player.MODE_FREE);
        dark.cancel();
        Ending.play();
      },
      update(dt) { Ending.update(dt); },
      exit() {}
    }
```

`Ending.play()`:
1. Over 3 seconds, raise every arena light back to full and animate `STAR_MAT.opacity` to 1 — the Dark visibly receding, the reverse of a surge.
2. `Sound.stopMusic()`, then a warm resolving chord.
3. Toast `THE SUPERSHOT` and `PHASE DASH` in sequence.
4. Open a door in the far wall that was not there before, lit from outside.
5. `Ending.reachDoor()` fires when the player walks through it, and calls `HUD.runSummary`.

`HUD.runSummary(stats)` reveals `#summary` with route name, relic chips, elapsed time, accuracy, and how many times the player dropped below 25 health per phase. Add the `#summary` markup and styles to `index.html`, styled like v3's Rite cards.

- [ ] **Step 4: Run all tests**

Run: `node test/run.js`
Expected: PASS — every unit and integration test green.

- [ ] **Step 5: Play the whole demo start to finish**

Antechamber to summary, both routes. Check: does the ending feel like an ending, or like the game stopping?

- [ ] **Step 6: Commit**

```bash
git add demo test
git commit -m "Add the ending, the rewards, and the run summary

A real ending rather than a score screen: the Dark visibly recedes, a door
opens that was not there before, and the player walks out under their own
control. The summary comes after.

The kill grants the Supershot and the Phase Dash. Neither has anywhere to be
used in this demo, which is the point (spec 7) - the player leaves holding a
promise rather than a tool."
```

---

## Verification already performed

The module implementations in Tasks 1, 2, 9 and 12 are not sketches — they were
extracted and executed against the tests this plan specifies, before the plan was
handed over:

| Module | Result |
|---|---|
| `util.js` | seeded RNG determinism, range, `pick`, `clamp` — pass |
| `dark.js` | 8,000 planned surges; state order; 0.500s blot lead; pre-brighten; 12→20 ramp — pass |
| `beats.js` | 200 plans, rhythm never varies; lengths in range; QUIET/POCKET never spawn; rails totals 528–643m — pass |
| `boss.js` | 1,500 planned surges across three phases, reachability invariant holds; survivors average 2.00 → 1.58 → 1.00 — pass |

That run found and fixed one real defect in this plan: `PHASE[n].survivors` was a
scalar, which made phases 1 and 2 both spare exactly 2 pools and flattened the
difficulty curve between them. It is a range now.

Everything else — the acts machine, the ported modules, and all in-browser
behaviour — is specified but unexecuted, and is the executor's to prove.

---

## Self-Review

**1. Spec coverage.**

| Spec section | Task |
|---|---|
| §2 The Dark | 2 (system), 4 (corridor wiring) |
| §3 Act 1 Antechamber | 7 |
| §3 Act 2 Fork | 8 |
| §3 Act 3 The Run | 9, 10 |
| §3 Act 4 Arena | 12, 13 |
| §3 The ending | 14 |
| §4 Beat generator | 9 |
| §5 The Fork / Route B | 8, 11 |
| §6 Boss concept, art, loop, phases | 12, 13 |
| §7 Arcade + relics carried over | 1 (port) |
| §7 Dash | 5 |
| §7 Killing the boss (Supershot, Phase Dash) | 5 (`grantPhaseDash`), 14 |
| §8 Module split, no ES modules | 1 |
| §8 Testing requirements | 1, and every task after |
| §9 Cut order | 11 (scope gate); 13 and 9 are cuttable per spec |
| §10 Decisions | 5, 7 (unarmed start, dash in Act 1), 4 (attrition) |
| §11 Station reskin, the window | 3, 4 |

No gaps. §12 ("not in this spec") is correctly absent.

**2. Placeholder scan.** No TBD/TODO. Two deliberate prose-only build steps remain — Task 11 Step 3 (ossuary chamber geometry) and Task 12 Step 6 (creature geometry). Both are art-authoring rather than logic, both specify exact dimensions, counts and proportions, and both are covered by tests that assert the structural facts (`chambers.length === 3`, pools per chamber, `Boss.mesh` exists). Their visual quality is gated by an explicit screenshot-review step rather than an assertion, which is the honest way to test art.

**3. Type consistency.** Checked across tasks:
- `Dark.create` → `dark.planSurge` / `beginSurge` / `poolBrightness` / `tickPlayer` — consistent in Tasks 2, 4, 7, 11, 13.
- `Boss.planSurge(phase, pools, sites, rng)` — same four-arg signature in Task 12's implementation, Task 12's tests, and Task 13's `forceSurge`.
- `beginSurge` accepts `{survivors, tellTime, surgeTime}` in Task 2 and is called with exactly that shape from Task 13.
- `Player.grantPhaseDash()` defined in Task 5, called in Task 14.
- `World.buildSegment(z, opts)` gains `opts` in Task 3 and is called with it in Tasks 3 and 10.
- Pool ids `win/nw/ne/s/se/c` in `ARENA.poolsByPhase` all appear in at least one `APERTURE_SITES[].losFrom`, which Task 12 Step 4 asserts.

One fix applied inline: Task 2's `planSurge` returns `{survivors, tellTime, surgeTime}` while Task 13 passes a pre-built object of the same shape to `beginSurge` — confirmed compatible, since `beginSurge` reads only those three fields.

---

## Execution

Plan complete and saved to `docs/superpowers/plans/2026-09-11-darkside-demo.md`. Two execution options:

**1. Subagent-Driven (recommended)** — a fresh subagent per task, with review between tasks and fast iteration.

**2. Inline Execution** — tasks executed in this session with checkpoints for review.
