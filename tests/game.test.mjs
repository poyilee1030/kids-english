import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  WORDS, CREATURES, ROUND_LENGTH, MAX_BOX, newState, parseState, planRound, makeOptions, markTaught, recordAnswer, finishRound,
} from '../app/js/game.js';
import { SPRITES, pixelRows } from '../app/js/art.js';

function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function playRound(state, rng, isRight) {
  const round = planRound(state, rng);
  for (const id of round.teach) state = markTaught(state, id);
  for (const id of round.targets) {
    const options = makeOptions(state, id, rng);
    assert.ok(options.includes(id));
    assert.ok(options.length >= 2 && options.length <= 4);
    assert.equal(new Set(options).size, options.length);
    state = recordAnswer(state, id, isRight(rng));
  }
  return { round, ...finishRound(state, rng) };
}

test('第一輪教 3 個字、每個考 2 次', () => {
  const { teach, targets } = planRound(newState(), seeded(1));
  assert.deepEqual(teach, ['pig', 'cow', 'sheep']);
  assert.equal(targets.length, ROUND_LENGTH);
  for (const id of teach) assert.equal(targets.filter((t) => t === id).length, 2);
});

test('不管答對率多少,每一輪都合法、同字不連續、只考教過的字', () => {
  for (const rate of [0, 0.5, 0.9, 1]) {
    for (let seed = 1; seed <= 50; seed++) {
      const rng = seeded(seed);
      let state = newState();
      for (let i = 0; i < 15; i++) {
        const known = new Set(Object.keys(state.words));
        const result = playRound(state, rng, (r) => r() < rate);
        const { teach, targets } = result.round;
        assert.equal(targets.length, ROUND_LENGTH);
        assert.ok(teach.length <= 3);
        targets.forEach((id, j) => {
          assert.notEqual(id, targets[j - 1]);
          assert.ok(known.has(id) || teach.includes(id));
        });
        state = result.state;
      }
    }
  }
});

test('全部答對時,5 輪內教完 10 個字', () => {
  const rng = seeded(3);
  let state = newState();
  for (let i = 0; i < 5; i++) state = playRound(state, rng, () => true).state;
  assert.equal(Object.keys(state.words).length, WORDS.length);
});

test('一直答錯就不會再塞新字', () => {
  const rng = seeded(4);
  let state = newState();
  for (let i = 0; i < 5; i++) state = playRound(state, rng, () => false).state;
  assert.equal(Object.keys(state.words).length, 3);
});

test('教到一半離開,下次會補教沒考過的字', () => {
  const { teach } = planRound(markTaught(newState(), 'pig'), seeded(5));
  assert.deepEqual(teach, ['pig', 'cow', 'sheep']);
});

test('box 不會超出範圍', () => {
  let state = markTaught(newState(), 'pig');
  assert.equal(recordAnswer(state, 'pig', false).words.pig.box, 0);
  for (let i = 0; i < 10; i++) state = recordAnswer(state, 'pig', true);
  assert.equal(state.words.pig.box, MAX_BOX);
});

test('前 8 輪孵出 8 隻不同的夥伴,之後重複累計', () => {
  let state = newState();
  for (let i = 0; i < CREATURES.length; i++) state = finishRound(state).state;
  assert.deepEqual(Object.values(state.creatures), CREATURES.map(() => 1));
  state = finishRound(state).state;
  assert.equal(Object.values(state.creatures).reduce((a, b) => a + b), CREATURES.length + 1);
});

test('存檔壞掉也能開', () => {
  for (const bad of [null, '', '{', 'null', '[]', '{"v":9}']) assert.deepEqual(parseState(bad), newState());
  const odd = parseState('{"v":1,"rounds":-3,"words":{"pig":{"box":99},"xxx":{"box":1}},"creatures":{"mossy":"2"}}');
  assert.deepEqual(odd, { v: 1, rounds: 0, words: { pig: { box: MAX_BOX, asked: 0, last: 0 } }, creatures: {} });
});

test('存檔來回一致', () => {
  const { state } = playRound(newState(), seeded(6), () => true);
  assert.deepEqual(parseState(JSON.stringify(state)), state);
});

test('每個單字和夥伴都有 16×16 的圖,顏色都有定義', () => {
  for (const { id } of [...WORDS, ...CREATURES]) {
    const rows = pixelRows(id);
    assert.equal(rows.length, 16, id);
    for (const row of rows) {
      assert.equal(row.length, 16, `${id}: ${row}`);
      for (const c of row) assert.ok(c === '.' || SPRITES[id].colors[c], `${id}: 沒有顏色 ${c}`);
    }
  }
});

test('離線清單涵蓋 app/ 裡的所有檔案', () => {
  const app = new URL('../app/', import.meta.url);
  const sw = readFileSync(new URL('sw.js', app), 'utf8');
  const files = readdirSync(app, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && !f.name.startsWith('.') && f.name !== 'sw.js')
    .map((f) => `${f.parentPath}/${f.name}`.split('/app/')[1].replace(/^\/+/, ''));
  for (const f of files) assert.ok(sw.includes(`'${f}'`), `sw.js 的 FILES 少了 ${f}`);
});
