// 用 headless Chrome 真的翻完 26 張字卡、玩幾關遊戲,再關掉伺服器重新載入看離線。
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
    source: `window.__said = []; window.__tones = [];
      speechSynthesis.speak = (u) => { __said.push(u.text); __tones.push({ voice: u.voice?.name ?? '', pitch: u.pitch, rate: u.rate }); setTimeout(() => u.onend?.(), 30); };`,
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
        const nodes = [...document.querySelectorAll('button, #title, .stars, #level, #prizes')].filter((n) => n.offsetWidth && getComputedStyle(n).visibility !== 'hidden');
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

  const letters = 'abcdefghijklmnopqrstuvwxyz';
  const shows = (l) => until(`card.textContent === '${l.toUpperCase()}${l}'`, `字卡 ${l}`);
  const said = () => run('__said.at(-1)');

  await cdp('Page.navigate', { url });
  await until(`document.querySelectorAll('.buddy').length === 4`, '首頁');
  assert.equal(await run('__said.length'), 0, '還沒點之前不出聲');
  await fits('home');
  // 把雲停在按鈕正上方,按鈕仍然要點得到。
  assert.deepEqual(await run(`(() => {
    const blocked = [];
    for (const button of document.querySelectorAll('.menu button')) {
      const r = button.getBoundingClientRect();
      const cloud = document.querySelector('.cloud');
      cloud.style.cssText = \`animation: none; left: \${r.x}px; top: \${r.y}px; width: \${r.width}px; height: \${r.height}px\`;
      if (!button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) blocked.push(button.id);
      cloud.style.cssText = '';
    }
    return blocked;
  })()`), [], '雲擋住按鈕');
  for (let n = 1; n <= 4; n++) await tap(`.buddy:nth-child(${n})`);
  assert.deepEqual(await run('__said.splice(0)'), Array(4).fill('Hello!'));
  await tap('#learn');
  await shows('a');
  assert.deepEqual(await run('__said.splice(0)'), ['a'], '進字卡就念目前的字母');
  await fits('a');
  await tap('#card');
  assert.equal(await said(), 'a');

  for (const l of letters.slice(1)) {
    await tap('#next');
    await shows(l);
    assert.equal(await said(), l);
    const [need, room] = await run('[card.scrollWidth, card.clientWidth]');
    assert.ok(need <= room, `${l} 超出卡片`);
    if (l === 'w' || l === 'l' || l === 'g') await fits(l);
  }
  assert.equal(await run('__said.length'), 26, '每張只唸一次');
  await tap('#next');
  await shows('a');
  await tap('#prev');
  await shows('z');
  await tap('#prev');
  await shows('y');

  // 遊戲:選錯留在同一關、選對才過關;直到 2 選 1 和 3 選 1 都看過。
  await tap('#cards-home');
  await tap('#play');
  const sizes = new Set();
  const lit = `document.querySelectorAll('#stars .on').length`;
  assert.equal(await run('level.textContent'), '1 / 10');
  let passed = 0;
  while (sizes.size < 2 || passed < 6) {
    assert.ok(passed < 25, '一直沒出現兩種題型');
    await until(`!document.querySelector('.right') && document.querySelectorAll('.option').length > 0`, '下一關');
    const [target, options] = await run(`[game.dataset.target, [...document.querySelectorAll('.option')].map((o) => o.dataset.letter)]`);
    assert.equal(await said(), target, '念出題目');
    if (!sizes.has(options.length)) {
      sizes.add(options.length);
      await fits(`game-${options.length}`);
      for (const [w, h] of [[1080, 810], [810, 1080]]) {
        await resize(w, h);
        const over = await run(`[...document.querySelectorAll('.option')].some((o) => { const t = o.textContent; o.textContent = 'Ww'; const bad = o.scrollWidth > o.clientWidth; o.textContent = t; return bad; })`);
        assert.ok(!over, `最寬的 Ww 超出選項 ${options.length} ${w}×${h}`);
      }
      await resize(1080, 810);
      await sleep(150);
      const wrong = options.find((l) => l !== target);
      const before = await run('__said.length');
      await tap(`.option[data-letter="${wrong}"]`);
      assert.ok(await run(`document.querySelector('.option[data-letter="${wrong}"]').disabled`), '選錯的卡不能再選');
      await sleep(1500);
      assert.equal(await run('game.dataset.target'), target, '選錯不能過關');
      assert.deepEqual(await run(`__said.slice(${before})`), [target], '選錯後再念一次題目');
      assert.equal(await run(lit), passed % 5, '選錯不加星也不扣星');
      await shot(`game-wrong-${options.length}`);
    }
    await tap(`.option[data-letter="${target}"]`);
    passed++;
    assert.equal(await said(), 'Yes!');
    assert.equal(await run(lit), passed % 5 || (passed ? 5 : 0));
    if (passed === 1) await shot('game-right');
    if (passed % 5 === 0) {
      await until(`!document.getElementById('clear').hidden`, '過關畫面');
      assert.equal(await said(), 'Great job!');
      const nth = passed / 5;
      assert.equal(await run(`document.querySelectorAll('#prizes .got').length`), nth, '收集到的獎品數');
      if (nth === 1) {
        await fits('game-clear');
        await tap('#prize');
        assert.equal(await said(), 'pickaxe', '點獎品念名稱');
      }
      await tap('#go');
      assert.equal(await run('level.textContent'), `${passed / 5 + 1} / 10`);
      assert.equal(await run(lit), 0, '新的一關從 0 顆星開始');
    }
  }
  // 答對後馬上離開,不能在首頁冒出下一題的聲音。
  await tap('#back');
  assert.ok(await run('home.offsetWidth > 0'), '回到首頁');
  await sleep(1500);
  assert.equal(await said(), 'Yes!');

  // 再進遊戲從上次那一關開始;壞掉的存檔從第 1 關開始。
  const reached = Math.floor(passed / 5) + 1;
  await tap('#play');
  assert.equal(await run('level.textContent'), `${reached} / 10`, '記住玩到第幾關');
  await tap('#back');
  for (const bad of ['99', 'x', '2.5', '-1']) {
    await run(`localStorage.setItem('abc-level', '${bad}')`);
    await tap('#play');
    assert.equal(await run('level.textContent'), '1 / 10', `存檔是 ${bad}`);
    await tap('#back');
  }

  // 第 10 關過了就是全破:收服怪獸 → 住進首頁 → 下次從第 1 關開始。
  await run(`localStorage.setItem('abc-level', '10')`);
  await tap('#play');
  for (let i = 0; i < 5; i++) {
    await until(`!document.querySelector('.right')`, '下一題');
    await tap(`.option[data-letter="${await run('game.dataset.target')}"]`);
  }
  await until(`!document.getElementById('clear').hidden`, '全破畫面');
  assert.equal(await said(), 'You did it!');
  assert.equal(await run('prize.dataset.prize'), 'pebble', '最後一關收服怪獸');
  await tap('#prize');
  assert.equal(await said(), 'Hello!');
  assert.equal(await run(`document.querySelectorAll('#prizes .got').length`), 10);
  await fits('game-finish');
  await tap('#go');
  assert.ok(await run('home.offsetWidth > 0'), '全破後回到首頁');
  const buddies = `document.querySelectorAll('.buddy').length`;
  assert.equal(await run(buddies), 5, '收服的怪獸住進首頁');
  await tap('#play');
  assert.equal(await run('level.textContent'), '1 / 10', '全破後從第 1 關開始');
  await tap('#back');
  await run(`localStorage.setItem('abc-wins', '7')`);
  await tap('#play');
  await tap('#back');
  assert.equal(await run(buddies), 8, '最多八隻');
  await fits('home-all');
  await run('__tones.length = 0');
  for (let n = 1; n <= 8; n++) await tap(`.buddy:nth-child(${n})`);
  const tones = await run('__tones');
  assert.equal(new Set(tones.map((t) => JSON.stringify(t))).size, 8, '每隻怪獸的聲音都不同');
  // 首頁順序:草 水 火 電 石 雲 鹿 企鵝;火、電、石、鹿是男生。
  tones.forEach(({ voice, pitch }, i) => {
    const isBoy = /^(Daniel|Rishi)/.test(voice) || pitch <= 0.8;
    assert.equal(isBoy, [2, 3, 4, 6].includes(i), `第 ${i + 1} 隻的男女聲:${voice} ${pitch}`);
  });
  console.log('怪獸的聲音', tones.map((t) => `${t.voice || '預設'} ${t.pitch.toFixed(2)}`).join(', '));

  // 接字母:會往下掉、點錯不過關、落地後重來並再念一次、五顆星過關。
  await run(`localStorage.removeItem('abc-level-fall')`);
  await tap('#fall');
  // 把每個字母快轉到掉落過程的某個位置(0 = 天空,1 = 地面)。
  const dropTo = (part) => run(`document.querySelectorAll('.lane').forEach((l) => {
    const a = l.getAnimations()[0]; const t = a.effect.getTiming(); a.currentTime = t.delay + t.duration * ${part};
  })`);
  for (let n = 1; n <= 5; n++) {
    await until(`!document.querySelector('.right') && document.querySelectorAll('.lane').length > 1`, '字母掉下來');
    const target = await run('game.dataset.target');
    assert.equal(await said(), target);
    await dropTo(0.4);
    if (n === 1) {
      const top = () => run(`document.querySelector('.option').getBoundingClientRect().top`);
      const before = await top();
      await sleep(400);
      assert.ok((await top()) > before + 10, '字母要往下掉');
      for (const [w, h] of [[810, 1080], [1080, 810]]) {
        await resize(w, h);
        assert.ok(await run(`[...document.querySelectorAll('.lane')].every((l) => l.firstChild.offsetWidth < l.offsetWidth)`), '跑道放得下');
        await shot(`fall-${w}x${h}`);
      }
      await run('__said.length = 0');
      await dropTo(0.995);
      await until(`__said.length === 1 && __said[0] === '${target}'`, '落地後重來,再念一次');
      await dropTo(0.4);
      await tap(`.option:not([data-letter="${target}"])`);
      assert.equal(await said(), target);
      assert.equal(await run('game.dataset.target'), target, '點錯不能過關');
      assert.equal(await run(lit), 0);
    }
    await tap(`.option[data-letter="${target}"]`);
    assert.equal(await said(), 'Yes!');
    assert.equal(await run(lit), n, '一次只加一顆星');
  }
  await until(`!document.getElementById('clear').hidden`, '接字母過關');
  await fits('fall-clear');
  await tap('#go');
  assert.equal(await run('level.textContent'), '2 / 10');
  await tap('#back');
  await tap('#play');
  assert.equal(await run('level.textContent'), '1 / 10', '兩個遊戲的關卡分開記');
  await tap('#back');

  // 關掉伺服器再重新載入 = 離線;同時確認會從上次的字母繼續。
  await run('navigator.serviceWorker.ready.then(() => true)');
  await until('!!navigator.serviceWorker.controller', 'service worker 接手');
  server.close();
  server.closeAllConnections();
  await cdp('Page.reload');
  await until('__said.length === 0', '重新載入');
  await until(`${buddies} === 8`, '離線重開後怪獸還在');
  await tap('#learn');
  await shows('y');
  await tap('#card');
  assert.equal(await said(), 'y');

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
