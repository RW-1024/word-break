/* Pick the picture: the questions, the grid, right and wrong taps, and building up. */
'use strict';

/* Pick the picture, building up (pickCount 'learn'). Step 1: one picture. Step 2: two, the other from a different word group (so it looks
   nothing like it). Step 3: three, both others from that group. Step 4: three from the same group (the usual game).
   Up a step after trainUp first-try wins in a row, down after trainDown questions in a row with a miss; the step
   is kept between sessions. */
let trainOverride = false;
const trainGroupId = () => (S.trainGroup && groupById(S.trainGroup)) ? S.trainGroup : activeGroup;
const groupWords = id => words.filter(w => w.enabled && w.groupId === id);
function trainOtherId(target) {
  if (S.trainOther && S.trainOther !== target && groupWords(S.trainOther).length >= 2) return S.trainOther;
  const prefer = ['foods-photos', 'foods', 'vehicles', 'household', 'animals-photos', 'animals', 'playground-things'];
  const ok = id => id !== target && groupWords(id).length >= 2;
  return prefer.find(ok) || (wordGroups.find(g => ok(g.id)) || {}).id || null;
}
async function startBuildUp(round) {
  const gid = trainGroupId(), pool = groupWords(gid);
  if (!pool.length) { endBreak(); return; }
  const otherId = trainOtherId(gid), others = otherId ? groupWords(otherId) : [];
  let step = Math.min(4, Math.max(1, (await get('kv', 'trainStep')) || 1));
  if (quiz !== round) return;
  if (step === 4 && pool.length < 3) step = 3;
  if ((step === 2 || step === 3) && others.length < step - 1) step = pool.length >= 3 ? 4 : 1;
  const target = pickTarget(pool);
  lastTargetId = target.id;
  const rest = step === 1 ? [] : step === 4 ? shuffle(pool.filter(w => w.id !== target.id)).slice(0, 2) : shuffle(others).slice(0, step - 1);
  quizGroupOverride = gid; trainOverride = true;   // its own group's question lines
  quiz = { game: 'pick', ready: true, step, target,   // only building up has a step
    options: shuffle([target, ...rest]), wrong: 0, picks: [], locked: false, start: Date.now(), shownAt: Date.now(), idle: 0,
    qline: questionLine(target), intro: !!S.introShow };
  renderGrid();
  $('#quiz').classList.remove('hidden');
  if (quiz.intro) showIntro(quiz);
  else setTimeout(() => prompt(true), 250);
}
async function buildUpResult(q) {
  let step = q.step, wins = (await get('kv', 'trainWins')) || 0, misses = (await get('kv', 'trainMisses')) || 0;
  if (q.wrong === 0) { wins++; misses = 0; if (wins >= Math.max(1, +S.trainUp || 3) && step < 4) { step++; wins = 0; } }
  else { misses++; wins = 0; if (misses >= Math.max(1, +S.trainDown || 2) && step > 1) { step--; misses = 0; } }
  await put('kv', step, 'trainStep'); await put('kv', wins, 'trainWins'); await put('kv', misses, 'trainMisses');
}
// show-it-first: the picture on its own and the word, then it fades away (in place, so it doesn't point
// at the right tile) and the choices appear
// again: after a wrong tap with the red screen, the question starts again: the picture over the red, the "No"
// line finishes, then the redo line ("Horse. This is the horse.", a short gap after each sentence), then the same choices
async function showIntro(q, again) {
  q.locked = true;
  const el = $('#intro');
  $('#introPic').innerHTML = picHTML(q.target, Math.floor(Math.min(innerHeight * 0.62, innerWidth * 0.7) * 0.6));
  $('#introWord').textContent = S.showTileLabels ? q.target.label : '';
  el.classList.remove('hidden', 'out');
  if (again) {
    $('#quiz').classList.remove('standdown');
    await Promise.race([again.said, sleep(6000)]);
    if (quiz !== q) return;
    await sleep(250);
    if (quiz !== q) return;
    await saySentences(pickLine('redo', S.redoLine, q.target) || '{targetTileName}', q.target);
  } else {
    await sleep(300);
    if (quiz !== q) return;
    await saySentences(pickLine('intro', S.intro, q.target) || '{targetTileName}', q.target);
  }
  await sleep(Math.max(0, +S.introHold || 0) * 1000);
  if (quiz !== q) return;
  el.classList.add('out');
  await sleep(320);
  el.classList.add('hidden'); el.classList.remove('out');
  if (quiz !== q) return;
  q.locked = false; q.shownAt = Date.now(); if (!again) q.start = q.shownAt;
  if (again && S.hintAfter > 0 && q.wrong >= S.hintAfter) $(`.tile[data-id="${q.target.id}"]`)?.classList.add('hint');
  if (current === 'pin') return;   // a grown-up is in the corner; the question is asked when they cancel
  prompt();
}
function renderGrid() {
  const g = $('#grid'), n = quiz.options.length;
  const cols = n <= 3 ? n : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);   // up to 3: one row
  const gap = 14, side = 250, portrait = innerHeight > innerWidth;
  const availW = portrait ? innerWidth - 40 : innerWidth - side - 60;
  const availH = portrait ? innerHeight - 220 : innerHeight - 40;
  const tile = Math.floor(Math.min((availW - gap * (cols - 1)) / cols, (availH - gap * (rows - 1)) / rows, n <= 2 ? 420 : 9999));
  g.style.gridTemplateColumns = `repeat(${cols}, ${tile}px)`;
  g.style.gridAutoRows = `${tile}px`;
  g.classList.remove('locked');
  const lab = !!S.showTileLabels;
  g.innerHTML = quiz.options.map(w => { const lab1 = lab && (picList(w).length || w.emoji);   // no picture: the word is the picture, once
    return `
    <button class="tile ${lab1 ? 'labelled' : ''}" data-id="${w.id}">
      ${picHTML(w, Math.floor(tile * (lab1 ? 0.5 : 0.62)))}
      ${lab1 ? `<span class="tlabel" style="font-size:${Math.max(16, Math.floor(tile * 0.13))}px">${esc(w.label)}</span>` : ''}
    </button>`; }).join('');
  // the question in writing, with the target word coloured and underlined
  const qt = $('#qText');
  qt.classList.toggle('hidden', !S.showQuestionText);
  if (S.showQuestionText) {
    qt.innerHTML = String(quiz.qline || variants(lineFor('template'))[0] || '').split(/\{(?:targetTileName|word)\}/)
      .map(part => esc(part.replace(/\{lastClickedTileName\}/g, '')))
      .join(`<span class="qword">${esc(quiz.target.label)}</span>`);
  }
}
// first = the first time this question is asked with no picture shown first: say the word on its own before it
async function prompt(first) {
  if (!quiz) return;
  const q = quiz;
  clearTimeout(idleTimer);
  const fresh = Date.now() - (q.shownAt || 0) < 500;   // asked as the pictures show: wrong taps wait until it's said
  if (fresh) q.asking = true;
  if (first && S.sayWordFirst && S.questionStyle === 'varied') { await sayWordAlone(q.target); if (quiz !== q) return; await sleep(250); if (quiz !== q) return; }
  await sayPrompt(q.target);
  if (fresh && quiz === q) q.asking = false;
  if (quiz !== q || q.locked) return;
  armIdle();
}
// repeat the question after a quiet spell, but only maxReprompts times in a row
function armIdle() {
  clearTimeout(idleTimer);
  if (!quiz || quiz.idle >= S.maxReprompts) return;
  idleTimer = setTimeout(() => {
    if (quiz && !quiz.locked) { quiz.idle++; prompt(); }
  }, Math.max(4, S.idleReprompt) * 1000);
}
$('#replay').addEventListener('pointerdown', e => { e.preventDefault(); if (quiz && !quiz.locked) prompt(); });

