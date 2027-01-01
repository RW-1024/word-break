#!/usr/bin/env python3
"""Checks the mines Glimmer Mine makes up (digger.js). Nothing is sent anywhere.

    python3 tools/digger-mines.py            3000 mines at each level, and 150 played at each, a few minutes
    python3 tools/digger-mines.py 500 20     500 mines and 20 played at each level

Each mine: every place can be got to, and every gem the shelf needs, whatever the boulders do before he moves.
Each one played: a made-up child holds and taps at random for two minutes of the game's time, flashing the lantern and riding the
cart, with boulders falling and goblins stealing gems and getting away with them. After every moment: no place is shut in, and none of the gems still needed is gone
for good. Then it goes for the gems, and the shelf has to be full in the end. Ends with an error if anything was wrong."""
import os, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from app_driver import App

mines, played = (int(sys.argv[1]) if len(sys.argv) > 1 else 3000), (int(sys.argv[2]) if len(sys.argv) > 2 else 150)
CHECK = """([level, from, to]) => { const bad = []; for (let seed = from; seed < to; seed++) { let wrong; try { wrong = GemDigger._check(GemDigger._make(level, seed)); } catch (error) { wrong = [error.message]; } if (wrong.length) bad.push(seed + ': ' + wrong.join()); } return bad; }"""
PLAY = """([level, seed, unlucky]) => {
  const root = document.createElement('div'); root.style.cssText = 'position:fixed;inset:0'; document.body.append(root); let ended = 0;
  GemDigger.start({ root, level, seed, sounds: false, say: () => Promise.resolve(), onDone: () => ended++ }); const s = GemDigger._st(); cancelAnimationFrame(s.raf); s.silent = true; s.talking = false; if (unlucky) s.L = { ...s.L, sense: 40, chase: 60, roam: true, speed: 4, steal: { most: 40, gap: 2, speed: 4.5, rest: 0.1 } };   // thieves all the time, who nearly always get away
  let n = seed * 31 + level; const random = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648, bad = new Set(), at = (x, y) => ({ x, y, x0: x, y0: y, at: -1e9, movedAt: -1e9, size: 1 });
  const right = () => {
    const resting = s.rocks.filter(r => r.state !== 'fall').length; if (GemDigger._reach(s, s.p.cx, s.p.cy).count !== s.cols * (s.rows + 1) - resting) bad.add('a place is shut in');
    if (s.mode === 'play') for (const w of s.want) { const about = s.have[w.k] + s.item.filter(it => it && it.t === 'gem' && it.k === w.k).length + s.loose.filter(q => q.k === w.k).length + s.goblins.filter(g => g.carry === w.k).length; if (about < w.need) bad.add('a gem is gone for good: ' + w.k); }
    if (s.goblins.some(g => g.carry && ['sleep', 'home', 'gone'].includes(g.state))) bad.add('a goblin is sitting on a gem');
    if (s.loose.some(q => s.rocks.some(r => r.state === 'rest' && r.x === q.x && r.y === q.y))) bad.add('a boulder on a dropped gem');
    if (s.rocks.some(r => r.state !== 'fall' && Math.hypot(r.x - s.p.x, r.y - s.p.y) < 0.5)) bad.add('he is inside a boulder');
  };
  const spot = (x, y) => [s.sw + (x + .5 - s.cam.x) * s.cs, (y + .5 - s.cam.y) * s.cs], look = () => { s.cam.x = s.p.x - 5; s.cam.y = s.p.y - 3; }; let time = 0;
  const go = ms => { for (let t = 0; t < ms && GemDigger._st() === s; t += 33) { look(); GemDigger._step(33); time += 33; } right(); };
  for (let i = 0; i < 150 && s.mode === 'play'; i++) {
    s.fingers.clear(); s.steer = null; look(); const x = s.sw + random() * s.vw, y = random() * s.H;
    if (random() < .5) { s.fingers.set(1, at(x, y)); s.steer = 1; } else if (random() < .35 && s.goblins.some(g => g.carry)) s.aim = { thief: s.goblins.find(g => g.carry), goals: [] }; else s.aim = (q => ({ x: q.x, y: q.y, goals: [q] }))({ x: Math.floor(random() * s.cols), y: Math.floor(random() * (s.rows + 1)) - 1 });
    if (random() < .08) s.lamp.dispatchEvent(new PointerEvent('pointerup', { clientX: s.lamp.getBoundingClientRect().x + 9, clientY: s.lamp.getBoundingClientRect().y + 9 }));
    if (random() < .04) s.lift.dispatchEvent(new PointerEvent('pointerup', { clientX: s.lift.getBoundingClientRect().x + 9, clientY: s.lift.getBoundingClientRect().y + 9 }));
    go(200 + random() * 1500);
  }
  s.fingers.clear(); s.steer = null; const random_ms = time, found = s.want.reduce((n, w) => n + s.have[w.k], 0);
  for (let i = 0; i < 3000 && GemDigger._st() === s; i++) {
    const need = s.want.filter(w => s.have[w.k] < w.need).map(w => w.k), goals = s.loose.filter(q => need.includes(q.k)).map(q => ({ x: q.x, y: q.y })); s.item.forEach((it, j) => it && it.t === 'gem' && need.includes(it.k) && goals.push({ x: j % s.cols, y: Math.floor(j / s.cols) }));
    if (s.mode === 'play' && !s.aim && goals.length) s.aim = { x: -9 - i, y: -9, goals }; go(200);
  }
  if (!ended) bad.add('it never ended: ' + s.mode); const out = { bad: [...bad], bonks: s.bonks, pinched: s.pinched, falls: s.falls, stolen: s.stolen, got: s.got, away: s.away, found, ms: time, random_ms }; GemDigger.stop(); root.remove(); return out; }"""

wrong = 0
with App() as app:
    for level in (1, 2, 3):
        started, bad = time.time(), []
        for first in range(1, mines + 1, 250): bad += app.run(CHECK, [level, first, min(first + 250, mines + 1)])
        print(f'level {level}: {mines} mines made, {len(bad)} wrong, {(time.time() - started) * 1000 / mines:.1f} ms each', *bad[:5], sep='\n   ' if bad else ''); wrong += len(bad)
        seen = [app.run(PLAY, [level, seed]) for seed in range(1, played + 1)]; bad = [f'seed {i + 1}: {", ".join(one["bad"])}' for i, one in enumerate(seen) if one['bad']]; wrong += len(bad)
        add = lambda name: sum(one[name] for one in seen)
        print(f'level {level}: {played} played, {len(bad)} wrong. Boulders that fell {add("falls")}, on his head {add("bonks")}, gems stolen {add("stolen")} (won back {add("got")}, got away with {add("away")}), {add("found") / max(1, played):.1f} gems each from random touching, {add("ms") / 60000 / max(1, played):.1f} minutes each', *bad[:5], sep='\n   ' if bad else '', flush=True)
        unlucky = [app.run(PLAY, [level, seed, True]) for seed in range(1, played // 3 + 1)]; bad = [f'seed {i + 1}: {", ".join(one["bad"])}' for i, one in enumerate(unlucky) if one['bad']]; wrong += len(bad)
        print(f'level {level}: {len(unlucky)} played with thieves all the time, {len(bad)} wrong. Got away with {sum(one["away"] for one in unlucky)} gems, most in one game {max([one["away"] for one in unlucky] or [0])}, and the shelf was still filled', *bad[:5], sep='\n   ' if bad else '', flush=True)
    if app.errors: print('errors in the page:', *set(app.errors)); wrong += 1
sys.exit(1 if wrong else 0)
