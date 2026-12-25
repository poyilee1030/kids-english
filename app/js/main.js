import { LETTERS, fallSeconds, glyphAt, makeQuestion, shuffle, starsIn, writeStage } from './game.js';
import { BUDDIES, MONSTERS, PRIZES, groundUrl, letterBlockUrl, sceneUrl, spriteUrl } from './art.js';
import { speak, hush, sayHello } from './sound.js';
import { writeOn } from './write.js';

const COLORS = ['#c8372d', '#1f6fb2', '#2f7d32', '#7a3fb0', '#b3560a'];
const LETTER_KEY = 'abc-letter';
const LEVEL_KEYS = { pick: 'abc-level', fall: 'abc-level-fall', write: 'abc-level-write' };
const SEEN_KEY = 'abc-seen';
const MONSTERS_KEY = 'abc-monsters';

// 四個大關卡,各有一隻完成後才收服得到的怪獸。
const STAGES = {
  cards: { button: 'learn', monster: 'pebble' },
  pick: { button: 'play', monster: 'puff' },
  fall: { button: 'fall', monster: 'twig' },
  write: { button: 'write', monster: 'chilly' },
};

const $ = (id) => document.getElementById(id);
const card = $('card');
let index = Math.max(0, LETTERS.indexOf(load(LETTER_KEY) || 'a'));

function load(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 存不了就下次從頭開始。
  }
}

const pair = (letter) => letter.toUpperCase() + letter;
const color = (letter) => COLORS[LETTERS.indexOf(letter) % COLORS.length];

function open(id) {
  for (const screen of document.querySelectorAll('main')) screen.hidden = screen.id !== id;
}

// ── 首頁 ──
const TITLE = {
  A: ['#ff9a8a', '#e04b3f', '#d14035', '#8f241c'],
  B: ['#8fd0ff', '#2f86d0', '#2878bd', '#17507f'],
  C: ['#ffe58a', '#f2a71b', '#e39a12', '#a3680a'],
};

function pixelArt(src) {
  const img = document.createElement('img');
  img.src = src;
  img.alt = '';
  img.draggable = false;
  return img;
}

function drawScene() {
  const unit = Math.max(3, Math.round(Math.min(innerWidth, innerHeight) / 135));
  const width = Math.ceil(innerWidth / unit);
  const height = Math.ceil(innerHeight / unit);
  $('home').style.backgroundImage = `url(${sceneUrl(width, height)})`;
  $('home').style.backgroundSize = `${width * unit}px ${height * unit}px`;
}

$('title').append(...Object.entries(TITLE).map(([letter, colors]) => pixelArt(letterBlockUrl(letter, colors))));

function collected() {
  const names = Object.keys(MONSTERS);
  const saved = load(MONSTERS_KEY);
  if (saved !== null) return names.filter((name) => saved.split(',').includes(name));
  // 舊版只記全破幾次、照順序送怪獸;已經收服的要留著。
  return names.slice(0, Math.max(0, Number.parseInt(load('abc-wins'), 10) || 0));
}

function collect(stage) {
  save(MONSTERS_KEY, [...new Set([...collected(), STAGES[stage].monster])].join(','));
}

function makeBuddy([id, sprite]) {
  const buddy = document.createElement('button');
  buddy.type = 'button';
  buddy.className = 'buddy';
  buddy.setAttribute('aria-label', '打招呼');
  buddy.append(pixelArt(spriteUrl(sprite)));
  buddy.onclick = () => {
    sayHello(id);
    buddy.classList.remove('jump');
    void buddy.offsetWidth; // 連點時重新跳
    buddy.classList.add('jump');
  };
  return buddy;
}

function showHome() {
  const mine = collected();
  const all = [...Object.entries(BUDDIES), ...mine.map((name) => [name, MONSTERS[name]])];
  $('buddies').style.setProperty('--n', all.length);
  $('buddies').replaceChildren(...all.map(makeBuddy));
  // 每個大關卡按鈕角落放牠的怪獸:還沒收服是黑影。
  for (const { button, monster } of Object.values(STAGES)) {
    $(button).querySelector('.badge')?.remove();
    const badge = pixelArt(spriteUrl(MONSTERS[monster]));
    badge.className = mine.includes(monster) ? 'badge got' : 'badge';
    $(button).append(badge);
  }
}

showHome();
drawScene();
addEventListener('resize', drawScene);

$('learn').onclick = () => {
  open('cards');
  say();
};

// ── 字卡 ──
function show() {
  const letter = LETTERS[index];
  card.textContent = pair(letter);
  card.style.color = color(letter);
  save(LETTER_KEY, letter);
}

// 用小寫送給語音引擎:有些聲音會把單獨的大寫字母唸成「capital A」。
function say() {
  const letter = LETTERS[index];
  speak(letter);
  const seen = load(SEEN_KEY) ?? '';
  if (seen.includes(letter)) return;
  save(SEEN_KEY, seen + letter);
  showSeen();
  if (seen.length + 1 === LETTERS.length) finishCards();
}

/** 卡片底邊的綠色長度 = 26 個字母看過幾個。 */
function showSeen() {
  card.style.setProperty('--seen', (load(SEEN_KEY) ?? '').length / LETTERS.length);
}

/** 26 個字母都聽過了:收服字卡的怪獸。 */
function finishCards() {
  collect('cards');
  nextTimer = setTimeout(() => {
    mode = 'cards';
    level = LEVELS;
    $('game').dataset.mode = mode;
    open('game');
    celebrate();
  }, NEXT_MS);
}

function move(step) {
  index = (index + step + LETTERS.length) % LETTERS.length;
  show();
  say();
}

card.onclick = say;
$('prev').onclick = () => move(-1);
$('next').onclick = () => move(1);

