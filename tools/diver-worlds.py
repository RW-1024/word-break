#!/usr/bin/env python3
"""Checks the reefs of Lantern Lagoon (lagoon-diver.js), and plays whole games. Nothing is sent anywhere.

    python3 tools/diver-worlds.py             300 reefs for each level checked, 6 games each played, a few minutes
    python3 tools/diver-worlds.py 1000 20     1000 reefs checked, 20 games played
    python3 tools/diver-worlds.py 300 0       only checked

Each reef: every layer, every find, clam, weed and bubble vent can be reached, with the air there is; there's enough for the dinner basket; and
from everywhere he can be there's a way up that isn't through rock. Each game is played twice, through the same touches as a real finger: once by a
player who goes for the basket, who has to fill it, and once by a made-up child who taps and drags anywhere, who has to get the same happy ending
when the time's up, and never be stuck in rock. Ends with an error if anything was wrong."""
import os, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from app_driver import App

reefs = int(sys.argv[1]) if len(sys.argv) > 1 else 300
games = int(sys.argv[2]) if len(sys.argv) > 2 else 6
CHECK = """([level, from, to]) => { const R = LagoonDiver._rules, out = { bad: [], again: 0, far: 0, way: 0 };
  for (let seed = from; seed < to; seed++) { const W = R.makeWorld(level, seed), c = R.check(W); if (W.tries > 1) out.again++; out.far = Math.max(out.far, c.far); out.way = Math.max(out.way, c.way); if (c.wrong.length) out.bad.push(`seed ${seed}: ${c.wrong.slice(0, 3).join('; ')}`); } return out; }"""
PLAY = """([level, seed, kind]) => {
  const root = document.createElement('div'); root.style.cssText = 'position:fixed;inset:0'; document.body.append(root); let done = null;
  LagoonDiver.start({ root, level, seed, sounds: false, quality: .5, shelf: [], playMs: kind === 'child' ? 360000 : 9e8, say: () => Promise.resolve(), onDone: r => { done = r; } });
  const s = LagoonDiver._st(), m = s.me, T = LagoonDiver._touch, bad = new Set(), on = () => LagoonDiver._st() === s; cancelAnimationFrame(s.raf); s.jobs.length = 0; s.silent = true;
  let n = seed * 31 + level, time = 0, deep = 0, rides = 0, was = ''; const random = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648;
  const go = ms => { for (let t = 0; t < ms && on(); t += 64) { LagoonDiver._stepOnly(64); time += 64; if (!Number.isFinite(m.x + m.y + s.cam.x + s.cam.y + s.air)) bad.add('a place that is not a number'); deep = m.mode === 'swim' && m.y > 40 && LagoonDiver._rules.clearance(s.W, m.x, m.y) < 8 ? deep + 64 : 0; if (deep > 1500) bad.add(`stuck in rock at ${m.x | 0}, ${m.y | 0}`); if (m.mode === 'ride' && was !== 'ride') rides++; was = m.mode; } };
  while (on() && !done && time < 1500000) {
    if (s.state !== 'play') { go(256); continue; }
    if (kind === 'child') { const x = random() * s.w, y = random() * s.hgt; T('down', x, y, 1); if (random() < .2) T('down', s.w - 30, s.hgt - 10, 2); go(random() * 900); if (random() < .4) T('move', random() * s.w, random() * s.hgt, 1); go(random() * 900); T('up', x, y, 1); if (random() < .5) T('up', 0, 0, 2); continue; }
    const step = LagoonDiver._next(); if (!step) break; if (step.lost) bad.add('no way to go'); if (step.wait) { go(64); continue; }
    if (step.tap) { T('down', ...step.tap, 1); go(64); T('up', ...step.tap, 1); go(192); } else { T('down', ...step.hold, 1); go(448); T('up', ...step.hold, 1); }
  }
  if (!done) bad.add(`never finished: ${JSON.stringify(s.boxed)} of ${JSON.stringify(s.W.want)}`); else if (kind === 'player' && !done.full) bad.add('finished without a full basket');
  const secs = Math.round(s.t); if (LagoonDiver._st()) LagoonDiver.stop(); root.remove(); return { bad: [...bad], secs, rides, bites: s.hurts, found: done ? done.found : 0 }; }"""

wrong = 0
with App() as app:
    for level in (1, 2, 3):
        begun = time.time(); bad, again, far, way = [], 0, 0, 0
        for start in range(0, reefs, 25):
            got = app.run(CHECK, [level, start, min(reefs, start + 25)]); bad += got['bad']; again += got['again']; far = max(far, got['far']); way = max(way, got['way'])
        wrong += len(bad); print(f"level {level}: {reefs} reefs, {len(bad)} wrong; {again} put together again; the furthest thing takes {far:.0%} of the air there and back; the longest way up is {way} ({time.time() - begun:.0f} s)", flush=True)
        for text in bad[:5]: print('   ', text)
        for kind in ('player', 'child') if games else ():
            played = [app.run(PLAY, [level, seed, kind]) for seed in range(1, games + 1)]; bad = [f'seed {n + 1}: {text}' for n, game in enumerate(played) for text in game['bad']]; wrong += len(bad)
            print(f"   {kind}: {games} games, {len(bad)} wrong; {min(g['secs'] for g in played)} to {max(g['secs'] for g in played)} s, {sum(g['rides'] for g in played)} rides up, {sum(g['bites'] for g in played)} bites, {min(g['found'] for g in played)} to {max(g['found'] for g in played)} things", flush=True)
            for text in bad[:5]: print('   ', text)
    if app.errors: wrong += 1; print('page errors:', app.errors[:3])
sys.exit(1 if wrong else 0)
