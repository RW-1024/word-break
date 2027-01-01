"""Carrots and Cuddles: the rules, and what fingers do. Used by run-tests.py. (Every world is checked and played by tools/bunny-levels.py.)"""

def bunny_rules(app):
    for world in range(3): one_world(app, world)


def one_world(app, world):
    app.run("""world => { const root = document.createElement('div'); root.style.cssText = 'position:fixed;inset:0'; document.body.append(root); BunnyHop.start({ root, level: 2, world, seed: 1, sounds: false, say: () => Promise.resolve(), onDone() {} }); }""", world)
    wrong = app.run("""() => {
      const wrong = [], R = BunnyHop._rules, s = BunnyHop._st(), m = s.me, root = s.o.root, touch = BunnyHop._touch; s.manual = true;
      const go = ms => BunnyHop._stepOnly(ms), me = () => [s.left + (m.x - s.view.l) * s.view.k, s.top + (m.y - 46 - s.view.t) * s.view.k], settle = () => { for (let i = 0; i < 200 && m.mode !== 'stand'; i++) go(50); go(100); };
      const place = (x, y) => { s.press = s.steer = s.goal = null; const f = R.floorAt(s.W, x, y, s.t, null, 90, 90); Object.assign(m, { x, y: f ? f.y : y, p: f ? f.p : null, mode: 'stand' }); s.safeAt = { x: m.x, y: m.y, p: null }; s.cam.x = m.x; s.cam.y = m.y - 170; go(16); };
      // the jump is the path that was showing, place for place, and lands on the paw print: from all over the world
      const spots = [...R.finish(R.explore(s.W)).graph.values()].filter(n => !(n.p && n.p.swept) && n.x < s.W.goal.x - 1900); let jumps = 0, splashes = 0, slowest = 0;
      for (let i = 0; i < 60; i++) {
        const n = spots[(i * 37) % spots.length]; place(n.x, n.y); if (m.mode !== 'stand') { settle(); continue; } s.safe = 99; touch('down', ...me()); go(40 + (i * 131) % 2600); if (m.mode !== 'press') { touch('up', ...me()); settle(); continue; } if (i % 3 === 0) { const [x, y] = me(); touch('move', x + 1, y); touch('move', x - 60 * m.dir, y); go(32); }
        const path = [m.x, m.y, ...s.preview.pts], end = { ...s.preview.end }; touch('up', ...me()); let far = 0; go(16);
        for (let k = 0; k < 2500 && m.mode === 'air'; k++) { let near = 1e9; for (let q = 0; q < path.length; q += 2) near = Math.min(near, Math.hypot(path[q] - m.x, path[q + 1] - m.y)); far = Math.max(far, near); go(16); if (m.mode === 'air' && m.air.pts.length !== path.length - 2) break; }
        if (far > 9) wrong.push(`jump ${i} went ${far.toFixed(0)} away from its path`); jumps++;
        if (end.what === 'splash') { splashes++; let ms = 0; while (m.mode !== 'stand' && ms < 5000) { go(16); ms += 16; } slowest = Math.max(slowest, ms); } else if (m.mode !== 'munch' && !(end.p && end.p.swept)) { for (let k = 0; k < 30 && m.mode === 'climb'; k++) go(16); if (Math.hypot(m.x - end.x, m.y - end.y) > 9) wrong.push(`jump ${i} landed ${Math.hypot(m.x - end.x, m.y - end.y).toFixed(0)} from the paw print`); }
        settle(); if (m.turnip) m.turnip = null;
      }
      if (jumps < 40) wrong.push(`only ${jumps} jumps tried`); if (!splashes) wrong.push(`no splash tried`); if (slowest > 2000) wrong.push(`${slowest} ms to be brought back`);
      // longer is further, up to the biggest; then it swings back and comes again
      const P = BunnyHop._press; for (let t = .15; t < 1.3; t += .05) if (P(t) < P(t - .05)) wrong.push('the path got smaller before it was full'); if (P(.1) !== 0 || P(1.32) < .99 || P(3) > .5 || P(4.72) < .99) wrong.push('the swing after the biggest jump');
      // walking never falls in: both ways from everywhere, held for 4 seconds
      s.falls = 0; for (let i = 0; i < 40; i++) { const n = spots[(i * 53) % spots.length]; if (n.x > s.W.goal.x - 2000) continue; place(n.x, n.y); settle(); s.safe = 99; const was = s.falls; touch('down', i % 2 ? s.left + 8 : s.left + s.w - 8, s.top + 60); for (let k = 0; k < 250; k++) { go(16); if (s.W.plats.some(p => p.away)) break; if (m.mode === 'splash' || (m.mode === 'air' && !m.tumble)) { wrong.push(`it walked off at ${(m.x / 80).toFixed(1)}, ${(m.y / 80).toFixed(1)}`); break; } } touch('up', 0, 0); settle(); }
      // other fingers and a resting palm don't wreck a press; a press that's taken away doesn't jump; neither does a page that's hidden
      place(s.W.start.x, s.W.start.y); settle(); touch('down', s.left + s.w - 5, s.top + s.hgt - 5, 9); go(50); touch('down', ...me(), 1); go(500); const grown = s.press && s.press.c; touch('down', s.left + 40, s.top + 40, 2); touch('move', s.left + 200, s.top + 40, 2); touch('up', s.left + 200, s.top + 40, 2); touch('up', 0, 0, 9); go(100);
      if (!s.press || s.press.id !== 1 || !(s.press.c > grown)) wrong.push('another finger spoiled a press'); touch('up', ...me(), 1); go(50); if (m.mode !== 'air') wrong.push('it did not jump when it was let go'); settle();
      touch('down', ...me(), 1); go(500); touch('up', 0, 0, 1, 'pointercancel'); go(50); if (m.mode !== 'stand') wrong.push('it jumped though the press was taken away');
      touch('down', ...me(), 1); go(500); dispatchEvent(new Event('blur')); go(50); if (m.mode !== 'stand' || s.press) wrong.push('a hidden page did not let go');
      touch('down', ...me(), 1); touch('up', ...me(), 1); go(32); if (m.mode !== 'air') wrong.push('a quick tap is not a hop'); else { const e = m.air.end; if (Math.abs(e.x - m.x) > 200) wrong.push('a quick tap is a big jump'); } settle();
      // pause keeps everything still, and everything stops
      BunnyHop.pause(); const t = s.t; BunnyHop.resume(); if (s.t !== t) wrong.push('time went by in a pause'); BunnyHop.stop(); root.remove(); return wrong; }""")
    assert not wrong, '; '.join(wrong[:8])
