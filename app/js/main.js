import { LETTERS, makeQuestion } from './game.js';
import { groundUrl } from './art.js';
import { speak, hush } from './sound.js';

const COLORS = ['#c8372d', '#1f6fb2', '#2f7d32', '#7a3fb0', '#b3560a'];
const LETTER_KEY = 'abc-letter';
const LEVEL_KEY = 'abc-level';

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
const LEVELS = 10;
const NEXT_MS = 1300;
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
  $('trophy').hidden = level < LEVELS;
  $('again').hidden = $('options').hidden = cleared;
}

function startLevel(n) {
  level = n;
  stars = 0;
  showStars();
  showClear(false);
  nextQuestion();
}

function nextQuestion() {
  question = makeQuestion(question?.target);
  $('game').dataset.target = question.target;
  $('options').replaceChildren(...question.options.map((letter) => {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'option';
    option.dataset.letter = letter;
    option.textContent = pair(letter);
    option.style.color = color(letter);
    option.onclick = () => choose(option);
    return option;
  }));
  ask();
}

function choose(option) {
  if (option.dataset.letter !== question.target) {
    option.disabled = true;
    ask();
    return;
  }
  for (const o of $('options').children) o.disabled = true;
  option.classList.add('right');
  stars++;
  showStars();
  speak('Yes!');
  if (stars < STARS_PER_LEVEL) {
    nextTimer = setTimeout(nextQuestion, NEXT_MS);
    return;
  }
  // 一過關就存,慶祝畫面還沒按箭頭就離開也算數;全破後下次從第 1 關開始。
  save(LEVEL_KEY, level < LEVELS ? level + 1 : 1);
  nextTimer = setTimeout(() => {
    showClear(true);
    speak(level < LEVELS ? 'Great job!' : 'You did it!');
  }, NEXT_MS);
}

$('again').onclick = () => {
  // 答對後等下一關的空檔不重念,才不會蓋掉 Yes!
  if (!document.querySelector('.right')) ask();
};

$('play').onclick = () => {
  $('cards').hidden = true;
  $('game').hidden = false;
  const saved = Number(load(LEVEL_KEY));
  startLevel(Number.isInteger(saved) && saved >= 1 && saved <= LEVELS ? saved : 1);
};

$('go').onclick = () => (level < LEVELS ? startLevel(level + 1) : backToCards());

function backToCards() {
  clearTimeout(nextTimer);
  hush();
  $('game').hidden = true;
  $('cards').hidden = false;
}
$('back').onclick = backToCards;

document.documentElement.style.setProperty('--ground', `url(${groundUrl()})`);
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => document.hidden && hush());
if (location.protocol === 'https:' || location.hostname === 'localhost') {
  navigator.serviceWorker?.register('sw.js');
}
show();
