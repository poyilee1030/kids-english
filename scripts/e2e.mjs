// 用 headless Chrome 真的玩一輪:教 → 考(故意答錯一題)→ 孵蛋 → 重新載入看存檔 → 關掉伺服器看離線。
// 零相依:直接講 DevTools Protocol。截圖放在 --shots <資料夾>(選用)。
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const APP = fileURLToPath(new URL('../app', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const shotsAt = process.argv.indexOf('--shots');
const shotDir = shotsAt > 0 ? process.argv[shotsAt + 1] : null;

const server = createServer(async (req, res) => {
  const path = normalize(new URL(req.url, 'http://x').pathname);
  try {
    const body = await readFile(join(APP, path.endsWith('/') ? `${path}index.html` : path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/html' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});

let chrome;
let profile;
async function cleanup() {
  server.close();
  server.closeAllConnections();
  if (chrome && chrome.exitCode === null) {
    const gone = new Promise((r) => chrome.once('exit', r));
    chrome.kill('SIGKILL');
    await gone;
  }
  if (profile) await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
const watchdog = setTimeout(async () => {
  console.error('e2e 逾時(90 秒)');
  await cleanup();
  process.exit(1);
}, 90_000);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  if (shotDir) await mkdir(shotDir, { recursive: true });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://localhost:${server.address().port}/`;
  profile = await mkdtemp(join(tmpdir(), 'kids-english-e2e-'));
  chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const endpoint = await new Promise((resolve, reject) => {
    let log = '';
    chrome.stderr.on('data', (d) => {
      log += d;
      const m = log.match(/ws:\/\/\S+/);
      if (m) resolve(m[0]);
    });
    chrome.once('error', reject);
    chrome.once('exit', () => reject(new Error(`Chrome 沒起來:${log}`)));
  });

  const ws = new WebSocket(endpoint);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let seq = 0;
  const pending = new Map();
  const problems = [];
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      problems.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
    }
  };
  let sessionId;
  const cdp = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const { targetInfos } = await cdp('Target.getTargets');
  const page = targetInfos.find((t) => t.type === 'page');
  ({ sessionId } = await cdp('Target.attachToTarget', { targetId: page.targetId, flatten: true }));
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  const resize = (width, height) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
  await resize(1080, 810); // iPad 9 橫放
  // 假的語音引擎:記下說了什麼、立刻說完。真正的發音要在 iPad 上用耳朵驗。
  await cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.__said = [];
      speechSynthesis.speak = (u) => { __said.push(u.text); setTimeout(() => u.onend?.(), 30); };`,
  });

  const run = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (expression, what) => {
    for (let i = 0; i < 100; i++) {
      if (await run(expression).catch(() => false)) return;
      await sleep(100);
    }
    throw new Error(`等不到:${what}`);
  };
  // 用真的觸控座標點,按鈕被別的東西蓋住就會抓到。
  const tap = async (selector) => {
    await until(`!!document.querySelector(${JSON.stringify(selector)})`, selector);
    const p = await run(`(() => {
      const n = document.querySelector(${JSON.stringify(selector)});
      const r = n.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      return { x, y, hit: n.contains(document.elementFromPoint(x, y)) };
    })()`);
    assert.ok(p.hit, `${selector} 被蓋住或在畫面外`);
    await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
    await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const screen = (name) => until(`stage.dataset.screen === '${name}'`, `畫面 ${name}`);
  const shot = async (name) => {
    if (!shotDir) return;
    await sleep(350);
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(shotDir, `${name}.png`), Buffer.from(data, 'base64'));
  };
  // 卡片、按鈕都要整個在畫面內,也不能互相重疊。
  const fits = async (name) => {
    for (const [w, h] of [[1080, 810], [810, 1080]]) {
      await resize(w, h);
      await sleep(150);
      const bad = await run(`(() => {
        const nodes = [...document.querySelectorAll('button, .progress, .shelf, .hero')].filter((n) => getComputedStyle(n).visibility !== 'hidden');
        const box = (n) => { let x = 0, y = 0; for (let m = n; m; m = m.offsetParent) { x += m.offsetLeft; y += m.offsetTop; } return { l: x, t: y, r: x + n.offsetWidth, b: y + n.offsetHeight }; };
        const floor = document.querySelector('.ground').offsetTop + 1;
        const out = [];
        nodes.forEach((n, i) => {
          const a = box(n);
          if (a.l < -1 || a.t < -1 || a.r > innerWidth + 1 || a.b > floor) out.push('超出畫面 ' + n.className + JSON.stringify(a));
          nodes.slice(i + 1).forEach((m) => {
            if (n.contains(m) || m.contains(n)) return;
            const b = box(m);
            if (a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1) out.push('重疊 ' + n.className + ' / ' + m.className);
          });
        });
        return out;
      })()`);
      assert.deepEqual(bad, [], `${name} ${w}×${h}`);
      await shot(`${name}-${w}x${h}`);
    }
    await resize(1080, 810);
    await sleep(150);
  };

  await cdp('Page.navigate', { url });
  await screen('home');
  await fits('home-first');
  await tap('.play');

  for (let i = 0; i < 3; i++) {
    await screen('teach');
    const id = await run(`document.querySelector('.card').getAttribute('aria-label')`);
    assert.equal(await run('__said.at(-1)'), id, '教新字時只說單字');
    if (i === 0) assert.equal(await run('__said.length'), 1, '只說一次');
    assert.ok(await run(`document.querySelector('.next').classList.contains('hidden')`), '還沒點圖,箭頭不該出現');
    await tap('.card');
    if (i === 0) await fits('teach');
    await tap('.next');
    await until(`document.querySelector('.card')?.getAttribute('aria-label') !== '${id}'`, '下一張');
  }

  const targets = [];
  for (let i = 0; i < 6; i++) {
    // 答對的慶祝畫面(.right)換掉之後,才算到了下一題。
    await until(`stage.dataset.screen === 'quiz' && !document.querySelector('.card.right') && document.querySelectorAll('.progress .done').length === ${i}`, `第 ${i + 1} 題`);
    const target = await run('stage.dataset.target');
    targets.push(target);
    assert.ok((await run('__said')).includes(`Where is the ${target}?`), '題目要唸出來');
    if (i === 0) {
      await fits('quiz');
      await tap(`.choices .card:not([data-word="${target}"])`);
      await until(`__said.some((t) => t.startsWith('That is '))`, '答錯時說出點到的字');
      await until(`__said.at(-1) === 'Where is the ${target}?'`, '答錯後再問一次');
    }
    await tap(`.card[data-word="${target}"]`);
    if (i === 1) await shot('quiz-right');
  }

  await screen('hatch');
  await tap('.egg');
  await tap('.egg');
  await fits('hatch-cracked');
  await tap('.egg');
  await until(`__said.at(-1) === 'Hello! I am Mossy!'`, '夥伴打招呼');
  await until(`!!document.querySelector('.next')`, '完成按鈕');
  await fits('hatch-buddy');
  await tap('.next');
  await screen('home');

  const saved = JSON.parse(await run(`localStorage.getItem('block-buddies')`));
  assert.equal(saved.rounds, 1);
  assert.deepEqual(saved.creatures, { mossy: 1 });
  assert.deepEqual(Object.values(saved.words).map((w) => w.asked), [2, 2, 2]);
  assert.equal(saved.words[targets[0]].box, 1, '第一題答錯過,box 應該比別人少');

  // 關掉伺服器再重新載入 = 離線
  await run('navigator.serviceWorker.ready.then(() => true)');
  await until('!!navigator.serviceWorker.controller', 'service worker 接手');
  server.close();
  server.closeAllConnections();
  await cdp('Page.reload');
  await sleep(500);
  await screen('home');
  assert.equal(await run(`document.querySelectorAll('.slot:not(.empty)').length`), 1, '離線重開後夥伴還在');
  await fits('home-after');

  // 進度很後面的樣子:全部學會、夥伴重複,4 選 1。
  await run(`(() => {
    const s = JSON.parse(localStorage.getItem('block-buddies'));
    for (const id of ['pig','cow','sheep','cat','dog','egg','chicken','tree','apple','sun']) s.words[id] = { box: 3, asked: 5, last: 1 };
    for (const id of ['mossy','bloop','pebble','ember','puff','twig','zizzy','chilly']) s.creatures[id] = 12;
    localStorage.setItem('block-buddies', JSON.stringify(s));
  })()`);
  await cdp('Page.reload');
  await sleep(500);
  await screen('home');
  await fits('home-full');
  await tap('.corner.right');
  await screen('book');
  await fits('book');
  await tap('.corner');
  await screen('home');
  await tap('.play');
  await screen('quiz');
  assert.equal(await run(`document.querySelectorAll('.choices .card').length`), 4);
  await fits('quiz-four');

  assert.deepEqual(problems, [], '頁面有 JS 錯誤');
  ws.close();
}

let failed = false;
try {
  await main();
  console.log('e2e 通過');
} catch (error) {
  failed = true;
  console.error(error);
}
clearTimeout(watchdog);
await cleanup();
process.exit(failed ? 1 : 0);