$('#grid').addEventListener('pointerdown', async e => {
  const tileEl = e.target.closest('.tile');
  if (!tileEl || !quiz || quiz.locked || tileEl.classList.contains('wrong') || tileEl.classList.contains('nope')) return;
  e.preventDefault();
  // straight after the pictures show, a wrong tap does nothing at all (not counted, no sound); the right one works
  if (tileEl.dataset.id !== quiz.target.id) {
    const timed = +S.wrongGrace > 0 && Date.now() - (quiz.shownAt || 0) < +S.wrongGrace * 1000;
    if (timed || (S.graceAsk && quiz.asking)) return;   // at least wrongGrace seconds, and while the question is said
  }
  clearTimeout(idleTimer);
  quiz.idle = 0;
  const id = tileEl.dataset.id, answered = quiz;
  if (id === quiz.target.id) {
    quiz.locked = true;
    stopSpeech();
    tileEl.classList.remove('hint'); tileEl.classList.add('correct');
    $('#grid').classList.add('locked');
    chime(); burst(tileEl);
    logAnswer();
    if (quiz.step) buildUpResult(quiz);
    await sayPraise(quiz.target);
    await sleep(500);
    if (quiz !== answered) return;   // left, or another game started, during the praise
    if (quiz.wrong > 0 && S.pickMissExtra !== 'none' && extraGames < (+S.pickMissMost || 0)) {
      // not right first time: another one. 'again': this one doesn't count; 'add': it counts, and a game is added
      extraGames++;
      if (S.pickMissExtra === 'add') { breakLeft--; gameItemDone(); breakLeft++; if (unlockRun) { unlockLeft++; unlockExtra++; unlockDots(); } }
      nextQuestion(); return;
    }
    breakLeft--; gameItemDone();
    if (breakLeft > 0) nextQuestion(); else endBreak();
  } else {
    quiz.wrong++;
    quiz.target._misses = (quiz.target._misses || 0) + 1;
    stopSpeech(); boop();
    const lastClickedTile = quiz.options.find(w => w.id === id);
    if (lastClickedTile) quiz.picks.push(lastClickedTile.label);
    if (S.wrongStyle === 'red') {
      // a brief "No", the space goes red and the pictures hide; they come back in the same places. Tapping fast
      // gets nothing but red; the right picture always works the moment it's showing.
      const said = S.wrongWords === 'no' ? speakRaw('No.') : sayNope(lastClickedTile);
      const q = quiz; q.locked = true; $('#quiz').classList.add('standdown');
      clearTimeout(lockTimer);
      lockTimer = setTimeout(() => {
        if (quiz === q && S.redoAgain) { showIntro(q, { said }); return; }
        $('#quiz').classList.remove('standdown');
        if (quiz !== q) return;
        q.locked = false; q.shownAt = Date.now();
        if (S.hintAfter > 0 && q.wrong >= S.hintAfter) $(`.tile[data-id="${q.target.id}"]`)?.classList.add('hint');
        prompt();
      }, Math.max(0.2, +S.standDown || 0.5) * 1000);
      return;
    }
    tileEl.classList.add('nope');
    if (S.wrongWords === 'no') speakRaw('No.'); else sayNope(lastClickedTile);
    setTimeout(() => { tileEl.classList.remove('nope'); tileEl.classList.add('wrong'); }, 800);
    lockFor(S.lockout, () => {
      if (!quiz) return;
      if (S.hintAfter > 0 && quiz.wrong >= S.hintAfter)
        $(`.tile[data-id="${quiz.target.id}"]`)?.classList.add('hint');
      prompt();
    });
  }
});
function lockFor(sec, then) {
  quiz.locked = true;
  const g = $('#grid'); g.classList.add('locked');
  const ring = $('#waitRing circle');
  ring.style.transition = 'none'; ring.style.strokeDashoffset = '0';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    ring.style.transition = `stroke-dashoffset ${sec}s linear`; ring.style.strokeDashoffset = '365';
  }));
  clearTimeout(lockTimer);
  lockTimer = setTimeout(() => {
    if (!quiz) return;
    quiz.locked = false; quiz.shownAt = Date.now(); g.classList.remove('locked');
    then && then();
  }, sec * 1000);
}
function burst(el) {
  const r = el.getBoundingClientRect(), box = $('#stars');
  for (let i = 0; i < 10; i++) {
    const s = document.createElement('div'); s.className = 'star'; s.textContent = ['⭐', '✨', '🌟'][i % 3];
    s.style.left = (r.left + r.width / 2 - 22) + 'px'; s.style.top = (r.top + r.height / 2 - 22) + 'px';
    const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 120;
    s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d + 'px');
    box.appendChild(s); setTimeout(() => s.remove(), 1200);
  }
}
/* sessions: one sitting with the tablet. A new one starts when a grown-up hands it over, when the app opens,
   and when the screen comes back on; it ends when the grown-up corner is opened or the screen goes off or the app
   is left. Sessions are saved only once a question is answered in them. */
