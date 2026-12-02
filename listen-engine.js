// Word Break listening engine: listens all the time and hands each piece of speech to a speech model that
// runs in a background worker, so listening never pauses while a piece is being checked.
// Used by the Say it game (index.html) and the listening test (listen.html).

const SR = 16000, FRAME = 512;           // 32 ms frames at 16 kHz
const FMS = FRAME / SR * 1000;
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';
/* Two speech models:
   sounds: writes what it hears as speech sounds (IPA), so a 4 year old's "nana" still scores against banana
           (Say the word, speech therapy). About 355 MB.
   words:  Whisper (English), writes real words like dictation (Say the word, dictation, for older kids).
           On the graphics chip (WebGPU) when the device has one: Whisper base, about 130 MB, about 0.3 s a check
           on a desktop PC. Otherwise on the processor: Whisper tiny, about 40 MB, about 2 s a check there.
           (The sounds model was slower on the graphics chip, 1.1 s against 0.7 s, so it stays on the processor.)
   Each model lists what to try, in order. */
export const MODELS = {
  sounds: { mb: 355, tries: [{ id: 'robg/speako-phoneme-recognizer', device: 'wasm', dtype: 'q8' }] },
  words: { mb: 130, tries: [
    { id: 'onnx-community/whisper-base.en', device: 'webgpu', dtype: { encoder_model: 'fp32', decoder_model_merged: 'q4' }, one: true },
    { id: 'Xenova/whisper-tiny.en', device: 'wasm', dtype: 'q8' },
  ] },
};
const MODEL = MODELS.sounds.tries[0].id;

/* ---------- the speech models, in background workers ---------- */
/* Several workers can each hold a copy of a model, so pieces are checked side by side instead of in a line.
   Each copy needs its own memory, so the number is a setting (1 to 3). The first worker downloads the model;
   the others load it from the saved copy once the first is ready. When more pieces are waiting than there
   are free workers, the newest is checked first, and a piece that has waited longer than the limit is skipped
   (it's old news by then). */
