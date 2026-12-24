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
export function speak(text) {
  if (!synth) return;
  if (!voice) pickVoice(); // iPad 剛開頁時清單常是空的,說話當下再找一次
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  if (voice) u.voice = voice;
  u.rate = 0.75;
  synth.speak(u);
}

export function hush() {
  synth?.cancel();
}
