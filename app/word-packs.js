/* Private word packs, the recording script and matching audio clips to words. */
'use strict';

/* ---------------- private word packs ----------------
   A pack is an encrypted file in packs/. Its key is only in the link's #fragment, which browsers never send
   to a server, so the public can't open it. Opening the link on the tablet adds the pack's group, with the
   pictures stored inside the app. */
const fromB64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function importPackFromLink() {
  const m = location.hash.match(/^#pack=([\w-]+)\.([\w-]+)$/); if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const res = await fetch(`packs/${m[1]}.bin`, { cache: 'no-cache' }); if (!res.ok) throw new Error('missing');
    const buf = new Uint8Array(await res.arrayBuffer());
    const key = await crypto.subtle.importKey('raw', fromB64u(m[2]), 'AES-GCM', false, ['decrypt']);
    const pack = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12))));
    const r = await applyBundle(pack);
    const names = (pack.groups || [pack.group]).map(g => g && g.name).filter(Boolean).join(', ');
    alert(`Added ${r.words} words${names ? ` (${names})` : ''}${r.settings ? ' and the settings' : ''}. Find them on the Words tab.`);
  } catch (err) { alert("That word pack link didn't work. Check you're online and try the link again."); }
}
const blobToData = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
const dataToBlob = async d => (await fetch(d)).blob();
// one format for exports, imports and private packs:
// { settings?, activeGroup?, praiseAudio?, nopeAudio?, groups: [{ id, name, question, praise, nope, words: [{ label, emoji, enabled, order, fit, srcs, imported, image?, stored?, audio? }] }] }
async function applyBundle(b) {
  if (b.group && b.words) b = { groups: [{ ...b.group, words: b.words.map(w => ({ ...w, stored: w.image, image: undefined })) }] };  // first pack format
  let nWords = 0;
  if (b.settings) { S = { ...S, ...b.settings }; await saveSettings(); }
  for (const pg of b.groups || []) {
    let g = groupById(pg.id) || wordGroups.find(x => x.name === pg.name);
    if (!g) { g = { id: pg.id || uid(), name: pg.name || 'Imported', question: '', praise: '', nope: '' }; wordGroups.push(g); }
    for (const k of ['name', 'question', 'praise', 'nope']) if (typeof pg[k] === 'string') g[k] = pg[k];
    for (const [i, pw] of (pg.words || []).entries()) {
      if (!pw.label) continue;
      let w = words.find(x => x.groupId === g.id && x.label.toLowerCase() === pw.label.toLowerCase());
      if (!w) { w = { id: uid(), label: pw.label, emoji: '', image: null, audio: null, enabled: true, order: i, groupId: g.id }; words.push(w); }
      for (const k of ['emoji', 'enabled', 'order', 'fit', 'imported', 'frames']) if (pw[k] !== undefined) w[k] = pw[k];
      if (Array.isArray(pw.srcs)) { w.srcs = pw.srcs; w.src = pw.srcs[0] || null; }
      for (const k of ['image', 'stored', 'audio', 'wordAudio']) if (pw[k]) w[k] = await dataToBlob(pw[k]);
      await saveWord(w); nWords++;
    }
  }
  await saveGroups();
  if (b.activeGroup && groupById(b.activeGroup)) { activeGroup = b.activeGroup; await put('kv', activeGroup, 'activeGroup'); }
  if (b.praiseAudio) await put('kv', await dataToBlob(b.praiseAudio), 'praiseAudio');
  if (b.nopeAudio) await put('kv', await dataToBlob(b.nopeAudio), 'nopeAudio');
  if (b.phrases) { for (const [k, d] of Object.entries(b.phrases)) phraseClips[k] = await dataToBlob(d); await savePhrases(); }
  words.sort((a, c) => a.order - c.order);
  return { groups: (b.groups || []).length, words: nWords, settings: !!b.settings };
}
async function exportBundle(full) {
  const msg = $('#bundleMsg'); msg.textContent = 'Preparing the file…';
  const b = { app: 'word-break', exported: new Date().toISOString(), settings: S, activeGroup, groups: [] };
  for (const g of wordGroups) {
    const ws = [];
    for (const w of words.filter(w => w.groupId === g.id)) {
      const o = { label: w.label, emoji: w.emoji || '', enabled: w.enabled, order: w.order, fit: w.fit, srcs: w.srcs, imported: w.imported, frames: w.frames };
      if (full) for (const k of ['image', 'stored', 'audio', 'wordAudio']) if (w[k]) o[k] = await blobToData(w[k]);
      ws.push(o);
    }
    b.groups.push({ id: g.id, name: g.name, question: g.question, praise: g.praise, nope: g.nope, words: ws });
  }
  if (full) for (const k of ['praiseAudio', 'nopeAudio']) { const a = await get('kv', k); if (a) b[k] = await blobToData(a); }
  if (full) { b.phrases = {}; for (const [k, v] of Object.entries(phraseClips)) b.phrases[k] = await blobToData(v); }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: 'application/json' }));
  a.download = `word-break-${full ? 'full' : 'settings'}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  msg.textContent = 'Saved to the Downloads folder.';
}
$('#fileBundle').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const msg = $('#bundleMsg');
  try {
    const r = await applyBundle(JSON.parse(await f.text()));
    msg.textContent = `Imported ${r.words} words in ${r.groups} groups${r.settings ? ', and the settings' : ''}.`;
    renderSettings(); $('#bundleMsg').textContent = msg.textContent;
  } catch (err) { msg.textContent = "Couldn't read that file. It needs to be a Word Break export (.json)."; }
});

/* ----- recording script and audio clips ----- */
const clipKey = s => String(s).toLowerCase().replace(/\.[a-z0-9]{2,4}$/, '').replace(/^\d+[\s._-]+/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
// the recording script: every phrase piece, then every word on its own (a word in two groups shares one recording)
function scriptItems(onlyMissing) {
  const items = phrasesInUse().map(p => ({ kind: 'phrase', say: p.text, file: p.key, note: p.where, missing: !phraseClips[p.key] }));
  const seen = new Map();
  for (const g of wordGroups) for (const w of words.filter(w => w.groupId === g.id)) {
    const k = matchKey(w.label); if (!k) continue;
    if (!seen.has(k)) seen.set(k, { kind: 'word', say: w.label, file: k, note: g.name, missing: !w.wordAudio });
    else if (!w.wordAudio) seen.get(k).missing = true;
  }
  return [...items, ...seen.values()].filter(it => !onlyMissing || it.missing);
}
const AI_PROMPT = `You'll be given one audio recording of someone reading the script below from top to bottom, with a pause after each line. Cut the recording into one audio file per line. Name each file exactly as shown in [square brackets], plus the audio file's extension (for example [which one is the] becomes "which one is the.m4a"). Trim the silence at each end without clipping the words. If a line was said more than once, keep the last take. If a line is missing or unclear, list it at the end. Give the files back as one zip.`;
const READER_TIPS = [
  'Read each line once, in order, in a warm, playful voice.',
  'Leave a pause of about 2 seconds after each line, so the recording can be cut up at the gaps.',
  "Don't read the numbers or the [file names].",
  'Say each phrase as if a word comes straight after it ("Which one is the..."), and each word on its own, clearly.',
  "If you trip over a line, say it again: the last take is kept.",
];
function scriptText(onlyMissing) {
  const items = scriptItems(onlyMissing);
  const ph = items.filter(i => i.kind === 'phrase'), wd = items.filter(i => i.kind === 'word');
  let n = 0;
  const line = it => `${++n}. ${it.say}   [${it.file}]`;
  return `PROMPT FOR AI ONLY (the reader skips this part)\n${AI_PROMPT}\n\nSCRIPT FOR THE READER\n${READER_TIPS.map(t => '- ' + t).join('\n')}\n` +
    (ph.length ? `\nPhrases\n${ph.map(line).join('\n')}\n` : '') + (wd.length ? `\nWords\n${wd.map(line).join('\n')}\n` : '');
}
async function copyScript(onlyMissing) {
  const t = scriptText(onlyMissing), n = scriptItems(onlyMissing).length;
  try { await navigator.clipboard.writeText(t); $('#clipMsg').textContent = `Copied the script (${n} lines) with the AI prompt at the top.`; }
  catch (err) { $('#clipMsg').textContent = "Couldn't copy here. Use the printable script instead."; }
}
$('#copyMissing').addEventListener('click', () => copyScript(true));
$('#copyAll').addEventListener('click', () => copyScript(false));
$('#openScript').addEventListener('click', () => {
  const all = scriptItems(false);
  let n = 0;
  const table = (kind, title) => {
    const rows = all.filter(i => i.kind === kind).map(it => `<tr class="${it.missing ? '' : 'done'}"><td>${++n}</td><td><b>${esc(it.say)}</b></td><td>[${esc(it.file)}]</td><td>${esc(it.note)}</td></tr>`).join('');
    return rows ? `<h2>${title}</h2><table><tr><td>#</td><td>Say this</td><td>File name</td><td>Used in</td></tr>${rows}</table>` : '';
  };
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Word Break recording script</title><style>
    body{font:15px/1.45 system-ui,sans-serif;margin:28px;color:#222}h1{font-size:22px;margin:0 0 6px}h2{font-size:16px;margin:20px 0 6px}
    table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ddd;padding:6px 8px;vertical-align:top}td:first-child{color:#888;width:34px}
    td:nth-child(3),td:nth-child(4){color:#666;font-size:13px}tr.done td{color:#aaa}tr.done b{font-weight:400}
    .box{background:#f5f1e8;border-radius:8px;padding:10px 14px}.ai{border:2px dashed #999;background:#fff}button{font-size:15px;padding:8px 14px}
    @media print{button{display:none}}</style></head><body>
    <button onclick="print()">Print or save as PDF</button>
    <h1>Word Break recording script</h1>
    <div class="box ai"><b>PROMPT FOR AI ONLY</b> <i>(the reader skips this box)</i><p style="margin:6px 0 0">${esc(AI_PROMPT)}</p></div>
    <p>When you're done: send the recording to Claude with a photo of this page (or the copied script). Then on the Words tab, tap <b>Upload audio files</b> and pick all the files at once.</p>
    <div class="box"><b>For the reader</b><ul>${READER_TIPS.map(t => `<li>${esc(t)}</li>`).join('')}<li>Greyed-out lines are already recorded; skip them unless you want to replace them.</li></ul></div>
    ${table('phrase', 'Phrases')}${table('word', 'Words')}</body></html>`;
  const win = window.open('', '_blank');
  if (win) { win.document.write(html); win.document.close(); }
  else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = 'word-break-script.html'; a.click(); }
});
$('#uploadClips').addEventListener('click', () => $('#fileClips').click());
$('#fileClips').addEventListener('change', async e => {
  const files = [...e.target.files]; e.target.value = '';
  const matched = [], unmatched = [];
  const phraseKeys = new Set(phrasesInUse().map(p => p.key));
  for (const f of files) {
    const k = matchKey(clipKey(f.name));
    if (phraseKeys.has(k)) { phraseClips[k] = f; matched.push(k); continue; }
    const ws = words.filter(w => matchKey(w.label) === k);
    if (!ws.length) { unmatched.push(f.name); continue; }
    for (const w of ws) { w.wordAudio = f; await saveWord(w); }
    matched.push(k);
  }
  await savePhrases();
  renderWords();
  $('#clipMsg').textContent = `Matched ${matched.length} file${matched.length === 1 ? '' : 's'}.` + (unmatched.length ? ` No word found for: ${unmatched.join(', ')}.` : '');
});
