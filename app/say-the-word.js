/* Say the word: both games (speech therapy and dictation). */
'use strict';

/* One big picture. The tablet says the word once and then listens all the time (listen-engine.js). Each piece
   it hears (one per word or cluster of sounds) is turned into sounds by the speech model in background workers,
   side by side, and compared with the word: its dictionary sounds, the word's recording and versions caught
   before. Close enough gets praise. Each miss lowers the match needed (S.sayStart, less S.sayStep a miss, never
   below S.sayFloor). It only says the word again after quiet: S.sayRemind seconds, then twice and three times
   that; touching the picture says it too. After S.sayGiveUp seconds it says the word and moves on.
   The live list on the right shows every piece: its sounds in plain letters and IPA, the match against the word,
   the closest app words and the timings, so grown-ups can see it working and set how lenient it is. */
let LE = null, listener = null;
const modelStates = { sounds: { state: 'off' }, words: { state: 'off' } };
const KIND_GAME = { sounds: 'gameSay', words: 'gameWords' };
async function engine() {
  if (LE) return LE;
  LE = await import('../listen-engine.js?v=111');
  LE.setWorkers(1);      // one copy of each model while it waits; the rest while Say the word is being played (they're hundreds of MB each)
  LE.onModelStatus(st => { modelStates[st.kind] = st; renderSayState(); });
  return LE;
}
const sayReady = (kind = 'sounds') => modelStates[kind].state === 'ready';
// get the model going in the background (it's on the tablet once downloaded)
async function warmSay() {
  for (const kind of ['sounds', 'words']) {
    if (!S[KIND_GAME[kind]]) continue;
    try { const e = await engine(); if (await e.modelSaved(kind)) e.loadModel(kind).catch(() => {}); } catch (err) {}
  }
}
let lastHeard = 0;      // when it last heard someone (performance.now)
async function ensureListener() {
  const e = await engine(); e.setWorkers(S.sayWorkers);
  if (!listener) listener = e.createListener({
    onLevel: (rms, on, speaking) => { if (speaking) lastHeard = performance.now(); const m = $('#sayMic'); if (m) m.classList.toggle('hearing', speaking); },
    onPiece: sayPiece,
    onSkip: info => { lastHeard = performance.now(); if (quiz && quiz.game === 'say' && !quiz.done) liveAdd({ kind: quiz.kind, state: 'noise', ...info }); },
  });
  if (!listener.on) await listener.start();
  return listener;
}
// say something; it keeps listening if S.sayListenTalk (and marks what it heard meanwhile), otherwise it stops
let talkingNow = false;
async function talk(fn) {
  talkingNow = true;
  if (listener) S.sayListenTalk ? listener.talking(true) : listener.mute(60000);
  try { await fn(); } finally {
    talkingNow = false;
    if (listener) S.sayListenTalk ? listener.talking(false) : listener.unmuteSoon(300);
    lastHeard = Math.max(lastHeard, performance.now());     // quiet is counted from the end of what it said
  }
}
// what the word is compared with: dictionary sounds, sounds of its recording, versions caught before
async function sayRefs(w) {
  const refs = [];
  const d = LE && LE.refFor(w.label); if (d) refs.push(d);
  if (w.wordAudio && !w.refPhones && sayReady('sounds')) {
    try { w.refPhones = (await LE.recognise(await blobTo16k(w.wordAudio))).text; await saveWord(w); } catch (err) {}
  }
  if (w.refPhones) refs.push(w.refPhones);
  for (const h of w.heardRefs || []) refs.push(h);
  return refs;
}
async function blobTo16k(blob) {
  const c = new AudioContext(), d = await c.decodeAudioData(await blob.arrayBuffer()); c.close();
  const off = new OfflineAudioContext(1, Math.ceil(d.duration * 16000), 16000), src = off.createBufferSource();
  src.buffer = d; src.connect(off.destination); src.start();
  return (await off.startRendering()).getChannelData(0);
}
// the words to name in "Sounds most like": every app word with known sounds, plus this group's recorded ones
function closestEntries() {
  const list = Object.entries(LE.REF_PHONES);
  for (const w of quizWords()) { if (w.refPhones) list.push([w.label, w.refPhones]); for (const h of w.heardRefs || []) list.push([w.label, h]); }
  return list;
}
const sayNeed = q => q.kind === 'words'
  ? Math.max(S.wordsFloor / 100, (S.wordsStart - S.wordsStep * q.misses) / 100)
  : Math.max(S.sayFloor / 100, (S.sayStart - S.sayStep * q.misses) / 100);
