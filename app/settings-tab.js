/* The Settings tab, and the fields used on every tab. */
'use strict';

const FIELDS = [
  ['#', 'Sounds'],
  ['sounds', 'Chime and sound effects', 'check', 'The chime on a right answer and the Number bugs squeaks and pops'],
  ['#', 'Tablet voice', 'Used for any line that has no recording, unless the word group has its own lines. Each game\'s own lines are on the Learning games tab. Put one version per line: a different one is picked each time.'],
  ['praise', 'After a right answer', 'lines', 'Used by Pick the picture and the Say the word games'],
  ['stressWord', 'Say the word to find slower and higher', 'check', 'The tablet voice says it as its own word so it stands out'],
  ['voice', 'Voice', 'voice', ''],
  ['#', 'Grown-ups', 'To get back here from the child screens: hold two opposite corners of the screen at the same time for 2 seconds (top-left and bottom-right, or top-right and bottom-left), then enter the PIN. On a computer, hold the mouse button down in any corner for 3 seconds.'],
  ['pin', 'Grown-up PIN (4 digits)', 'text', ''],
];
const buildUpStepHTML = async () => { const st = (await get('kv', 'trainStep')) || 1; return `<p class="secnote" style="margin-top:12px">Building up: he's on step ${st} of 4. <button class="btn light" type="button" onclick="(async () => { await put('kv', 1, 'trainStep'); await put('kv', 0, 'trainWins'); await put('kv', 0, 'trainMisses'); this.parentNode.firstChild.textContent = 'Building up: he\'s on step 1 of 4. '; })()">Back to step 1</button></p>`; };
const PICK_FIELDS = () => [
  ['#', 'How many pictures'],
  ['pickCount', 'Pictures to choose from', 'select', '"Builds up as he learns" starts with one and adds more as he gets them right', [['learn', 'Builds up as he learns'], ['1', '1'], ['2', '2'], ['3', '3 in a row'], ['4', '4 (2×2)'], ['6', '6 (3×2)'], ['9', '9 (3×3)']]],
  ['pickMissExtra', 'If it isn\'t right first time', 'select', '', [['none', 'Nothing extra'], ['again', 'It doesn\'t count: another one'], ['add', 'It counts, and one more is added']]],
  ['pickMissMost', 'Extra ones at most, each time', 'select', 'So a hard run can\'t go on and on', [['1', '1'], ['2', '2'], ['3', '3'], ['5', '5']]],
  ['#', 'Builds up as he learns', 'Only used with that setting above. 1: one picture. 2: two, the other from another group. 3: three, both others from another group. 4: three from the same group.'],
  ['trainGroup', 'Pictures to find', 'select', 'Their group\'s question is used', [['', 'The main word group'], ...wordGroups.map(g => [g.id, g.name])]],
  ['trainOther', 'The other pictures come from', 'select', 'A group that looks nothing like it, so the right one is easy to see', [['', 'Picked automatically (foods, or vehicles)'], ...wordGroups.map(g => [g.id, g.name])]],
  ['trainUp', 'Right first time, in a row, to go up a step', 'number', ''],
  ['trainDown', 'Questions in a row with a miss, to go down a step', 'number', ''],
  ['#', 'Asking again'],
  ['idleReprompt', 'Repeat the question if no tap after (seconds)', 'number', ''],
  ['maxReprompts', 'Times to repeat it with no tap', 'number', 'Then it waits quietly. Tapping 🔊 still plays it. Any tap starts the count again'],
  ['#', 'Showing the word first', 'While they are learning words: before the choices, the picture is shown on its own and the word is said. Then it fades and the choices appear. Turn it off once they know the words.'],
  ['introShow', 'Show the picture first', 'check', 'Big picture and the word, then the choices'],
  ['introHold', 'Seconds the picture stays after the word', 'number', 'e.g. 0.5'],
  ['intro', 'What is said with the picture', 'lines', 'One version per line. A short gap after each sentence. e.g. {targetTileName}. This is the {targetTileName}.'],
  ['sayWordFirst', 'With the picture-first off: say the word on its own before the first question', 'check', 'e.g. "Sheep. Which one is the sheep?" Repeats just ask the question'],
  ['#', 'Pictures and answers'],
  ['showTileLabels', 'Show the word under each picture', 'check', ''],
  ['showQuestionText', 'Show the question in writing', 'check', 'Above the 🔊 button, with the word to find coloured and underlined'],
  ['wrongStyle', 'After a wrong tap', 'select', 'The red screen: nothing is crossed out. After a moment of red, the picture is shown on its own and the word said, then the same pictures come back and the question is asked again. The right picture always works the moment it shows. The training game has its own setting', [['red', 'The screen goes red, then the question starts again'], ['grey', 'The wrong one is crossed out and the rest greyed out']]],
  ['lockout', 'Wait after a wrong tap (seconds)', 'number', 'Crossed out: the wrong picture flashes red, fades, and the rest are locked for this long'],
  ['standDown', 'How long the screen stays red (seconds)', 'number', 'e.g. 0.5'],
  ['redoAgain', 'Then start the question again with the picture on its own', 'check', 'Then the same pictures come back in the same places and the question is asked. Off: straight back to the pictures'],
  ['redoLine', 'What is said with the picture then', 'lines', 'One version per line. A short gap after each sentence. e.g. {targetTileName}. This is the {targetTileName}.'],
  ['wrongGrace', 'Ignore wrong taps for at least this long after the pictures show (seconds)', 'number', 'The minimum grace period. Also after they come back from a wrong tap. The right picture still works straight away. Wrong taps in this time do nothing and are not counted. 0 = off'],
  ['graceAsk', 'Keep ignoring them until the question has been said', 'check', 'So the grace period lasts as long as the question, or the minimum above if that is longer'],
  ['wrongWords', 'What is said after a wrong tap', 'radio', '', [['no', 'Just "No"', 'Said once, then straight on'], ['phrase', 'Say why it was wrong', 'One of the "After a wrong tap" lines below, or the word group\'s own']]],
  ['hintAfter', 'Show a hint after this many wrong taps', 'number', 'The right picture pulses. 0 = never'],
  ['wrongSound', 'Soft low tone on a wrong tap', 'check', ''],
  ['#', 'Voice lines', 'One version per line: a different one is picked each time.'],
  ['questionStyle', 'How the question is asked', 'radio', '', [['simple', 'Simple (speech therapy)', 'The word, then the same question every time'], ['varied', 'Different ways of asking', 'One of the Question lines below, or the word group\'s own']]],
  ['qSimple', 'The simple question', 'lines', 'e.g. {targetTileName}. Which one is the {targetTileName}?'],
  ['template', 'Question (different ways of asking)', 'lines', ''],
  ['nope', 'After a wrong tap', 'lines', ''],
];

