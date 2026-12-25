import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { relative } from 'node:path';
import { BUDDIES, MONSTERS, PRIZES, fullRows } from '../app/js/art.js';
import { LETTERS, glyphAt, makeQuestion, starsIn } from '../app/js/game.js';
import { GLYPHS, createTracer } from '../app/js/write.js';

const app = fileURLToPath(new URL('../app/', import.meta.url));

test('離線清單和 app/ 裡的檔案一致', () => {
  const sw = readFileSync(`${app}sw.js`, 'utf8');
  const listed = [...sw.match(/const FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const files = readdirSync(app, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && !f.name.startsWith('.') && f.name !== 'sw.js')
    .map((f) => relative(app, `${f.parentPath}/${f.name}`));
  assert.deepEqual(listed.sort(), ['./', ...files].sort());
});

test('每題 2 或 3 個不同字母、含答案、不連續同答案、聽起來像的不同題', () => {
  let seed = 11;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const targets = new Set();
  const sizes = { 2: 0, 3: 0 };
  const places = { 0: 0, 1: 0, 2: 0 };
  let previous;
  for (let i = 0; i < 5000; i++) {
    const { target, options } = makeQuestion(previous, rng);
    sizes[options.length]++;
    if (options.length === 3) places[options.indexOf(target)]++;
    assert.ok(options.includes(target));
    assert.equal(new Set(options).size, options.length);
    assert.notEqual(target, previous);
    for (const alike of ['bdpt', 'mn', 'ajk', 'cz']) {
      assert.ok(options.filter((l) => alike.includes(l)).length <= 1, options.join());
    }
    targets.add(target);
    previous = target;
  }
  assert.equal(targets.size, LETTERS.length);
  assert.ok(sizes[2] > 2000 && sizes[3] > 2000);
  for (const n of Object.values(places)) assert.ok(n > sizes[3] / 4, '答案的位置要平均');
});

test('九樣獎品加怪獸;每張圖都是 16×16、顏色都有定義', () => {
  assert.equal(Object.keys(PRIZES).length, 9);
  for (const [id, { colors, rows }] of Object.entries({ ...BUDDIES, ...MONSTERS, ...PRIZES })) {
    assert.equal(rows.length, 16, id);
    for (const row of fullRows(rows)) {
      assert.equal(row.length, 16, `${id}: ${row}`);
      for (const c of row) assert.ok(c === '.' || colors[c], `${id}: 沒有顏色 ${c}`);
    }
  }
});

test('寫字母 10 關剛好寫完大小寫各 26 個,而且都有筆畫', () => {
  const written = [];
  for (let level = 1; level <= 10; level++) {
    for (let n = 0; n < starsIn('write', level); n++) written.push(glyphAt(level, n));
  }
  assert.equal(written.join(''), [...LETTERS].map((l) => l.toUpperCase() + l).join(''));
  for (const char of written) assert.ok(GLYPHS[char]?.length, char);
});

test('描寫:順著描會完成,手離開可以接著寫,抄近路或在遠處畫都不算', () => {
  const line = Array.from({ length: 81 }, (_, y) => [50, y]);
  const go = (tracer, from, to) => { for (let y = from; y <= to; y += 8) tracer.move([55, y]); };
  const tracer = createTracer(line);
  tracer.move([90, 0]);
  tracer.move([90, 80]);
  assert.equal(tracer.at, 0);
  tracer.lift();
  go(tracer, 0, 40);
  tracer.lift();
  const half = tracer.at;
  assert.ok(half >= 40 && half < 60);
  tracer.move([50, 80]);
  assert.equal(tracer.at, half);
  tracer.lift();
  go(tracer, 40, 80);
  assert.ok(tracer.done);
});

test('描寫:短的筆畫反著寫、在終點一直點都不算,點一下就寫好 i 的點', () => {
  const bar = Array.from({ length: 33 }, (_, x) => [x, 50]); // 最短的橫線
  for (const tolerance of [13, 17]) {
    for (const step of [0.5, 1, 2, 4, 8]) {
      const back = createTracer(bar, tolerance);
      for (let x = 32; x >= 0; x -= step) back.move([x, 50]);
      assert.ok(!back.done, `反著寫,容許 ${tolerance}、間隔 ${step}`);
      const forward = createTracer(bar, tolerance);
      for (let x = 0; x <= 32; x += step) forward.move([x, 50]);
      assert.ok(forward.done, `順著寫,容許 ${tolerance}、間隔 ${step}`);
    }
    const taps = createTracer(bar, tolerance);
    for (let n = 0; n < 5; n++) { taps.move([32, 50]); taps.lift(); }
    assert.ok(!taps.done, '一直點終點');
  }
  const dot = createTracer([[50, 28], [50, 29]]);
  dot.move([55, 33]);
  assert.ok(dot.done);
});
