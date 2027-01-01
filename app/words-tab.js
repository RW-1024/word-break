/* The Words tab: groups, words, pictures, recordings and lines. */
'use strict';

function renderGroups() {
  $('#groupList').innerHTML = wordGroups.map(g => {
    const gw = words.filter(w => w.groupId === g.id);
    const pics = gw.slice(0, 4).map(w => picImg(w, w.image || w.stored || w.fit === 'cover' ? 'cover' : '', 26)).join('');
    return `
    <div class="gcard ${g.id === editingGroup ? 'sel' : ''}" data-gid="${g.id}">
      <div class="gpics">${pics}</div>
      <div class="gname">${esc(g.name)}</div>
      <div class="small">${gw.filter(w => w.enabled).length} of ${gw.length} words in use</div>
      ${g.id === activeGroup ? '<div class="gask">✓ Questions use this group</div>' : ''}
    </div>`;
  }).join('') + `<button class="gcard gnew" id="newGroup">＋ New group</button>`;
  const g = groupById(editingGroup);
  $('#groupEditor').innerHTML = g ? `
    <div class="row">
      <label style="flex:1">Group name <input type="text" id="gName" value="${esc(g.name)}" style="width:100%;padding:8px;border:1px solid #d6cfc2;border-radius:8px;font-size:17px"></label>
      <button class="btn warn" id="gDel">Delete group</button>
    </div>
    <div class="small" style="margin-top:10px"><i>Voice lines for this group, one version per line (a different one is picked each time). Leave blank to use the ones in Settings. Variables: {targetTileName} = the picture to find; {lastClickedTileName} = the picture just tapped.</i></div>
    <div class="lines">
      ${[['question', 'Question', 'template'], ['praise', 'After a right answer', 'praise'], ['nope', 'After a wrong tap', 'nope']].map(([k, lab, sk]) => `
      <div class="line"><span>${lab}</span><textarea data-gk="${k}" rows="3" placeholder="${esc(S[sk])}" style="padding:8px;border:1px solid #d6cfc2;border-radius:8px;width:100%;font:inherit;font-size:15px">${esc(g[k] || '')}</textarea><button class="btn light" data-gplay="${k}" aria-label="Preview">▶</button></div>`).join('')}
    </div>
    <details class="import"><summary>Import pictures (paste a list)</summary>
      <div class="small" style="margin:6px 0">One word per line: the word, a comma, then the picture's web address. A word already in this group gets the new picture (your own photos stay on top); a new word is added.</div>
      <textarea id="impText" placeholder="home, https://example.com/home.jpg&#10;church, https://example.com/church.jpg"></textarea>
      <div class="row"><button class="btn" id="impGo">Import into this group</button><span class="small" id="impMsg"></span></div>
    </details>${creditsHTML(g.id)}` : '';
}
async function importPictureList(text, gid) {
  let added = 0, updated = 0, skipped = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim(); if (!line) continue;
    const m = line.match(/^(.+?)\s*[,\t]\s*(https?:\/\/\S+|data:image\/\S+)$/i);
    if (!m) { skipped++; continue; }
    const label = m[1].trim(), url = m[2];
    let w = words.find(x => x.groupId === gid && x.label.toLowerCase() === label.toLowerCase());
    if (w) updated++;
    else {
      w = { id: uid(), label, emoji: '', image: null, audio: null, enabled: true, order: (words.at(-1)?.order ?? 0) + 1, groupId: gid, srcs: [] };
      words.push(w); added++;
    }
    w.imported = [url, ...(w.imported || []).filter(u => u !== url)];   // kept apart from the ready-made list, so updates don't undo it
    if (!w.fit) w.fit = 'cover';
    await saveWord(w);
  }
  warmPictures();
  return `Added ${added}, updated ${updated}` + (skipped ? `, skipped ${skipped} line${skipped > 1 ? 's' : ''} without a word and web address` : '') + '.';
}
function creditsHTML(gid) {
  const cw = words.filter(w => w.groupId === gid && w.credit && !w.image);
  if (!cw.length) return '';
  return `<details class="credits"><summary>Picture credits (Wikimedia Commons)</summary><ul>${cw.map(w =>
    `<li>${esc(w.label)}: ${esc(w.credit.by)}, ${esc(w.credit.lic)} · <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(w.credit.file)}" target="_blank" rel="noopener">source</a></li>`).join('')}</ul>
    <div class="small">Want their own snacks instead? Tap a picture below and take a photo of the real thing.</div></details>`;
}
function renderWords() {
  renderPhrases(); renderGroups();
  const list = words.filter(w => w.groupId === editingGroup);
  $('#wordList').innerHTML = list.map(w => `
    <div class="card wcard ${w.enabled ? '' : 'off'}" data-id="${w.id}">
      <button class="wpic">${picHTML(w, 76)}</button>
      <input type="text" class="wlabel" value="${esc(w.label)}" placeholder="word">
      <div class="small">${w.wordAudio ? '🎙 Word recorded' : '🔈 Word not recorded yet'}${w.audio ? ' · old whole-question recording, used until the question phrases are recorded <button class="btn warn wclrold" style="padding:2px 8px">✕</button>' : ''}</div>
      <div class="row">
        <button class="btn rec wrec" aria-label="Record the word">● Record</button>
        <button class="btn light wplay" aria-label="Hear the question">▶</button>
        <button class="btn light wup" aria-label="Upload the word">⬆</button>
        ${w.wordAudio ? '<button class="btn warn wclr" aria-label="Delete the word recording">✕</button>' : ''}
      </div>
      <div class="row">
        <label class="small" style="margin-right:auto"><input type="checkbox" class="wen" ${w.enabled ? 'checked' : ''}> In use</label>
        <button class="btn warn wdel">Delete</button>
      </div>
    </div>`).join('') || '<p class="note">No words in this group yet. Tap "Add word to this group".</p>';
}
// a group's own line, or the Settings line (used on the Words tab, which may show a group other than the active one)
const saveGroups = () => put('kv', wordGroups, 'wordGroups');
$('#groupList').addEventListener('click', async e => {
  if (e.target.closest('#newGroup')) {
    const g = { id: uid(), name: 'New group', question: '', praise: '', nope: '' };
    wordGroups.push(g); await saveGroups(); editingGroup = activeGroup = g.id; await put('kv', activeGroup, 'activeGroup'); renderWords();
    const inp = $('#gName'); inp && (inp.focus(), inp.select());
    return;
  }
  const card = e.target.closest('.gcard'); if (!card) return;
  editingGroup = activeGroup = card.dataset.gid; await put('kv', activeGroup, 'activeGroup'); renderWords();
});
$('#groupEditor').addEventListener('change', async e => {
  const g = groupById(editingGroup); if (!g) return;
  if (e.target.id === 'gName') g.name = e.target.value.trim() || g.name;
  if (e.target.dataset.gk) g[e.target.dataset.gk] = variants(e.target.value).join('\n');
  await saveGroups(); renderWords();
});
$('#groupEditor').addEventListener('click', async e => {
  const g = groupById(editingGroup); if (!g) return;
  const play = e.target.closest('[data-gplay]');
  if (play) {
    const k = play.dataset.gplay, sk = { question: 'template', praise: 'praise', nope: 'nope' }[k];
    const tpl = $(`[data-gk="${k}"]`).value.trim() || S[sk];
    const [a, b] = sampleNames(editingGroup);
    sayLine(pickLine('preview', tpl), a, b); return;
  }
  if (e.target.closest('#impGo')) {
    const msg = await importPictureList($('#impText').value, g.id);
    renderWords(); const d = $('#groupEditor .import'); if (d) d.open = true; $('#impMsg').textContent = msg;
    return;
  }
  if (e.target.closest('#gDel')) {
    const b = e.target.closest('#gDel');
    if (wordGroups.length < 2) { b.textContent = "Can't delete the only group"; return; }
    if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Tap again: deletes the group and its words'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Delete group'; } }, 3000); return; }
    for (const w of words.filter(w => w.groupId === g.id)) await del('words', w.id);
    words = words.filter(w => w.groupId !== g.id);
    wordGroups = wordGroups.filter(x => x.id !== g.id); await saveGroups();
    if (activeGroup === g.id) { activeGroup = wordGroups[0].id; await put('kv', activeGroup, 'activeGroup'); }
    editingGroup = activeGroup; renderWords();
  }
});
// two example names for previews: the first two words in use in a group
function sampleNames(gid) {
  const ws = words.filter(w => w.groupId === gid && w.enabled);
  return [ws[0] ? ws[0].label : 'horse', ws[1] ? ws[1].label : 'sheep'];
}
async function saveWord(w) { await put('words', w); }
$('#addWord').addEventListener('click', async () => {
  const w = { id: uid(), label: 'new word', emoji: '❓', image: null, audio: null, enabled: true, order: (words.at(-1)?.order ?? 0) + 1, groupId: editingGroup };
  words.push(w); await saveWord(w); renderWords();
  const inp = $(`.wcard[data-id="${w.id}"] .wlabel`); inp.focus(); inp.select();
});
$('#wordList').addEventListener('change', async e => {
  const card = e.target.closest('.wcard'); if (!card) return;
  const w = words.find(x => x.id === card.dataset.id);
  if (e.target.classList.contains('wlabel')) { w.label = e.target.value.trim() || w.label; await saveWord(w); renderWords(); }
  if (e.target.classList.contains('wen')) { w.enabled = e.target.checked; await saveWord(w); card.classList.toggle('off', !w.enabled); }
});
let pendingWord = null, pendingAudioTarget = null;
$('#wordList').addEventListener('click', async e => {
  const card = e.target.closest('.wcard'); if (!card) return;
  const w = words.find(x => x.id === card.dataset.id);
  if (e.target.closest('.wpic')) pictureMenu(w);
  else if (e.target.closest('.wrec')) toggleRecord(e.target.closest('.wrec'), async blob => { w.wordAudio = blob; await saveWord(w); renderWords(); });
  else if (e.target.closest('.wplay')) { const qg = quizGroupOverride; quizGroupOverride = w.groupId; sayPrompt(w); quizGroupOverride = qg; }
  else if (e.target.closest('.wup')) { pendingAudioTarget = async blob => { w.wordAudio = blob; await saveWord(w); renderWords(); }; $('#fileAudio').click(); }
  else if (e.target.closest('.wclr')) { w.wordAudio = null; await saveWord(w); renderWords(); }
  else if (e.target.closest('.wclrold')) { w.audio = null; await saveWord(w); renderWords(); }
  else if (e.target.closest('.wdel')) {
    const b = e.target.closest('.wdel');
    if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Tap again'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Delete'; } }, 3000); return; }
    await del('words', w.id); words = words.filter(x => x.id !== w.id); renderWords();
  }
});
function pictureMenu(w) {
  const m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = `<div class="card">
    <b>Picture for "${esc(w.label)}"</b>
    <button class="btn" data-a="cam">📷 Take a photo</button>
    <button class="btn" data-a="pick">🖼 Choose a picture</button>
    ${picUrl(w) ? '<button class="btn" data-a="frame">✂ Frame the picture</button>' : ''}
    ${w.image && ((w.srcs || []).length || (w.imported || []).length || w.stored) ? '<button class="btn light" data-a="builtin">↩ Remove my photo (use the ready-made picture)</button>' : ''}
    <div class="row"><input type="url" id="linkIn" placeholder="or paste a picture's web address" style="flex:1;padding:8px;border:1px solid #d6cfc2;border-radius:8px;font-size:16px"><button class="btn" data-a="link">Use</button></div>
    <p class="secnote" style="margin:-4px 0 4px">In the browser, press and hold a picture, then "Copy image address" (Android) or "Copy" then paste here (iPad: if that pastes the picture rather than an address, use "Save to Photos" and then Choose a picture). It's kept on the tablet after the first time.</p>
    <div class="row"><input type="text" id="emojiIn" placeholder="or type/paste an emoji" style="flex:1;padding:8px;border:1px solid #d6cfc2;border-radius:8px;font-size:22px" value="${picUrl(w) ? '' : esc(w.emoji || '')}"><button class="btn" data-a="emoji">Use</button></div>
    <button class="btn light" data-a="x">Cancel</button></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', async e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a && e.target !== m) return;
    if (a === 'cam') { pendingWord = w; $('#fileCamera').click(); }
    if (a === 'pick') { pendingWord = w; $('#fileImage').click(); }
    if (a === 'frame') { m.remove(); frameEditor(w); return; }
    if (a === 'builtin') { w.image = null; await saveWord(w); renderWords(); }
    if (a === 'link') {   // a picture from a web address: loaded from there the first time, then kept on the tablet
      const v = $('#linkIn', m).value.trim();
      if (!/^https?:\/\/\S+$/i.test(v)) { alert('That doesn\'t look like a web address. It should start with https://'); return; }
      w.srcs = [v]; w.src = v; w.image = null; w.stored = null; w.imported = []; w.credit = null; w.fit = 'cover';
      await saveWord(w); renderWords();
    }
    if (a === 'emoji') { const v = $('#emojiIn', m).value.trim(); if (v) { w.emoji = v; w.image = null; w.stored = null; w.src = null; w.srcs = []; w.imported = []; w.credit = null; await saveWord(w); renderWords(); } }
    m.remove();
  });
}
// drag the box (or its corners) over the part of the picture that must stay in view
function frameEditor(w) {
  const list = picList(w); let i = 0;
  const m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = `<div class="card" style="max-height:96vh;overflow:auto">
    <b>Frame "${esc(w.label)}": drag the box over the part that must always show</b>
    <div class="framer"><div class="stage"><img alt="" referrerpolicy="no-referrer"><div class="box"><i class="h" data-h="nw"></i><i class="h" data-h="ne"></i><i class="h" data-h="sw"></i><i class="h" data-h="se"></i></div></div>
      <div><div class="small" style="margin-bottom:6px">How it looks in the game</div><div class="prev"><img alt="" referrerpolicy="no-referrer"></div></div></div>
    <div class="row"><button class="btn" data-f="save">Save</button><button class="btn light" data-f="whole">Whole picture</button><button class="btn light" data-f="x">Cancel</button><span class="small" data-f="msg"></span></div></div>`;
  document.body.appendChild(m);
  const img = $('.stage img', m), pimg = $('.prev img', m), box = $('.box', m), stage = $('.stage', m);
  let src = null, r = [0, 0, 1, 1];
  const draw = () => {
    const W = img.clientWidth, H = img.clientHeight;
    Object.assign(box.style, { left: r[0] * W + 'px', top: r[1] * H + 'px', width: r[2] * W + 'px', height: r[3] * H + 'px' });
    if (pimg.naturalWidth) placeFramed(pimg, r, { x: 0, y: 0, w: 200, h: 200 });
  };
  const load = () => {
    if (i >= list.length) { $('[data-f=msg]', m).textContent = "This picture couldn't be loaded."; return; }
    img.src = list[i]; pimg.src = list[i];
  };
  img.onerror = () => { i++; load(); };
  img.onload = () => { src = img.getAttribute('src'); r = (frameFor(w, src) || [0, 0, 1, 1]).slice(); requestAnimationFrame(draw); };
  pimg.onload = draw;
  load();
  let drag = null;
  stage.addEventListener('pointerdown', e => {
    if (!e.target.closest('.box')) return;
    e.preventDefault(); stage.setPointerCapture(e.pointerId);
    drag = { h: e.target.dataset.h || 'move', x: e.clientX, y: e.clientY, r: r.slice() };
  });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    const W = img.clientWidth, H = img.clientHeight, dx = (e.clientX - drag.x) / W, dy = (e.clientY - drag.y) / H, o = drag.r, min = 0.08;
    let [x, y, fw, fh] = o;
    if (drag.h === 'move') { x = Math.min(Math.max(0, o[0] + dx), 1 - fw); y = Math.min(Math.max(0, o[1] + dy), 1 - fh); }
    else {
      let x1 = o[0], y1 = o[1], x2 = o[0] + o[2], y2 = o[1] + o[3];
      if (drag.h.includes('w')) x1 = Math.min(Math.max(0, x1 + dx), x2 - min); else x2 = Math.max(Math.min(1, x2 + dx), x1 + min);
      if (drag.h.includes('n')) y1 = Math.min(Math.max(0, y1 + dy), y2 - min); else y2 = Math.max(Math.min(1, y2 + dy), y1 + min);
      x = x1; y = y1; fw = x2 - x1; fh = y2 - y1;
    }
    r = [x, y, fw, fh]; draw();
  });
  stage.addEventListener('pointerup', () => { drag = null; });
  m.addEventListener('click', async e => {
    const f = e.target.closest('[data-f]')?.dataset.f;
    if (f === 'whole') { r = [0, 0, 1, 1]; draw(); return; }
    if (f === 'save' && src) {
      w.frames = w.frames || {};
      w.frames[frameKey(w, src)] = r.map(v => Math.round(v * 1000) / 1000);
      await saveWord(w); renderWords();
    }
    if (f === 'save' || f === 'x' || e.target === m) m.remove();
  });
}
async function shrinkImage(file, max = 600) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
}
['#fileImage', '#fileCamera'].forEach(sel => $(sel).addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f || !pendingWord) return;
  try { pendingWord.image = await shrinkImage(f); pendingWord.credit = null; await saveWord(pendingWord); } catch (err) { alert("Couldn't use that picture."); }
  pendingWord = null; renderWords();
}));
$('#fileAudio').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (f && pendingAudioTarget) await pendingAudioTarget(f);
  pendingAudioTarget = null;
});