// ── 遊戲:答對(或寫完)得一顆星,集滿星星過一關,共十關 ──
const PRIZE_NAMES = Object.keys(PRIZES);
const LEVELS = PRIZE_NAMES.length + 1; // 每關一樣獎品,最後一關是怪獸
const NEXT_MS = 1300;
let mode = 'pick'; // 見 STAGES
let question = null;
let stars = 0;
let level = 1;
let nextTimer;
let won = false; // 答對後、下一題出來前的空檔
let writing = null; // 正在寫的字母

const ask = () => speak(question.target.toLowerCase());

function showStars() {
  const row = $('stars');
  while (row.children.length > starsIn(mode, level)) row.lastChild.remove();
  while (row.children.length < starsIn(mode, level)) row.append(row.firstChild.cloneNode(true));
  [...row.children].forEach((star, i) => star.classList.toggle('on', i < stars));
  $('level').textContent = `${level} / ${LEVELS}`;
}

function showClear(cleared) {
  $('clear').hidden = !cleared;
  $('again').hidden = cleared;
  $('options').hidden = cleared || mode === 'write';
  $('paper').hidden = cleared || mode !== 'write';
}

function showPrize() {
  const { monster } = STAGES[mode];
  const sprites = [...Object.values(PRIZES), MONSTERS[monster]];
  const isMonster = level === LEVELS;
  $('prize').dataset.prize = isMonster ? monster : PRIZE_NAMES[level - 1];
  $('prize').replaceChildren(pixelArt(spriteUrl(sprites[level - 1])));
  $('prize').onclick = () => (isMonster ? sayHello(monster) : speak(PRIZE_NAMES[level - 1]));
  $('prizes').replaceChildren(...sprites.map((sprite, i) => {
    const img = pixelArt(spriteUrl(sprite));
    img.classList.toggle('got', i < level);
    return img;
  }));
}

function startLevel(n) {
  level = n;
  stars = 0;
  showStars();
  showClear(false);
  nextQuestion();
}

function celebrate() {
  showPrize();
  showClear(true);
  speak(level < LEVELS ? 'Great job!' : 'You did it!');
}

function nextQuestion() {
  won = false;
  if (mode === 'write') question = { target: glyphAt(level, stars) };
  else question = makeQuestion(question?.target);
  $('game').dataset.target = question.target;
  if (mode === 'write') showPaper();
  else showOptions();
  ask();
}

function showPaper() {
  writing?.stop();
  writing = writeOn($('board'), $('sample'), question.target, {
    color: color(question.target.toLowerCase()),
    stage: writeStage(level),
    onDone: win,
  });
}

function showOptions() {
  const options = question.options.map((letter) => {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'option';
    option.dataset.letter = letter;
    option.textContent = pair(letter);
    option.style.color = color(letter);
    option.onclick = () => choose(option);
    return option;
  });
  $('options').replaceChildren(...(mode === 'fall' ? dropFromSky(options) : options));
}

/** 每個字母一條跑道,錯開時間往下掉;掉到地面就從天空再來一次,不算輸。 */
function dropFromSky(options) {
  const seconds = fallSeconds(level);
  const turns = shuffle(options.map((_, i) => i));
  return options.map((option, i) => {
    // 會動的東西用按下的瞬間判定,不等手指放開。
    option.onpointerdown = option.onclick;
    const lane = document.createElement('div');
    lane.className = 'lane';
    lane.style.animationDuration = `${seconds}s`;
    lane.style.animationDelay = `${turns[i] * seconds * 0.2}s`;
    lane.onanimationiteration = (e) => {
      if (e.target === lane && option.dataset.letter === question.target) ask();
    };
    lane.append(option);
    return lane;
  });
}

function choose(option) {
  if (option.disabled) return;
  if (option.dataset.letter !== question.target) {
    option.disabled = true;
    ask();
    return;
  }
  for (const o of document.querySelectorAll('.option')) o.disabled = true;
  option.classList.add('right');
  win();
}

function win() {
  won = true;
  stars++;
  showStars();
  speak('Yes!');
  if (stars < starsIn(mode, level)) {
    nextTimer = setTimeout(nextQuestion, NEXT_MS);
    return;
  }
  if (level === LEVELS) collect(mode);
  // 一過關就存,慶祝畫面還沒按箭頭就離開也算數;全破後下次從第 1 關開始。
  save(LEVEL_KEYS[mode], level < LEVELS ? level + 1 : 1);
  nextTimer = setTimeout(celebrate, NEXT_MS);
}

$('again').onclick = () => {
  // 答對後等下一關的空檔不重念,才不會蓋掉 Yes!
  if (won) return;
  ask();
  if (mode === 'write') writing.peek();
};

function startGame(which) {
  mode = which;
  $('game').dataset.mode = mode;
  open('game');
  const saved = Number(load(LEVEL_KEYS[mode]));
  startLevel(Number.isInteger(saved) && saved >= 1 && saved <= LEVELS ? saved : 1);
}
$('play').onclick = () => startGame('pick');
$('fall').onclick = () => startGame('fall');
$('write').onclick = () => startGame('write');

$('go').onclick = () => (level < LEVELS ? startLevel(level + 1) : goHome());

function goHome() {
  clearTimeout(nextTimer);
  hush();
  writing?.stop();
  showHome();
  open('home');
}
$('back').onclick = goHome;
$('cards-home').onclick = goHome;

document.documentElement.style.setProperty('--ground', `url(${groundUrl()})`);
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => document.hidden && hush());
if (location.protocol === 'https:' || location.hostname === 'localhost') {
  navigator.serviceWorker?.register('sw.js');
}
show();
showSeen();