const WORKER_SRC = `
import { pipeline, env } from '${LIB}';
env.allowLocalModels = false;
let asr = null, loading = null, used = null;
async function tryLoad(tries) {
  let last = null;
  for (const t of tries) {
    if (t.device === 'webgpu') { try { if (!navigator.gpu || !(await navigator.gpu.requestAdapter())) continue; } catch (e) { continue; } }
    try {
      asr = await pipeline('automatic-speech-recognition', t.id, { dtype: t.dtype, device: t.device,
        progress_callback: e => { if (e.status === 'progress' && e.total > 1e6) postMessage({ type: 'progress', file: e.file, loaded: e.loaded, total: e.total }); } });
      used = t;
      try { await asr(new Float32Array(16000)); } catch (e) {}   // warm-up: the first check is slow (5 s on the graphics chip)
      return;
    } catch (e) { last = e; }
  }
  throw last || new Error('No way to run this model on this device');
}
function load(tries) {
  if (asr) return Promise.resolve();
  if (!loading) loading = tryLoad(tries).catch(err => { loading = null; throw err; });
  return loading;
}
self.onmessage = async e => {
  const m = e.data;
  try {
    if (m.type === 'load') { await load(m.tries); postMessage({ type: 'ready', device: used.device, id: used.id, one: !!used.one }); }
    else if (m.type === 'run') {
      const t0 = performance.now(), out = await asr(m.audio);
      postMessage({ type: 'result', id: m.id, text: (out.text || '').trim(), ms: Math.round(performance.now() - t0) });
    }
  } catch (err) { postMessage({ type: 'error', id: m.id, message: String(err && err.message || err) }); }
};`;
// status messages: { kind, state: 'loading'|'downloading'|'ready'|'error', loaded, total, workers, wanted, message, note }
const statusFns = new Set();
export const onModelStatus = fn => { statusFns.add(fn); return () => statusFns.delete(fn); };
let wanted = 2, maxWait = 6000, nextId = 1, srcUrl = null;
const P0 = {};
function poolOf(kind = 'sounds') {
  if (!MODELS[kind]) throw new Error('No model called ' + kind);
  return P0[kind] || (P0[kind] = { kind, pool: [], waiting: [], readyP: null, readyRes: null, readyRej: null, files: {} });
}
const readyCount = P => P.pool.filter(x => x.ready).length;
const tell = (P, st) => statusFns.forEach(f => f({ kind: P.kind, ...st }));
const tellReady = P => tell(P, { state: 'ready', workers: readyCount(P), wanted: Math.min(wanted, P.max || 3), device: P.device, model: P.modelId });
function spawn(P) {
  srcUrl = srcUrl || URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
  const x = { w: new Worker(srcUrl, { type: 'module' }), ready: false, job: null };
  let last = 0;
  x.w.onmessage = e => {
    const m = e.data;
    if (m.type === 'progress') {
      if (readyCount(P)) return;
      P.files[m.file || '?'] = [m.loaded, m.total];       // the words model comes in two files
      if (Date.now() - last > 400) { last = Date.now(); const f = Object.values(P.files); tell(P, { state: 'downloading', loaded: f.reduce((a, v) => a + v[0], 0), total: f.reduce((a, v) => a + v[1], 0) }); }
    }
    else if (m.type === 'ready') {
      x.ready = true; P.device = m.device; P.modelId = m.id;
      if (m.one) P.max = 1;          // on the graphics chip one copy is enough (copies would share it anyway)
      tellReady(P);
      if (P.readyRes) { P.readyRes(); P.readyRes = P.readyRej = null; }
      grow(P); pump(P);
    }
    else if (m.type === 'result' || m.type === 'error') {
      const j = x.job; x.job = null;
      if (m.type === 'error' && !x.ready) { fail(P, x, m.message); return; }
      if (j && j.id === m.id) m.type === 'result' ? j.res({ text: m.text, ms: m.ms, waited: j.started - j.t0 }) : j.rej(new Error(m.message));
      pump(P);
    }
  };
  x.w.onerror = e => fail(P, x, e.message || 'worker failed');
  P.pool.push(x);
  x.w.postMessage({ type: 'load', tries: MODELS[P.kind].tries });
  return x;
}
// a worker that can't load (often: not enough memory for another copy) is dropped; the others carry on
function fail(P, x, message) {
  const i = P.pool.indexOf(x); if (i >= 0) P.pool.splice(i, 1);
  try { x.w.terminate(); } catch (e) {}
  if (x.job) { x.job.rej(new Error(message)); x.job = null; }
  if (readyCount(P)) { P.max = readyCount(P); tell(P, { state: 'ready', workers: readyCount(P), wanted: P.max, note: "Couldn't start another copy of the model: " + message }); pump(P); return; }
  tell(P, { state: 'error', message });
  if (P.readyRej) { P.readyRej(new Error(message)); P.readyRes = P.readyRej = null; }
  P.readyP = null;
}
// start the next copy once the one before is ready (so the download only happens once)
function grow(P) {
  const want = Math.min(wanted, P.max || 3);
  if (P.pool.length < want && P.pool.every(x => x.ready)) spawn(P);
  while (P.pool.length > want) { const x = P.pool.find(y => !y.job) || P.pool[P.pool.length - 1]; P.pool.splice(P.pool.indexOf(x), 1); if (x.job) P.waiting.push(x.job); x.w.terminate(); }
}
export function setWorkers(n) { wanted = Math.max(1, Math.min(3, n | 0 || 1)); for (const P of Object.values(P0)) if (P.readyP) { grow(P); tellReady(P); } }
export function setMaxWait(ms) { maxWait = Math.max(1000, +ms || 6000); }
export const workerInfo = (kind = 'sounds') => { const P = poolOf(kind); return { ready: readyCount(P), wanted: Math.min(wanted, P.max || 3), busy: P.pool.filter(x => x.job).length, waiting: P.waiting.length }; };
// load a model (downloads it the first time)
export function loadModel(kind = 'sounds') {
  const P = poolOf(kind);
  if (P.readyP) return P.readyP;
  tell(P, { state: 'loading' });
  P.readyP = new Promise((res, rej) => { P.readyRes = res; P.readyRej = rej; });
  P.readyP.catch(() => {});
  if (!P.pool.length) spawn(P);
  return P.readyP;
}
// stop a model's workers and free their memory
export function unloadModel(kind = 'sounds') {
  const P = poolOf(kind);
  for (const x of P.pool) { try { x.w.terminate(); } catch (e) {} if (x.job) x.job.rej(new Error('stopped')); }
  P.pool = []; P.readyP = null; P.max = 0;
  tell(P, { state: 'off' });
}
function pump(P) {
  const now = performance.now();
  for (let i = P.waiting.length - 1; i >= 0; i--) if (now - P.waiting[i].t0 > maxWait) { const j = P.waiting.splice(i, 1)[0]; const e = new Error('skipped: waited too long'); e.skipped = true; j.rej(e); }
  for (const x of P.pool) {
    if (!x.ready || x.job || !P.waiting.length) continue;
    const j = P.waiting.pop();                       // newest first
    j.started = performance.now(); x.job = j;
    x.w.postMessage({ type: 'run', id: j.id, audio: j.audio });
  }
}
setInterval(() => { for (const P of Object.values(P0)) if (P.waiting.length) pump(P); }, 500);
export const queueLength = (kind = 'sounds') => poolOf(kind).waiting.length;
// a piece of audio (16 kHz Float32Array) -> { text (sounds or words), ms (checking), waited (ms in the queue) }
export function recognise(audio, kind = 'sounds') {
  const P = poolOf(kind);
  if (!P.readyP) loadModel(kind);
  return new Promise((res, rej) => { P.waiting.push({ id: nextId++, audio, t0: performance.now(), res, rej }); pump(P); });
}
// is the model already saved on this device? (without loading it)
export async function modelSaved(kind = 'sounds') {
  try {
    const c = await caches.open('transformers-cache'), keys = await c.keys();
    return MODELS[kind].tries.some(t => keys.some(r => r.url.includes(t.id) && r.url.includes('.onnx')));
  } catch (e) { return false; }
}

