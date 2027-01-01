#!/usr/bin/env python3
"""Checks that every toy of the Toy Factory (toy-factory.js) can be finished from anywhere a child can get to. Nothing is sent anywhere.

    python3 tools/toy-jobs.py          1000 games at each level, about a minute
    python3 tools/toy-jobs.py 100      100 games at each level

Each stage of each toy is solved twice with the game's own help (nextMove): from the start, and after up to 60 moves made at random (packs into the
machine, the snipper, the joiner and back, and cuts anywhere). Nothing may be lost on the way: there are always as many of each part as at the start.
Also: at most 8 packs on the shelf, amounts no more than the level's, no one pack that does it all where there should be a choice, and how often a
snipper or a joiner is needed. Needs Python Playwright with Chromium. Ends with an error if anything was wrong."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from app_driver import App

games = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
PLAY = """([level, from, to]) => {
  const R = ToyFactory._rules, wrong = new Set(), out = { stages: 0, moves: 0, most: 0, packs: 0, cut: 0, joined: 0, wrong: [], toys: {} }, MOST = { 1: 4, 2: 6, 3: 5 }[level];
  const count = T => { const c = {}; for (const p of T.packs) c[p.kind] = (c[p.kind] || 0) + R.sizeOf(p); return JSON.stringify(Object.entries(c).sort()); };
  const act = (T, m) => { if (m.do === 'put') { const r = R.putIn(T, m.pack); if (r.no) return 'the help put in something that came back: ' + r.no; } if (m.do === 'take') R.takeOut(T, m.pack); if (m.do === 'snip' && !R.toSnipper(T, m.pack)) return 'the help snips a pack of 1'; if (m.do === 'cut' && !R.cutPack(T, m.at)) return 'the help cuts nothing'; if (m.do === 'join' && R.toJoiner(T, m.pack).long) return 'the help joins too many'; };
  const solve = (T, name) => { const used = new Set(); for (let n = 0; n < 60; n++) { const m = R.nextMove(T); if (m.do === 'pull') { if (!R.isFull(T)) wrong.add(name + ': pulls before it is full'); if (T.places.some(p => R.itemAt(T, p) === null)) wrong.add(name + ': an empty place'); out.most = Math.max(out.most, n); out.moves += n; return used; } used.add(m.do); if (!T.tools && 'snipcutjoin'.includes(m.do)) wrong.add(name + ': needs a tool it has not got'); const bad = act(T, m); if (bad) { wrong.add(name + ': ' + bad); return used; } } wrong.add(name + ': not finished in 60 moves'); return used; };
  for (let seed = from; seed < to; seed++) {
    const names = R.pickToys(level, R.random(seed), []); if (names.length !== R.LEVELS[level].toys || new Set(names).size !== names.length) wrong.add('the toys picked');
    names.forEach((name, nth) => { out.toys[name] = (out.toys[name] || 0) + 1; for (const mess of [false, true]) {
      const job = R.makeJob(level, name, R.random(seed * 7 + nth), nth), rnd = R.random(seed * 31 + nth);
      job.stages.forEach((T, i) => { const about = `level ${level} ${name} stage ${i + 1}`; T.packs.forEach(p => { p.later = false; }); const had = count(T); out.stages++; out.packs = Math.max(out.packs, T.packs.length);
        if (T.packs.length > 8) wrong.add(about + ': ' + T.packs.length + ' packs'); for (const q of T.needs) if (q.n > MOST) wrong.add(about + ': needs ' + q.n + ' ' + q.kind);
        for (const q of T.needs) if (!mess && q.n > 1 && !(i && q.kind === job.stages[0].name) && T.packs.some(p => p.kind === q.kind && R.sizeOf(p) === q.n)) wrong.add(about + ': one pack does all the ' + q.kind);
        if (mess) for (let n = Math.floor(rnd() * 60); n > 0; n--) { const p = T.packs[Math.floor(rnd() * T.packs.length)], what = rnd(); if (what < .45) R.putIn(T, p); else if (what < .6 || !T.tools) R.takeOut(T, p); else if (what < .8) { if (R.toSnipper(T, p) && rnd() < .8) R.cutPack(T, 1 + Math.floor(rnd() * (R.sizeOf(p) - 1))); } else R.toJoiner(T, p);
          if (T.packs.some(p => R.sizeOf(p) < 1 || R.sizeOf(p) > R.LONGEST) || T.needs.some(q => R.roomIn(q) < 0)) wrong.add(about + ': a pack or an amount that cannot be'); }
        const used = solve(T, about); if (!mess) { out.cut += used.has('cut'); out.joined += used.has('join'); } if (count(T) !== had) wrong.add(about + ': parts were lost'); }); } });
  } out.wrong = [...wrong].slice(0, 12); return out; }"""
bad = []
with App() as app:
    for level in (1, 2, 3):
        r = app.run(PLAY, [level, 1, games + 1]); bad += r['wrong']
        print(f"level {level}: {r['stages']} stages solved, half of them after random moves; {r['moves'] / r['stages']:.1f} moves each, {r['most']} at most; {r['packs']} packs at most; of {r['stages'] // 2} fresh ones {r['cut']} need the snipper and {r['joined']} the joiner; toys {r['toys']}", flush=True)
for line in bad: print('WRONG', line)
sys.exit(1 if bad else 0)
