/* The speed check: is the tablet keeping up, and what was going on when it wasn't. Always on, as it costs next to nothing.
   A little readout in the top right corner (S.speedShow) and a report on the Settings tab: all on one screen to take a photo of
   (speedPhoto), or as text to copy.
   Each touch is timed from the finger to the change on the screen, by the browser itself; each drag by how often the screen
   was redrawn. Slow ones are kept (the last 60) with what was running at that moment. */
'use strict';

const SPEED = { touch: 200, gap: 180, keep: 60 };      // slow: this long (ms) from finger to screen, or a stop this long in a drag
const speedOpened = Date.now();
let speedLog = [], speedGames = 0, speedCopies = 1, speedSaveTimer = null;
const speedTotals = {};      // by how long the app has been open, and by game: { touches, slow, ms }
const speedCosts = {};       // calls to the tablet that held everything up (speaking, sounds): { ms: the longest, over: how many took 50 ms or more }
let speedRecent = [];        // the last of those: { name, ms, at }
const speedStops = {};       // by game: { worst: the longest the screen stood still, count: how many times it did, frames, ms }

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
function speedCount(name, ms, slow) { const t = speedTotals[name] || (speedTotals[name] = { touches: 0, slow: 0, ms: 0, worst: 0 }); t.touches++; t.ms += ms; t.worst = Math.max(t.worst, ms); if (slow) t.slow++; }
const speedPlace = () => quiz ? quiz.game : current;
// how long the game on the screen has been there, in seconds
let speedRound = { quiz: null, at: 0 };
function speedInto() { if (speedRound.quiz !== quiz) speedRound = { quiz, at: performance.now() }; return quiz ? Math.round((performance.now() - speedRound.at) / 1000) : null; }
// what held things up in the last ms milliseconds
const speedCause = ms => speedRecent.filter(c => performance.now() - c.at < ms + 400).map(c => `${c.name} ${c.ms}`);
function speedNote(what, ms, slow, more) {
  if (document.hidden || current === 'parent') return;
  const mins = (Date.now() - speedOpened) / 60000;
  speedCount(mins < 10 ? 'open under 10 min' : mins < 30 ? 'open 10 to 30 min' : 'open over 30 min', ms, slow);
  speedCount('game: ' + speedPlace(), ms, slow);
  speedLast = { ms, slow, at: Date.now() }; speedReadout();
  if (!slow) return;
  speedLog.push({ t: Date.now(), what, ms, ...more, into: speedInto(), cause: speedCause(ms), version: APP_VERSION, ...speedState() }); if (speedLog.length > SPEED.keep) speedLog.shift();
  clearTimeout(speedSaveTimer); speedSaveTimer = setTimeout(() => put('kv', speedLog, 'speedLog').catch(() => {}), 3000);
}
let speedLast = null;
if (window.PerformanceObserver && PerformanceObserver.supportedEntryTypes.includes('event')) new PerformanceObserver(list => {
  for (const e of list.getEntries()) if (e.name === 'pointerdown')   // waited: before the game heard of it. worked: in the game. The rest is drawing
    speedNote('touch', Math.round(e.duration), e.duration >= SPEED.touch, { waited: Math.round(e.processingStart - e.startTime), worked: Math.round(e.processingEnd - e.processingStart) });
}).observe({ type: 'event', durationThreshold: 16 });
// the screen standing still while a game is on, touched or not
let speedFrame = 0;
requestAnimationFrame(function watch(t) {
  const on = quiz && !document.hidden && current !== 'parent', gap = t - speedFrame; speedFrame = on ? t : 0;
  if (on && gap < 5000 && gap > 0) {   // not the first frame, or back from being away
    const s = speedStops[quiz.game] || (speedStops[quiz.game] = { worst: 0, count: 0, frames: 0, ms: 0 }); s.frames++; s.ms += gap;
    if (gap >= SPEED.gap) { s.count++; if (gap > s.worst) Object.assign(s, { worst: Math.round(gap), into: speedInto(), cause: speedCause(gap) }); }
  }
  if (on) requestAnimationFrame(watch); else setTimeout(() => requestAnimationFrame(watch), 500);
});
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
function speedCost(name, took) {
  const ms = Math.round(took), c = speedCosts[name] || (speedCosts[name] = { ms: 0, over: 0 }); c.ms = Math.max(c.ms, ms);
  if (ms >= 50) { c.over++; speedRecent.push({ name, ms, at: performance.now() }); if (speedRecent.length > 12) speedRecent.shift(); }
}
// speaking and sounds are handed to the tablet; if it's slow to take them, everything waits
function speedTime(owner, call, name) {
  const real = owner && owner[call]; if (!real) return;
  owner[call] = function (...given) { const t = performance.now(); try { return real.apply(this, given); } finally { speedCost(name, performance.now() - t); } };
}
if ('speechSynthesis' in window) { const voice = Object.getPrototypeOf(speechSynthesis); speedTime(voice, 'speak', 'starting to speak'); speedTime(voice, 'cancel', 'stopping speech'); }
speedTime(HTMLMediaElement.prototype, 'play', 'starting a sound'); speedTime(window, 'playNow', 'little sound'); speedTime(window, 'readyNow', 'making a sound');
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
  const costs = Object.entries(speedCosts).map(([name, c]) => `${name} ${c.ms} ms`);
  return [`Word Break speed report, ${new Date().toLocaleString()}`, `Version ${APP_VERSION}`,
    `Tablet: ${navigator.hardwareConcurrency || '?'} cores, ${navigator.deviceMemory || '?'} GB or more, ${innerWidth} x ${innerHeight} at ${devicePixelRatio}`, navigator.userAgent,
    `Open for ${s.open} min, ${s.games} games played, ${s.copies} ${s.copies === 1 ? 'copy' : 'copies'} of the app open`,
    `Speech models in memory: ${s.models.join(', ') || 'none'}`, `App memory ${s.mb} MB, ${s.pieces} things on the page`, `Longest hold-ups: ${costs.join(', ') || 'none yet'}`, '',
    ...Object.entries(speedTotals).map(([name, t]) => line(name, t)), '', `Slow moments (the last ${speedLog.length}):`,
    ...speedLog.slice().reverse().map(e => `${new Date(e.t).toLocaleString()}  ${e.what} ${e.ms} ms${e.what === 'touch' ? ` (waited ${e.waited}, game ${e.worked})` : ` stop, ${e.perSecond} frames a second`} | on: ${e.on.join(' + ') || 'nothing'} | open ${e.open} min, ${e.games} games | models: ${e.models.join(', ') || 'none'} | ${e.moving} moving, ${e.pieces} things, ${e.mb} MB${e.talking ? ' | talking' : ''}${e.copies > 1 ? ` | ${e.copies} copies open` : ''}${e.into != null ? ` | ${e.into} s in` : ''}${e.cause && e.cause.length ? ` | just before: ${e.cause.join(', ')}` : ''}`)].join('\n');
}
// the same, all on one screen, big and plain enough for a photo of the tablet. A tap closes it
function speedPhoto() {
  const s = speedState(), name = game => esc(({ home: 'menu', player: 'show' })[game] || game), tone = (v, ok, bad) => v >= bad ? 'bad' : v >= ok ? 'soso' : 'good';
  const names = [...new Set([...Object.keys(speedTotals).filter(k => k.startsWith('game: ')).map(k => k.slice(6)), ...Object.keys(speedStops)])];
  const rows = names.map(game => ({ game, t: speedTotals['game: ' + game] || { touches: 0, slow: 0, ms: 0, worst: 0 }, f: speedStops[game] || { worst: 0, count: 0, frames: 0, ms: 0 } }))
    .sort((a, b) => b.t.slow + b.f.count - a.t.slow - a.f.count || b.t.touches - a.t.touches);
  const mine = speedLog.filter(e => e.version === APP_VERSION && e.t >= speedOpened), worst = mine.slice().sort((a, b) => b.ms - a.ms).slice(0, 11);
  const ages = ['open under 10 min', 'open 10 to 30 min', 'open over 30 min'].map(k => speedTotals[k]).map(t => t ? `${Math.round(t.ms / t.touches)} ms, ${t.slow}/${t.touches} slow` : '-');
  const bar = e => { const w = e.waited || 0, g = e.worked || 0, d = Math.max(0, e.ms - w - g), part = (v, c) => `<i class="${c}" style="width:${(v / worst[0].ms * 100).toFixed(1)}%"></i>`; return e.what === 'touch' ? part(w, 'wait') + part(g, 'work') + part(d, 'draw') : part(e.ms, 'draw'); };
  const costs = Object.entries(speedCosts).map(([what, c]) => `<b class="${tone(c.ms, 50, 200)}">${esc(what)} ${c.ms}${c.over ? ` (x${c.over})` : ''}</b>`).join(' ') || 'none yet';
  const page = document.createElement('div'); page.id = 'speedPage';
  page.innerHTML = `<header><div><b class="big">${esc(APP_VERSION)}</b> <b id="speedNewest" class="soso">checking...</b></div><div>${esc(new Date().toLocaleString())} &nbsp; tap to close</div></header>
    <p>Open <b>${s.open} min</b>, <b>${s.games}</b> games &nbsp;|&nbsp; copies <b class="${s.copies > 1 ? 'bad' : 'good'}">${s.copies}</b> &nbsp;|&nbsp; models <b class="${s.models.length ? 'soso' : 'good'}">${esc(s.models.join(', ') || 'none')}</b> &nbsp;|&nbsp; page <b>${s.pieces}</b>${s.mb ? `, ${s.mb} MB` : ''} &nbsp;|&nbsp; ${innerWidth} x ${innerHeight} at ${devicePixelRatio}, ${navigator.hardwareConcurrency || '?'} cores, ${/iPad|Macintosh|iPhone/.test(navigator.userAgent) ? 'Apple' : 'Android'} ${esc((navigator.userAgent.match(/(?:Version|Chrome)\/([\d.]+)/) || [])[1] || '')}</p>
    <p>Longest hold-ups, ms: ${costs}</p><p>Touches by time open: under 10 min <b>${ages[0]}</b> &nbsp;|&nbsp; 10 to 30 <b>${ages[1]}</b> &nbsp;|&nbsp; over 30 <b>${ages[2]}</b></p>
    <main><section><table><tr><th>Game</th><th>Slow</th><th>Avg</th><th>Worst</th><th>Stops</th><th>Longest stop</th><th>Fps</th></tr>${rows.slice(0, 15).map(({ game, t, f }) => {
      const avg = t.touches ? Math.round(t.ms / t.touches) : 0, fps = f.ms ? Math.round(f.frames / f.ms * 1000) : 0;
      return `<tr><td>${name(game)}</td><td class="${tone(t.touches ? t.slow / t.touches : 0, 0.02, 0.1)}">${t.slow}/${t.touches}</td><td class="${tone(avg, 60, 120)}">${avg || '-'}</td><td class="${tone(t.worst, 200, 500)}">${t.worst || '-'}</td><td class="${tone(f.count, 3, 10)}">${f.count}</td><td class="${tone(f.worst, 180, 500)}">${f.worst ? `${f.worst} at ${f.into}s` : '-'}</td><td>${fps || '-'}</td></tr>`;
    }).join('') || '<tr><td colspan="7">Nothing played since the app was opened</td></tr>'}</table>${rows.length > 15 ? `<small>and ${rows.length - 15} more games</small>` : ''}</section>
    <section><h3>Slowest of ${mine.length} slow moments &nbsp; <i class="wait"></i> waited <i class="work"></i> game <i class="draw"></i> drawing</h3>${worst.map(e =>
      `<div class="speedSlow"><b>${e.ms}</b><span>${name(e.on.join('+') || e.screen)}${e.into != null ? ` ${e.into}s in` : ''}${e.what === 'drag' ? ', drag' : ` (${e.waited}/${e.worked})`}, ${new Date(e.t).toTimeString().slice(0, 5)}${e.talking ? ', talking' : ''}${e.cause.length ? ` <em>${esc(e.cause.join(', '))}</em>` : ''}</span><u>${bar(e)}</u></div>`).join('') || '<p>None.</p>'}</section></main>`;
  page.addEventListener('click', () => page.remove()); document.body.appendChild(page);
  // an old version left open is the first thing to rule out
  fetch('index.html?now=' + Date.now(), { cache: 'no-store' }).then(r => r.text()).then(t => (t.match(/const APP_VERSION = '([^']+)'/) || [])[1]).catch(() => null).then(v => {
    const el = page.querySelector('#speedNewest'); el.textContent = !v ? "couldn't check" : v === APP_VERSION ? 'NEWEST' : `OLD: newest is ${v}`; el.className = !v ? 'soso' : v === APP_VERSION ? 'good' : 'bad';
  });
}
$('#speedPhotoBtn').addEventListener('click', speedPhoto);
function renderSpeed() {
  $('#speedShow').checked = S.speedShow;
  $('#speedText').value = speedReport();
  $('#speedSum').textContent = speedLog.length ? `${speedLog.length} slow moment${speedLog.length === 1 ? '' : 's'} noted. Show the report and take a photo for Claude.` : 'No slow moments noted yet.';
}
$('#speedShow').addEventListener('change', async e => { S.speedShow = e.target.checked; await saveSettings(); speedReadout(); });
$('#speedCopy').addEventListener('click', async () => {
  renderSpeed(); const box = $('#speedText');
  try { await navigator.clipboard.writeText(box.value); } catch (err) { box.select(); document.execCommand('copy'); }
  $('#speedCopied').textContent = 'Copied.'; setTimeout(() => $('#speedCopied').textContent = '', 3000);
});
$('#speedClear').addEventListener('click', async () => { speedLog = []; for (const k in speedTotals) delete speedTotals[k]; for (const k in speedCosts) delete speedCosts[k]; for (const k in speedStops) delete speedStops[k]; speedRecent = []; await put('kv', [], 'speedLog'); renderSpeed(); });
