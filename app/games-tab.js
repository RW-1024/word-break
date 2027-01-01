/* The Learning games tab. */
'use strict';

function modelLine(kind) {
  const m = modelStates[kind], mb = LE ? LE.MODELS[kind].mb : '';
  return m.state === 'ready' ? `✓ Model ready on this tablet, ${m.device === 'webgpu' ? 'on the graphics chip (fast)' : 'on the processor'}, ${m.workers} of ${m.wanted} cop${m.wanted === 1 ? 'y' : 'ies'} running.${m.note ? ' ' + esc(m.note) : ''}`
    : m.state === 'downloading' ? `Downloading the model: ${Math.round(m.loaded / 1e6)} of ${Math.round(m.total / 1e6)} MB…`
    : m.state === 'loading' ? 'Loading the model…'
    : m.state === 'error' ? 'Model problem: ' + esc(m.message)
    : `Needs its speech model (${kind === 'words' ? 'about 130 MB, or 40 MB on tablets without a graphics chip it can use' : mb + ' MB'}, downloaded once).`;
}
function renderSayState() {
  for (const g of GAMES) if (g.kind) {
    const el = document.querySelector(`#gameList [data-model="${g.kind}"]`); if (!el) continue;
    el.innerHTML = modelLine(g.kind) + (modelStates[g.kind].state === 'ready' || modelStates[g.kind].state === 'downloading' || modelStates[g.kind].state === 'loading' ? '' : ` <button class="btn light" data-get="${g.kind}">⬇ Get it</button>`);
  }
  if (quiz && quiz.game === 'say') sayHead();
}
const openKinds = new Set();      // which parts of the list are open, so they stay open when it's drawn again
const gameCard = async g => `<div class="card gcard"><div class="gtop"><img src="img/games/${g.img}.jpg" alt="" loading="lazy">
      <div><label class="row" style="align-items:flex-start;flex-wrap:nowrap;cursor:pointer">
      <input type="checkbox" data-game="${g.key}" ${S[g.key] ? 'checked' : ''} style="width:28px;height:28px;flex:none;margin:0">
      <h3 style="margin:2px 0 0">${g.icon} ${esc(g.name)}</h3></label>
      <p class="note" style="margin:6px 0 0">${esc(g.short)}</p>${g.kind ? `<div class="small" data-model="${g.kind}" style="margin-top:6px"></div>` : ''}</div></div>
      <details class="gset"><summary>More about it, and ⚙ settings</summary><p class="note">${esc(g.note)}</p><div class="settings">${fieldsHTML(g.fields())}</div>${g.extra ? await g.extra() : ''}</details></div>`;
