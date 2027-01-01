/* The Rewards tab: shows, songs, folders and fun games. */
'use strict';

async function storageInfo() {
  try {
    const e = await navigator.storage.estimate();
    const gb = x => (x / 1e9).toFixed(1) + ' GB';
    $('#storageInfo').textContent = `Using ${gb(e.usage)} of ${gb(e.quota)} available to this app. The limit comes from the tablet's free space, not from the app.`;
  } catch (e) {}
}
function fmtDur(s) { s = Math.round(s || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function videoRow(v) {
  const opts = [['', 'Not in a folder'], ...mediaFolders.map(f => [f.id, f.name])]
    .map(([id, n]) => `<option value="${id}" ${(v.folderId || '') === id ? 'selected' : ''}>${esc(n)}</option>`).join('');
  return `
    <div class="card vrow" data-id="${v.id}">
      <div class="vt" style="${v.thumb ? `background-image:url(${v.thumb})` : ''};display:grid;place-items:center;font-size:40px">${v.thumb ? '' : v.audio ? '🎵' : ''}</div>
      <div class="meta">
        <input type="text" class="vname" value="${esc(v.name)}" style="padding:6px 8px;border:1px solid #d6cfc2;border-radius:8px;font-size:16px">
        ${v.picThumb ? `<div class="small" style="font-size:12px;opacity:.8">Picture: ${esc(v.picName || 'added picture')}${v.embThumb || v.frameThumb ? ` (instead of the ${v.audio ? 'song' : 'video'}'s own) <button class="btn light vownpic" style="padding:2px 8px;font-size:12px">Use the ${v.audio ? 'song' : 'video'}'s own</button>` : ''}</div>`
          : v.embThumb ? '<div class="small" style="font-size:12px;opacity:.8">Picture: built into the song</div>'
          : v.audio && !v.thumb ? '<div class="small" style="font-size:12px;opacity:.75">(no thumbnail)</div>' : ''}
        <div class="small">${v.audio ? '🎵 Music · ' : ''}${fmtDur(v.duration)} long${v.position > 5 ? ` · stopped at ${fmtDur(v.position)}` : ''} · ${(v.size / 1e6).toFixed(0)} MB</div>
        <div class="row">
          <label class="small">Folder <select class="vfolder" style="padding:6px;border:1px solid #d6cfc2;border-radius:8px">${opts}</select></label>
          <label class="small"><input type="checkbox" class="vvis" ${v.visible !== false ? 'checked' : ''}> Show</label>
          <button class="btn light vplay">▶ Play now</button>
          <button class="btn light vrestart">Start over</button>
          <button class="btn warn vdel">Delete</button>
        </div>
      </div>
    </div>`;
}
// the library: folder tiles and loose files on the top page; tap a folder to open its own page
let openFolder = null;   // null = top page, or a folder id
function renderVideos() {
  storageInfo();
  renderRewardPick();
  const picks = [['all', 'All media'], ...mediaFolders.map(f => [f.id, f.name])];
  const chosen = activeFolder;
  $('#watchPick').innerHTML = picks.map(([id, n]) => {
    const count = id === 'all' ? videos.length : videos.filter(v => v.folderId === id).length;
    return `<label class="pick"><input type="radio" name="watch" value="${id}" ${chosen === id ? 'checked' : ''}> ${esc(n)} <span class="small">(${count})</span></label>`;
  }).join('');
  const f = openFolder && mediaFolders.find(x => x.id === openFolder);
  if (!f) openFolder = null;
  const count = id => videos.filter(v => v.folderId === id).length;
  if (f) {
    const list = videos.filter(v => v.folderId === f.id);
    $('#videoList').innerHTML = `
    <div class="folder" data-fid="${f.id}">
      <div class="fhead">
        <button class="btn light fback">← All folders</button>
        📁 <input type="text" class="fname" value="${esc(f.name)}">
        <span class="small">${list.length} item${list.length === 1 ? '' : 's'}</span>
        <button class="btn fadd">＋ Add media here</button>
        <button class="btn warn fdel">Delete folder</button>
      </div>
      ${folderSetHTML(f)}
      <div class="list">${list.map(videoRow).join('') || '<p class="note">Empty. Tap "Add media here".</p>'}</div>
    </div>`;
    return;
  }
  const loose = videos.filter(v => !v.folderId || !mediaFolders.some(x => x.id === v.folderId));
  $('#videoList').innerHTML = `
    <div class="ftiles">
      ${mediaFolders.map(x => `<button class="ftile ${activeFolder === x.id ? 'watching' : ''}" data-open="${x.id}"><span class="fcog" data-fset="${x.id}" title="Settings for this folder">⚙${x.breaks && ((x.breaks.mode && x.breaks.mode !== 'default') || x.breaks.repeatGap != null || x.breaks.repeatSlack != null || x.breaks.pick) ? '<i></i>' : ''}</span><span class="ficon">📁</span><b>${esc(x.name)}</b><span class="small">${count(x.id)} item${count(x.id) === 1 ? '' : 's'}${activeFolder === x.id ? ' · watching' : ''}</span></button>`).join('')}
      <button class="ftile fnew" id="newFolder">＋ New folder</button>
    </div>
    <div class="folder" data-fid="">
      <div class="fhead">
        <h3 style="margin-right:auto">Not in a folder</h3>
        <span class="small">${loose.length} item${loose.length === 1 ? '' : 's'}</span>
        <button class="btn fadd">＋ Add media</button>
      </div>
      ${loose.length && mediaFolders.length ? `<div class="row" style="margin-bottom:8px"><span class="small">Move all of these into</span>
        <select id="moveAllTo" style="padding:6px;border:1px solid #d6cfc2;border-radius:8px">${mediaFolders.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
        <button class="btn light" id="moveAll">Move</button></div>` : ''}
      <div class="list">${loose.map(videoRow).join('') || '<p class="note">Nothing here. New files added here can be moved into a folder later.</p>'}</div>
    </div>`;
}
let addIntoFolder = null, openFolderSet = false;
// a folder's own setting for how the games fit in (or "same as the default")
function folderSetHTML(f) {
  const b = f.breaks || {}, d = breakCfg(null), dName = BREAK_MODES.find(m => m[0] === d.mode)[1].toLowerCase();
  const num = (k, label, help, v) => `<label><span>${label}<small>${help}</small></span><input type="number" min="0" data-fb="${k}" value="${v ?? ''}" placeholder="${d[k]}" inputmode="numeric"></label>`;
  return `<details class="fset" ${openFolderSet ? 'open' : ''}><summary>⚙ Settings for this folder: ${b.mode && b.mode !== 'default' ? esc(BREAK_MODES.find(m => m[0] === b.mode)[1].toLowerCase()) : 'same as the default'}</summary>
    <div class="settings"><div class="setgrid" style="margin-top:8px">
      <label class="wide"><span>What the picker says<small>The heading over this folder's files, and what the tablet says when the games unlock them</small></span>
        <span class="row" style="gap:8px;flex-wrap:wrap"><select data-fb="pick">${PICK_PHRASES.map((t, i) => `<option value="${i ? esc(t) : ''}" ${(b.pick || '') === (i ? t : '') ? 'selected' : ''}>${esc(t)}${i ? '' : ' (the default)'}</option>`).join('')}<option value="custom" ${b.pick === 'custom' ? 'selected' : ''}>Your own words…</option></select>
        ${b.pick === 'custom' ? `<input type="text" data-fb="pickCustom" value="${esc(b.pickCustom || '')}" placeholder="e.g. Pick a dance song" style="padding:6px 8px;border:1px solid #d6cfc2;border-radius:8px">` : ''}</span></label>
      <label class="wide"><span>How games fit with this folder<small>Used when this folder is chosen under "What they can watch", and for its files when they play</small></span>
        <select data-fb="mode"><option value="default">Same as the default (${esc(dName)})</option>${BREAK_MODES.map(([v, t]) => `<option value="${v}" ${b.mode === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${num('interval', 'Seconds of watching between games', 'Empty = the default', b.interval)}
      ${num('perBreak', 'Games each time', 'Empty = the default', b.perBreak)}
      ${num('unlockGames', 'Games to unlock', 'Empty = the default', b.unlockGames)}
      <label><span>No repeats: other picks before a file can play again<small>Empty = the default. 0 = off</small></span><input type="number" min="0" data-fb="repeatGap" value="${b.repeatGap ?? ''}" placeholder="${S.repeatGap}" inputmode="numeric"></label>
      <label><span>No repeats: always leave this many open<small>Empty = the default. At least 1</small></span><input type="number" min="1" data-fb="repeatSlack" value="${b.repeatSlack ?? ''}" placeholder="${S.repeatSlack}" inputmode="numeric"></label>
    </div></div></details>`;
}
$('#mediaCog').addEventListener('click', () => { renderMediaSettings(); $('#mediaMain').classList.add('hidden'); $('#mediaSettings').classList.remove('hidden'); $('#parent').scrollTop = 0; });
$('#mediaBack').addEventListener('click', () => { $('#mediaSettings').classList.add('hidden'); $('#mediaMain').classList.remove('hidden'); renderVideos(); });
$('#watchPick').addEventListener('change', async e => {
  if (e.target.name !== 'watch') return;
  activeFolder = e.target.value; await put('kv', activeFolder, 'activeFolder');
  renderVideos();
});
// what the picker offers: media, fun games, or no rewards at all (just the learning games, one big ▶)
function renderRewardPick() {
  const box = (id, on, label, sub) => `<label class="pick"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} ${S.noMedia && id !== 'rwNone' && id !== 'rwPick' ? 'disabled' : ''}> ${label} ${sub ? `<span class="small">${sub}</span>` : ''}</label>`;
  $('#rewardPick').innerHTML = box('rwMedia', S.rewardMedia, '📺 Media', `(${videos.length})`)
    + box('rwGames', S.rewardGames, '🎮 Fun games', `(${FUN_GAMES.filter(g => S[g.key]).length} on)`)
    + box('rwNone', S.noMedia, 'No rewards: just the learning games', '')
    + (S.noMedia ? box('rwPick', S.pickGames, 'They pick each game', '') : '')
    + (S.noMedia ? '<div class="small" style="flex-basis:100%">' + (S.pickGames ? 'The home screen is a menu of the games ticked on the Learning games tab. They pick one, finish it, then pick the next. Little World is on it too while it\'s ticked under Fun games: they can leave that one whenever they like.' : 'The home screen shows one big ▶ button; it plays the games ticked on the Learning games tab, one round after another.') + ' There are no rewards. Answers still go into Progress. Hold two opposite corners to stop.</div>'
      : !S.rewardMedia && !S.rewardGames ? '<div class="small" style="flex-basis:100%;color:#a33">Nothing is ticked, so the picker is empty.</div>' : '');
}
$('#rewardPick').addEventListener('change', async e => {
  const id = e.target.id;
  if (id === 'rwMedia') S.rewardMedia = e.target.checked; else if (id === 'rwGames') S.rewardGames = e.target.checked; else if (id === 'rwNone') S.noMedia = e.target.checked; else if (id === 'rwPick') S.pickGames = e.target.checked; else return;
  await saveSettings(); renderRewardPick();
});
function showSub(sub) {
  rewardSub = sub;
  $$('.subtab').forEach(b => b.classList.toggle('on', b.dataset.sub === sub));
  $('#subMedia').classList.toggle('hidden', sub !== 'media'); $('#subFun').classList.toggle('hidden', sub !== 'fun');
  if (sub === 'fun') renderFun();
}
$$('.subtab').forEach(b => b.addEventListener('click', () => showSub(b.dataset.sub)));
function renderFun() {
  $('#funList').innerHTML = FUN_GAMES.map(g => `<div class="card gcard"><div class="gtop"><img src="${g.ready() ? g.thumb() : ''}" alt="">
      <div><label class="row" style="align-items:flex-start;flex-wrap:nowrap;cursor:pointer">
      <input type="checkbox" data-fun="${g.key}" ${S[g.key] ? 'checked' : ''} style="width:28px;height:28px;flex:none;margin:0">
      <h3 style="margin:2px 0 0">${g.icon} ${esc(g.name)}</h3></label>
      <p class="note" style="margin:6px 0 0">${esc(g.short)}</p></div></div>
      <details class="gset"><summary>More about it, and ⚙ settings</summary><p class="note">${esc(g.note)}</p><div class="settings">${fieldsHTML(g.fields())}</div>
      <div class="row" style="margin-top:12px"><button class="btn warn" data-funreset="${g.id}">Start a new world</button><span class="small">Clears everything chopped, planted and collected. Can't be undone.</span></div></details></div>`).join('');
}
$('#funList').addEventListener('change', async e => {
  const c = e.target.closest('[data-fun]');
  if (c) { S[c.dataset.fun] = c.checked; await saveSettings(); renderRewardPick(); return; }
  onSettingChange(e);
});
$('#funList').addEventListener('click', e => {
  const b = e.target.closest('[data-funreset]'); if (!b) return;
  if (confirm('Start a new Little World? Everything chopped, planted and collected goes.')) { LittleWorld.reset(); b.textContent = 'New world ready ✓'; }
});
$('#fileVideos').addEventListener('change', async e => {
  const files = [...e.target.files]; e.target.value = '';
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (err) {}
  // a picture with the same name as a song or video (song.mp3 + song.jpg) becomes its thumbnail
  const base = n => n.replace(/\.[^.]+$/, '').trim().toLowerCase();
  const isImg = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif)$/i.test(f.name);
  const pics = new Map(files.filter(isImg).map(f => [base(f.name), f]));
  // no "accept" filter on the picker: iPad Safari greys out MP3s for "audio/*". So other files are skipped here
  const isMedia = f => /^(audio|video)\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|mp4|m4v|mov|webm|mkv|3gp)$/i.test(f.name);
  const media = files.filter(f => !isImg(f) && isMedia(f)), skipped = files.filter(f => !isImg(f) && !isMedia(f)).map(f => f.name);
  const used = new Set(), unmatched = [];
  for (const [i, f] of media.entries()) {
    busy(`Adding ${i + 1} of ${media.length}: ${f.name}`);
    try {
      const id = uid(), b = base(f.name), pic = pics.get(b);
      const audio = /^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(f.name);
      const { thumb: frameThumb, duration } = await makeThumb(f);
      const embThumb = audio ? await embeddedArt(f) : null;
      const picT = pic ? await picThumb(pic) : null; if (pic) used.add(b);
      await put('videoBlobs', f, id);
      const meta = { id, name: f.name.replace(/\.[^.]+$/, '').replace(/[_.]+/g, ' ').trim(), base: b, size: f.size, frameThumb, embThumb, picThumb: picT, picName: pic ? pic.name : null, artChecked: true, duration, position: 0, visible: true, added: Date.now() + i, folderId: addIntoFolder || null, audio };
      meta.thumb = bestThumb(meta);
      await put('videos', meta); videos.push(meta);
    } catch (err) { alert(`Couldn't add ${f.name}: ${err.message || err}`); }
  }
  // pictures on their own: give them to songs or videos already in the library with the same name
  for (const [b, f] of pics) {
    if (used.has(b)) continue;
    const v = videos.find(x => (x.base || base(x.name)) === b || x.name.toLowerCase() === b.replace(/[_.]+/g, ' '));
    if (!v) { unmatched.push(f.name); continue; }
    busy(`Adding the picture for ${v.name}`);
    try { if (!v.audio && !v.picThumb && !v.frameThumb && v.thumb) v.frameThumb = v.thumb; v.picThumb = await picThumb(f); v.picName = f.name; v.thumb = bestThumb(v); await put('videos', v); } catch (err) { unmatched.push(f.name); }
  }
  busy(null); renderVideos();
  if (unmatched.length) alert(`These pictures didn't match a song or video with the same name, so they weren't added: ${unmatched.join(', ')}`);
  if (skipped.length) alert(`These aren't songs, videos or pictures, so they weren't added: ${skipped.join(', ')}`);
});
/* The picture built into an MP3 (its ID3 tag's cover art, as music players show it), or null. Reads only the
   tag at the start of the file. Other formats (M4A, FLAC) aren't read: give those a picture with the same name. */
async function embeddedArt(blob) {
  try {
    const h = new Uint8Array(await blob.slice(0, 10).arrayBuffer());
    if (h[0] !== 0x49 || h[1] !== 0x44 || h[2] !== 0x33) return null;        // "ID3"
    const ver = h[3], flags = h[5], ss = (b, i) => (b[i] << 21) | (b[i + 1] << 14) | (b[i + 2] << 7) | b[i + 3];
    const size = ss(h, 6); if (size > 30e6) return null;
    let t = new Uint8Array(await blob.slice(10, 10 + size).arrayBuffer());
    const unsync = b => { const o = []; for (let i = 0; i < b.length; i++) { o.push(b[i]); if (b[i] === 0xff && b[i + 1] === 0) i++; } return new Uint8Array(o); };
    if (flags & 0x80 && ver < 4) t = unsync(t);
    let i = 0;
    if (flags & 0x40) i = ver === 4 ? ss(t, 0) : ((t[0] << 24) | (t[1] << 16) | (t[2] << 8) | t[3]) + 4;   // extended header
    const pics = [];
    while (i + (ver === 2 ? 6 : 10) <= t.length) {
      let id, len, fl = 0, hd;
      if (ver === 2) { id = String.fromCharCode(t[i], t[i + 1], t[i + 2]); len = (t[i + 3] << 16) | (t[i + 4] << 8) | t[i + 5]; hd = 6; }
      else { id = String.fromCharCode(t[i], t[i + 1], t[i + 2], t[i + 3]); len = ver === 4 ? ss(t, i + 4) : ((t[i + 4] << 24) | (t[i + 5] << 16) | (t[i + 6] << 8) | t[i + 7]) >>> 0; fl = (t[i + 8] << 8) | t[i + 9]; hd = 10; }
      if (!/^[A-Z0-9]{3,4}$/.test(id) || len <= 0) break;
      if (id === 'APIC' || id === 'PIC') {
        let d = t.subarray(i + hd, i + hd + len);
        if (ver === 4 && fl & 0x0001) d = d.subarray(4);                      // data length indicator
        if (ver === 4 && fl & 0x0002) d = unsync(d);
        const enc = d[0]; let j = 1, mime;
        if (id === 'PIC') { const f = String.fromCharCode(d[1], d[2], d[3]).toLowerCase(); mime = f === 'png' ? 'image/png' : 'image/jpeg'; j = 4; }
        else { const e = d.indexOf(0, 1); mime = String.fromCharCode(...d.subarray(1, e)) || 'image/jpeg'; if (!mime.includes('/')) mime = 'image/' + mime.toLowerCase(); j = e + 1; }
        const type = d[j++];
        if (enc === 1 || enc === 2) { while (j + 1 < d.length && (d[j] || d[j + 1])) j += 2; j += 2; }   // UTF-16 description
        else { while (j < d.length && d[j]) j++; j++; }
        pics.push({ type, mime, data: d.subarray(j) });
      }
      i += hd + len;
    }
    const pic = pics.find(p => p.type === 3) || pics[0];                     // the front cover if there's a choice
    return pic && pic.data.length > 100 ? await picThumb(new Blob([pic.data], { type: pic.mime })) : null;
  } catch (e) { return null; }
}
// which picture a file shows: a picture added with the same name, else the one built into the song, else a frame of the video
const bestThumb = v => v.picThumb || v.embThumb || v.frameThumb || null;
// songs added before the app read built-in pictures: check them once, quietly, after it opens
async function scanEmbeddedArt() {
  for (const v of videos.filter(v => v.audio && !v.artChecked)) {
    const blob = await get('videoBlobs', v.id); if (!blob) continue;
    if (v.thumb && !v.picThumb && !v.embThumb) v.picThumb = v.thumb;          // a song's picture so far could only come from a picture file
    v.embThumb = await embeddedArt(blob); v.artChecked = true; v.thumb = bestThumb(v);
    await put('videos', v);
  }
  if (current === 'home') renderHome(); else if (current === 'parent') renderVideos();
}
// a picture made small enough to keep with the song (480 px wide)
async function picThumb(file) {
  const img = await createImageBitmap(file);
  const c = document.createElement('canvas'), w = Math.min(480, img.width); c.width = w; c.height = Math.round(img.height * w / img.width);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}
function makeThumb(blob) {
  return new Promise(res => {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    const url = URL.createObjectURL(blob);
    let done = false;
    const finish = (thumb, dur) => { if (done) return; done = true; URL.revokeObjectURL(url); v.removeAttribute('src'); v.load(); res({ thumb, duration: dur || 0 }); };
    v.onloadedmetadata = () => { const d = isFinite(v.duration) ? v.duration : 0; v.currentTime = d ? Math.min(d * 0.2, 90) : 1; };
    v.onseeked = () => {
      if (!v.videoWidth) { finish(null, v.duration); return; }      // a song: no picture to take
      try {
        const c = document.createElement('canvas'); c.width = 480;
        c.height = Math.round(480 * (v.videoHeight || 9) / (v.videoWidth || 16));
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        finish(c.toDataURL('image/jpeg', 0.72), v.duration);
      } catch (e) { finish(null, v.duration); }
    };
    v.onerror = () => finish(null, 0);
    setTimeout(() => finish(null, isFinite(v.duration) ? v.duration : 0), 10000);
    v.src = url;
  });
}
$('#videoList').addEventListener('change', async e => {
  const k = e.target.dataset.fb; if (!k) return;
  const f = mediaFolders.find(x => x.id === openFolder); if (!f) return;
  f.breaks = f.breaks || {};
  f.breaks[k] = ['mode', 'pick', 'pickCustom'].includes(k) ? e.target.value : (e.target.value === '' ? null : Math.max(0, +e.target.value || 0));
  await put('kv', mediaFolders, 'mediaFolders');
  openFolderSet = true; renderVideos();
});
$('#videoList').addEventListener('click', async e => {
  const cog = e.target.closest('[data-fset]'); if (cog) { openFolder = cog.dataset.fset; openFolderSet = true; renderVideos(); return; }
  const tile = e.target.closest('[data-open]'); if (tile) { openFolder = tile.dataset.open; openFolderSet = false; renderVideos(); return; }
  if (e.target.closest('.fback')) { openFolder = null; renderVideos(); return; }
  if (e.target.closest('#newFolder')) {
    const f = { id: uid(), name: 'New folder' };
    mediaFolders.push(f); await put('kv', mediaFolders, 'mediaFolders'); openFolder = f.id; renderVideos();
    const inp = $('.fname'); inp && (inp.focus(), inp.select()); return;
  }
  if (e.target.closest('#moveAll')) {
    const to = $('#moveAllTo').value;
    for (const v of videos.filter(v => !v.folderId || !mediaFolders.some(x => x.id === v.folderId))) { v.folderId = to; await put('videos', v); }
    renderVideos(); return;
  }
  const folderEl = e.target.closest('.folder');
  if (e.target.closest('.fadd')) { addIntoFolder = folderEl.dataset.fid || null; $('#fileVideos').click(); return; }
  if (e.target.closest('.fdel')) {
    const b = e.target.closest('.fdel'), fid = folderEl.dataset.fid;
    if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Tap again (videos are kept)'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Delete folder'; } }, 3000); return; }
    for (const v of videos.filter(v => v.folderId === fid)) { v.folderId = null; await put('videos', v); }
    mediaFolders = mediaFolders.filter(f => f.id !== fid); await put('kv', mediaFolders, 'mediaFolders');
    if (activeFolder === fid) { activeFolder = 'all'; await put('kv', 'all', 'activeFolder'); }
    openFolder = null; renderVideos(); return;
  }
  const row = e.target.closest('.vrow'); if (!row) return;
  const v = videos.find(x => x.id === row.dataset.id);
  if (e.target.closest('.vplay')) { stopRecording(); resetRun(); goFullscreen(); playVideo(v.id); }
  else if (e.target.closest('.vrestart')) { v.position = 0; await put('videos', v); renderVideos(); }
  else if (e.target.closest('.vownpic')) { v.picThumb = null; v.picName = null; v.thumb = bestThumb(v); await put('videos', v); renderVideos(); }
  else if (e.target.closest('.vdel')) {
    const b = e.target.closest('.vdel');
    if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Tap again to delete'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Delete'; } }, 3000); return; }
    await del('videos', v.id); await del('videoBlobs', v.id);
    videos = videos.filter(x => x.id !== v.id); renderVideos();
  }
});
$('#videoList').addEventListener('change', async e => {
  if (e.target.classList.contains('fname')) {
    const f = mediaFolders.find(x => x.id === e.target.closest('.folder').dataset.fid);
    f.name = e.target.value.trim() || f.name; await put('kv', mediaFolders, 'mediaFolders'); renderVideos(); return;
  }
  const row = e.target.closest('.vrow'); if (!row) return;
  const v = videos.find(x => x.id === row.dataset.id);
  if (e.target.classList.contains('vvis')) v.visible = e.target.checked;
  if (e.target.classList.contains('vname')) v.name = e.target.value.trim() || v.name;
  if (e.target.classList.contains('vfolder')) { v.folderId = e.target.value || null; await put('videos', v); renderVideos(); return; }
  await put('videos', v);
});
