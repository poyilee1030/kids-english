import { LETTERS, fallSeconds, makeQuestion, shuffle } from './game.js';
import { BUDDIES, MONSTERS, PRIZES, groundUrl, letterBlockUrl, sceneUrl, spriteUrl } from './art.js';
import { speak, hush, sayHello } from './sound.js';

const COLORS = ['#c8372d', '#1f6fb2', '#2f7d32', '#7a3fb0', '#b3560a'];
const LETTER_KEY = 'abc-letter';
const LEVEL_KEYS = { pick: 'abc-level', fall: 'abc-level-fall' };
const WINS_KEY = 'abc-wins';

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
/** 全破次數 = 收服的怪獸數(收集完之後會重複遇到)。 */
function wins() {
  const n = Number(load(WINS_KEY));
  return Number.isInteger(n) && n > 0 ? n : 0;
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

function showBuddies() {
  const all = [...Object.entries(BUDDIES), ...Object.entries(MONSTERS).slice(0, wins())];
  $('buddies').style.setProperty('--n', all.length);
  $('buddies').replaceChildren(...all.map(makeBuddy));
}

showBuddies();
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
const say = () => speak(LETTERS[index]);

function move(step) {
  index = (index + step + LETTERS.length) % LETTERS.length;
  show();
  say();
}

card.onclick = say;
$('prev').onclick = () => move(-1);
$('next').onclick = () => move(1);

// ── 遊戲:聽字母,選對得一顆星,五顆星過一關,共十關 ──
const STARS_PER_LEVEL = 5;
const PRIZE_NAMES = Object.keys(PRIZES);
const LEVELS = PRIZE_NAMES.length + 1; // 每關一樣獎品,最後一關是怪獸
const NEXT_MS = 1300;
let mode = 'pick'; // pick:選字母;fall:接天上掉下來的字母
let question = null;
let stars = 0;
let level = 1;
let nextTimer;

const ask = () => speak(question.target);

function showStars() {
  [...$('stars').children].forEach((star, i) => star.classList.toggle('on', i < stars));
  $('level').textContent = `${level} / ${LEVELS}`;
}

function showClear(cleared) {
  $('clear').hidden = !cleared;
  $('again').hidden = $('options').hidden = cleared;
}

let monster; // 這一輪最後一關會遇到的怪獸

function showPrize() {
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
  const names = Object.keys(MONSTERS);
  monster = names[wins() % names.length];
  stars = 0;
  showStars();
  showClear(false);
  nextQuestion();
}

function nextQuestion() {
  question = makeQuestion(question?.target);
  $('game').dataset.target = question.target;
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
  ask();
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
  stars++;
  showStars();
  speak('Yes!');
  if (stars < STARS_PER_LEVEL) {
    nextTimer = setTimeout(nextQuestion, NEXT_MS);
    return;
  }
  if (level === LEVELS) save(WINS_KEY, wins() + 1);
  // 一過關就存,慶祝畫面還沒按箭頭就離開也算數;全破後下次從第 1 關開始。
  save(LEVEL_KEYS[mode], level < LEVELS ? level + 1 : 1);
  nextTimer = setTimeout(() => {
    showPrize();
    showClear(true);
    speak(level < LEVELS ? 'Great job!' : 'You did it!');
  }, NEXT_MS);
}

$('again').onclick = () => {
  // 答對後等下一關的空檔不重念,才不會蓋掉 Yes!
  if (!document.querySelector('.right')) ask();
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

$('go').onclick = () => (level < LEVELS ? startLevel(level + 1) : goHome());

function goHome() {
  clearTimeout(nextTimer);
  hush();
  showBuddies();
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