/* ---------- listening ---------- */
// the microphone is read on the audio thread, so nothing on the page can make it skip
const WORKLET_SRC = `class Grab extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(${FRAME}); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0]; if (!ch) return true;
    for (let i = 0; i < ch.length; i++) { this.buf[this.n++] = ch[i]; if (this.n === ${FRAME}) { this.port.postMessage(this.buf.slice(0)); this.n = 0; } }
    return true;
  }
}
registerProcessor('grab', Grab);`;
// does this frame sound like a voice (a steady pitch between 80 and 500 Hz)? Taps, bumps and hiss don't.
function voiced(f) {
  let best = 0;
  for (let lag = 32; lag <= 200; lag += 2) {
    let r = 0, a = 0, b = 0;
    for (let i = 0; i + lag < f.length; i++) { const x = f[i], y = f[i + lag]; r += x * y; a += x * x; b += y * y; }
    const c = r / (Math.sqrt(a * b) || 1); if (c > best) best = c;
  }
  return best > 0.5;
}
/* createListener({ onLevel(rms, on, speaking), onPiece(audio, info), onSkip(info), gapMs, maxMs })
   Cuts out each piece of speech, one per word or cluster of sounds: it starts when the sound rises well above
   the room's quiet level (keeping ~250 ms from before) and ends after a short quiet gap (gapMs, 160 ms), at a
   dip of 130 ms or more between words in running speech (shorter dips are inside a word: "ba-na-na"), or at
   maxMs (2 s). Pieces with almost no voice in them (taps, bumps)
   go to onSkip straight away instead of the model. info = { dur, start, end, talking, why } (ms; talking: the
   tablet was speaking during the piece). */
