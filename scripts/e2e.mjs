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
const SCENARIOS = { games, write };
const scenario = process.argv.slice(2).find((a) => Object.hasOwn(SCENARIOS, a));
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
        const nodes = [...document.querySelectorAll('button, #title, .stars, #level, #prizes, #paper')].filter((n) => n.offsetWidth && getComputedStyle(n).visibility !== 'hidden');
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
  await until(`document.querySelectorAll('.buddy').length === 4`, '首頁');
  const said = () => run('__said.at(-1)');
  await SCENARIOS[scenario]({ run, until, tap, resize, shot, fits, said, cdp });
  assert.deepEqual(problems, [], '頁面有 JS 錯誤');
  ws.close();
}

// ── 情境一:首頁、字卡、選字母、接字母、離線 ──
async function games({ run, until, tap, resize, shot, fits, said, cdp }) {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  const shows = (l) => until(`card.textContent === '${l.toUpperCase()}${l}'`, `字卡 ${l}`);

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
  await run(`localStorage.setItem('abc-seen', '${letters}')`); // 字卡收服怪獸在另一個情境測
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
  assert.equal(await run('prize.dataset.prize'), 'puff', '選字母的怪獸');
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
  await run(`localStorage.setItem('abc-monsters', 'pebble,puff,twig,chilly')`);
  await tap('#play');
  await tap('#back');
  assert.equal(await run(buddies), 8, '四隻都收服');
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

}

