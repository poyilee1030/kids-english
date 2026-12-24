import { groundUrl } from './art.js';
import { speak, hush } from './sound.js';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const COLORS = ['#c8372d', '#1f6fb2', '#2f7d32', '#7a3fb0', '#b3560a'];
const SAVE_KEY = 'abc-letter';

const card = document.getElementById('card');
let index = Math.max(0, LETTERS.indexOf(load()));

function load() {
  try {
    return localStorage.getItem(SAVE_KEY) || 'a';
  } catch {
    return 'a';
  }
}

function show() {
  const letter = LETTERS[index];
  card.textContent = letter.toUpperCase() + letter;
  card.style.color = COLORS[index % COLORS.length];
  try {
    localStorage.setItem(SAVE_KEY, letter);
  } catch {
    // 存不了就下次從 A 開始。
  }
}

// 用小寫送給語音引擎:有些聲音會把單獨的大寫字母唸成「capital A」。
const say = () => speak(LETTERS[index]);

function move(step) {
  index = (index + step + LETTERS.length) % LETTERS.length;
  show();
  say();
}

card.onclick = say;
document.getElementById('prev').onclick = () => move(-1);
document.getElementById('next').onclick = () => move(1);

document.documentElement.style.setProperty('--ground', `url(${groundUrl()})`);
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => document.hidden && hush());
if (location.protocol === 'https:' || location.hostname === 'localhost') {
  navigator.serviceWorker?.register('sw.js');
}
show();