/* recording */
let rec = null;
async function toggleRecord(btn, onDone) {
  if (rec) { const same = rec.btn === btn; stopRecording(); if (same) return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const mr = new MediaRecorder(stream);
    const chunks = [];
    mr.ondataavailable = ev => ev.data.size && chunks.push(ev.data);
    mr.onstop = async () => {
      stream.getTracks().forEach(t => t.stop());
      const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
      if (blob.size > 1000) await onDone(blob);
    };
    rec = { mr, btn, timer: setTimeout(stopRecording, 6000) };
    btn.textContent = '■ Stop'; btn.classList.remove('rec');
    mr.start();
  } catch (err) { alert('Microphone not available: ' + (err.message || err)); rec = null; }
}
function stopRecording() {
  if (!rec) return;
  clearTimeout(rec.timer);
  try { rec.mr.state !== 'inactive' && rec.mr.stop(); } catch (e) {}
  rec.btn.textContent = '● Record'; rec.btn.classList.add('rec');
  rec = null;
}
// the phrase pieces to record, each with record / play / upload / delete
async function renderPhrases() {
  const list = phrasesInUse();
  const oldP = await get('kv', 'praiseAudio'), oldN = await get('kv', 'nopeAudio');
  $('#phraseList').innerHTML = list.map(p => `
    <div class="row" data-pk="${esc(p.key)}" style="padding:6px 0;border-bottom:1px solid #eee">
      <span style="margin-right:auto"><b>${esc(p.text)}</b> <span class="small">${esc(p.where)}</span></span>
      <span class="small">${phraseClips[p.key] ? '🎙 Recorded' : '🔈 Not yet'}</span>
      <button class="btn rec prec">●</button><button class="btn light pplay" ${phraseClips[p.key] ? '' : 'disabled'}>▶</button>
      <button class="btn light pup">⬆</button>${phraseClips[p.key] ? '<button class="btn warn pclr">✕</button>' : ''}
    </div>`).join('') + (oldP || oldN ? `<div class="row" style="padding-top:8px"><span class="small" style="margin-right:auto">Older single recordings, used until the matching phrases are recorded:</span>
      ${oldP ? '<button class="btn warn" data-oldk="praiseAudio">✕ Old praise</button>' : ''}${oldN ? '<button class="btn warn" data-oldk="nopeAudio">✕ Old wrong-tap line</button>' : ''}</div>` : '');
}
const savePhrases = () => put('kv', phraseClips, 'phrases');
$('#phraseList').addEventListener('click', async e => {
  const old = e.target.closest('[data-oldk]'); if (old) { await del('kv', old.dataset.oldk); renderPhrases(); return; }
  const row = e.target.closest('[data-pk]'); if (!row) return;
  const k = row.dataset.pk, setClip = async b => { phraseClips[k] = b; await savePhrases(); renderPhrases(); };
  if (e.target.closest('.prec')) toggleRecord(e.target.closest('.prec'), setClip);
  else if (e.target.closest('.pplay') && phraseClips[k]) playBlob(phraseClips[k]);
  else if (e.target.closest('.pup')) { pendingAudioTarget = setClip; $('#fileAudio').click(); }
  else if (e.target.closest('.pclr')) { delete phraseClips[k]; await savePhrases(); renderPhrases(); }
});
$('#testQuiz').addEventListener('click', () => { quizGroupOverride = editingGroup; show('home'); renderHome(); startBreak(); });
