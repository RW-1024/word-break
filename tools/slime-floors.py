#!/usr/bin/env python3
"""Checks Slip and Split (slime-drop.js): every floor can be finished, from everywhere a child can get to. Nothing is sent anywhere.

    python3 tools/slime-floors.py            1000 trips down at each level by the rules, and 12 by touch, a few minutes
    python3 tools/slime-floors.py 200 3      200 trips and 3

By the rules: each floor is finished straight away with the game's own help; then again after every one of 40 random moves (splitting, joining, trying places, taking
out), with everything on the floor where it was left. Also: nothing overlaps or is off the edge, and the dots are as many as the ways out want.
By touch: fingers anywhere, pressing, dragging, letting go, a second finger, pauses and the screen turned round, for about 4 minutes of game time; then the help's moves to the end.
Needs Python Playwright with Chromium. Ends with an error if anything was wrong."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from app_driver import App

trips = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
touched = int(sys.argv[2]) if len(sys.argv) > 2 else 12

RULES = """([level, from, to]) => {
  const R = SlimeDrop._rules, bad = new Set(), kinds = {}, steps = []; let floors = 0, states = 0, tight = 0, plain = 0;
  // another floor just like this one
  const copy = F => { const places = new Map(F.places.map(p => [p, { ...p }])); for (const p of places.values()) if (p.mate) p.mate = places.get(p.mate); const G = { ...F, places: [...places.values()], gate: F.gate && { ...F.gate, places: F.gate.places.map(p => places.get(p)) } }; G.slimes = F.slimes.map(q => { const o = { ...q }; if (q.at) { o.at = places.get(q.at); o.at.slime = o; } return o; }); return G; };
  const legal = (F, q, zone) => q.zone === zone || R.canPass(F, q.n);
  const solve = (F, name) => { let n = 0; for (; n < 120; n++) {
      const m = R.goodMove(F); if (!m) break;
      if (m.split) { if (m.split.baby || !R.splitSlime(F, m.split, m.n)) { bad.add(name + ': help split what cannot be'); return n; } }
      else if (m.join) { if (!legal(F, m.join, m.to.zone)) { bad.add(name + ': help joined through a gate'); return n; } m.join.zone = m.to.zone; R.joinSlimes(F, m.join, m.to); }
      else if (m.take) R.takeOut(m.take); else if (m.cross) { if (!legal(F, m.cross, 1)) { bad.add(name + ': help went through a gate'); return n; } m.cross.zone = 1; }
      else { if (!legal(F, m.put, m.place.zone)) { bad.add(name + ': help went through a gate'); return n; } m.put.zone = m.place.zone; const got = R.tryPlace(F, m.put, m.place); if (got === 'big' || got === 'small') { bad.add(name + ': help tried a wrong place'); return n; } } }
    if (!R.allReady(F)) bad.add(name + ': not finished'); if (F.slimes.reduce((a, q) => a + q.n, 0) !== F.total) bad.add(name + ': the dots are not as many as they should be'); return n; };
  for (let seed = from; seed < to; seed++) {
    const rnd = R.random(seed), any = list => list[Math.floor(rnd() * list.length)]; let total = level === 1 ? R.between(4, 5, rnd) : 10, sizes = [total];
    R.planGame(level, total, rnd).forEach((plan, at) => {
      const F = R.layOut(R.makeFloor(plan, level, total, sizes, rnd), [1120, 1168, 1248, 1400][seed % 4], at % 2 === 1), name = `level ${level}, seed ${seed}, floor ${at + 1}`; F.slimes = sizes.map(n => R.newSlime(n)); if (F.baby) { const b = R.newSlime(F.baby); b.baby = true; F.slimes.push(b); } floors++;
      for (const p of F.places) kinds[p.kind] = (kinds[p.kind] || 0) + 1; if (F.gate) kinds[F.gate.kind + ' gate'] = (kinds[F.gate.kind + ' gate'] || 0) + 1; if (F.baby) kinds.baby = (kinds.baby || 0) + 1;
      if (R.exitsOf(F).reduce((a, p) => a + p.need, 0) !== F.total) bad.add(name + ': the ways out do not add up'); if (F.plain) plain++; if (F.total > 13 || F.total < 2) bad.add(name + ': ' + F.total + ' dots'); if (level > 1 && (F.total < 8 || F.total > 12)) bad.add(name + ': ' + F.total + ' dots'); if (level === 2 && F.total !== 10) bad.add('level 2 is always ten');
      const parts = F.places.map(p => p.kind === 'scales' ? [(p.x + p.farX) / 2 + (p.pan - p.far) * 0, p.w, p] : [p.x, p.w, p]).concat(F.gate ? [[F.gate.x, F.gate.w, F.gate]] : []).sort((a, b) => a[0] - b[0]); parts.forEach(([x, w, p], i) => { if (x - w / 2 < 0 || x + w / 2 > F.w) bad.add(name + ': something is off the edge'); const o = parts[i + 1]; if (o && p.kind !== 'scales' && o[2].kind !== 'scales' && x + w / 2 > o[0] - o[1] / 2 + 1) bad.add(name + ': things overlap'); });
      for (const s of F.free) tight = Math.max(tight, R.wideOf(Math.max(...sizes), F.k) / (s.zone === 0 && s === F.free[0] ? s.b - s.a : 1e9));
      const had = sizes.join(); const G = copy(F); steps.push(solve(G, name)); if (G.slimes.map(q => q.n).sort().join() === had && at) bad.add(name + ': nothing to do');
      const M = copy(F);
      for (let i = 0; i < 40 && !R.allReady(M); i++) {
        const q = any(M.slimes), what = rnd(), near = zone => legal(M, q, zone);
        if (what < .3) { if (q.n > 1 && !q.baby) { R.takeOut(q); R.splitSlime(M, q, 1 + Math.floor(rnd() * (q.n - 1))); } } else if (what < .5) { const o = any(M.slimes.filter(s => s !== q && !s.at)); if (o && near(o.zone)) { R.takeOut(q); q.zone = o.zone; R.joinSlimes(M, q, o); } }
        else if (what < .85) { const p = any(M.places.filter(p => !p.off && !p.slime)); if (p && near(p.zone)) { R.takeOut(q); q.zone = p.zone; R.tryPlace(M, q, p); } } else if (what < .93) R.takeOut(q); else if (M.gate && near(1 - q.zone)) { R.takeOut(q); q.zone = 1 - q.zone; }
        states++; solve(copy(M), name + ' after ' + (i + 1) + ' random moves');
      }
      sizes = G.slimes.map(q => q.n); total = F.total;
    });
  }
  return { bad: [...bad].slice(0, 9), wrong: bad.size, floors, states, plain, kinds, most: Math.max(...steps), mean: steps.reduce((a, b) => a + b, 0) / steps.length, tight }; }"""

TOUCH = """async ([level, seed, w, h]) => {
  const bad = new Set(), P = SlimeDrop, root = document.createElement('div'); root.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px`; document.body.append(root); let ended = null; const said = [];
  P.start({ root, level, seed, sounds: false, say: t => { said.push(t); return Promise.resolve(); }, onDone: r => { ended = r; } }); const s = P._st(), rnd = P._rules.random(seed + 7), go = ms => P._stepOnly(ms), on = () => P._st() === s && s.mode !== 'end'; cancelAnimationFrame(s.raf);
  const look = () => { if (!on() || s.mode === 'drop' || s.F.slimes.some(q => q.look.acts.length || q.look.hidden)) return; const dots = s.F.slimes.reduce((a, q) => a + q.n, 0), want = s.F.total, flower = s.F.gate && s.F.gate.kind === 'flower' && !s.F.gate.open ? 2 : 0; if (dots !== want + flower) bad.add(`${dots} dots, not ${want + flower}`); for (const q of s.F.slimes) { const L = q.look; if (!(L.x > 0 && L.x < s.W && L.y > 0 && L.y < s.H)) bad.add(`a slime is at ${L.x}, ${L.y}`); } };
  for (let i = 0; i < 260 && on(); i++) {
    const q = s.F.slimes[Math.floor(rnd() * s.F.slimes.length)], aim = rnd() < .8, x = aim ? q.look.x * s.K : rnd() * w, y = aim ? (q.look.y - 25) * s.K : rnd() * h, what = rnd(); if (rnd() < .15) P._touch('down', rnd() * w, h - 8, 2);
    P._touch('down', x, y, 1); if (what < .25) { go(520); P._touch('up', x, y, 1); go(260); if (s.menu) { const c = s.menu.cards[Math.floor(rnd() * s.menu.cards.length)], a = (c.x + c.w / 2) * s.K, b = (c.y + c.h / 2) * s.K; if (a < 0 || a > w || b < 0 || b > h) bad.add('a choice is off the screen'); P._touch('down', a, b, 1); go(40); P._touch('up', a, b, 1); } }
    else { const p = s.F.places[Math.floor(rnd() * s.F.places.length)], o = s.F.slimes[Math.floor(rnd() * s.F.slimes.length)], X = what < .6 ? p.x * s.K : what < .8 ? o.look.x * s.K : rnd() * w, Y = y - rnd() * 90; for (let k = 1; k < 6; k++) { P._touch('move', x + (X - x) * k / 5, y + (Y - y) * k / 5, 1); go(17); } if (rnd() < .04) { P.pause(); P.resume(); cancelAnimationFrame(s.raf); } if (rnd() < .04) dispatchEvent(new Event('blur')); P._touch('up', X, Y, 1, rnd() < .04 ? 'pointercancel' : 'pointerup'); }
    if (i % 23 === 11) { [w, h] = [[1180, 788], [1280, 800], [1024, 768], [788, 1180], [960, 540]][Math.floor(rnd() * 5)]; root.style.width = w + 'px'; root.style.height = h + 'px'; for (let k = 0; k < 3; k++) await new Promise(requestAnimationFrame); if (s.w !== w) bad.add('it did not notice the screen had turned'); }
    P._touch('up', 0, 0, 2); go(rnd() * 1400); if (i % 20 === 0) P._draw(); look(); if (on() && s.finger) bad.add('a finger that has gone is still counted');
  }
  const tries = s.tries, at = s.at; let turns = 0;
  for (; on() && turns < 4000; turns++) { const step = P._next(); if (!step) break; if (step.hold) { P._touch('down', ...step.hold); go(460); P._touch('up', ...step.hold); } else if (step.tap) { P._touch('down', ...step.tap); go(40); P._touch('up', ...step.tap); } else if (step.from) { const [x0, y0] = step.from, [x1, y1] = step.to; P._touch('down', x0, y0); for (let k = 1; k < 8; k++) { P._touch('move', x0 + (x1 - x0) * k / 7, y0 + (y1 - y0) * k / 7); go(17); } P._touch('up', x1, y1); } go(60); if (turns % 50 === 0) P._draw(); }
  if (on()) bad.add(`it never got to the end: floor ${s.at + 1}, ${s.mode}, ` + JSON.stringify(s.F.slimes.map(q => [q.n, q.zone, !!q.at, Math.round(q.look.x), q.look.acts.length])) + JSON.stringify(s.F.places.map(p => [p.kind, p.need, Math.round(p.x)]))); if (s.tries !== tries) bad.add(`help led to ${s.tries - tries} wrong fits`);
  for (let i = 0; i < 300 && !ended; i++) go(100); if (!ended) bad.add('the ending never ended'); if (P._st()) P.stop(); if (root.childElementCount) bad.add('something was left on the screen'); root.remove(); const known = new Set(Object.values(P.LINES)); if (said.some(t => !known.has(t))) bad.add('it said something that is not in LINES'); return { bad: [...bad], tries, at, ended }; }"""

wrong = 0
with App(screen={'width': 1180, 'height': 788}) as app:
    for level in (1, 2, 3):
        all_kinds, floors, states, most, plain = {}, 0, 0, 0, 0
        for begin in range(1, trips + 1, 100):
            seen = app.run(RULES, [level, begin, min(begin + 100, trips + 1)]); wrong += seen['wrong']; floors += seen['floors']; states += seen['states']; plain += seen['plain']; most = max(most, seen['most'])
            for kind, n in seen['kinds'].items(): all_kinds[kind] = all_kinds.get(kind, 0) + n
            for line in seen['bad']: print('  ', line)
        print(f"level {level}: {floors} floors, finished from {states + floors} different places; {seen['mean']:.1f} moves each, {most} at most; {plain} only two drains because nothing else fitted. " + ', '.join(f'{k} {n}' for k, n in sorted(all_kinds.items())), flush=True)
        for seed in range(1, touched + 1):
            one = app.run(TOUCH, [level, seed, *[(1180, 788), (1280, 800), (1024, 768)][seed % 3]]); wrong += len(one['bad'])
            if one['bad']: print(f'   by touch, seed {seed}:', *one['bad'], sep='\n      ', flush=True)
        print(f'   {touched} played by touch', flush=True)
    if app.errors: print('errors in the page:', *set(app.errors)); wrong += 1
sys.exit(1 if wrong else 0)
