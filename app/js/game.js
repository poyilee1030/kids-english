// 遊戲規則:純函式、不碰 DOM,node --test 直接測。
// 進度模型:每個單字有 box 0–3(簡化的 Leitner box),第一次就答對 +1,答錯過 −1。

export const WORDS = [
  { id: 'pig', say: 'a pig' },
  { id: 'cow', say: 'a cow' },
  { id: 'sheep', say: 'a sheep' },
  { id: 'cat', say: 'a cat' },
  { id: 'dog', say: 'a dog' },
  { id: 'egg', say: 'an egg' },
  { id: 'chicken', say: 'a chicken' },
  { id: 'tree', say: 'a tree' },
  { id: 'apple', say: 'an apple' },
  { id: 'sun', say: 'the sun' },
];

export const CREATURES = [
  { id: 'mossy', name: 'Mossy' },
  { id: 'bloop', name: 'Bloop' },
  { id: 'pebble', name: 'Pebble' },
  { id: 'ember', name: 'Ember' },
  { id: 'puff', name: 'Puff' },
  { id: 'twig', name: 'Twig' },
  { id: 'zizzy', name: 'Zizzy' },
  { id: 'chilly', name: 'Chilly' },
];

export const ROUND_LENGTH = 6;
export const MAX_BOX = 3;
const MIN_POOL = 3;
const NEW_PER_ROUND = 2;

export function newState() {
  return { v: 1, rounds: 0, words: {}, creatures: {} };
}

const count = (n) => (Number.isInteger(n) && n > 0 ? n : 0);

/** 把存檔還原成合法的 state;壞掉或認不得的部分丟掉,不讓遊戲開不起來。 */
export function parseState(json) {
  let raw;
  try {
    raw = JSON.parse(json);
  } catch {
    return newState();
  }
  if (!raw || raw.v !== 1) return newState();
  const state = newState();
  state.rounds = count(raw.rounds);
  for (const { id } of WORDS) {
    const w = raw.words?.[id];
    if (w) state.words[id] = { box: Math.min(MAX_BOX, count(w.box)), asked: count(w.asked), last: count(w.last) };
  }
  for (const { id } of CREATURES) {
    const n = count(raw.creatures?.[id]);
    if (n) state.creatures[id] = n;
  }
  return state;
}

export function shuffle(items, rng = Math.random) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const introducedIds = (state) => WORDS.map((w) => w.id).filter((id) => state.words[id]);

/** 決定這一輪要先教哪些字、再考哪些字。 */
export function planRound(state, rng = Math.random) {
  const introduced = introducedIds(state);
  // 學過的字都至少答對過一次,才放新字進來。
  const ready = introduced.every((id) => state.words[id].box >= 1);
  const newCount = Math.max(ready ? NEW_PER_ROUND : 0, MIN_POOL - introduced.length);
  const fresh = WORDS.map((w) => w.id).filter((id) => !state.words[id]).slice(0, newCount);
  // 上次教到一半就離開的字(還沒被考過)要再教一次。
  const teach = [...introduced.filter((id) => state.words[id].asked === 0), ...fresh];

  const review = shuffle(introduced.filter((id) => !teach.includes(id)), rng).sort(
    (a, b) => state.words[a].box - state.words[b].box || state.words[a].last - state.words[b].last,
  );
  const left = new Map();
  let slots = ROUND_LENGTH;
  const add = (id) => {
    if (slots > 0) {
      left.set(id, (left.get(id) ?? 0) + 1);
      slots--;
    }
  };
  teach.forEach((id) => { add(id); add(id); });
  const filler = review.length ? review : teach;
  for (let i = 0; slots > 0; i++) add(filler[i % filler.length]);

  return { teach, targets: arrange(left, rng) };
}

/** 排順序:同一個字不連續出現(每次挑剩最多的,才不會把重複的留到最後)。 */
function arrange(left, rng) {
  const out = [];
  while (left.size) {
    const prev = out.at(-1);
    let ids = [...left.keys()].filter((id) => id !== prev);
    if (!ids.length) ids = [...left.keys()];
    const most = Math.max(...ids.map((id) => left.get(id)));
    const pick = shuffle(ids.filter((id) => left.get(id) === most), rng)[0];
    out.push(pick);
    if (most === 1) left.delete(pick);
    else left.set(pick, most - 1);
  }
  return out;
}

/** 選項只用學過的字;越熟選項越多(2 → 3 → 4)。 */
export function makeOptions(state, target, rng = Math.random) {
  const size = Math.min(4, 2 + (state.words[target]?.box ?? 0));
  const others = introducedIds(state).filter((id) => id !== target);
  return shuffle([target, ...shuffle(others, rng).slice(0, size - 1)], rng);
}

export function markTaught(state, id) {
  if (state.words[id]) return state;
  return { ...state, words: { ...state.words, [id]: { box: 0, asked: 0, last: 0 } } };
}

export function recordAnswer(state, id, firstTry) {
  const w = state.words[id] ?? { box: 0, asked: 0, last: 0 };
  const box = firstTry ? Math.min(MAX_BOX, w.box + 1) : Math.max(0, w.box - 1);
  return { ...state, words: { ...state.words, [id]: { box, asked: w.asked + 1, last: state.rounds + 1 } } };
}

/** 每輪都孵出一隻;先補齊沒有的,全部收集完就重複孵、累計次數。 */
export function finishRound(state, rng = Math.random) {
  const missing = CREATURES.filter((c) => !state.creatures[c.id]);
  const creature = missing[0] ?? CREATURES[Math.floor(rng() * CREATURES.length)];
  const creatures = { ...state.creatures, [creature.id]: (state.creatures[creature.id] ?? 0) + 1 };
  return { state: { ...state, rounds: state.rounds + 1, creatures }, creature };
}
