'use strict';
const { spawn } = require('child_process');
const path = require('path');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let nextPort = 9300;

// Every wait on Chrome is bounded.
//
// Before this, a CDP call that never received an answer left its promise
// pending forever, and a single stuck test froze the entire suite with no
// output. That happened: a full run sat for over 100 minutes on one test whose
// page had never navigated off about:blank — alive, responsive, and never
// asked to load the game. A websocket that drops (for example when the machine
// sleeps mid-run) or a page target Chrome replaces during startup produces
// exactly that silence. A timeout turns it into an ordinary, named failure
// that the runner reports and moves past.
const CDP_TIMEOUT_MS = 30000;

function withTimeout(promise, ms, what) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms}ms: ${what}`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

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

  try {
    return await connect(chrome, port, fileUrl, opts);
  } catch (e) {
    // A launch that fails partway must not leave Chrome running: the caller
    // never received a handle, so nothing else could ever close it.
    chrome.kill();
    throw e;
  }
}

async function connect(chrome, port, fileUrl, opts) {
  // Wait for a PAGE target specifically, not merely a non-empty target list.
  // Current headless Chrome registers browser_ui targets (the omnibox popup)
  // before the page itself exists, so "Chrome is listing targets" does not
  // mean "the page is ready to drive".
  let page = null;
  for (let i = 0; i < 75 && !page; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) });
      page = (await res.json()).find(t => t.type === 'page') || null;
    } catch (e) { /* Chrome not listening yet */ }
    if (!page) await sleep(200);
  }
  if (!page) throw new Error('Chrome exposed no page target on port ' + port);

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pending = new Map(); const errors = [];
  let dead = null;   // set once the socket has errored or closed

  // A closed socket will never answer, so reject everything still waiting on
  // it at once instead of leaving those promises pending forever.
  const failAll = reason => {
    if (!dead) dead = reason;
    for (const { reject } of pending.values()) reject(new Error(reason));
    pending.clear();
  };

  const opened = new Promise((resolve, reject) => {
    ws.onopen = resolve;
    // Registered once and left in place: after the socket has opened, the
    // reject() calls here are harmless no-ops and failAll does the real work.
    ws.onerror = () => { failAll('CDP websocket error on port ' + port); reject(new Error(dead)); };
    ws.onclose = () => { failAll('CDP websocket closed on port ' + port); reject(new Error(dead)); };
  });

  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      // A CDP protocol error has no `result`. Resolving with undefined made
      // callers fail later on "cannot read properties of undefined", far from
      // the real cause, so surface Chrome's own message instead.
      if (m.error) reject(new Error('CDP error: ' + m.error.message));
      else resolve(m.result);
      return;
    }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errors.push('EXCEPTION: ' + (d.exception && d.exception.description || d.text));
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errors.push('console.error: ' +
        m.params.args.map(a => a.value !== undefined ? a.value : a.description).join(' '));
    }
  };

  const send = (method, params) => {
    if (dead) return Promise.reject(new Error(dead));
    const i = ++id;
    const reply = new Promise((resolve, reject) => {
      pending.set(i, { resolve, reject });
      ws.send(JSON.stringify({ id: i, method, params: params || {} }));
    });
    return withTimeout(reply, CDP_TIMEOUT_MS, method).finally(() => pending.delete(i));
  };

  await withTimeout(opened, CDP_TIMEOUT_MS, 'websocket open on port ' + port);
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

  // The exact symptom of the hang this file was hardened against: a page that
  // is alive but never left about:blank. Checked explicitly so it can never
  // again pass silently into a test that then waits on game globals.
  const href = (await send('Runtime.evaluate', { expression: 'location.href', returnByValue: true })).result.value;
  if (href === 'about:blank') throw new Error('page never navigated to ' + fileUrl);

  return {
    // Not JavaScript's eval(). This sends a CDP Runtime.evaluate to the local,
    // headless, throwaway test Chrome launched above, which is running only
    // our own game page. The expressions come from the test files in this
    // repository — nothing here evaluates input from a user or the network.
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
