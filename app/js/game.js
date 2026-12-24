// 出題規則:純函式、不碰畫面,node --test 直接測。

export const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

// 字母名稱聽起來像的分在同一組,同一題不會同時出現。
const SOUND_ALIKE = ['bcdegptvz', 'ajk', 'mn', 'fsx', 'iy', 'quw'];
const groupOf = (letter) => SOUND_ALIKE.find((g) => g.includes(letter)) ?? letter;

/** 出一題:隨機 2 或 3 個字母,其中一個是答案;答案不會和上一題一樣。 */
export function makeQuestion(previous, rng = Math.random) {
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const target = pick([...LETTERS].filter((l) => l !== previous));
  const options = [target];
  const size = pick([2, 3]);
  while (options.length < size) {
    const used = options.map(groupOf);
    const letter = pick([...LETTERS].filter((l) => !used.includes(groupOf(l))));
    options.splice(Math.floor(rng() * (options.length + 1)), 0, letter);
  }
  return { target, options };
}

/** 接字母:第 1 關 9 秒落地,之後每關快一點,第 10 關 5.4 秒。 */
export const fallSeconds = (level) => 9.4 - 0.4 * level;

export function shuffle(items, rng = Math.random) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