let session = null;
const beginSession = () => { session = { id: uid(), start: Date.now() }; };
const endSession = () => { session = null; };
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') endSession();
  else if (current !== 'parent' && current !== 'pin') beginSession();
});
addEventListener('pagehide', endSession);
async function logAnswer() {
  roundScores.push({ mistakes: quiz.wrong, ms: Date.now() - quiz.start });
  if (!playing && !playOnly && !funPlaying) return;   // grown-up test questions aren't logged
  if (!session) beginSession();
  const now = Date.now();
  put('log', { t: now, sessionId: session.id, wordId: quiz.target.id, word: quiz.target.label, groupId: quiz.target.groupId,
    wrong: quiz.wrong, picks: quiz.picks, ms: now - quiz.start, episode: playing ? playing.name : funPlaying ? 'Little World' : null, shownFirst: !!quiz.intro,
    game: quiz.game === 'say' ? (quiz.kind === 'words' ? 'words' : 'say') : quiz.step ? 'picktrain' : 'pick', step: quiz.step, heard: quiz.heard ? quiz.heard.map(h => `${h.phones} ${Math.round(h.score * 100)}%`) : undefined, said: quiz.game === 'say' ? !!quiz.caught : undefined });
  const ss = (await get('kv', 'sessions')) || [];
  const cur = ss.find(x => x.id === session.id);
  if (cur) cur.end = now; else ss.push({ id: session.id, start: session.start, end: now, excluded: false });
  await put('kv', ss, 'sessions');
}
function endBreak() {
  clearTimeout(idleTimer); clearTimeout(lockTimer);
  $('#quiz').classList.remove('standdown');
  if (trainOverride) { quizGroupOverride = null; trainOverride = false; }
  $('#intro').classList.add('hidden');
  leaveGame();
  if (unlockRun && unlockLeft <= 0) { finishUnlock(); return; }
  if (playOnly && chosen() && current === 'home') {   // finished: how it went, then the same again or back to the menu
    const played = gameOfId(choice);
    setChoice(null); playOnly = false; endSay(); quizGroupOverride = null; quiz = null; $('#quiz').classList.add('hidden'); renderHome(); scrollTo(0, 0);
    showScorePage(played, roundScores); return;
  }
  if (playOnly && current === 'home' && quizWords().length >= 2) {   // next round straight away (the game can change)
    $('#say').classList.add('hidden');
    breakLeft = curCfg().perBreak; if (unlockRun) breakLeft = Math.min(breakLeft, unlockLeft); breakGame = pickGame();
    if (breakGame === 'pick') endSay();
    const last = quiz; setTimeout(() => { if (playOnly && quiz === last) nextQuestion(); }, 600);
    return;
  }
  playOnly = false;
  endSay();
  quizGroupOverride = null;
  quiz = null;
  $('#quiz').classList.add('hidden');
  if (current === 'player' && playing) { lastT = video.currentTime; video.play().catch(() => {}); }
  if (current === 'game' && funPlaying && funBreak) funBreakOver();
}