// ── 情境二:字卡收服怪獸、寫字母、舊存檔 ──
async function write({ run, until, tap, shot, fits, said, cdp }) {
  const buddies = `document.querySelectorAll('.buddy').length`;
  const badges = `[...document.querySelectorAll('.menu button')].filter((b) => b.querySelector('.badge.got')).map((b) => b.id).join()`;
  const lit = `document.querySelectorAll('#stars .on').length`;
  const cleared = `!document.getElementById('clear').hidden`;

  // 26 張都聽過 → 收服石頭怪,只慶祝一次。
  assert.equal(await run(badges), '', '一開始都還沒收服');
  await tap('#learn');
  for (let i = 0; i < 25; i++) {
    await tap('#next');
    if (i === 11) {
      assert.equal(await run(`parseFloat(getComputedStyle(card, '::after').width) / card.offsetWidth`).then((n) => n.toFixed(2)), '0.50', '聽過 13 張,進度一半');
      await shot('cards-half');
    }
  }
  await until(cleared, '看完字卡');
  assert.equal(await said(), 'You did it!');
  assert.equal(await run('prize.dataset.prize'), 'pebble');
  await fits('cards-finish');
  await tap('#go');
  assert.equal(await run(buddies), 5);
  assert.equal(await run(badges), 'learn');
  await tap('#learn');
  await tap('#next');
  await sleep(1500);
  assert.ok(await run('cards.offsetWidth > 0'), '第二次看完不再慶祝');
  await tap('#cards-home');

  // 真的用觸控描:points 是 board 座標。
  const touch = (type, touchPoints) => cdp('Input.dispatchTouchEvent', { type, touchPoints });
  const drag = async (points) => {
    const screen = await run(`${JSON.stringify(points)}.map(([x, y]) => {
      const p = new DOMPoint(x, y).matrixTransform(board.getScreenCTM()); return { x: p.x, y: p.y };
    })`);
    await touch('touchStart', [screen[0]]);
    for (const p of screen.slice(1)) await touch('touchMove', [p]);
    await touch('touchEnd', []);
  };
  const onScreen = ([x, y]) => run(`(() => { const p = new DOMPoint(${x}, ${y}).matrixTransform(board.getScreenCTM()); return { x: p.x, y: p.y }; })()`);
  const strokePoints = () => run(`(() => {
    const g = board.querySelector('.guide'); const n = g.getTotalLength(); const k = Math.max(1, Math.round(n / 9));
    return Array.from({ length: k + 1 }, (_, i) => { const p = g.getPointAtLength(n * i / k); return [p.x + (i % 2 ? 3 : -3), p.y]; });
  })()`);
  const shown = (selector) => run(`(() => { const n = document.querySelector('${selector}'); const s = getComputedStyle(n);
    return n.getClientRects().length > 0 && s.visibility !== 'hidden'; })()`);
  const writeLetter = async (dx = 0, dy = 0) => {
    const strokes = await run(`board.querySelectorAll('.ink').length`);
    for (let i = 0; i < strokes; i++) {
      assert.equal(await run('Number(board.dataset.stroke)'), i, '一筆一筆照順序');
      await drag((await strokePoints()).map(([x, y]) => [x + dx, y + dy]));
    }
  };
  const nextLetter = (char) => until(`game.dataset.target === '${char}' && !board.classList.contains('written') && !paper.hidden`, `寫 ${char}`);

  await tap('#write');
  await nextLetter('A');
  assert.equal(await said(), 'a', '念小寫,不會唸成 capital A');
  await fits('write');
  await drag([[-20, 110], [0, 120], [110, 110], [110, 20]]);
  assert.equal(await run(`board.querySelectorAll('.ink[visibility="visible"]').length`), 0, '在旁邊亂畫不算');
  await drag((await strokePoints()).reverse());
  assert.equal(await run('Number(board.dataset.stroke)'), 0, '反方向不算');
  // 寫一半手離開,進度要留著,可以接著寫。
  const first = await strokePoints();
  await drag(first.slice(0, 5));
  assert.equal(await run('Number(board.dataset.stroke)'), 0);
  await shot('write-half');
  await drag(first.slice(4));
  assert.equal(await run('Number(board.dataset.stroke)'), 1, '接著寫完第一筆');
  await drag(await strokePoints());
  await drag(await strokePoints());
  assert.equal(await said(), 'Yes!');
  assert.equal(await run(lit), 1);
  await shot('write-done');
  for (const char of 'aBbC') {
    await nextLetter(char);
    await writeLetter();
  }
  await until(cleared, '寫字母第 1 關');
  assert.equal(await run('prize.dataset.prize'), 'pickaxe');
  await tap('#go');
  await nextLetter('c');
  assert.equal(await run('level.textContent'), '2 / 10');
  await tap('#back');

  // 每兩關少一點幫助。
  const stageAt = async (level, char) => {
    await run(`localStorage.setItem('abc-level-write', '${level}')`);
    await tap('#write');
    await nextLetter(char);
    await shot(`write-level-${level}`);
    const see = {};
    for (const [name, selector] of Object.entries({ ghost: '.ghost', dots: '.dots', start: '.start', sample: '#sample' })) see[name] = await shown(selector);
    return see;
  };
  assert.deepEqual(await stageAt(1, 'A'), { ghost: true, dots: false, start: true, sample: false });
  await tap('#back');
  assert.deepEqual(await stageAt(3, 'F'), { ghost: false, dots: true, start: true, sample: false });
  await writeLetter();
  assert.equal(await run(lit), 1, '描虛線');
  await tap('#back');
  assert.deepEqual(await stageAt(5, 'K'), { ghost: false, dots: false, start: true, sample: true });
  await writeLetter();
  assert.equal(await run(lit), 1, '只有起點');
  await tap('#back');
  assert.deepEqual(await stageAt(7, 'p'), { ghost: false, dots: false, start: false, sample: true });
  // 寫完一筆才放手,不能算成下一筆寫錯:真的寫錯一次還不會有提示。
  await drag(await strokePoints());
  assert.equal(await run('Number(board.dataset.stroke)'), 1);
  await drag([[100, 60], [104, 62]]);
  assert.equal(await shown('.guide'), false, '只寫錯一次,還不給提示');
  await tap('#back');
  // 手掌先碰到紙,Apple Pencil 接手:字要移到筆尖,手掌畫的不算。
  await stageAt(7, 'p');
  await touch('touchStart', [await onScreen([80, 60])]);
  assert.equal(await run(`board.querySelectorAll('.ink[visibility="visible"]').length`), 1, '手掌真的有畫到');
  const pen = async (type, point, buttons) => cdp('Input.dispatchMouseEvent', { type, ...(await onScreen(point)), button: 'left', buttons, clickCount: 1, pointerType: 'pen' });
  const penStroke = await strokePoints();
  await pen('mousePressed', penStroke[0], 1);
  for (const p of penStroke.slice(1)) await pen('mouseMoved', p, 1);
  await pen('mouseReleased', penStroke.at(-1), 0);
  await touch('touchEnd', []);
  assert.equal(await run('Number(board.dataset.stroke)'), 1, '手掌先碰到,筆還是寫得到');
  await tap('#back');
  await stageAt(7, 'p');
  // 沒有起點:寫在旁邊一點也算;整個字會跟著下筆的位置。
  await writeLetter(-22, 6);
  assert.equal(await run(lit), 1, '寫在別的位置也算');
  await nextLetter('Q');
  // 亂寫兩次就出現提示,照著提示寫得完。
  for (let i = 0; i < 2; i++) {
    assert.equal(await shown('.guide'), false);
    await drag([[50, 60], [60, 62], [70, 60]]);
  }
  assert.ok((await shown('.guide')) && (await shown('.start')), '寫錯兩次給提示');
  await shot('write-assist');
  assert.equal(await run(`board.querySelector('.glyph').hasAttribute('transform')`), false, '提示要對齊格線');
  await writeLetter();
  assert.equal(await run(lit), 2, '有提示就寫得完');
  await tap('#back');

  // u 的彎寫到底,右邊那一豎不能跟著自動完成。
  await stageAt(9, 'u');
  await drag(await strokePoints());
  assert.equal(await run('Number(board.dataset.stroke)'), 1, 'u 還有第二筆');
  assert.equal(await run(lit), 0, 'u 還沒寫完');
  await drag(await strokePoints());
  assert.equal(await run(lit), 1);
  await tap('#back');

  // 第 10 關:範例只出現 3 秒,按喇叭再看一次;寫完 X x Y y Z z 收服企鵝怪。
  assert.deepEqual(await stageAt(10, 'X'), { ghost: false, dots: false, start: false, sample: true });
  await fits('write-six');
  await sleep(2800);
  assert.equal(await shown('#sample'), false, '範例會消失');
  await shot('write-blank');
  await tap('#again');
  assert.equal(await shown('#sample'), true, '按喇叭再看一次');
  await until(`board.classList.contains('assist')`, '停太久自動給提示');
  assert.equal(await run('stars.children.length'), 6);
  // 有尾巴的字母不能被紙邊切掉(紙的底邊有 2vmin 的陰影)。
  assert.ok(await run(`(() => {
    const y = new DOMPoint(0, 121 + 7.5).matrixTransform(board.getScreenCTM()).y;
    return y <= paper.getBoundingClientRect().bottom - innerHeight * 0.02;
  })()`), '尾巴放得下');
  for (const char of 'XxYyZz') {
    await nextLetter(char);
    if (char === 'y') await shot('write-y');
    await writeLetter(10, -4);
  }
  await until(cleared, '寫字母全破');
  assert.equal(await run('prize.dataset.prize'), 'chilly');
  await tap('#go');
  assert.equal(await run(buddies), 6);
  assert.equal(await run(badges), 'learn,write');
  await shot('home-two');
  await tap('#play');
  assert.equal(await run('stars.children.length'), 5, '別的遊戲還是五顆星');
  await tap('#back');

  // 52 個字母,沿著線走都要寫得完、倒著走都寫不完(點除外)。
  const wrong = await run(`(async () => {
    const { GLYPHS, createTracer, pointsAlong } = await import('/js/write.js');
    const wrong = [];
    for (const [char, strokes] of Object.entries(GLYPHS)) strokes.forEach((d, i) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      const points = pointsAlong(path);
      const forward = createTracer(points);
      points.forEach(([x, y], n) => forward.move([x + 6 * Math.sin(n / 5), y + 6 * Math.cos(n / 7)]));
      forward.move(points.at(-1));
      if (!forward.done) wrong.push(char + (i + 1) + ' 寫不完');
      const jump = createTracer(points);
      jump.move(points[0]); jump.lift(); jump.move(points.at(-1));
      if (points.length > 45 && jump.done) wrong.push(char + (i + 1) + ' 可以抄近路');
      if (points.length > 2) for (const tolerance of [13, 17]) for (const step of [1, 2, 4, 8]) {
        const back = createTracer(points, tolerance);
        for (let n = points.length - 1; n >= 0; n -= step) back.move(points[n]);
        if (back.done) wrong.push(char + (i + 1) + ' 可以倒著寫');
      }
    });
    return [Object.keys(GLYPHS).length, wrong];
  })()`);
  assert.deepEqual(wrong, [52, []]);

  // 舊版存檔只有全破次數:已收服的怪獸要留著。
  await run(`localStorage.removeItem('abc-monsters'); localStorage.setItem('abc-wins', '2')`);
  await cdp('Page.reload');
  await until(`${buddies} === 6 && ${badges.replace('.join()', ".join() === 'learn,play'")}`, '舊存檔的怪獸');
}

/** 沒指定情境:每個情境各開一個程序、同時跑。 */
async function runAll() {
  const codes = await Promise.all(Object.keys(SCENARIOS).map((name) => new Promise((resolve) => {
    spawn(process.execPath, [fileURLToPath(import.meta.url), name, ...process.argv.slice(2)], { stdio: 'inherit' }).on('exit', resolve);
  })));
  process.exit(codes.every((code) => code === 0) ? 0 : 1);
}

if (!scenario) {
  clearTimeout(watchdog);
  await runAll();
}
let failed = false;
try {
  await main();
  console.log(`e2e ${scenario} 通過`);
} catch (error) {
  failed = true;
  console.error(error);
}
clearTimeout(watchdog);
await cleanup();
process.exit(failed ? 1 : 0);