// how close one piece is to the word: sounds (speech therapy) or written words (dictation)
function scorePiece(q, text) {
  if (q.kind === 'words') return { score: LE.wordScore(text, q.target.label), ref: q.target.label };
  return LE.bestMatch(text, q.refs);
}
function closestFor(q, text) {
  if (q.kind === 'words') return LE.closestWords(text, [...new Set([...Object.keys(LE.REF_PHONES), ...quizWords().map(w => w.label)])]);
  return LE.closest(text, closestEntries());
}
let sayTimer = null;
async function nextSay(kind, round) {
  const all = quizWords();
  if (!all.length) { endBreak(); return; }
  const target = pickTarget(all);
  lastTargetId = target.id;
  const refs = kind === 'words' ? [target.label] : await sayRefs(target);
  if (quiz !== round) return;
  if (!refs.length) { breakGame = 'pick'; nextQuestion(); return; }   // nothing to compare with: pick the picture instead
  const q = quiz = { game: 'say', ready: true, kind, target, refs, wrong: 0, misses: 0, picks: [], heard: [], locked: true, start: Date.now(), caught: false, done: false, helps: 0 };
  $('#grid').innerHTML = '';
  $('#quiz').classList.remove('hidden'); $('#say').classList.remove('hidden');
  $('#say').classList.toggle('live', !!S.sayDebug);
  $('#sayDebug').classList.toggle('hidden', !S.sayDebug);
  const box = $('#sayPic').getBoundingClientRect().width || Math.min(innerHeight * 0.58, innerWidth * 0.46);
  $('#sayPic').innerHTML = picHTML(target, Math.floor(box * 0.6));
  $('#sayQ').textContent = "What's this?";
  $('#sayDots').innerHTML = '';
  $('#sayLive').innerHTML = '';
  sayHead();
  try { await ensureListener(); } catch (err) { sayHead('Microphone: ' + err.message); }
  if (quiz !== q) return;
  q.locked = false;                                  // listening from here, also while it says the word
  await talk(() => sayLine(pickLine('sayQ', S.sayQ, target) || '{targetTileName}', target));
  if (quiz !== q || q.done) return;
  q.start = Date.now();
  clearInterval(sayTimer);
  sayTimer = setInterval(() => sayTick(q), 500);
}
// says the word again only after enough quiet (S.sayRemind, then 2x and 3x that), and moves on in the end
async function sayTick(q) {
  if (quiz !== q || q.done || talkingNow || current === 'pin') return;
  if (Date.now() - q.start > Math.max(10, S.sayGiveUp) * 1000) { sayGiveUp(q); return; }
  const quietMs = performance.now() - lastHeard, gap = Math.max(3, S.sayRemind) * 1000 * Math.min(3, q.helps + 1);
  if (quietMs < gap) return;
  q.helps++;
  await talk(() => sayLine(pickLine('sayHint', S.sayHint, q.target) || '{targetTileName}', q.target));
  sayHead();
}
// touching the picture says the word (just the word)
onTap($('#sayPic'), () => {
  const q = quiz; if (!q || q.game !== 'say' || q.done || talkingNow) return;
  talk(() => sayLine('{targetTileName}', q.target));
});
const clearSayTimers = () => { clearInterval(sayTimer); sayTimer = null; };
async function sayPiece(audio, info) {
  lastHeard = performance.now();
  const q = quiz;
  if (!q || q.game !== 'say' || q.done || q.locked || current === 'pin') return;
  const dot = document.createElement('i'); dot.className = 'wait'; $('#sayDots').appendChild(dot);
  const kind = q.kind, line = liveAdd({ kind, state: 'wait', ...info, queue: LE.queueLength(kind) });
  let p;
  try { p = await LE.recognise(audio, kind); }
  catch (err) { dot.remove(); liveSet(line, err.skipped ? { kind, state: 'skipped', ...info } : { kind, state: 'error', msg: 'Model: ' + err.message }); return; }
  if (quiz !== q) { dot.remove(); line.remove(); return; }
  const base = { kind, state: 'done', ...info, ...p, phones: p.text, closest: closestFor(q, p.text) };
  if (q.done) { dot.remove(); liveSet(line, base); return; }
  const need = sayNeed(q), { score, ref } = scorePiece(q, p.text);
  if (info.talking) {     // heard while the tablet was talking: shown, but it may be the tablet's own voice, so it doesn't count
    dot.remove();
    liveSet(line, { ...base, target: { label: q.target.label, score, need, ok: false }, note: 'not counted (heard while the tablet talked)' });
    return;
  }
  const ok = score >= need;
  q.heard.push({ phones: p.text, score, need, ok, ref, ms: p.ms });
  liveSet(line, { ...base, target: { label: q.target.label, score, need, ok } });
  dot.className = ok ? 'yes' : 'no'; dot.textContent = ok ? '✓' : '';
  if (ok) sayCaught(q, p.text, score);
  else { q.misses++; q.wrong++; }
  sayHead();
}
// the live list: newest at the top
function liveAdd(p) {
  if (!S.sayDebug) return document.createElement('div');
  const box = $('#sayLive'), el = document.createElement('div');
  el.innerHTML = LE.lineHTML(p); el.className = 'lnwrap';
  box.prepend(el);
  while (box.children.length > 12) box.lastChild.remove();
  return el;
}
const liveSet = (el, p) => { if (el && S.sayDebug) el.innerHTML = LE.lineHTML(p); };
async function sayCaught(q, phones, score) {
  q.done = true; q.caught = true; clearSayTimers();
  // learn this way of saying it, when it was a strong match
  if (q.kind !== 'words' && score >= 0.85 && phones && !(q.target.heardRefs || []).includes(phones)) {
    q.target.heardRefs = [...(q.target.heardRefs || []), phones].slice(-6); saveWord(q.target);
  }
  chime(); burst($('#sayPic'));
  logAnswer();
  sayHead();
  await talk(() => sayPraise(q.target));
  await sleep(500);
  if (quiz !== q) return;
  breakLeft--; gameItemDone();
  $('#say').classList.add('hidden');
  if (breakLeft > 0) nextQuestion(); else endBreak();
}
async function sayGiveUp(q) {
  if (quiz !== q || q.done) return;
  q.done = true; clearSayTimers();
  q.wrong = Math.max(1, q.wrong);
  logAnswer();
  sayHead();
  await talk(() => sayLine(pickLine('sayEnd', S.sayEnd, q.target), q.target));
  await sleep(600);
  if (quiz !== q) return;
  breakLeft--; gameItemDone();
  $('#say').classList.add('hidden');
  if (breakLeft > 0) nextQuestion(); else endBreak();
}
function endSay() {
  clearSayTimers();
  $('#say').classList.add('hidden');
  if (listener && listener.on) listener.stop();
  if (LE) LE.setWorkers(1);
}
// for grown-ups: the word, what it needs now, and how the model copies are doing
function sayHead(msg) {
  const el = $('#sayHead'); if (!el || !S.sayDebug) return;
  const q = quiz && quiz.game === 'say' ? quiz : null;
  if (!q) { el.innerHTML = msg ? esc(msg) : ''; return; }
  const w = LE ? LE.workerInfo(q.kind) : { ready: 0, wanted: 0 };
  const pctv = v => Math.round(v * 100) + '%', W = q.kind === 'words';
  const [st, sp, fl] = W ? [S.wordsStart, S.wordsStep, S.wordsFloor] : [S.sayStart, S.sayStep, S.sayFloor];
  el.innerHTML = `<div><b>${esc(q.target.label)}</b> · ${W ? 'dictation: listening for the word' : 'speech therapy: compared with ' + esc(q.refs.map(r => LE.respell(r)).join(' / '))}</div>
    <div class="need">${q.done ? (q.caught ? '✓ Caught' : 'Moved on') : `Needs ${pctv(sayNeed(q))}`} <span style="font-weight:400;font-size:14px">(start ${st}%, −${sp}% a miss, ${q.misses} miss${q.misses === 1 ? '' : 'es'}, floor ${fl}%)</span></div>
    <div>Said the word ${q.helps + 1} time${q.helps ? 's' : ''} · ${w.ready} of ${w.wanted} model copies checking${S.sayListenTalk ? ' · listens while talking' : ''}</div>
    ${msg ? `<div>${esc(msg)}</div>` : ''}
    ${S.sayButtons ? '<div><button data-sd="ok">✓ Accept</button><button data-sd="skip">Skip</button></div>' : ''}`;
}
$('#sayDebug').addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-sd]'); if (!b) return; e.preventDefault();
  const q = quiz; if (!q || q.game !== 'say' || q.done) return;
  if (b.dataset.sd === 'ok') {
    const last = q.heard[q.heard.length - 1];
    if (last && !last.ok && last.phones && !(q.target.heardRefs || []).includes(last.phones)) { q.target.heardRefs = [...(q.target.heardRefs || []), last.phones].slice(-6); saveWord(q.target); }
    $('#sayDots').insertAdjacentHTML('beforeend', '<i class="yes">✓</i>');
    sayCaught(q, null, 0);
  } else sayGiveUp(q);
});
// styles for the live list come with the engine
engine().then(e => { const st = document.createElement('style'); st.textContent = e.LIVE_CSS; document.head.appendChild(st); }).catch(() => {});
