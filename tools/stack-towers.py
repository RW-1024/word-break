#!/usr/bin/env python3
"""Checks the physics and the rules of Sleepyhead Tower (stack-tower.js) by building thousands of towers. Nothing is sent anywhere.

    python3 tools/stack-towers.py            1000 heaps and 200 players of each kind at each level, several minutes
    python3 tools/stack-towers.py 100 20     100 heaps and 20 players

Heaps: 30 to 45 pieces of every shape dropped anywhere on a wide base. Each has to come to rest; then it's kept awake for 10 seconds and nothing may
sink in or jump. Packed that tightly, a few are jammed between others or balanced on an edge, and slip once when they're kept awake: no more than 5 in 100. Columns: 10, 30 and 60 flat ones straight up, a little out of line, the same. Twice the same: the same moves give the same tower,
to the last digit. Players: a careful one has to light the star at every level; one who drops them anywhere must never break it. Their towers are kept awake
for 10 seconds as well.
Needs Python Playwright with Chromium. Ends with an error if anything was wrong."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from app_driver import App

heaps = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
games = int(sys.argv[2]) if len(sys.argv) > 2 else 200

# depth: how far the deepest pair of touching shapes are into each other
HELPERS = """const Q = SleepyTower._rules, B = Q.BLOCK, depth = S => { let d = 0; for (const t of S.touches) for (let k = 0; k < t.n; k++) d = Math.max(d, -(k ? t.p1 : t.p0).gap); return d; },
  rouse = S => { S.restless = true; for (const b of S.bodies) if (!b.fixed) { b.asleep = false; b.still = 0; } }, pose = b => [b.x, b.y, b.a],
  // kept awake for 10 seconds: how far anything went, and how fast it was going
  watch = S => { const all = S.bodies.filter(b => !b.fixed), was = all.map(pose); let speed = 0; rouse(S); for (let i = 0; i < 600; i++) { Q.stepSpace(S); if (i > 60) for (const b of all) speed = Math.max(speed, Math.hypot(b.vx, b.vy)); } S.restless = false; return { moved: Math.max(0, ...all.map((b, i) => Math.hypot(b.x - was[i][0], b.y - was[i][1]))), turned: Math.max(0, ...all.map((b, i) => Math.abs(b.a - was[i][2]))), speed }; };"""
HEAP = "([from, to]) => { " + HELPERS + """
  const out = [], names = Object.keys(Q.KINDS);
  for (let seed = from; seed < to; seed++) {
    const rnd = Q.random(seed), S = Q.makeSpace({ grip: [.95, .8, .75][seed % 3] }), many = 30 + seed % 16; Q.addBody(S, Q.poseBody(Q.makeBody([[-400, -240, 400, -240, 400, 0, -400, 0]], { fixed: true }), 0, 0));
    for (const side of [-1, 1]) Q.addBody(S, Q.poseBody(Q.makeBody([[-40, 0, 40, 0, 40, 3000, -40, 3000]], { fixed: true }), side * 440, -240));
    let wild = 0, deep = 0, wait = 0; for (let n = 0; n < many;) { if (wait-- <= 0) { let top = 0; for (const b of S.bodies) if (!b.fixed) top = Math.max(top, b.t); const b = Q.makeBody(Q.KINDS[names[Math.floor(rnd() * names.length)]].solid); Q.poseBody(b, (rnd() - .5) * 460, top + 130, Math.floor(rnd() * 4) * Math.PI / 2 + (seed % 2 ? (rnd() - .5) * .6 : 0)); b.y += top + 30 - b.b; b.x += Math.max(0, -398 - b.l) - Math.max(0, b.r - 398); b.vy = -400; Q.addBody(S, b); n++; wait = 20; } Q.stepSpace(S); deep = Math.max(deep, depth(S)); for (const b of S.bodies) wild = Math.max(wild, Math.hypot(b.vx, b.vy)); }
    let rest = 0; while (S.awake && rest < 1800) { Q.stepSpace(S); rest++; } const end = depth(S), lost = S.bodies.filter(b => !(b.y > -250 && Math.abs(b.x) < 480)).length, quiet = watch(S);
    out.push({ seed, many, rest: rest / 60, wild, deep, end, lost, ...quiet });
  } return out; }"""
COLUMN = "([many, grip]) => { " + HELPERS + """
  const S = Q.makeSpace({ grip }); Q.addBody(S, Q.poseBody(Q.makeBody([[-200, -60, 200, -60, 200, 0, -200, 0]], { fixed: true }), 0, 0)); let y = 0, steps = 0, longest = 0; const all = [];
  for (let i = 0; i < many; i++) { const b = Q.makeBody(Q.KINDS.cat.solid); Q.poseBody(b, -80 + ((i * 37) % 5 - 2) * 8, y + 1); b.vy = -70; Q.addBody(S, b); all.push([b, b.x]); let k = 0; do Q.stepSpace(S); while (S.awake && ++k < 600); longest = Math.max(longest, k); y = b.t; }
  const out = Math.max(...all.map(([b, x]) => Math.abs(b.x - x))), deep = depth(S), t = performance.now(), quiet = watch(S); return { many, longest: longest / 60, out, deep, ms: (performance.now() - t) / 600, high: y / B, ...quiet }; }"""
PLAY = "([level, seed, how, most]) => { " + HELPERS + """
  const T = Q.makeTower(level, seed), rnd = Q.random(seed * 7 + 1), bad = new Set(), w = T.rule.base / 2; let wait = .4, deep = 0, count = T.queue.length, calls = 0;
  while (T.t < most && !T.won) {
    Q.stepTower(T); T.news.length = 0; for (const b of T.pieces) if (!Number.isFinite(b.x + b.y + b.a) || Math.hypot(b.vx, b.vy) > 3200) bad.add('a piece went wild'); if (T.calm > .5) deep = Math.max(deep, depth(T.space)); if (T.queue.length > 7 || !T.queue.length) bad.add('the queue');
    if (T.falling || T.held) continue; if (!T.hand) { if ((wait -= Q.STEP) > 0) continue; Q.takeNext(T); wait = how === 'anywhere' ? .3 + rnd() * .7 : 0; continue; } if ((wait -= Q.STEP) > 0) continue;
    if (how === 'anywhere') { if (rnd() < .4) Q.turnPiece(T); Q.letGoOf(T, Q.snapTo(T, T.hand, (rnd() * 2 - 1) * (w + 1) * B), T.top + 300); }
    else { if (T.calm < .3 && T.pieces.length) continue; const p = Q.goodPlaces(T)[0]; if (p) { T.hand.turns = p.turns; Q.placeAt(T.hand, p.x, T.top + 300); } Q.letGoOf(T, p ? p.x : (w + 2.3) * B, T.top + 300); } wait = .5;
  }
  for (let i = 0; i < 900 && (T.falling || T.space.awake); i++) Q.stepTower(T); const quiet = watch(T.space);   // the tower it ended with
  if (deep > 3) bad.add('pieces are ' + deep.toFixed(1) + ' into each other'); return { won: T.won, at: T.t, falls: T.falls, placed: T.placed, bad: [...bad], deep, quiet, left: T.pieces.length, same: T.pieces.map(b => [b.kind.name, b.x, b.y, b.a].join()).join(';') + T.t }; }"""

wrong = []
def fault(text): wrong.append(text); print('  WRONG', text, flush=True)
with App() as app:
    for many in (10, 30, 60):
        for grip in (.95, .75):
            c = app.run(COLUMN, [many, grip]); print(f"column of {many}, grip {grip}: {c['out']:.2f} out of place (a piece is 80 high), asleep {c['longest']:.2f} s after the last; then 10 s awake: moved {c['moved']:.3f}, turned {c['turned']:.5f}, fastest {c['speed']:.3f} a second; {c['ms']:.3f} ms a step", flush=True)
            if c['out'] > 3 or (c['moved'] > 1 and many < 60): fault(f'the column of {many}')
    seen = []
    for first in range(1, heaps + 1, 50): seen += app.run(HEAP, [first, min(first + 50, heaps + 1)])
    top = lambda key: max(one[key] for one in seen)
    share = sorted(one['moved'] for one in seen)
    print(f"{heaps} heaps of 30 to 45: the slowest took {top('rest'):.1f} s to rest; deepest while falling {top('deep'):.1f}, at rest {top('end'):.2f}; fastest piece {top('wild'):.0f} a second; 10 s awake: moved {share[len(share) // 2]:.3f} in the middle, {share[int(len(share) * .99)]:.2f} for 99 in 100, {share[-1]:.2f} at most", flush=True)
    for one in seen:
        if one['lost'] or one['rest'] >= 30 or one['end'] > 3 or one['deep'] > 20 or one['wild'] > 3200: fault(f'heap {one}')
    crept = [one['seed'] for one in seen if one['moved'] > 4]; print(f'   {len(crept)} of {heaps} had something move more than 4 (a twentieth of a block): seeds {crept[:12]}')
    if len(crept) > max(1, heaps * .05): fault('too many heaps slip')
    for level in (1, 2, 3):
        for how, most in (('careful', 600), ('anywhere', 180)):
            seen = [app.run(PLAY, [level, seed, how, most]) for seed in range(1, games + 1)]; won = sorted(one['at'] for one in seen if one['won'])
            print(f"level {level}, {how}: {len(won)} of {games} lit the star" + (f", the first at {won[0]:.0f} s, the middle one {won[len(won) // 2]:.0f} s" if won else '') + f"; {sum(one['placed'] for one in seen) / games:.0f} pieces and {sum(one['falls'] for one in seen) / games:.0f} falls each", flush=True)
            moved = sorted(one['quiet']['moved'] for one in seen); print(f'   their towers, 10 s awake: moved {moved[games // 2]:.2f} in the middle, {moved[-1]:.2f} at most; {sum(m > 4 for m in moved)} of {games} more than 4', flush=True)
            for i, one in enumerate(seen):
                if one['bad']: fault(f"level {level}, {how}, seed {i + 1}: {one['bad']}")
            if how == 'careful' and len(won) < games: fault(f"the careful player didn't get there: seeds {[i + 1 for i, one in enumerate(seen) if not one['won']]}")
            for seed in range(1, min(games, 20) + 1):
                if app.run(PLAY, [level, seed, how, most])['same'] != seen[seed - 1]['same']: fault(f'level {level}, {how}, seed {seed}: the same moves made another tower')
    if app.errors: fault(f'errors in the page: {set(app.errors)}')
print(f'{len(wrong)} wrong'); sys.exit(1 if wrong else 0)
