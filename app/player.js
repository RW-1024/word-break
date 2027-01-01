/* Playing shows and songs, and when a break for games comes. */
'use strict';

const video = $('#video');
let playing = null;        // video meta object
/* Listening time adds up across files, so changing song every few seconds doesn't dodge the games:
   watched = since the last break (games every so often), sinceGames = since the last games (games first). Both are
   kept in the run, so a reload doesn't clear them; a new hand-over does. */
let watched = 0, sinceGames = 0, lastT = null, posSavedAt = 0;
/* the run: one hand-over. stage 0 = "What they can watch"; 1 and 2 = wind-down steps.
   secs = seconds played in this stage; count = files finished in this stage */
const NEW_RUN = { stage: 0, secs: 0, count: 0 };
let run = { ...NEW_RUN }, windList = [], windIdx = 0;
const stageMins = i => i === 0 ? +S.mainMinutes || 0 : +S[`wd${i}Minutes`] || 0;
const stageFade = i => i === 0 ? !!S.mainFade : !!S[`wd${i}Fade`];
const stageDone = () => run.stage === 0
  ? (stageMins(0) > 0 && run.secs >= stageMins(0) * 60) || (S.episodeLimit > 0 && run.count >= S.episodeLimit)
  : stageMins(run.stage) > 0 && run.secs >= stageMins(run.stage) * 60;
// the next wind-down step that has a folder with something in it, or -1
function nextStage(i) {
  for (let j = i + 1; j <= 3; j++) if (S[`wd${j}Folder`] && folderVideos(S[`wd${j}Folder`]).length) return j;
  return -1;
}
const saveRun = () => put('kv', run, 'run');
function applyVolume() {
  if (!stageFade(run.stage)) { video.volume = 1; return; }
  const steps = Math.floor(run.secs / 60 / Math.max(1, +S.fadeEvery || 5));
  video.volume = Math.max(0.1, 1 - 0.1 * steps);
}
const breaksOn = () => run.stage === 0 || !!S[`wd${run.stage}Breaks`];

async function playVideo(id, fromStart) {
  const meta = videos.find(v => v.id === id); if (!meta) return;
  const blob = await get('videoBlobs', id); if (!blob) { alert('That file is missing. Add it again.'); return; }
  playing = meta;
  if (video.src) URL.revokeObjectURL(video.src);
  video.src = URL.createObjectURL(blob);
  $('#endcard').classList.add('hidden');
  $('#player').classList.toggle('audio', !!meta.audio);
  $('#audioName').textContent = meta.name;
  $('#audioArt').classList.toggle('hidden', !meta.thumb); if (meta.thumb) $('#audioArt').src = meta.thumb;
  $('#audioCard').classList.toggle('art', !!meta.thumb);
  show('player');
  $('#leave').classList.toggle('hidden', run.stage > 0 || S.noMedia);
  keepAwake();
  lastT = null;          // not watched: the time carries on from the last file
  applyVolume();
  await new Promise(r => { video.onloadedmetadata = r; setTimeout(r, 3000); });
  if (!meta.audio && video.videoWidth === 0 && video.duration) $('#player').classList.add('audio');
  if (!fromStart && (S.resume || noRestart(meta)) && meta.position > 5 && meta.position < (video.duration || meta.duration || 1e9) - 10) video.currentTime = meta.position;
  try { await video.play(); } catch (e) { /* tap the screen to start */ }
}
onTap(video, () => { if (video.paused && !quiz) video.play().catch(() => {}); });
video.addEventListener('playing', () => { lastT = video.currentTime; });
video.addEventListener('seeked', () => { lastT = video.currentTime; });
video.addEventListener('timeupdate', () => {
  const t = video.currentTime;
  if (video.paused || quiz) { lastT = t; return; }
  if (lastT != null) { const d = t - lastT; if (d > 0 && d < 2) { watched += d; sinceGames += d; run.secs += d; } }
  lastT = t;
  applyVolume();
  if (playing && Date.now() - posSavedAt > 5000) { posSavedAt = Date.now(); playing.position = t; put('videos', playing); run.watched = watched; run.since = sinceGames; saveRun(); }
  const cfg = run.stage === 0 ? breakCfg(playing && playing.folderId) : breakCfg(null);
  if (watched >= cfg.interval && breaksOn() && (run.stage > 0 || cfg.mode === 'interval') && quizWords().length >= 2) { watched = 0; startBreak(); }
});
let stopped = false;
// no repeats: one stopped nearly at the end counts as played; one stopped part-way stays free, to carry on from where it was
function unloadVideo() {
  if (playing && video.getAttribute('src')) {
    const t = video.currentTime, d = video.duration || playing.duration;
    if (d && t > d * 0.9) { notePick(playing.id); playing.position = 0; }   // as good as finished
    else if (t > 0) playing.position = t;                                    // where to carry on from
    put('videos', playing);
  }
  $('#leave').classList.add('hidden');
  video.removeAttribute('src'); video.load(); playing = null; $('#player').classList.remove('audio'); }
