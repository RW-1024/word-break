/* Which words are asked, and what's said: lines with several versions, and the recorded pieces. */
'use strict';

const groupById = id => wordGroups.find(g => g.id === id);
let quizGroupOverride = null;   // set by "Try a question now" to test the group being edited
const quizGroup = () => quizGroupOverride || activeGroup;
const quizWords = () => words.filter(w => w.enabled && w.groupId === quizGroup());
// a voice line for the active group: the group's own line, or the one in Settings
const lineFor = kind => {
  const g = groupById(quizGroup()), key = { template: 'question', praise: 'praise', nope: 'nope' }[kind];
  return (g && key && g[key]) || S[kind];
};
// a line can hold several versions, one per line; pick one, not the same as last time
const variants = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
const lastPicked = {};
function pickLine(kind, text, tW, lW) {
  let vs = variants(text ?? lineFor(kind)); if (!vs.length) return '';
  // prefer versions that can play fully in the recorded voice
  const rec = vs.filter(v => canRecord(v, tW, lW)); if (rec.length) vs = rec;
  const fresh = vs.filter(v => v !== lastPicked[kind]), list = fresh.length ? fresh : vs;
  return (lastPicked[kind] = list[Math.floor(Math.random() * list.length)]);
}
/* recorded pieces: a line like "That's the {lastClickedTileName}. Try again." is recorded as "That's the" and
   "Try again." plus each word on its own (w.wordAudio), and joined when it plays */
let phraseClips = {};   // matchKey(phrase) -> Blob
const matchKey = t => String(t).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const VAR_RE = /(\{(?:targetTileName|word|lastClickedTileName)\})/;
function linePieces(tpl) {
  return String(tpl).split(VAR_RE).map(part => {
    if (/^\{(targetTileName|word)\}$/.test(part)) return { v: 't' };
    if (part === '{lastClickedTileName}') return { v: 'l' };
    const text = part.trim().replace(/^[,.!?;:]+\s*/, '');
    return /[a-z0-9]/i.test(text) ? { text, key: matchKey(text) } : null;
  }).filter(Boolean);
}
const wordObj = x => x && typeof x === 'object' ? x : null;
function canRecord(tpl, tW, lW) {
  const ps = linePieces(tpl); if (!ps.length) return false;
  return ps.every(p => p.v === 't' ? !!(wordObj(tW) && tW.wordAudio) : p.v === 'l' ? !!(wordObj(lW) && lW.wordAudio) : !!phraseClips[p.key]);
}
// every phrase piece in the lines in use (Settings and each group), in order, no repeats
function phrasesInUse() {
  const seen = new Map();
  const add = (t, where) => { for (const p of linePieces(t)) if (p.key && !seen.has(p.key)) seen.set(p.key, { text: p.text, key: p.key, where }); };
  for (const [k, where] of [['intro', 'Picture first'], ['redoLine', 'After the red screen'], ['qSimple', 'Question (simple)'], ['template', 'Question'], ['praise', 'Right answer'], ['nope', 'Wrong tap'], ['sayQ', 'Say the word: first'], ['sayHint', 'Say the word: again'], ['sayEnd', 'Say the word: moving on']]) for (const v of variants(S[k])) add(v, where);
  for (const g of wordGroups) for (const [k, where] of [['question', 'Question'], ['praise', 'Right answer'], ['nope', 'Wrong tap']]) for (const v of variants(g[k])) add(v, `${where} (${g.name})`);
  for (const { engine, name } of GAMES) for (const t of Object.values((window[engine] || {}).LINES || {})) add(t, name);
  for (const f of GAME_FOLDERS) add(f.name + '!', 'Game folders');
  for (const t of Object.values(SCORE_LINES)) add(t, 'After a game');
  if (window.SceneVisitors) for (const t of Object.values(SceneVisitors.LINES)) add(t, 'Draw a scene');
  if (window.LittleWorld) for (const t of Object.values(LittleWorld.LINES)) add(t, 'Little World');
  return [...seen.values()];
}