export function createListener({ onLevel = () => {}, onPiece = () => {}, onSkip = () => {}, gapMs = 160, maxMs = 2000 } = {}) {
  let ctx = null, stream = null, node = null, src = null;
  let ring = [], speech = null, floorRms = 0.003, quiet = 0, dip = 0, muteUntil = 0, talking = false, talkEnd = 0;
  const PRE = 8;
  function begin(pre) { speech = { frames: [...pre], loud: 0, voiced: 0, peak: 0, lastLoud: pre.length, start: performance.now() - pre.length * FMS, talking }; quiet = 0; dip = 0; }
  function finish(why) {
    const s = speech; speech = null;
    const keep = Math.min(s.frames.length, s.lastLoud + 1 + 3);          // drop the quiet tail (quicker to check)
    const info = { dur: Math.round(keep * FMS), start: s.start, end: performance.now(), talking: s.talking || talking || performance.now() - talkEnd < 300, why };
    if (s.voiced < 3) { onSkip({ ...info, why: 'noise' }); return; }
    const a = new Float32Array(keep * FRAME); for (let i = 0; i < keep; i++) a.set(s.frames[i], i * FRAME);
    onPiece(a, info);
  }
  function frame(f) {
    let e = 0; for (let i = 0; i < f.length; i++) e += f[i] * f[i];
    const rms = Math.sqrt(e / f.length), now = performance.now();
    if (!speech) floorRms = rms < floorRms ? Math.max(rms, 0.0015) : floorRms * 0.985 + rms * 0.015;
    const on = Math.max(floorRms * 4, 0.012), off = on * 0.6;
    onLevel(rms, on, !!speech);
    if (now < muteUntil) { ring = []; speech = null; return; }
    ring.push(f); if (ring.length > PRE) ring.shift();
    if (!speech) { if (rms > on) begin(ring.slice(0, -1)); else return; }
    const s = speech;
    s.frames.push(f);
    if (rms > on) { s.loud++; s.lastLoud = s.frames.length - 1; if (voiced(f)) s.voiced++; }
    s.peak = Math.max(s.peak * 0.97, rms);
    quiet = rms > off ? 0 : quiet + 1;
    dip = rms < s.peak * 0.25 ? dip + 1 : 0;
    const dur = s.frames.length * FMS;
    if (quiet * FMS >= gapMs) finish('gap');
    else if (dip >= 4 && dur > 500) { finish('dip'); }   // a dip of 130 ms between words; shorter dips are inside a word
    else if (dur >= maxMs) { finish('long'); if (rms > on) begin(ring.slice(-2)); }
  }
  return {
    async start() {
      if (ctx) return;
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      ctx = new AudioContext({ sampleRate: SR });
      src = ctx.createMediaStreamSource(stream);
      try {
        await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'text/javascript' })));
        node = new AudioWorkletNode(ctx, 'grab'); node.port.onmessage = e => frame(e.data);
        src.connect(node);
      } catch (err) {                       // older browsers: the old way
        node = ctx.createScriptProcessor(FRAME, 1, 1);
        node.onaudioprocess = e => frame(new Float32Array(e.inputBuffer.getChannelData(0)));
        src.connect(node); node.connect(ctx.destination);
      }
    },
    stop() {
      if (node) node.disconnect(); if (src) src.disconnect();
      if (stream) stream.getTracks().forEach(t => t.stop()); if (ctx) ctx.close();
      ctx = stream = node = src = null; speech = null; ring = [];
    },
    // ignore everything for a while (the tablet is talking)
    mute(ms) { muteUntil = Math.max(muteUntil, performance.now() + ms); speech = null; ring = []; },
    unmuteSoon(ms = 300) { muteUntil = performance.now() + ms; },
    // or keep listening while it talks, and mark the pieces heard meanwhile
    talking(onOff) { talking = onOff; if (speech && onOff) speech.talking = true; if (!onOff) talkEnd = performance.now(); },
    get on() { return !!ctx; },
  };
}

