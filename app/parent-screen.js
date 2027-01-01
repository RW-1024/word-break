/* Getting in (two corners and the PIN) and the grown-ups' screen with its tabs. */
'use strict';

/* Two fingers held in opposite corners (top-left + bottom-right, or top-right + bottom-left) for 2 seconds
   opens the PIN. A child resting a thumb or tapping one corner can't do it. With a mouse (a computer) one
   corner held for 3 seconds works, since a mouse is only one pointer. */
let holdTimer = null, holdPair = '';
const corners = new Map();   // pointerId -> 'tl' | 'tr' | 'bl' | 'br'
let mouseCorner = '';
const CORNER = 110;
function cornerOf(x, y) {
  const h = y < CORNER ? 't' : y > innerHeight - CORNER ? 'b' : '', v = x < CORNER ? 'l' : x > innerWidth - CORNER ? 'r' : '';
  return h && v ? h + v : '';
}
function checkCorners() {
  const held = new Set(corners.values());
  let pair = held.has('tl') && held.has('br') ? 'tl br' : held.has('tr') && held.has('bl') ? 'tr bl' : '';
  if (!pair && mouseCorner) pair = mouseCorner;
  if (pair === holdPair) return;
  clearTimeout(holdTimer); holdPair = pair;
  $$('.cfill').forEach(c => c.classList.toggle('on', !!pair && pair.split(' ').includes(c.dataset.c)));
  if (pair) holdTimer = setTimeout(() => { corners.clear(); mouseCorner = ''; holdPair = ''; $$('.cfill').forEach(c => c.classList.remove('on')); openPin(current); }, pair.includes(' ') ? 2000 : 3000);
}
document.addEventListener('pointerdown', e => {
  if (current === 'parent' || current === 'pin') return;
  const c = cornerOf(e.clientX, e.clientY); if (!c) return;
  corners.set(e.pointerId, c);
  if (e.pointerType === 'mouse') mouseCorner = c;
  checkCorners();
}, true);
const releaseCorner = e => { if (!corners.has(e.pointerId)) return; corners.delete(e.pointerId); if (e.pointerType === 'mouse') mouseCorner = ''; checkCorners(); };
['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, releaseCorner, true));
document.addEventListener('pointermove', e => { if (corners.has(e.pointerId) && cornerOf(e.clientX, e.clientY) !== corners.get(e.pointerId)) releaseCorner(e); }, true);

let pinReturn = 'home', pinEntry = '', pinWaiting = false;
function openPin(from) {
  pinReturn = from === 'pin' ? 'home' : from;
  if (from === 'player') video.pause();
  if (playOnly) stopPlayOnly();
  // a break whose game was still loading, or only just started (it can't measure the screen while it's hidden): started again after ✕, not under the PIN
  const fresh = !quiz || !quiz.ready || (gameOfId(breakGame).engine && Date.now() - quiz.start < 4000);
  pinWaiting = fresh && breakLeft > 0 && (from === 'player' || from === 'game');
  if (pinWaiting) { leaveGame(); quiz = null; $('#quiz').classList.add('hidden'); }
  if (quiz) { $('#quiz').classList.add('hidden'); clearTimeout(idleTimer); stopSpeech(); }
  pinEntry = ''; drawPin(); show('pin');
}
function drawPin() { $('#pinDots').textContent = '●'.repeat(pinEntry.length) + '○'.repeat(Math.max(0, 4 - pinEntry.length)); }
$('#pinPad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, '✕', 0, '⌫'].map(k => `<button data-k="${k}">${k}</button>`).join('');
$('#pinPad').addEventListener('click', e => {
  const k = e.target.closest('button')?.dataset.k; if (k == null) return;
  if (k === '✕') { show(pinReturn); if (pinWaiting) { pinWaiting = false; nextQuestion(); return; } if ((pinReturn === 'player' || pinReturn === 'game') && quiz) { $('#quiz').classList.remove('hidden'); if (!quiz.locked && quiz.game !== 'say') prompt(); } if (pinReturn === 'home') renderHome(); return; }
  if (k === '⌫') { pinEntry = pinEntry.slice(0, -1); drawPin(); return; }
  pinEntry += k; drawPin();
  if (pinEntry.length >= String(S.pin).length) {
    if (pinEntry === String(S.pin)) {
      if (quiz) { quiz = null; }
      if (playing) { playing.position = video.currentTime; put('videos', playing); video.pause(); }
      openParent();
    } else { const b = $('#pin .box'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); pinEntry = ''; setTimeout(drawPin, 300); }
  }
});

/* ---------------- parent screen ---------------- */
function openParent(tab) {
  stopGames();         // a game left running under a song break would otherwise carry on under the next one
  exitFun();           // a fun game is saved and closed
  if (current === 'player' || playing) video.pause();
  endSession();
  show('parent');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  setTab(tab || 'eps');
}
let rewardSub = 'media';
function setTab(t) {
  $$('#parent .tab').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  $$('#parent .pane').forEach(p => p.classList.toggle('hidden', p.dataset.pane !== t));
  if (t === 'eps') { openFolder = null; $('#mediaSettings').classList.add('hidden'); $('#mediaMain').classList.remove('hidden'); renderVideos(); showSub(rewardSub); }
  if (t === 'words') renderWords();
  if (t === 'set') renderSettings();
  if (t === 'games') renderGames();
  if (t === 'prog') renderProgress();
}
$$('#parent .tab').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
function resetRun() { run = { ...NEW_RUN }; watched = 0; sinceGames = 0; windList = []; saveRun(); video.volume = 1; stopped = false; put('kv', false, 'stopped'); }
// the orange button: every file can be picked again straight away
$('#resetRepeat').addEventListener('click', e => {
  recentPicks = []; put('kv', [], 'recentPicks');
  const b = e.currentTarget; b.textContent = 'Done ✓'; setTimeout(() => b.textContent = 'Reset do not repeat', 1800);
});
$('#handOver').addEventListener('click', () => {
  stopRecording();
  stopGames();
  exitFun();
  resetRun();
  if (playing) unloadVideo();
  setChoice(null);
  unlocked = false; put('kv', false, 'unlocked');      // a fresh hand-over: games first again
  renderHome(); show('home'); goFullscreen();
  beginSession();
  warmSay();
  // everything they can pick is games-first: start the games straight away
  const vis = pickerVideos(), fun = funTiles(), all = [...vis.map(gatedFile), ...fun.map(gatedGame)];
  if (!S.noMedia && !stopped && all.length && all.every(Boolean)) startUnlock(vis.length ? fileFolder(vis[0]) : funFolder());
});

function busy(msg) {
  let b = $('.busy');
  if (msg == null) { b && b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.className = 'busy'; document.body.appendChild(b); }
  b.textContent = msg;
}