// settings shown on the Media library page
const MEDIA_FIELDS = [
  ['resume', 'Carry on from where a file stopped', 'check', 'Partly watched files also get a ↺ button to start over'],
  ['autoNext', 'Play the next file automatically', 'check', 'Off: it goes back to the picker after each file'],
  ['mainMinutes', 'Minutes they can watch before wind-down starts', 'number', '0 = no time limit. Counts only while something plays. Wind-down starts when the current file finishes'],
  ['episodeLimit', 'Files in a row before wind-down', 'number', '0 = no limit. With no wind-down set, an "All done" screen stays until a grown-up opens the corner and taps Done'],
  ['mainFade', 'Lower the volume before wind-down too', 'check', 'Each wind-down phase has its own tick box'],
  ['fadeEvery', 'Lower it 10% every (minutes)', 'number', 'Never below 10%, so it ends very quiet, not silent'],
];
function fieldHTML([k, label, type, help, opts]) {
  let input;
  if (type === 'check') input = `<input type="checkbox" data-k="${k}" ${S[k] ? 'checked' : ''} style="width:28px;height:28px">`;
  else if (type === 'select') input = `<select data-k="${k}">${opts.map(([v, t]) => `<option value="${v}" ${String(S[k]) === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  else if (type === 'folder') input = `<select class="fsel" data-k="${k}"><option value="">None</option>${mediaFolders.map(f => `<option value="${f.id}" ${S[k] === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select>`;
  else if (type === 'voice') {
    const vs = voices().filter(v => /^en/i.test(v.lang));
    input = `<select data-k="${k}"><option value="">Automatic</option>${vs.map(v => `<option ${S.voice === v.name ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>`;
  }
  else if (type === 'lines') input = `<textarea data-k="${k}" rows="4">${esc(S[k])}</textarea>`;
  else if (type === 'radio') {
    const nm = 'r_' + k + '_' + Math.random().toString(36).slice(2, 7);
    return `<div class="wide radiof"><span>${label}${help ? `<small>${esc(help)}</small>` : ''}</span>${opts.map(([v, t, sub]) => `<label class="ropt"><input type="radio" name="${nm}" data-k="${k}" value="${v}" ${String(S[k]) === v ? 'checked' : ''}><span>${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}</span></label>`).join('')}${k === 'wrongWords' || k === 'questionStyle' ? `<small class="rlines">${variants(k === 'wrongWords' ? S.nope : S.template).map(v => esc(fill(v, 'horse', 'dog'))).join('<br>')}</small>` : ''}</div>`;
  }
  else input = `<input type="${type === 'number' ? 'number' : 'text'}" data-k="${k}" value="${esc(S[k])}" ${type === 'number' ? `min="0" step="${k === 'introHold' ? '0.1' : '1'}" inputmode="decimal"` : ''}>`;
  if (['template', 'qSimple', 'praise', 'nope', 'intro', 'redoLine', 'sayQ', 'sayHint', 'sayEnd'].includes(k))
    input = `<div style="display:flex;gap:8px;align-items:flex-start">${input.replace(/^<(input|textarea) /, '<$1 style="flex:1" ')}<button type="button" class="btn light" data-prev="${k}" aria-label="Preview with the selected voice">▶</button></div>`;
  const wide = (type === 'text' && k !== 'pin') || type === 'lines' || type === 'voice';
  return `<label${wide ? ' class="wide"' : ''}><span>${label}${help ? `<small>${esc(help)}</small>` : ''}</span>${input}</label>`;
}
const secHTML = (title, note, list) => `<section class="setsec"><h3 class="sec">${esc(title)}</h3>${note ? `<p class="secnote">${esc(note)}</p>` : ''}<div class="setgrid">${list.map(fieldHTML).join('')}</div></section>`;
// a list of fields with ['#', title, note] rows starting each section
function fieldsHTML(list) {
  const secs = [];
  for (const f of list) { if (f[0] === '#') secs.push({ title: f[1], note: f[2], fields: [] }); else secs.at(-1).fields.push(f); }
  return secs.map(x => secHTML(x.title, x.note, x.fields)).join('');
}
const MF = k => MEDIA_FIELDS.find(f => f[0] === k);
const BREAK_MODES = [['interval', 'Games every so often while it plays'], ['unlock', 'Games first, then pick one and it plays to the end'], ['none', 'No games (a reward folder)']];
const REPEAT_FIELDS = [
  ['repeatGap', 'Other picks before a file can play again', 'number', 'e.g. 6. 0 = off'],
  ['repeatSlack', 'Always leave this many open', 'number', 'At least 1. With only a few files, fewer are greyed so they can still choose: 5 files and 3 here greys out 2'],
];
const BREAK_FIELDS = [
  ['breakMode', 'How games fit with the media', 'select', 'Games first suits songs: the library is locked until the games are done, then the song plays all the way through', BREAK_MODES],
  ['interval', 'Seconds of watching between games', 'number', 'For "every so often". e.g. 20, 30, 60'],
  ['perBreak', 'Games each time', 'number', 'For "every so often". 1 to 5. A line-up round is one game'],
  ['unlockGames', 'Games to unlock the library', 'number', 'For "games first". e.g. 5'],
];
function renderMediaSettings() {
  const phase = i => secHTML(`Wind-down phase ${i}`, '', [
    [`wd${i}Folder`, 'Folder', 'folder', ''], [`wd${i}Minutes`, 'Minutes', 'number', '0 = stays on this phase'],
    [`wd${i}Fade`, 'Lower the volume', 'check', ''], [`wd${i}Breaks`, 'Word breaks', 'check', '']]);
  $('#mediaForm').innerHTML = `<section class="setsec"><h3 class="sec">Games and media: the default</h3><p class="secnote">How the games fit in with the media. Each folder can do it differently (songs: games first, then the whole song; a reward folder: no games): tap the ⚙ on the folder.</p><div class="setgrid">${BREAK_FIELDS.map(fieldHTML).join('')}</div></section>
    <section class="setsec"><h3 class="sec">No repeats</h3><p class="secnote">Stops the same song or show being picked over and over. The files picked most recently are greyed out, with "Unlocks in 3 more picks" on them, until enough other files have been picked. Each folder can have its own numbers: tap the ⚙ on the folder.</p><div class="setgrid">${REPEAT_FIELDS.map(fieldHTML).join('')}</div></section>
    <div class="cols3">
      ${secHTML('Playing media files', '', ['resume', 'autoNext'].map(MF))}
      ${secHTML('When to stop or start wind-down', '', ['mainMinutes', 'episodeLimit'].map(MF))}
      ${secHTML('Automatic volume lowering', '', ['mainFade', 'fadeEvery'].map(MF))}
    </div>
    <section class="setsec"><h3 class="sec">Wind-down</h3><p class="secnote">Steps through calmer and calmer media so they put the tablet down themselves, for example less intense shows, then animated songs, then songs with no animation, then lo-fi music. Use as many phases as you like; phases with no folder are skipped. When the last phase with a time limit ends, an "All done" screen shows.</p></section>
    <div class="cols3">${phase(1)}${phase(2)}${phase(3)}</div>`;
}
function renderSettings() {
  const f = $('#settingsForm');
  f.innerHTML = fieldsHTML(FIELDS).replace(/(<h3 class="sec">Grown-ups<\/h3><p class="secnote">[^<]*<\/p>)/, `$1${CORNERS_PIC}`) + `<div class="full">
    <div class="row"><a class="btn light" href="listen.html" style="text-decoration:none">🎙 Listening test (experiment)</a><span class="small">Tries out ways for the tablet to check what they say.</span></div>
    <div class="row"><span class="small">App version: ${APP_VERSION}</span><button class="btn light" id="checkUpdate">↻ Check for an update</button><span class="small" id="updateMsg"></span></div><div class="row"><button class="btn light" id="testVoice">🔈 Test the tablet voice</button><button class="btn light" id="resetSettings">Reset to defaults</button></div>
    <h3 class="sec">Back up and restore</h3>
    <p class="secnote">Saves a file with these settings and every word group (words, picture lists, voice lines). "With photos and recordings" also includes your own photos and recordings, so the file is bigger. Videos are never included. Importing a file adds its groups and words and updates the ones with the same name; nothing is deleted.</p>
    <div class="row"><button class="btn light" id="exportLite">⬇ Export settings and words</button><button class="btn light" id="exportFull">⬇ Export with photos and recordings</button><button class="btn" id="importBundle">⬆ Import a file</button></div>
    <div class="small" id="bundleMsg"></div></div>`;
  if ($('#testVoice')) $('#testVoice').onclick = () => sayLine(pickLine('template', S.template), 'horse');
  $('#checkUpdate').onclick = checkForUpdate;
  $('#exportLite').onclick = () => exportBundle(false);
  $('#exportFull').onclick = () => exportBundle(true);
  $('#importBundle').onclick = () => $('#fileBundle').click();
  $('#resetSettings').onclick = async () => { const pin = S.pin; S = { ...DEFAULTS, pin }; await saveSettings(); renderSettings(); };
}
$('#settingsForm').addEventListener('click', e => {
  const b = e.target.closest('[data-prev]'); if (!b) return;
  e.preventDefault();
  const [a, c] = sampleNames(activeGroup);
  sayLine(pickLine('preview', $(`#settingsForm [data-k="${b.dataset.prev}"]`).value) || '', a, c);
});
async function onSettingChange(e) {
  const k = e.target.dataset.k; if (!k) return;
  let v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (e.target.tagName === 'TEXTAREA') { v = variants(v).join('\n'); if (!v) v = DEFAULTS[k]; }
  if (typeof DEFAULTS[k] === 'number') { v = Math.max(0, Number(v) || 0); if (k === 'interval') v = Math.max(5, v); if (k === 'perBreak') v = Math.min(5, Math.max(1, v)); if (k === 'fadeEvery' || k === 'repeatSlack') v = Math.max(1, v); if (k === 'introHold') v = Math.min(5, v); if (['sayStart', 'sayStep', 'sayFloor', 'wordsStart', 'wordsStep', 'wordsFloor'].includes(k)) v = Math.min(100, v); }
  if (k === 'sayWorkers') { v = Math.max(1, Math.min(3, v | 0 || 1)); e.target.value = v; if (LE) LE.setWorkers(v); }
  if (k === 'pin') { v = String(v).replace(/\D/g, ''); if (v.length < 4) { alert('PIN needs 4 digits'); e.target.value = S.pin; return; } }
  S[k] = v; await saveSettings();
  // the same setting can show in two places (the Say the word games share some): keep them in step
  document.querySelectorAll(`[data-k="${k}"]`).forEach(el => { if (el === e.target) return; if (el.type === 'radio') el.checked = el.value === String(v); else if (el.type === 'checkbox') el.checked = !!v; else el.value = v; });
}
$('#settingsForm').addEventListener('change', onSettingChange);
$('#mediaForm').addEventListener('change', onSettingChange);
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { if (current === 'parent' && !$('[data-pane=set]').classList.contains('hidden')) renderSettings(); };
// fetch the newest page straight from GitHub; if it's a different version, load it
async function checkForUpdate() {
  const msg = $('#updateMsg'); msg.textContent = 'Checking…';
  try {
    const t = await (await fetch('index.html?fresh=' + Date.now(), { cache: 'no-store' })).text();
    const v = (t.match(/const APP_VERSION = '([^']+)'/) || [])[1];
    if (!v) { msg.textContent = "Couldn't check (no internet?)."; return; }
    if (v === APP_VERSION) { msg.textContent = 'This is the newest version.'; return; }
    msg.textContent = `Updating to ${v}…`;
    const reg = await navigator.serviceWorker?.getRegistration(); if (reg) await reg.update().catch(() => {});
    // come back to Settings after the reload, not the children's screen
    try { sessionStorage.setItem('wbBackToSettings', String(Date.now())); } catch (e) {}
    location.reload();
  } catch (err) { msg.textContent = "Couldn't check (no internet?)."; }
}
// a picture of the two ways to hold the corners, for wherever it's explained
const CORNERS_PIC = (() => {
  const tab = (x, a, b) => `<g transform="translate(${x} 0)"><rect x="6" y="6" width="148" height="100" rx="12" fill="#20324f" stroke="#a9b4c4" stroke-width="3"/>
    <rect x="16" y="16" width="128" height="80" rx="4" fill="#16243a"/>
    ${[a, b].map(([cx, cy]) => `<ellipse cx="${cx}" cy="${cy}" rx="15" ry="19" fill="#f2c9a8" stroke="#c99674" stroke-width="2"/><ellipse cx="${cx}" cy="${cy - 8}" rx="8" ry="6" fill="#f8e3d4"/>`).join('')}</g>`;
  return `<svg class="cornerpic" viewBox="0 0 360 140" role="img" aria-label="Hold two opposite corners at the same time: top-left and bottom-right, or top-right and bottom-left">
    ${tab(0, [24, 24], [136, 88])}${tab(200, [136, 24], [24, 88])}
    <text x="180" y="62" fill="#a9b4c4" font-size="16" font-family="system-ui,sans-serif" text-anchor="middle">or</text>
    <text x="180" y="134" fill="#a9b4c4" font-size="14" font-family="system-ui,sans-serif" text-anchor="middle">Hold both corners for 2 seconds</text></svg>`;
})();