/* ---------- matching sounds ---------- */
// costs, tuned on examples: "nana", "bana", "mana" score 63 to 86% against "banana";
// "cucumber", "ball", "cookie", "dog", "daddy" score 31 to 53%
const VOWELS = 'iɪeɛæɑɔʌəɚɝouʊaɐɒɜy';
const GROUPS = ['mnŋ', 'pb', 'td', 'kgʔ', 'bdg', 'ptk', 'fvθð', 'szʃʒ', 'ʧʤ', 'lɹrw', 'jiɪ', 'hʔ'];
const C = { vv: 0.45, grp: 0.5, cc: 1.2, cv: 1.2, dropV: 1, dropC: 1.3, early: 0.7, add: 0.8, dropR: 0.3 };
const isV = c => VOWELS.includes(c);
function sub(a, b) {
  if (a === b) return 0;
  if (isV(a) && isV(b)) return C.vv;
  if (isV(a) !== isV(b)) return C.cv;
  return GROUPS.some(g => g.includes(a) && g.includes(b)) ? C.grp : C.cc;
}
export const units = t => [...String(t).replace(/[\sːˈˌ.]/g, '')];
/* How well is the word (the reference) found in what was heard? 0 to 1.
   Extra sounds before and after the word are free (babble around it). Leaving out sounds from the first half
   of the word costs less ("nana" for "banana"), and so does leaving out an r after a vowel (NZ "car" = "kɑ");
   other sounds left out, added or swapped cost as set above. */
export function match(heardTxt, refTxt) {
  const h = units(heardTxt), r = units(refTxt), n = r.length, m = h.length;
  if (!n || !m) return 0;
  const weight = i => isV(r[i]) ? C.dropV : C.dropC;
  const drop = i => r[i] === 'ɹ' && i > 0 && isV(r[i - 1]) ? C.dropR : weight(i) * (i < Math.ceil(n / 2) ? C.early : 1);
  let prev = new Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    const cur = new Array(m + 1);
    cur[0] = prev[0] + drop(i - 1);
    for (let j = 1; j <= m; j++)
      cur[j] = Math.min(prev[j - 1] + sub(r[i - 1], h[j - 1]), prev[j] + drop(i - 1), cur[j - 1] + C.add);
    prev = cur;
  }
  let total = 0; for (let i = 0; i < n; i++) total += r[i] === 'ɹ' && i > 0 && isV(r[i - 1]) ? C.dropR : weight(i);
  return Math.max(0, 1 - Math.min(...prev) / total);
}
// best score against several references: { score, ref }
export const bestMatch = (heard, refs) => refs.filter(Boolean).reduce((b, r) => { const s = match(heard, r); return s > b.score ? { score: s, ref: r } : b; }, { score: 0, ref: null });