function playWindDown() {
  if (!windList.length || windIdx >= windList.length) { windList = shuffle(childVideos()); windIdx = 0; }
  const v = windList[windIdx++];
  if (v) playVideo(v.id, true); else { unloadVideo(); renderHome(); show('home'); }
}
video.addEventListener('ended', async () => {
  const endedId = playing && playing.id, mine = playing;
  if (endedId) notePick(endedId);   // no repeats: a file counts once it has been played to the end
  if (playing) { playing.position = 0; put('videos', playing); }
  run.count++;
  const prevStage = run.stage;
  let next = run.stage;
  if (stageDone()) next = nextStage(run.stage);
  const allDone = next === -1;
  if (next !== run.stage && !allDone) { run = { stage: next, secs: 0, count: 0 }; windList = []; }
  saveRun();
  if (prevStage === 0 || allDone) {   // no end card between wind-down files

    $('#endcard').textContent = allDone ? 'All done for now! 🎉' : 'The end! 🎉';
    $('#endcard').classList.remove('hidden');
    await sleep(3500);
  }
  if (current !== 'player' || playing !== mine) return;   // something else was picked during the end card
  if (allDone) {
    stopped = true; put('kv', true, 'stopped');
    unloadVideo(); renderHome(); show('home'); return;
  }
  if (run.stage > 0) { playWindDown(); return; }
  const endedFile = videos.find(x => x.id === endedId);
  if (prevStage === 0 && endedFile && breakCfg(fileFolder(endedFile)).mode === 'unlock' && !S.noMedia) { unloadVideo(); renderHome(); show('home'); startUnlock(fileFolder(endedFile)); return; }   // games again before the next one
  const vis = childVideos();
  if (S.autoNext && vis.length) {
    const i = vis.findIndex(v => v.id === endedId), blocked = repeatBlocked(vis);
    const next = [...vis.slice(i + 1), ...vis.slice(0, i + 1)].find(v => !blocked.has(v.id) && v.id !== endedId) || vis[(i + 1) % vis.length];
    playVideo(next.id);
    return;
  }
  unloadVideo(); renderHome(); show('home');
});

/* The child's 🏠 button: back to the picker. The file keeps its place and isn't counted, so it can be carried on.
   Games-first: back within 20 seconds of listening in all since the games counts as changing their mind (pick
   again); after that, it's games again first, as if it had finished. Added up across songs, so hopping from song
   to song can't go on without games. */
onTap($('#leave'), () => {
  if (!playing || quiz || current !== 'player' || video.ended || !$('#endcard').classList.contains('hidden')) return;
  const v = playing, early = sinceGames < 20, gated = gatedFile(v);
  video.pause(); unloadVideo();
  if (gated && early) { unlocked = true; put('kv', true, 'unlocked'); }
  renderHome(); show('home');
  if (gated && !early) { startUnlock(fileFolder(v)); return; }
  speakRaw(pickPhrase(stageFolder()) + '!');
});
