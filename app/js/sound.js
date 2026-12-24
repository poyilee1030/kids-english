// 發音用系統語音(speechSynthesis):離線可用、不需要音檔。

const synth = window.speechSynthesis;
const PREFERRED = ['Samantha', 'Ava', 'Allison', 'Google US English'];
let voice = null;

function pickVoice() {
  const us = synth?.getVoices().filter((v) => v.lang.replace('_', '-') === 'en-US') ?? [];
  voice = PREFERRED.map((n) => us.find((v) => v.name.startsWith(n))).find(Boolean) ?? us[0] ?? null;
}
pickVoice();
synth?.addEventListener?.('voiceschanged', pickVoice);

/** 說一句英文,會打斷上一句。 */
export function speak(text, { pitch = 1, rate = 0.75, name, boy } = {}) {
  if (!synth) return;
  if (!voice) pickVoice(); // iPad 剛開頁時清單常是空的,說話當下再找一次
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const own = name && synth.getVoices().find((v) => v.name.startsWith(name) && v.lang.startsWith('en'));
  const chosen = own || voice;
  u.lang = chosen?.lang ?? 'en-US';
  if (chosen) u.voice = chosen;
  // 裝置上沒有指定的男聲時,把預設的女聲壓低來代替。
  u.pitch = boy && !own ? pitch / 2 : pitch;
  u.rate = rate;
  synth.speak(u);
}

export function hush() {
  synth?.cancel();
}

// 每隻怪獸的聲音:name 是系統語音的名字(iPadOS 27.3 內建),boy 是男生,
// pitch / rate 是說話的音調與速度,
// chirp 是開口時的叫聲 [起始頻率, 結束頻率, 開始秒數, 長度]。
export const VOICES = {
  mossy: { name: 'Moira', pitch: 1.5, rate: 0.75, wave: 'triangle', chirp: [[440, 660, 0, 0.1], [660, 880, 0.12, 0.12]] },
  bloop: { name: 'Samantha', pitch: 1.85, rate: 0.95, wave: 'sine', chirp: [[300, 900, 0, 0.07], [380, 1100, 0.09, 0.07], [460, 1300, 0.18, 0.08]] },
  ember: { name: 'Daniel', boy: true, pitch: 1.35, rate: 1, wave: 'triangle', chirp: [[260, 620, 0, 0.12], [620, 480, 0.12, 0.12]] },
  zizzy: { name: 'Rishi', boy: true, pitch: 1.6, rate: 1.25, wave: 'square', chirp: [[1200, 1500, 0, 0.04], [900, 1300, 0.05, 0.04], [1300, 1700, 0.1, 0.04], [1000, 1900, 0.15, 0.07]] },
  pebble: { name: 'Daniel', boy: true, pitch: 0.8, rate: 0.65, wave: 'triangle', chirp: [[200, 150, 0, 0.12], [240, 330, 0.14, 0.12]] },
  puff: { name: 'Tessa', pitch: 1.6, rate: 0.65, wave: 'sine', chirp: [[700, 1000, 0, 0.25]] },
  twig: { name: 'Rishi', boy: true, pitch: 1.2, rate: 0.85, wave: 'sine', chirp: [[880, 700, 0, 0.09], [700, 1050, 0.1, 0.12]] },
  chilly: { name: 'Karen', pitch: 1.8, rate: 0.9, wave: 'triangle', chirp: [[1000, 750, 0, 0.07], [1000, 750, 0.1, 0.07], [1100, 1500, 0.2, 0.08]] },
};

let audio = null;

// 叫聲只是點綴:Web Audio 在某些 iOS 版本的主畫面 app 會沒聲音,失敗就算了。
function chirp({ wave, chirp: notes }) {
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') audio.resume().catch(() => {});
    for (const [from, to, at, length] of notes) {
      const start = audio.currentTime + at;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, start + length);
      const loud = wave === 'square' ? 0.05 : 0.18; // 方波聽起來比較大聲
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(loud, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + length);
      osc.connect(gain).connect(audio.destination);
      osc.start(start);
      osc.stop(start + length);
    }
  } catch {
    // 沒有叫聲也還有 Hello。
  }
}

export function sayHello(id) {
  chirp(VOICES[id]);
  speak('Hello!', VOICES[id]);
}