// how each built-in word sounds (from the CMU pronouncing dictionary, written the way the model writes sounds)
export const REF_PHONES = {"cup": "kʌp", "eyes": "aɪz", "eating": "itɪŋ", "T. rex": "ti ɹɛks", "red": "ɹɛd", "shoes": "ʃuz", "car": "kɑɹ", "apple": "æpəl", "up the ladder": "ʌp ðə lædɚ", "happy": "hæpi", "horse": "hɔɹs", "slide": "slaɪd", "hot": "hɑt", "Daddy": "dædi", "Mummy": "mʌmi", "orange": "ɔɹənʤ", "banana": "bənænə", "down the slide": "daʊn ðə slaɪd", "cold": "koʊld", "bus": "bʌs", "ladder": "lædɚ", "cow": "kaʊ", "nose": "noʊz", "brontosaurus": "bɹɔntəsɔɹəs", "hat": "hæt", "drinking": "dɹɪŋkɪŋ", "sad": "sæd", "spoon": "spun", "sleeping": "slipɪŋ", "yellow": "jɛloʊ", "carrot": "kæɹət", "triceratops": "tɹaɪsɛɹətɔps", "angry": "æŋgɹi", "jumper": "ʤʌmpɚ", "pig": "pɪg", "mouth": "maʊθ", "truck": "tɹʌk", "plate": "pleɪt", "on the swing": "ɑn ðə swɪŋ", "Brother": "bɹʌðɚ", "open": "oʊpən", "swing": "swɪŋ", "running": "ɹʌnɪŋ", "bike": "baɪk", "closed": "kloʊzd", "rice cracker": "ɹaɪs kɹækɚ", "ears": "ɪɹz", "bread": "bɹɛd", "stegosaurus": "stɛgəsɔɹəs", "green": "gɹin", "surprised": "sɚpɹaɪzd", "sheep": "ʃip", "Sister": "sɪstɚ", "bowl": "boʊl", "socks": "sɑks", "scared": "skɛɹd", "blue": "blu", "seesaw": "sisɔ", "across the bridge": "əkɹɔs ðə bɹɪʤ", "cheese": "ʧiz", "pants": "pænts", "train": "tɹeɪn", "jumping": "ʤʌmpɪŋ", "sandwich": "sændwɪʧ", "hands": "hændz", "dog": "dɔg", "bed": "bɛd", "full": "fʊl", "plane": "pleɪn", "sleepy": "slipi", "sitting": "sɪtɪŋ", "jacket": "ʤækət", "empty": "ɛmpti", "roundabout": "ɹaʊndəbaʊt", "bath": "bæθ", "egg": "ɛg", "cat": "kæt", "purple": "pɝpəl", "feet": "fit", "through the tunnel": "θɹu ðə tʌnəl", "t-shirt": "ti ʃɝt", "washing": "wɑʃɪŋ", "grapes": "gɹeɪps", "duck": "dʌk", "pink": "pɪŋk", "tummy": "tʌmi", "boat": "boʊt", "toothbrush": "tuθbɹəʃ", "silly": "sɪli", "wet": "wɛt", "monkey bars": "mʌŋki bɑɹz", "dirty": "dɝti", "chair": "ʧɛɹ", "hair": "hɛɹ", "reading": "ɹidɪŋ", "beans": "binz", "chicken": "ʧɪkən", "brown": "bɹaʊn", "worried": "wɝid", "strawberry": "stɹɔbɛɹi", "digger": "dɪgɚ", "bridge": "bɹɪʤ", "brushing teeth": "bɹʌʃɪŋ tiθ", "tunnel": "tʌnəl", "ball": "bɔl", "clean": "klin", "peas": "piz", "watermelon": "wɔtɚmɛlən", "black": "blæk", "rabbit": "ɹæbət", "crying": "kɹaɪɪŋ", "fire engine": "faɪɚ ɛnʤən", "fish": "fɪʃ", "book": "bʊk", "pizza": "pitsə", "peanuts": "pinəts", "white": "waɪt", "tractor": "tɹæktɚ", "broccoli": "bɹɑkəli", "frog": "fɹɑg", "door": "dɔɹ", "ferry": "fɛɹi", "milk": "mɪlk", "towel": "taʊəl", "bird": "bɝd", "snackaball": "snækəbɔl", "sandpit": "sændpɪt", "in the sandpit": "ɪn ðə sændpɪt", "pterodactyl": "tɛɹədæktəl", "ankylosaurus": "æŋkəloʊsɔɹəs", "chickpeas": "ʧɪkpiz", "pyjamas": "pəʤɑməz"};
export const refFor = label => REF_PHONES[label] || REF_PHONES[String(label).toLowerCase()] || null;

