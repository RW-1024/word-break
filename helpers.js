/* Small things used all over: by the app's own files (app/) and by the games' engines. Loaded first. */
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// say something, waiting for it to finish, but between lo and hi ms whatever the voice does
const spoken = (p, lo, hi) => Promise.all([Promise.race([Promise.resolve(p), sleep(hi)]), sleep(lo)]);
// a tap that still works while a thumb rests on the screen: each finger is tracked on its own, and a finger
// that stays down a long time (a resting thumb) never counts as a tap
const TAP_MS = 700, TAP_MOVE = 30;
function onTap(el, handler) {
  const downs = new Map();
  el.addEventListener('pointerdown', e => downs.set(e.pointerId, { x: e.clientX, y: e.clientY, t: Date.now(), target: e.target }));
  el.addEventListener('pointerup', e => {
    const d = downs.get(e.pointerId); downs.delete(e.pointerId);
    if (!d || Date.now() - d.t > TAP_MS || Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_MOVE) return;
    handler(d.target, e);
  });
  el.addEventListener('pointercancel', e => downs.delete(e.pointerId));
}