// each part's tick: all of its games on, some (a dash), or none
function countKinds() {
  for (const f of GAME_FOLDERS) {
    const games = GAMES.filter(g => g.folder === f.id), on = games.filter(g => S[g.key]).length, all = $(`#gameList [data-allof="${f.id}"]`); if (!all) continue;
    all.checked = on === games.length; all.indeterminate = on > 0 && on < games.length;
    $(`#gameList [data-countof="${f.id}"]`).textContent = on === games.length ? (on === 1 ? 'On' : `All ${on} on`) : on ? `${on} of ${games.length} on` : 'Off';
  }
}
async function renderGames() {
  renderGamePick();
  try { await engine(); } catch (err) {}
  const parts = await Promise.all(GAME_FOLDERS.map(async f => `<details class="gameKind" data-kind="${f.id}" ${openKinds.has(f.id) ? 'open' : ''}>
      <summary><input type="checkbox" data-allof="${f.id}" aria-label="All of ${esc(f.name)}"><b>${f.icon} ${esc(f.name)}</b><span class="small" data-countof="${f.id}"></span></summary>
      <div class="kindGames">${(await Promise.all(GAMES.filter(g => g.folder === f.id).map(gameCard))).join('')}</div></details>`));
  $('#gameList').innerHTML = parts.join('');
  countKinds();
  $('#gamesForm').innerHTML = fieldsHTML(GAME_FIELDS);
  renderSayState();
  markFirstLevels();
  warmSay();
  // words speech therapy can't check yet
  try {
    const none = quizWords().filter(w => !LE.refFor(w.label) && !w.wordAudio && !(w.heardRefs || []).length);
    $('#sayNoRef').innerHTML = none.length
      ? `<b>Say the word (speech therapy) can't check these words yet:</b> ${none.map(w => esc(w.label)).join(', ')}. Record each one (● Record on the Words tab) to give it something to compare with. Until then they use Pick the picture. Dictation can check every word.`
      : '<span class="small">Both Say the word games can check every word in the chosen group.</span>';
  } catch (err) { $('#sayNoRef').textContent = ''; }
}
// the button at the top: games only, from a menu. The same settings are under "What they can pick" on the Rewards tab
function renderGamePick() {
  $('#gpPick').checked = pickMode();
  $('#gpNote').textContent = pickMode() ? 'On: just the games, with no shows or songs. The home screen is a menu of the games ticked below, in folders when there are more than 6, and Little World if it\'s ticked (Rewards tab, Fun games). They finish the one they picked, then pick again. Each game uses the settings it has here.'
    : S.noMedia ? 'Off: just the games, one after another, in the order set at the bottom.' : 'Off. Turning it on hides the shows and songs, and the home screen becomes a menu of the games ticked below. To bring them back, untick "No rewards" on the Rewards tab.';
}
$('#gpPick').addEventListener('change', async e => { S.pickGames = e.target.checked; if (e.target.checked) S.noMedia = true; await saveSettings(); renderGamePick(); renderRewardPick(); });
async function setGame(key, on) {
  S[key] = on; await saveSettings();
  const g = GAMES.find(x => x.key === key);
  if (g && g.kind && on) { const e = await engine(); if (await e.modelSaved(g.kind)) e.loadModel(g.kind).catch(() => {}); }
  if (g && g.kind && !on && LE) LE.unloadModel(g.kind);      // it would stay in memory until the app was closed
}
// the tick on a part of the list: all its games on or off
async function setKind(id, on) {
  for (const g of GAMES) if (g.folder === id) { const box = $(`#gameList [data-game="${g.key}"]`); if (box) box.checked = on; await setGame(g.key, on); }
  countKinds();
}
$('#gameList').addEventListener('toggle', e => { const k = e.target.dataset.kind; if (k) openKinds[e.target.open ? 'add' : 'delete'](k); }, true);
$('#gameList').addEventListener('change', e => { const c = e.target.closest('[data-game]'); if (e.target.dataset.allof) setKind(e.target.dataset.allof, e.target.checked); else if (c) { setGame(c.dataset.game, c.checked); countKinds(); } else onSettingChange(e).then(() => { if (/^(bugs|big|abc)/.test(e.target.dataset.k || '')) refreshHints(); if (e.target.dataset.lv) markFirstLevels(); }); });
$('#gameList').addEventListener('click', async e => {
  const pv = e.target.closest('[data-prev]');
  if (pv) { e.preventDefault(); const [a, c] = sampleNames(activeGroup); sayLine(pickLine('preview', pv.closest('label').querySelector('[data-k]').value) || '', a, c); return; }
  const hr = e.target.closest('[data-hintreset]'); if (hr) { await put('kv', 0, hr.dataset.hintreset + 'Rounds'); refreshHints(); return; }
  const b = e.target.closest('[data-get]'); if (!b) return; const en = await engine(); en.loadModel(b.dataset.get).catch(() => {});
});
$('#gAll').addEventListener('click', async () => { for (const g of GAMES) await setGame(g.key, true); renderGames(); });
$('#gNone').addEventListener('click', async () => { for (const g of GAMES) await setGame(g.key, false); renderGames(); });
$('#sayMicTest').addEventListener('click', async () => {
  try { const e = await engine(); const l = e.createListener(); await l.start(); l.stop(); $('#sayMicState').textContent = '✓ The microphone is allowed.'; }
  catch (err) { $('#sayMicState').textContent = "Couldn't use the microphone: " + err.message; }
});
$('#gamesForm').addEventListener('change', e => onSettingChange(e));
$('#gamesForm').addEventListener('click', e => {
  const b = e.target.closest('[data-prev]'); if (!b) return; e.preventDefault();
  const [a] = sampleNames(activeGroup);
  sayLine(pickLine('preview', $(`#gamesForm [data-k="${b.dataset.prev}"]`).value) || '', a);
});