/* ---------- reading the sounds ---------- */
// IPA written in plain letters, split into beats: bɪnænə -> "bi-na-nuh". Approximate, for reading at a glance.
const TWO = { 'eɪ': 'ay', 'aɪ': 'eye', 'aʊ': 'ow', 'ɔɪ': 'oy', 'oʊ': 'oh', 'tʃ': 'ch', 'dʒ': 'j' };
const ONE = { b: 'b', d: 'd', g: 'g', 'ɡ': 'g', k: 'k', p: 'p', t: 't', m: 'm', n: 'n', 'ŋ': 'ng', f: 'f', v: 'v', 'θ': 'th', 'ð': 'th',
  s: 's', z: 'z', 'ʃ': 'sh', 'ʒ': 'zh', 'ʧ': 'ch', 'ʤ': 'j', h: 'h', l: 'l', 'ɫ': 'l', 'ɹ': 'r', r: 'r', 'ɾ': 'd', w: 'w', j: 'y', 'ʔ': '', x: 'kh',
  i: 'ee', 'ɪ': 'i', e: 'ay', 'ɛ': 'e', 'æ': 'a', 'ɑ': 'ah', 'ɒ': 'o', 'ɔ': 'aw', 'ʌ': 'u', 'ə': 'uh', 'ɐ': 'uh', 'ɚ': 'er', 'ɝ': 'er', 'ɜ': 'er',
  o: 'oh', u: 'oo', 'ʊ': 'oo', a: 'ah', y: 'ew' };
export function respell(ipa) {
  return String(ipa || '').replace(/[ːˈˌ.]/g, '').split(/\s+/).filter(Boolean).map(word => {
    const t = []; const ch = [...word];
    for (let i = 0; i < ch.length; i++) {
      const two = ch[i] + (ch[i + 1] || '');
      if (TWO[two]) { t.push({ s: TWO[two], v: isV(ch[i]) }); i++; }
      else if (ch[i] in ONE) { if (ONE[ch[i]]) t.push({ s: ONE[ch[i]], v: isV(ch[i]) }); }
      else t.push({ s: ch[i], v: false });
    }
    const vi = t.map((x, i) => x.v ? i : -1).filter(i => i >= 0);
    const cut = new Set();
    for (let k = 0; k + 1 < vi.length; k++) {
      const c = vi[k + 1] - vi[k] - 1;                 // consonants between two vowels
      cut.add(c <= 1 ? vi[k] + 1 : vi[k] + 2);         // V-CV, or VC-CV
    }
    return t.map((x, i) => (cut.has(i) ? '-' : '') + x.s).join('');
  }).join(' ');
}
// which words does this sound most like? -> [[label, score]], best first. Scored both ways, so a short word
// hidden inside a long piece doesn't win.
export function closest(heard, entries = Object.entries(REF_PHONES), n = 3) {
  if (!units(heard).length) return [];
  const best = {};
  for (const [label, ref] of entries) { if (!ref) continue; const sc = (match(heard, ref) + match(ref, heard)) / 2; if (!(label in best) || sc > best[label]) best[label] = sc; }
  return Object.entries(best).sort((a, b) => b[1] - a[1]).slice(0, n);
}

