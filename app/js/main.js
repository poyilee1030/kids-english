import {
  WORDS, CREATURES, ROUND_LENGTH, parseState, planRound, makeOptions, markTaught, recordAnswer, finishRound,
} from './game.js';
import { spriteUrl, crackUrl, groundUrl } from './art.js';
import { speak, hush, sfx } from './sound.js';

const SAVE_KEY = 'block-buddies';
const REASK_MS = 9000;

const stage = document.getElementById('stage');
const word = Object.fromEntries(WORDS.map((w) => [w.id, w]));
let state = parseState(readSave());
// 每換一個畫面就 +1;舊畫面還沒跑完的 async 流程看到號碼不同就停手。
let scene = 0;
let onResume = null;

function readSave() {
  try {
    return localStorage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
}

function save(next) {
  state = next;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // 存不了就只留在記憶體,這次還是能玩。
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  const { data, ...rest } = props;
  Object.assign(node, rest);
  Object.assign(node.dataset, data);
  node.append(...children);
  return node;
}

const picture = (id, className = '') => el('img', { src: spriteUrl(id), alt: '', draggable: false, className: `pixel ${className}` });
const english = (text, className) => el('p', { textContent: text, lang: 'en', className });

function button(className, label, onclick, ...children) {
  const b = el('button', { type: 'button', className, onclick }, ...children);
  b.setAttribute('aria-label', label);
  return b;
}

function icon(name) {
  const paths = {
    play: 'M5 2h3v2h3v2h3v4h-3v2H8v2H5z',
    home: 'M7 2h2v2h2v2h2v2h1v2h-2v4H9v-3H7v3H4v-4H2V8h1V6h2V4h2z',
    speaker: 'M2 6h3V4h2V2h2v12H7v-2H5v-2H2zM11 5h1v6h-1zM13 3h1v10h-1z',
    book: 'M2 3h5v1h2V3h5v10H9v1H7v-1H2zM4 5v6h3V5zM9 5v6h3V5z',
  };
  const span = el('span', { className: 'icon' });
  span.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${paths[name]}"/></svg>`;
  return span;
}

function show(name, ...children) {
  scene++;
  hush();
  onResume = null;
  stage.className = name;
  stage.dataset.screen = name;
  delete stage.dataset.target;
  stage.replaceChildren(...children);
  return scene;
}

function pop(node, animation) {
  node.classList.remove(animation);
  void node.offsetWidth; // 重新觸發動畫
  node.classList.add(animation);
}

const homeButton = () => button('block small corner', '回首頁', () => { sfx('tap'); showHome(); }, icon('home'));

// ── 首頁 ──
function showHome() {
  const shelf = el('div', { className: 'shelf' }, ...CREATURES.map((c) => {
    const n = state.creatures[c.id] ?? 0;
    if (!n) return el('div', { className: 'slot empty' }, picture(c.id));
    const slot = button('slot', c.name, () => {
      sfx('tap');
      pop(slot, 'hop');
      speak(`${c.name}!`);
    }, picture(c.id));
    if (n > 1) slot.append(el('span', { className: 'badge', textContent: n }));
    return slot;
  }));
  const learned = WORDS.some((w) => state.words[w.id]);
  show(
    'home',
    el('div', { className: 'hero' },
      picture('egg', 'wobble'),
      button('block play', '開始玩', () => { sfx('tap'); playRound(); }, icon('play'))),
    shelf,
    ...(learned ? [button('block small corner right', '單字本', () => { sfx('tap'); showBook(); }, icon('book'))] : []),
  );
}

// ── 單字本 ──
function showBook() {
  const cards = WORDS.filter((w) => state.words[w.id]).map((w) => {
    const card = button('card', w.id, () => { pop(card, 'hop'); speak(w.id); }, picture(w.id), english(w.id, 'word'));
    return card;
  });
  show('book', homeButton(), el('div', { className: 'grid' }, ...cards));
}

// ── 一輪:先教、再考、最後孵蛋 ──
async function playRound() {
  const round = planRound(state);
  for (const id of round.teach) {
    await teach(id);
    save(markTaught(state, id));
  }
  for (let i = 0; i < round.targets.length; i++) {
    const firstTry = await ask(round.targets[i], i);
    save(recordAnswer(state, round.targets[i], firstTry));
  }
  const result = finishRound(state);
  save(result.state);
  await hatch(result.creature);
  showHome();
}

/** 按過圖片聽一次之後,才出現往下一步的箭頭。離開畫面時這個 promise 就不會完成。 */
function teach(id) {
  return new Promise((resolve) => {
    const next = button('block next hidden', '下一個', () => { sfx('tap'); resolve(); }, icon('play'));
    const card = button('card big', id, () => {
      pop(card, 'hop');
      speak(id);
      next.classList.remove('hidden');
    }, picture(id), english(id, 'word'));
    show('teach', homeButton(), card, next);
    const intro = () => speak(`${word[id].say}. ${id}.`);
    onResume = intro;
    intro();
  });
}

function ask(target, index) {
  return new Promise((resolve) => {
    let firstTry = true;
    let solved = false;
    let reask;
    const say = () => {
      clearTimeout(reask);
      if (solved || mine !== scene) return;
      speak(`${target}. Where is the ${target}?`);
      reask = setTimeout(say, REASK_MS);
    };

    const cards = makeOptions(state, target).map((id) => {
      const card = button('card', '選項', async () => {
        if (solved || card.disabled) return;
        clearTimeout(reask);
        if (id !== target) {
          firstTry = false;
          card.disabled = true;
          sfx('no');
          pop(card, 'shake');
          const finished = await speak(`That is ${word[id].say}.`);
          if (finished) say();
          return;
        }
        solved = true;
        sfx('yes');
        card.append(english(id, 'word'));
        card.classList.add('right');
        cards.filter((c) => c !== card).forEach((c) => c.classList.add('gone'));
        progress.children[index].classList.add('done');
        await Promise.all([speak(`Yes! ${id}!`), wait(1200)]);
        if (mine === scene) resolve(firstTry);
      }, picture(id));
      card.dataset.word = id;
      return card;
    });

    const progress = el('div', { className: 'progress' }, ...Array.from({ length: ROUND_LENGTH }, (_, i) =>
      el('span', { className: i < index ? 'done' : '' })));
    const mine = show(
      'quiz',
      homeButton(),
      progress,
      button('block speaker', '再聽一次', () => say(), icon('speaker')),
      el('div', { className: `choices n${cards.length}` }, ...cards),
    );
    stage.dataset.target = target;
    onResume = say;
    say();
  });
}

function hatch(creature) {
  return new Promise((resolve) => {
    let taps = 0;
    const shell = el('div', { className: 'shell' }, picture('egg'));
    const egg = button('egg', '敲蛋', async () => {
      if (taps >= 3) return;
      taps++;
      if (taps < 3) {
        sfx('crack');
        shell.append(el('img', { src: crackUrl(taps - 1), alt: '', className: 'pixel crack' }));
        pop(shell, 'shake');
        return;
      }
      sfx('hatch');
      const buddy = button('buddy hop', creature.name, () => { pop(buddy, 'hop'); speak(`I am ${creature.name}!`); }, picture(creature.id));
      egg.replaceWith(buddy);
      await Promise.all([speak(`Hello! I am ${creature.name}!`), wait(1000)]);
      if (mine === scene) stage.append(button('block next', '完成', () => { sfx('tap'); resolve(); }, icon('play')));
    }, shell);
    const mine = show('hatch', egg);
    speak('Tap the egg!');
  });
}

document.documentElement.style.setProperty('--ground', `url(${groundUrl()})`);
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => (document.hidden ? hush() : onResume?.()));
if (location.protocol === 'https:' || location.hostname === 'localhost') {
  navigator.serviceWorker?.register('sw.js');
}
navigator.storage?.persist?.();
showHome();
