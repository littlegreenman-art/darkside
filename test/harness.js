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
