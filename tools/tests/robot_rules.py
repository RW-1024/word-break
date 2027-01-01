"""Robot Rumble: building always works, whatever they pick and wherever they let go. Used by run-tests.py."""

def robot_rules(app):
    wrong = app.run("""() => {
      const wrong = new Set(), root = document.createElement('div'); root.style.cssText = 'position:fixed;inset:0;z-index:9999'; document.body.append(root);
      for (let seed = 1; seed <= 6; seed++) {
        let result = null; RobotRumble.start({ root, sounds: false, say: () => Promise.resolve(), seed, playMs: 90000, onDone: r => { result = r; } });
        const s = RobotRumble._st(), kinds = Object.keys(RobotRumble._parts); let n = seed * 99; const random = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648; let x = s.x;
        for (let i = 0; i < 150; i++) {
          const kind = kinds[Math.floor(random() * kinds.length)], had = s.added, size = s.grid.size;
          RobotRumble._add(kind, seed % 2 ? [s.x + (random() - .4) * 700, s.y - random() * 600] : null);
          if (s.added !== had + 1) wrong.add(kind + ' did not go on'); if (i < 40 && s.grid.size < size) wrong.add('it got smaller early on');
          const all = [...s.grid.values()]; if (all.filter(q => q.kind === 'head').length !== 1) wrong.add('not one head');
          for (const [key, q] of s.grid) { if (key !== q.c + ',' + q.r) wrong.add('a part is not where it says'); if (q.type !== 'block') { const [dc, dr] = { right: [1, 0], up: [0, 1], left: [-1, 0], down: [0, -1] }[q.way] || [9, 9], on = s.grid.get((q.c - dc) + ',' + (q.r - dr)); if (!on || on.type !== 'block') wrong.add(q.kind + ' is not fixed to a block'); } }
          if (i % 10 === 0) RobotRumble._jump(); RobotRumble._stepOnly(25); for (let k = 0; k < 20; k++) RobotRumble._stepOnly(16);
          if (!(s.x > x)) wrong.add('it stopped going to the right'); x = s.x; if (![s.x, s.y, s.cam.x, s.cam.y, s.zoom, s.tilt].every(Number.isFinite)) wrong.add('a place that is not a number');
        }
        RobotRumble._step(16); for (let k = 0; k < 9000 && !result && RobotRumble._st(); k++) RobotRumble._stepOnly(16);
        if (!result) { wrong.add('it never ended'); RobotRumble.stop(); } else if (result.parts !== 150) wrong.add('the parts were miscounted');
      }
      // with no parts at all it still gets there
      let result = null; RobotRumble.start({ root, sounds: false, say: () => Promise.resolve(), seed: 3, playMs: 60000, onDone: r => { result = r; } }); const s = RobotRumble._st(); s.manual = true; let x = s.x;
      for (let k = 0; k < 9000 && !result; k++) { RobotRumble._stepOnly(16); if (k % 60 === 0) { if (!result && !(s.x > x - (k ? 0 : 1))) wrong.add('with no parts it stopped'); x = s.x; } } if (!result) wrong.add('with no parts it never ended');
      if (RobotRumble._st()) RobotRumble.stop(); root.remove(); return [...wrong]; }""")
    assert not wrong, f'{wrong}'
