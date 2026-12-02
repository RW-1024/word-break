// Word Break listening engine: listens all the time and hands each piece of speech to a speech model that
// runs in a background worker, so listening never pauses while a piece is being checked.
// Used by the Say it game (index.html) and the listening test (listen.html).

const SR = 16000, FRAME = 1024;          // 64 ms frames at 16 kHz
const MODEL = 'robg/speako-phoneme-recognizer';
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';

/* ---------- the speech model, in a worker ---------- */
const WORKER_SRC = `
import { pipeline, env } from '${LIB}';
env.allowLocalModels = false;
let asr = null, loading = null;
function load() {
  if (asr) return Promise.resolve();
  if (!loading) loading = pipeline('automatic-speech-recognition', '${MODEL}', { dtype: 'q8', device: 'wasm',
    progress_callback: e => { if (e.status === 'progress' && e.total > 1e6) postMessage({ type: 'progress', loaded: e.loaded, total: e.total }); } })
    .then(p => { asr = p; }).catch(err => { loading = null; throw err; });
  return loading;
}
self.onmessage = async e => {
  const m = e.data;
  try {
    if (m.type === 'load') { await load(); postMessage({ type: 'ready' }); }
    else if (m.type === 'run') {
      await load();
      const t0 = performance.now(), out = await asr(m.audio);
      postMessage({ type: 'result', id: m.id, text: (out.text || '').trim(), ms: Math.round(performance.now() - t0) });
    }
  } catch (err) { postMessage({ type: 'error', id: m.id, message: String(err && err.message || err) }); }
};`;
let worker = null, nextId = 1, readyP = null;
const pending = new Map();
const statusFns = new Set();
export const onModelStatus = fn => { statusFns.add(fn); return () => statusFns.delete(fn); };
const tell = s => statusFns.forEach(f => f(s));
function getWorker() {
  if (worker) return worker;
  worker = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' })), { type: 'module' });
  let last = 0;
  worker.onmessage = e => {
    const m = e.data;
    if (m.type === 'progress') { if (Date.now() - last > 400) { last = Date.now(); tell({ state: 'downloading', loaded: m.loaded, total: m.total }); } }
    else if (m.type === 'ready') { tell({ state: 'ready' }); const p = pending.get('load'); if (p) { pending.delete('load'); p.res(); } }
    else if (m.type === 'result') { const p = pending.get(m.id); if (p) { pending.delete(m.id); p.res({ text: m.text, ms: m.ms }); } }
    else if (m.type === 'error') {
      const p = pending.get(m.id ?? 'load') || pending.get('load');
      tell({ state: 'error', message: m.message });
      if (p) { pending.delete(m.id ?? 'load'); p.rej(new Error(m.message)); }
      if (m.id == null) readyP = null;
    }
  };
  worker.onerror = e => { tell({ state: 'error', message: e.message || 'worker failed' }); for (const [k, p] of pending) p.rej(new Error('worker failed')); pending.clear(); readyP = null; };
  return worker;
}
// load the model (downloads it the first time, about 355 MB)
export function loadModel() {
  if (readyP) return readyP;
  tell({ state: 'loading' });
  readyP = new Promise((res, rej) => { pending.set('load', { res, rej }); getWorker().postMessage({ type: 'load' }); });
  readyP.catch(() => { readyP = null; });
  return readyP;
}
let queued = 0;
export const queueLength = () => queued;
// turn a piece of audio (16 kHz Float32Array) into sounds; pieces are checked one after another
export function recognise(audio) {
  const id = nextId++; queued++;
  return new Promise((res, rej) => {
    pending.set(id, { res: v => { queued--; res(v); }, rej: e => { queued--; rej(e); } });
    getWorker().postMessage({ type: 'run', id, audio }, []);
  });
}
// is the model already saved on this device? (without loading it)
export async function modelSaved() {
  try {
    const c = await caches.open('transformers-cache');
    return (await c.keys()).some(r => r.url.includes(MODEL) && r.url.includes('.onnx'));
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
/* createListener({ onLevel(rms, onLevel, speaking), onPiece(audio) })
   Cuts out each piece of speech: it starts when the sound rises well above the room's quiet level (keeping
   ~250 ms from before) and ends after ~0.4 s of quiet, or at 3.5 s. Pieces shorter than ~0.2 s of voice
   are ignored. */
export function createListener({ onLevel = () => {}, onPiece = () => {} } = {}) {
  let ctx = null, stream = null, node = null, src = null;
  let ring = [], speech = null, floorRms = 0.003, quiet = 0, muteUntil = 0;
  function frame(f) {
    let e = 0; for (let i = 0; i < f.length; i++) e += f[i] * f[i];
    const rms = Math.sqrt(e / f.length), now = performance.now();
    if (!speech) floorRms = rms < floorRms ? Math.max(rms, 0.0015) : floorRms * 0.98 + rms * 0.02;
    const on = Math.max(floorRms * 4, 0.012), off = on * 0.6;
    onLevel(rms, on, !!speech);
    if (now < muteUntil) { ring = []; speech = null; return; }
    ring.push(f); if (ring.length > 4) ring.shift();
    if (!speech) { if (rms > on) { speech = { frames: [...ring], loud: 1 }; quiet = 0; } return; }
    speech.frames.push(f);
    if (rms > off) { quiet = 0; if (rms > on) speech.loud++; } else quiet++;
    if (quiet >= 6 || speech.frames.length * FRAME / SR > 3.5) {
      const s = speech; speech = null;
      if (s.loud >= 3) {
        const a = new Float32Array(s.frames.length * FRAME); s.frames.forEach((x, i) => a.set(x, i * FRAME));
        onPiece(a);
      }
    }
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
