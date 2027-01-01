/* The page after a game they picked from the menu: how it went, and two big buttons, the same again or a new one. */
'use strict';

const SCORE_LINES = { ask: 'Play again, or pick a new game?' };
const scoreTime = ms => { const s = Math.round(ms / 1000); return s < 60 ? `${s} second${s === 1 ? '' : 's'}` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`; };
/* scores: one for each game or question, { mistakes, ms, result }. Three stars for no mistakes, two for a few, otherwise one, unless
   the game's own score(scores) says: { stars, line }, stars 0 for free play, or null to use the usual ones. */
function scoreOf(game, scores) {
  const mistakes = scores.reduce((n, s) => n + s.mistakes, 0), right = scores.filter(s => !s.mistakes).length;
  return (game.score && game.score(scores)) || {
    stars: !mistakes ? 3 : mistakes <= 3 ? 2 : 1,
    line: scores.length > 1 ? `✅ ${right} of ${scores.length} right first time` : mistakes ? `🔁 ${mistakes} mistake${mistakes === 1 ? '' : 's'}` : '✅ No mistakes',
  };
}
let scoreShown = 0;      // when it came up: a finger still tapping from the game doesn't press a button
function showScorePage(game, scores) {
  if (!scores.length) return;
  const { stars, line } = scoreOf(game, scores), page = $('#scorePage'), now = scoreShown = Date.now();
  page.innerHTML = `
    <div class="scoreTop"><img src="img/games/${game.img}.jpg" alt=""><div>
      <h1>Great job!</h1>
      ${stars || game.engine === 'Pipes' ? `<div class="scoreStars">${[1, 2, 3].map(n => `<i class="${n <= stars ? 'won' : ''}" style="--n:${n}">★</i>`).join('')}</div>` : ''}
      <p>${line ? line + '<br>' : ''}⏱ ${scoreTime(scores.reduce((ms, s) => ms + s.ms, 0))}</p></div></div>
    <div class="scoreButtons"><button data-score="again" data-id="${game.id}"><b>↻</b>Play again</button><button data-score="new"><b>▦</b>Pick a new game</button></div>`;
  page.classList.remove('hidden');
  for (let n = 1; n <= stars; n++) setTimeout(() => { if (scoreShown === now) bugSfx('pop'); }, 300 * n);
  setTimeout(() => { if (scoreShown === now && !document.hidden) clipSay(SCORE_LINES.ask); }, 1500);
}
function hideScorePage() {
  if (!scoreShown) return;
  scoreShown = 0; stopSpeech(); $('#scorePage').classList.add('hidden');
}
onTap($('#scorePage'), target => {
  const b = target.closest('[data-score]'); if (!b || !scoreShown || Date.now() - scoreShown < 700) return;
  bugSfx('pop');
  if (b.dataset.score === 'again') startChoice(b.dataset.id); else hideScorePage();
});
