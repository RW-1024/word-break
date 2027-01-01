/* Moving between screens, and the children's home screen. */
'use strict';

let current = 'home';
function show(name) {
  $$('.screen').forEach(s => s.classList.toggle('on', s.id === name));
  current = name;
  $('#hotspot').classList.toggle('hidden', name === 'parent' || name === 'pin');
}
function goFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}
let wakeLock = null;
async function keepAwake() { try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.onrelease = () => wakeLock = null; } } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && current === 'player') keepAwake(); });

/* keep the back button / back gesture inside the app */
history.pushState({ wb: 1 }, '');
addEventListener('popstate', () => {
  history.pushState({ wb: 1 }, '');
  if (current === 'pin') show(pinReturn);
});
document.addEventListener('contextmenu', e => { if (current !== 'parent') e.preventDefault(); });

/* ---------------- child home ---------------- */
function renderHome() {
  hideScorePage(); closeGameFolder();
  // just the games: one big play button, no shows
  const menu = pickMode() ? gameMenu() : '';
  $('#playOnly').classList.toggle('hidden', !S.noMedia || !!menu);
  $('#unlockBar').classList.toggle('hidden', true);
  if (menu) {
    $('#home h1').textContent = choice ? 'Finish this one first!' : 'Pick a game!'; $('#home h1').classList.remove('hidden');
    $('#homeStopped').classList.add('hidden'); $('#homeEmpty').classList.add('hidden'); $('#episodes').innerHTML = menu; return;
  }
  if (S.noMedia) {
    $('#home h1').textContent = "Let's play!"; $('#home h1').classList.remove('hidden');
    $('#homeStopped').classList.add('hidden'); $('#homeEmpty').classList.add('hidden'); $('#episodes').innerHTML = ''; return;
  }
  const phrase = pickPhrase(stageFolder());
  $('#home h1').textContent = phrase;
  $('#homeStopped').classList.toggle('hidden', !stopped);
  $('#home h1').classList.toggle('hidden', stopped);
  if (stopped) { $('#homeEmpty').classList.add('hidden'); $('#episodes').innerHTML = ''; return; }
  const vis = pickerVideos(), fun = funTiles();
  $('#homeEmpty').classList.toggle('hidden', vis.length + fun.length > 0);
  const gated = vis.filter(gatedFile), funGated = fun.length > 0 && gatedGame(), anyGated = gated.length > 0 || funGated, locked = anyGated && !unlocked;
  const gFolder = gated.length ? fileFolder(gated[0]) || '' : funFolder() || '';
  $('#unlockBar').classList.toggle('hidden', !anyGated);
  $('#unlockBtn').classList.toggle('hidden', !locked);
  $('#unlockBtn').dataset.folder = gFolder;
  $('#unlockText').textContent = locked ? `Play ${breakCfg(gFolder || null).unlockGames} games, then ${lowerFirst(phrase)}!` : `${phrase}!`;
  $('#home h1').classList.toggle('hidden', anyGated);
  const blocked = repeatBlocked(vis);
  $('#episodes').innerHTML = vis.map(v => {
    const started = isPartWay(v), wait = blocked.get(v.id);
    return `
    <button class="ep ${locked && gatedFile(v) ? 'locked' : ''} ${wait ? 'rested' : ''}" data-id="${v.id}">
      <div class="thumb" style="${v.thumb ? `background-image:url(${v.thumb})` : ''}">${v.thumb ? '' : v.audio ? '🎵' : '📺'}
        ${wait ? `<span class="again">Unlocks in ${wait} more pick${wait === 1 ? '' : 's'}</span>` : ''}
        ${started && !wait ? `<div class="bar" style="width:${Math.round(100 * v.position / v.duration)}%"></div>
        ${noRestart(v) ? '' : '<span class="restart" data-restart="1" aria-label="Start from the beginning">↺</span>'}` : ''}
      </div>
      <div class="name">${esc(v.name)}${v.audio && !v.thumb ? '<span class="nothumb">(no thumbnail)</span>' : ''}</div>
    </button>`;
  }).join('') + fun.map(g => `
    <button class="ep game ${locked && funGated ? 'locked' : ''}" data-fun="${g.id}">
      <div class="thumb" style="background-image:url(${g.thumb()})"></div>
      <div class="name">${esc(g.name)}</div>
    </button>`).join('');
}
onTap($('#unlockBtn'), () => startUnlock($('#unlockBtn').dataset.folder || null));
onTap($('#episodes'), async target => {
  const lg = target.closest('.ep.lgame'); if (lg) { startChoice(lg.dataset.gameId); return; }
  const folder = target.closest('.ep.gameFolder'); if (folder) { openGameFolder(folder.dataset.folderId); return; }
  const fg = target.closest('.ep.game');
  if (fg) {   // a fun game
    if (fg.classList.contains('locked')) { startUnlock(funFolder()); return; }
    if (gatedGame()) { unlocked = false; put('kv', false, 'unlocked'); }   // used up: games again after this
    startFun(fg.dataset.fun); return;
  }
  const b = target.closest('.ep'); if (!b) return;
  if (b.classList.contains('locked')) { startUnlock(fileFolder(videos.find(x => x.id === b.dataset.id))); return; }
  if (b.classList.contains('rested')) { tone([330, 262], 0.14, 'sine', 0.15); return; }   // picked too recently
  if (gatedFile(videos.find(x => x.id === b.dataset.id))) { unlocked = false; put('kv', false, 'unlocked'); }   // used up: games again after this one
  if (target.closest('[data-restart]') && !noRestart(videos.find(x => x.id === b.dataset.id))) {
    const v = videos.find(x => x.id === b.dataset.id);
    if (v) { v.position = 0; await put('videos', v); }
  }
  goFullscreen();
  playVideo(b.dataset.id, run.stage > 0);
});
$('#setupBtn').addEventListener('click', () => openPin('home'));
onTap($('#playOnly'), target => { if (target.closest('#playBtn')) startPlayOnly(); });
