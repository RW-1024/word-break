/* The speed check: is the tablet keeping up, and what was going on when it wasn't. Always on, as it costs next to nothing.
   A little readout in the top right corner (S.speedShow) and a report on the Settings tab to copy and send.
   Each touch is timed from the finger to the change on the screen, by the browser itself; each drag by how often the screen
   was redrawn. Slow ones are kept (the last 60) with what was running at that moment. */
'use strict';

const SPEED = { touch: 200, gap: 180, keep: 60 };      // slow: this long (ms) from finger to screen, or a stop this long in a drag
const speedOpened = Date.now();
let speedLog = [], speedGames = 0, speedCopies = 1, speedSaveTimer = null;
const speedTotals = {};      // by how long the app has been open, and by game: { touches, slow, ms }
const speedCosts = {};       // the longest a call to the tablet has held everything up: speaking, sounds

/* ---------- what's running ---------- */
function speedRunning() {
  const on = [...new Set(GAMES.filter(g => g.engine).map(g => g.place))].filter(k => $(k).childElementCount > 0).map(() => quiz ? quiz.game : 'a game left over');
  if (quiz && !on.length) on.push(quiz.game);
  if (window.LittleWorld && LittleWorld.running && !LittleWorld.paused) on.push('Little World');
  if (!video.paused) on.push('a show');
  if (listener && listener.on) on.push('listening');
  return on;
}
// how many there should be: one thing at a time, and Say the word also listens
const speedNormal = () => listener && listener.on && quiz && quiz.game === 'say' ? 2 : 1;
function speedState() {
  const models = Object.entries(modelStates).filter(([, m]) => m.state !== 'off').map(([kind, m]) => `${kind} ${m.state}${m.workers ? ' x' + m.workers : ''}`);
  return { on: speedRunning(), screen: current, open: Math.round((Date.now() - speedOpened) / 60000), games: speedGames, models, copies: speedCopies,
    moving: document.getAnimations().length, pieces: document.querySelectorAll('body *').length, mb: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null,
    talking: 'speechSynthesis' in window ? (speechSynthesis.speaking ? 1 : 0) + (speechSynthesis.pending ? 1 : 0) : 0 };
}

/* ---------- timing ---------- */
function speedCount(name, ms, slow) { const t = speedTotals[name] || (speedTotals[name] = { touches: 0, slow: 0, ms: 0 }); t.touches++; t.ms += ms; if (slow) t.slow++; }
function speedNote(what, ms, slow, more) {
  if (document.hidden || current === 'parent') return;
  const mins = (Date.now() - speedOpened) / 60000;
  speedCount(mins < 10 ? 'open under 10 min' : mins < 30 ? 'open 10 to 30 min' : 'open over 30 min', ms, slow);
  speedCount('game: ' + (quiz ? quiz.game : current), ms, slow);
  speedLast = { ms, slow, at: Date.now() }; speedReadout();
  if (!slow) return;
  speedLog.push({ t: Date.now(), what, ms, ...more, ...speedState() }); if (speedLog.length > SPEED.keep) speedLog.shift();
  clearTimeout(speedSaveTimer); speedSaveTimer = setTimeout(() => put('kv', speedLog, 'speedLog').catch(() => {}), 3000);
}
let speedLast = null;
if (window.PerformanceObserver && PerformanceObserver.supportedEntryTypes.includes('event')) new PerformanceObserver(list => {
  for (const e of list.getEntries()) if (e.name === 'pointerdown')   // waited: before the game heard of it. worked: in the game. The rest is drawing
    speedNote('touch', Math.round(e.duration), e.duration >= SPEED.touch, { waited: Math.round(e.processingStart - e.startTime), worked: Math.round(e.processingEnd - e.processingStart) });
}).observe({ type: 'event', durationThreshold: 16 });
// a drag: every frame between the finger going down and up
let speedDrag = null;
addEventListener('pointerdown', () => {
  if (speedDrag || !quiz || document.hidden) return;
  const d = speedDrag = { start: performance.now(), last: 0, frames: 0, gap: 0, moved: 0 };
  const frame = t => { if (speedDrag !== d) return; if (d.last) d.gap = Math.max(d.gap, t - d.last); d.last = t; d.frames++; requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
}, true);
addEventListener('pointermove', () => { if (speedDrag) speedDrag.moved++; }, { capture: true, passive: true });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => {
  const d = speedDrag, ms = d && performance.now() - d.start; speedDrag = null;
  if (d && d.moved > 3 && ms > 250 && d.gap >= SPEED.gap) speedNote('drag', Math.round(d.gap), true, { perSecond: Math.round(d.frames / ms * 1000) });
}, true);
// speaking and sounds are handed to the tablet; if it's slow to take them, everything waits
function speedTime(owner, call, name) {
  const real = owner && owner[call]; if (!real) return;
  owner[call] = function (...given) { const t = performance.now(); try { return real.apply(this, given); } finally { const ms = Math.round(performance.now() - t); if (!(speedCosts[name] >= ms)) speedCosts[name] = ms; } };
}
if ('speechSynthesis' in window) { const voice = Object.getPrototypeOf(speechSynthesis); speedTime(voice, 'speak', 'starting to speak'); speedTime(voice, 'cancel', 'stopping speech'); }
speedTime(HTMLMediaElement.prototype, 'play', 'starting a sound');
// other copies of the app that are open on this tablet (a Chrome tab as well as the home screen one) answer this
if (window.BroadcastChannel) {
  const others = new BroadcastChannel('wordBreakCopies'), me = Math.random(); let heard = new Set();
  others.onmessage = e => { if (e.data.ask) others.postMessage({ here: me }); else heard.add(e.data.here); };
  const ask = () => { heard = new Set(); others.postMessage({ ask: true }); setTimeout(() => { speedCopies = 1 + heard.size; speedReadout(); }, 1000); };
  setTimeout(ask, 1000); setInterval(ask, 30000);
}