/* ---------- matching words (dictation) ---------- */
const norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
function lev(a, b) {
  const m = a.length, n = b.length; if (!m || !n) return Math.max(m, n);
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
const sim = (a, b) => 1 - lev(a, b) / Math.max(a.length, b.length, 1);
/* How close is what was written to the word, 0 to 1? Looks for the word anywhere in what was heard ("it's a
   banana" counts), by spelling, and by sound when both are words with known sounds ("bandana" is close to
   banana in spelling, "nana" is close in sound). */
export function wordScore(text, label) {
  const H = norm(text).split(' ').filter(Boolean), T = norm(label);
  if (!H.length || !T) return 0;
  const tn = T.split(' ').length, tRef = refFor(label);
  let best = 0;
  for (let w = Math.max(1, tn - 1); w <= tn + 1; w++)
    for (let i = 0; i + w <= H.length; i++) {
      const win = H.slice(i, i + w).join(' ');
      let sc = sim(win, T);
      const hRef = tRef && refFor(win);
      if (hRef) sc = Math.max(sc, (match(hRef, tRef) + match(tRef, hRef)) / 2);
      if (sc > best) best = sc;
    }
  return best;
}
// which app words is this closest to? -> [[label, score]]
export function closestWords(text, labels = Object.keys(REF_PHONES), n = 3) {
  if (!norm(text)) return [];
  const best = {};
  for (const l of labels) { const sc = wordScore(text, l); if (!(l in best) || sc > best[l]) best[l] = sc; }
  return Object.entries(best).sort((a, b) => b[1] - a[1]).slice(0, n);
}

/* ---------- the live list: one line per piece heard ---------- */
export const LIVE_CSS = `
.live { display: grid; gap: 6px; align-content: start; }
.live .ln { border-radius: 12px; padding: 8px 12px; background: rgba(127,127,127,.12); }
.live .ln.ok { background: rgba(47,158,90,.25); } .live .ln.miss { background: rgba(192,80,58,.18); }
.live .ln.dim { opacity: .55; padding: 4px 12px; font-size: 13px; }
.live .top { display: flex; gap: 12px; align-items: baseline; flex-wrap: wrap; }
.live .ipa { font: 700 26px/1.2 "Noto Sans", "DejaVu Sans", "Segoe UI", system-ui, sans-serif; }
.live .plain { font: 800 24px/1.2 system-ui, sans-serif; }
.live .verdict { margin-left: auto; font: 800 18px system-ui, sans-serif; white-space: nowrap; }
.live .sub { font-size: 14px; opacity: .85; }
.live .wait { font: 600 20px system-ui, sans-serif; opacity: .7; }`;
const P = v => Math.round(v * 100) + '%', S1 = ms => (ms / 1000).toFixed(1) + ' s';
// p = { kind: 'sounds'|'words', state: 'wait'|'done'|'skipped'|'noise'|'error', dur, phones, text (words), target: { label, score, need, ok }, closest, waited, ms, talking, msg }
export function lineHTML(p) {
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const talk = p.talking ? ' · 🔈 while the tablet talked' : '';
  if (p.state === 'noise') return `<div class="ln dim">· ${S1(p.dur)} of sound with no voice, ignored${talk}</div>`;
  if (p.state === 'skipped') return `<div class="ln dim">· ${S1(p.dur)} piece skipped (newer ones were checked first)${talk}</div>`;
  if (p.state === 'error') return `<div class="ln dim">· ${e(p.msg)}</div>`;
  if (p.state === 'wait') return `<div class="ln"><span class="wait">… checking ${S1(p.dur)} piece</span><div class="sub">${p.queue ? p.queue + ' waiting' : ''}${talk}</div></div>`;
  const t = p.target;
  return `<div class="ln ${t ? (t.ok ? 'ok' : 'miss') : ''}">
    <div class="top">${p.kind === 'words' ? `<span class="plain">${p.text ? '“' + e(p.text) + '”' : '(nothing)'}</span>`
      : `<span class="plain">${e(respell(p.phones) || '(nothing)')}</span><span class="ipa">${e(p.phones || '')}</span>`}
      ${t ? `<span class="verdict">${t.ok ? '✓' : '✗'} ${e(t.label)} ${P(t.score)} <small>/ ${P(t.need)}</small></span>` : ''}</div>
    <div class="sub">${p.closest && p.closest.length ? 'Sounds most like: ' + p.closest.map(([l, s]) => `${e(l)} ${P(s)}`).join(' · ') : ''}</div>
    <div class="sub">${S1(p.dur)} piece · waited ${S1(p.waited || 0)} · checked in ${S1(p.ms || 0)}${talk}${p.note ? ' · ' + e(p.note) : ''}</div></div>`;
}
