/* The Progress tab. */
'use strict';

// older answers (before sessions existed) are grouped into one session per day
async function loadSessions() {
  const log = await getAll('log');
  let ss = (await get('kv', 'sessions')) || [];
  const loose = log.filter(r => !r.sessionId);
  if (loose.length) {
    const byDay = {};
    for (const r of loose) { const d = new Date(r.t).toDateString(); (byDay[d] = byDay[d] || []).push(r); }
    for (const rs of Object.values(byDay)) {
      const sid = uid(); rs.sort((a, b) => a.t - b.t);
      ss.push({ id: sid, start: rs[0].t, end: rs.at(-1).t, excluded: false, note: 'before sessions were tracked' });
      for (const r of rs) { r.sessionId = sid; if (!r.groupId) r.groupId = (words.find(w => w.id === r.wordId) || {}).groupId; await put('log', r); }
    }
    await put('kv', ss, 'sessions');
  }
  const all = loose.length ? await getAll('log') : log;
  const used = new Set(all.map(r => r.sessionId));
  return { log: all, ss: ss.filter(x => used.has(x.id)).sort((a, b) => b.start - a.start) };
}
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';
const avg = (xs, f) => xs.length ? (xs.reduce((n, x) => n + f(x), 0) / xs.length) : 0;
const fmtWhen = t => new Date(t).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const fmtMins = ms => ms < 60000 ? '<1 min' : Math.round(ms / 60000) + ' min';
const GAME_LABEL = Object.assign({}, ...GAMES.map(g => g.progress));
const groupName = id => GAME_LABEL[id] ? GAME_LABEL[id][0].toUpperCase() + GAME_LABEL[id].slice(1) : (groupById(id) || {}).name || '';
let progData = null;
async function renderProgress() {
  progData = await loadSessions();
  const { log, ss } = progData;
  const bySess = {};
  for (const r of log) (bySess[r.sessionId] = bySess[r.sessionId] || []).push(r);
  const sessRows = ss.filter(x => bySess[x.id]).map(x => {
    const rs = bySess[x.id];
    return `<tr class="${x.excluded ? 'off' : ''}"><td><input type="checkbox" class="sinc" data-sid="${x.id}" ${x.excluded ? '' : 'checked'}></td>
      <td>${esc(fmtWhen(x.start))}${x.note ? `<div class="small">${esc(x.note)}</div>` : ''}</td><td>${fmtMins(x.end - x.start)}</td><td>${rs.length}</td>
      <td>${pct(rs.filter(r => !r.wrong).length, rs.length)}</td><td>${avg(rs, r => r.wrong + 1).toFixed(1)}</td></tr>`;
  }).join('');
  const sel = new Set(ss.filter(x => !x.excluded).map(x => x.id));
  const rs = log.filter(r => sel.has(r.sessionId)).sort((a, b) => a.t - b.t);
  // per word
  const byWord = {};
  for (const r of rs) { const k = r.word + '|' + (r.groupId || '') + '|' + (r.game || 'pick'); (byWord[k] = byWord[k] || []).push(r); }
  const wordRows = Object.values(byWord).map(ws => {
    const said = ws[0].game === 'say' || ws[0].game === 'words';
    const mix = {}; if (!said) for (const r of ws) for (const p of r.picks || []) mix[p] = (mix[p] || 0) + 1;
    const top = Object.entries(mix).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([w, n]) => `${esc(w)} (${n})`).join(', ');
    return { word: ws[0].word + (said ? (ws[0].game === 'words' ? ' (said, dictation)' : ' (said)') : GAME_LABEL[ws[0].game] ? ` (${GAME_LABEL[ws[0].game]})` : ''), group: groupName(ws[0].groupId), n: ws.length, first: ws.filter(r => !r.wrong).length / ws.length,
      taps: avg(ws, r => r.wrong + 1), secs: avg(ws, r => r.ms) / 1000, recent: ws.slice(-10).map(r => r.wrong ? '✗' : '✓').join(''), top };
  }).sort((a, b) => a.first - b.first || b.n - a.n);
  // mix-ups, both directions counted together
  const pairs = {};
  for (const r of rs) if (r.game !== 'say' && r.game !== 'words') for (const p of r.picks || []) { const k = [r.word, p].sort().join(' ↔ '); pairs[k] = (pairs[k] || 0) + 1; }
  const pairRows = Object.entries(pairs).sort((a, b) => b[1] - a[1]).slice(0, 8);
  $('#progTable').innerHTML = `
    <h3 class="sec">Sessions</h3>
    <p class="secnote">A session runs from handing the tablet over (or turning the screen on) until the grown-up corner is opened, the screen goes off or the app is left. Untick a session to leave it out of everything below and out of the export, for example when someone else was answering.</p>
    <div class="row" style="margin-bottom:8px"><button class="btn light" id="selAll">Tick all</button><button class="btn light" id="selNone">Untick all</button></div>
    <div class="sesswrap"><table class="prog"><tr><th></th><th>Started</th><th>Length</th><th>Questions</th><th>Right first try</th><th>Taps per question</th></tr>${sessRows || '<tr><td></td><td class="small" colspan="5">No sessions yet. They appear here once a question is answered.</td></tr>'}</table></div>
    <h3 class="sec">Ticked sessions (${sel.size})</h3>
    <div class="stats">
      <div><b>${rs.length}</b><span>questions</span></div>
      <div><b>${pct(rs.filter(r => !r.wrong).length, rs.length)}</b><span>right first try</span></div>
      <div><b>${rs.length ? avg(rs, r => r.wrong + 1).toFixed(1) : '-'}</b><span>taps to the right picture</span></div>
      <div><b>${rs.length ? (avg(rs, r => r.ms) / 1000).toFixed(1) + 's' : '-'}</b><span>average time to answer</span></div>
    </div>
    <h3 class="sec">By word</h3>
    <p class="secnote">Hardest first. "Taps" is the average number of taps to reach the right picture (1.0 = always first try). Rows marked (said) are from the Say the word games: there "Taps" counts tries, and "Right first try" means caught on the first try. "Seconds" is the average time to the right tap; it drops as a word gets easier. "Mixed up with" is what was tapped instead.</p>
    <table class="prog"><tr><th>Word</th><th>Group</th><th>Asked</th><th>Right first try</th><th>Taps</th><th>Seconds</th><th>Mixed up with</th><th>Last 10</th></tr>
    ${wordRows.map(w => `<tr><td>${esc(w.word)}</td><td class="small">${esc(w.group)}</td><td>${w.n}</td><td>${Math.round(100 * w.first)}%</td><td>${w.taps.toFixed(1)}</td><td>${w.secs.toFixed(1)}</td><td>${w.top || ''}</td><td class="ticks">${w.recent}</td></tr>`).join('') || '<tr><td class="small" colspan="8">Nothing yet.</td></tr>'}</table>
    <h3 class="sec">Most mixed-up pairs</h3><table class="prog"><tr><th>Pair</th><th>Times</th></tr>${pairRows.map(([k, n]) => `<tr><td>${esc(k)}</td><td>${n}</td></tr>`).join('') || '<tr><td class="small" colspan="2">Nothing yet.</td></tr>'}</table>
    <div class="row" style="margin-top:12px"><button class="btn" id="exportProg">⬇ Export ticked sessions (CSV)</button></div>`;
}
$('#progTable').addEventListener('change', async e => {
  if (!e.target.classList.contains('sinc')) return;
  const ss = (await get('kv', 'sessions')) || [];
  const x = ss.find(x => x.id === e.target.dataset.sid); if (x) x.excluded = !e.target.checked;
  await put('kv', ss, 'sessions'); renderProgress();
});
$('#progTable').addEventListener('click', async e => {
  if (e.target.id === 'selAll' || e.target.id === 'selNone') {
    const ss = (await get('kv', 'sessions')) || []; for (const x of ss) x.excluded = e.target.id === 'selNone';
    await put('kv', ss, 'sessions'); renderProgress();
  }
  if (e.target.id === 'exportProg') {
    const { log, ss } = progData; const sel = new Map(ss.filter(x => !x.excluded).map(x => [x.id, x]));
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [['session_started', 'answered_at', 'group', 'word', 'right_first_try', 'taps', 'tapped_instead', 'seconds', 'picture_shown_first', 'media_file', 'game', 'said', 'heard'].join(',')];
    for (const r of log.filter(r => sel.has(r.sessionId)).sort((a, b) => a.t - b.t))
      lines.push([new Date(sel.get(r.sessionId).start).toISOString(), new Date(r.t).toISOString(), groupName(r.groupId), r.word,
        r.wrong ? 'no' : 'yes', r.wrong + 1, (r.picks || []).join('; '), (r.ms / 1000).toFixed(1), r.shownFirst ? 'yes' : 'no', r.episode, r.game === 'say' ? 'say the word (speech therapy)' : r.game === 'words' ? 'say the word (dictation)' : GAME_LABEL[r.game] || 'pick', r.game === 'say' || r.game === 'words' ? (r.said ? 'yes' : 'no') : '', (r.heard || []).join('; ')].map(q).join(','));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = `word-break-progress-${new Date().toISOString().slice(0, 10)}.csv`; document.body.appendChild(a); a.click(); a.remove();
  }
});
$('#clearLog').addEventListener('click', async e => {
  const b = e.currentTarget;
  if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Tap again to clear'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'Clear progress'; }, 3000); return; }
  await clearStore('log'); await del('kv', 'sessions'); delete b.dataset.armed; b.textContent = 'Clear progress'; renderProgress();
});
