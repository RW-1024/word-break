/* Little sounds, and saying things: the recorded voice, or the tablet's. */
'use strict';

function tone(freqs, dur = 0.16, type = 'sine', vol = 0.25) {
  if (document.hidden) return;
  const fs = freqs.map(f => Math.round(f / 10) * 10), gap = dur * 0.8;
  // at once, or not at all: as a sound file (playMade), each one froze an iPad for 0.8 s just as something was picked up
  playNow(['tone', type, dur, vol, ...fs].join(), gap * (fs.length - 1) + dur, t => fs.reduce((sum, f, i) => {
    const u = t - i * gap; if (u < 0 || u > dur) return sum;
    const p = (f * u) % 1, w = type === 'square' ? (p < 0.5 ? 0.7 : -0.7) : type === 'triangle' ? 1 - 4 * Math.abs(p - 0.5) : Math.sin(2 * Math.PI * p);
    return sum + w * vol * Math.pow(0.001 / vol, u / dur);
  }, 0));   // audio.js
}
const chime = () => S.sounds && tone([660, 880, 1320], 0.15, 'triangle', 0.3);
const boop = () => S.wrongSound && tone([220], 0.25, 'sine', 0.15);

let curAudio = null, speechGen = 0;
function stopSpeech() {
  speechGen++;
  if (curAudio) { curAudio.pause(); curAudio = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
function playBlob(blob) { stopSpeech(); return playBlobRaw(blob); }
// a recording: the quick way (audio.js), or as a file if the tablet can't do that just then
async function playBlobRaw(blob) {
  if (document.hidden) return sleep(800);
  const clip = playClip(blob), gen = speechGen;
  if (clip) { curAudio = clip; if (await clip.done || gen !== speechGen) return; }
  return new Promise(res => {
    const url = URL.createObjectURL(blob);
    const a = new Audio(url); curAudio = a;
    const done = () => { URL.revokeObjectURL(url); res(); };
    a.onended = done; a.onerror = done;
    a.play().catch(done);
  });
}
// the list is kept: asking the tablet for it again each time something is said is slow when it has hundreds of voices
let voiceList = [];
function voices() { if (!voiceList.length && 'speechSynthesis' in window) voiceList = speechSynthesis.getVoices(); return voiceList; }
if ('speechSynthesis' in window && speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', () => { voiceList = []; });
function speakRaw(text, stress) {
  return new Promise(res => {
    if (document.hidden) { setTimeout(res, 800); return; }
    if (!('speechSynthesis' in window) || !String(text).trim()) return res();
    const u = new SpeechSynthesisUtterance(text);
    const v = voices().find(v => v.name === S.voice) || voices().find(v => /en[-_](NZ|AU|GB)/i.test(v.lang)) || voices().find(v => /^en/i.test(v.lang));
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = stress ? 0.78 : 0.9; u.pitch = stress ? 1.25 : 1.05;
    const t = setTimeout(res, 7000);
    u.onend = u.onerror = () => { clearTimeout(t); res(); };
    speechSynthesis.speak(u);
  });
}
function speak(text) { stopSpeech(); return speakRaw(text); }
// say a line: in the recorded voice if every piece is recorded, otherwise the tablet voice, with the word to
// find said on its own, slower and higher, when "stress the word" is on. target/last: word objects or labels
async function sayLine(tpl, targetW, lastW = '') {
  stopSpeech();
  const gen = speechGen;
  if (canRecord(tpl, targetW, lastW)) {
    for (const p of linePieces(tpl)) {
      if (gen !== speechGen) return;
      await playBlobRaw(p.v === 't' ? targetW.wordAudio : p.v === 'l' ? lastW.wordAudio : phraseClips[p.key]);
      await sleep(60);
    }
    return;
  }
  const target = wordObj(targetW) ? targetW.label : targetW, last = wordObj(lastW) ? lastW.label : lastW;
  const parts = S.stressWord ? String(tpl).split(/(\{(?:targetTileName|word)\})/) : [String(tpl)];
  for (const part of parts) {
    if (gen !== speechGen) return;
    const isWord = /^\{(targetTileName|word)\}$/.test(part);
    const text = isWord ? target : fill(part, target, last);
    if (/[a-z0-9]/i.test(text)) await speakRaw(text, isWord);
  }
}
// a recorded line plays in pieces; older single recordings (whole praise, whole question) are used until then
async function sayNope(w) {
  const target = quiz ? quiz.target : 'horse', last = w || 'sheep';
  const line = pickLine('nope', undefined, target, last);
  if (!canRecord(line, target, last)) { const a = await get('kv', 'nopeAudio'); if (a) return playBlob(a); }
  return sayLine(line, target, last);
}
// the question: this question's version of the line (recorded in pieces if it can be)
function sayPrompt(w) {
  const line = (quiz && quiz.target === w && quiz.qline) || pickLine('template', undefined, w);
  if (!canRecord(line, w) && w.audio) return playBlob(w.audio);
  return saySentences(line, w);
}
async function sayPraise(w) {
  const line = pickLine('praise', undefined, w);
  if (!canRecord(line, w)) { const p = await get('kv', 'praiseAudio'); if (p) return playBlob(p); }
  return sayLine(line, w);
}
const sayWordAlone = w => sayLine(pickLine('intro', S.intro, w) || '{targetTileName}', w);
// the question for a new picture question: the simple one every time, or one of the versions
const questionLine = w => S.questionStyle === 'varied' ? pickLine('template', undefined, w) : (pickLine('qsimple', S.qSimple, w) || DEFAULTS.qSimple);
// a line said sentence by sentence, with a short gap after each ("Horse. Which one is the horse?")
async function saySentences(line, w) {
  const parts = String(line || '').split(/(?<=[.!?])\s+/).filter(Boolean);
  let g = null;
  for (let i = 0; i < parts.length; i++) {
    if (i) { if (g !== speechGen) return; await sleep(250); if (g !== speechGen) return; }
    await sayLine(parts[i], w); g = speechGen;
  }
}