/* ---------- the readout: how many things are running, and how long the last touch took ---------- */
function speedReadout() {
  const el = $('#speedReadout'), off = !S.speedShow || current === 'parent';
  el.classList.toggle('hidden', off); if (off) return;
  const n = speedRunning().length, tooMany = n > speedNormal() || speedCopies > 1, slow = speedLast && speedLast.slow;
  el.textContent = `${n} on${speedCopies > 1 ? ` · ${speedCopies} copies open` : ''}${speedLast ? ` · ${speedLast.ms} ms` : ''}`;
  el.className = tooMany || slow ? 'bad' : '';
}
setInterval(() => { if (!document.hidden) speedReadout(); }, 1000);

/* ---------- the report, on the Settings tab ---------- */
function speedReport() {
  const s = speedState(), line = (name, t) => `${name}: ${t.touches} touches, ${t.slow} slow, ${Math.round(t.ms / t.touches)} ms on average`;
  const costs = Object.entries(speedCosts).map(([name, ms]) => `${name} ${ms} ms`);
  return [`Word Break speed report, ${new Date().toLocaleString()}`, `Version ${APP_VERSION}`,
    `Tablet: ${navigator.hardwareConcurrency || '?'} cores, ${navigator.deviceMemory || '?'} GB or more, ${innerWidth} x ${innerHeight} at ${devicePixelRatio}`, navigator.userAgent,
    `Open for ${s.open} min, ${s.games} games played, ${s.copies} ${s.copies === 1 ? 'copy' : 'copies'} of the app open`,
    `Speech models in memory: ${s.models.join(', ') || 'none'}`, `App memory ${s.mb} MB, ${s.pieces} things on the page`, `Longest hold-ups: ${costs.join(', ') || 'none yet'}`, '',
    ...Object.entries(speedTotals).map(([name, t]) => line(name, t)), '', `Slow moments (the last ${speedLog.length}):`,
    ...speedLog.slice().reverse().map(e => `${new Date(e.t).toLocaleString()}  ${e.what} ${e.ms} ms${e.what === 'touch' ? ` (waited ${e.waited}, game ${e.worked})` : ` stop, ${e.perSecond} frames a second`} | on: ${e.on.join(' + ') || 'nothing'} | open ${e.open} min, ${e.games} games | models: ${e.models.join(', ') || 'none'} | ${e.moving} moving, ${e.pieces} things, ${e.mb} MB${e.talking ? ' | talking' : ''}${e.copies > 1 ? ` | ${e.copies} copies open` : ''}`)].join('\n');
}
function renderSpeed() {
  $('#speedShow').checked = S.speedShow;
  $('#speedText').value = speedReport();
  $('#speedSum').textContent = speedLog.length ? `${speedLog.length} slow moment${speedLog.length === 1 ? '' : 's'} noted. Copy the report and send it to Claude.` : 'No slow moments noted yet.';
}
$('#speedShow').addEventListener('change', async e => { S.speedShow = e.target.checked; await saveSettings(); speedReadout(); });
$('#speedCopy').addEventListener('click', async () => {
  renderSpeed(); const box = $('#speedText');
  try { await navigator.clipboard.writeText(box.value); } catch (err) { box.select(); document.execCommand('copy'); }
  $('#speedCopied').textContent = 'Copied.'; setTimeout(() => $('#speedCopied').textContent = '', 3000);
});
$('#speedClear').addEventListener('click', async () => { speedLog = []; for (const k in speedTotals) delete speedTotals[k]; for (const k in speedCosts) delete speedCosts[k]; await put('kv', [], 'speedLog'); renderSpeed(); });
