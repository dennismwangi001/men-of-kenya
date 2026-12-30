'use strict';

/**
 * Capture real screenshots of the Men of Kenya app for the promo video.
 * Drives headless Chrome over the DevTools Protocol using Node's built-in
 * WebSocket (Node 22+). No npm dependencies.
 *
 *   node capture.js <chromePath> <baseUrl> <token> <outDir>
 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const CHROME = process.argv[2];
const BASE = process.argv[3] || 'http://localhost:4000';
const TOKEN = process.argv[4] || '';
const OUT = process.argv[5] || path.join(__dirname, 'shots');
const PORT = 9333;

const VIEW = { width: 432, height: 768, deviceScaleFactor: 2.5, mobile: true };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForDevTools() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return await res.json();
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error('Chrome DevTools endpoint never came up.');
}

// Minimal CDP client over one WebSocket connection.
function connect(url) {
  const ws = new WebSocket(url);
  let nextId = 1;
  const pending = new Map();
  const listeners = [];

  const ready = new Promise((resolve, reject) => {
    ws.addEventListener('open', () => resolve());
    ws.addEventListener('error', (e) => reject(new Error('WS error: ' + (e.message || 'unknown'))));
  });

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else {
      listeners.forEach((fn) => fn(msg));
    }
  });

  function send(method, params = {}, sessionId) {
    const id = nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify(payload));
    });
  }

  return { ready, send, onEvent: (fn) => listeners.push(fn), close: () => ws.close() };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mok-chrome-'));
  const chrome = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    'about:blank'
  ], { stdio: 'ignore' });

  const version = await waitForDevTools();
  const client = connect(version.webSocketDebuggerUrl);
  await client.ready;

  // Create a page target and attach a flat session to it.
  const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true });
  const S = sessionId;

  await client.send('Page.enable', {}, S);
  await client.send('Runtime.enable', {}, S);
  await client.send('Emulation.setDeviceMetricsOverride', VIEW, S);

  const evaluate = (expression) =>
    client.send('Runtime.evaluate', { expression, awaitPromise: true }, S);

  async function goto(url) {
    await client.send('Page.navigate', { url }, S);
    await sleep(2600); // let the SPA boot and fetch its data
  }

  async function setAuth(token) {
    await goto(`${BASE}/`);
    await evaluate(token
      ? `localStorage.setItem('mok_token', ${JSON.stringify(token)})`
      : `localStorage.removeItem('mok_token')`);
    await sleep(300);
  }

  async function shot(url, file) {
    await goto(url);
    const { data } = await client.send('Page.captureScreenshot', { format: 'png', fromSurface: true }, S);
    fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
    console.log('captured', file, '<-', url);
  }

  // 1) Logged-out screens
  await setAuth(null);
  await shot(`${BASE}/`, 'landing.png');
  await shot(`${BASE}/register`, 'register.png');

  // 2) Logged-in screens
  await setAuth(TOKEN);
  await shot(`${BASE}/feed`, 'feed.png');
  await shot(`${BASE}/circles`, 'circles.png');
  await shot(`${BASE}/events`, 'events.png');
  await shot(`${BASE}/opportunities`, 'opportunities.png');
  await shot(`${BASE}/brothers`, 'brothers.png');
  await shot(`${BASE}/support`, 'support.png');

  client.close();
  chrome.kill();
  console.log('done');
  process.exit(0);
}

main().catch((err) => {
  console.error('capture failed:', err.message);
  process.exit(1);
});
