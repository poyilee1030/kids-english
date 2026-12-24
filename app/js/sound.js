// 單字發音用系統語音(speechSynthesis):離線可用、不需要音檔。
// 音效用 Web Audio,純點綴:iOS 主畫面 app 曾有 Web Audio 沒聲音的回報
// (WebKit bug 291892),所以遊戲絕不能依賴音效,也不等待它。

const synth = window.speechSynthesis;
const PREFERRED = ['Samantha', 'Ava', 'Allison', 'Google US English'];
let voice = null;
let current = 0;

function pickVoice() {
  const voices = synth?.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('en')) ?? [];
  const us = voices.filter((v) => v.lang.replace('_', '-') === 'en-US');
  voice = PREFERRED.map((n) => us.find((v) => v.name.startsWith(n))).find(Boolean) ?? us[0] ?? voices[0] ?? null;
}
pickVoice();
synth?.addEventListener?.('voiceschanged', pickVoice);

/**
 * 說一句英文;會打斷上一句。說完回傳 true,被打斷回傳 false。
 * 語音引擎沒有回報結束時靠計時器放行,遊戲不會卡住。
 */
export function speak(text, { rate = 0.75 } = {}) {
  if (!voice) pickVoice(); // iPad 剛開頁時清單常是空的,說話當下再找一次
  const mine = ++current;
  synth?.cancel();
  return new Promise((resolve) => {
    let timer;
    const done = () => {
      clearTimeout(timer);
      resolve(mine === current);
    };
    timer = setTimeout(done, 1500 + text.length * 130);
    if (!synth) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    if (voice) u.voice = voice;
    u.rate = rate;
    u.pitch = 1.1;
    u.onend = done;
    u.onerror = done;
    synth.speak(u);
  });
}

export function hush() {
  current++;
  synth?.cancel();
}

let ctx = null;
const TUNES = {
  tap: [[520, 0, 0.06]],
  yes: [[523, 0, 0.09], [659, 0.09, 0.09], [784, 0.18, 0.16]],
  no: [[220, 0, 0.12]],
  crack: [[160, 0, 0.04], [120, 0.05, 0.06]],
  hatch: [[392, 0, 0.1], [523, 0.1, 0.1], [659, 0.2, 0.1], [784, 0.3, 0.1], [1047, 0.4, 0.3]],
};

export function sfx(name) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    for (const [freq, at, length] of TUNES[name]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + at;
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + length);
    }
  } catch {
    // 沒有音效也能玩。
  }
}
