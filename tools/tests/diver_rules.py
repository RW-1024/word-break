"""Lantern Lagoon: the rules (air, bag, clams, seaweed, the ride up, bites) and what fingers do. Used by run-tests.py.
(The worlds are checked, and whole games played, by tools/diver-worlds.py.)"""

def diver_rules(app):
    for level in (1, 2, 3): one_reef(app, level)


def one_reef(app, level):
    wrong = app.run("""level => {
      const root = document.createElement('div'); root.style.cssText = 'position:fixed;inset:0'; document.body.append(root);
      LagoonDiver.start({ root, level, seed: 4, sounds: false, hint: false, shelf: [], playMs: 9e8, say: () => Promise.resolve(), onDone() {} });
      const wrong = [], s = LagoonDiver._st(), m = s.me, W = s.W, R = LagoonDiver._rules, touch = LagoonDiver._touch, go = ms => LagoonDiver._stepOnly(ms), no = text => wrong.push(`level ${level}: ${text}`); s.manual = true; s.soon.length = 0;
      const calm = () => { W.morays.length = W.crabs.length = W.jellies.length = 0; s.safe = 1e9; }; calm();
      const put = (x, y) => { const k = R.nodeAt(W, x, y); m.x = (k % W.nw + .5) * 40; m.y = (Math.floor(k / W.nw) + .5) * 40; m.vx = m.vy = 0; m.mode = 'swim'; s.goal = s.steer = s.snip = s.ride = null; s.fingers.clear(); s.cam.x = m.x; s.cam.y = m.y; R.view(s); };
      const screen = (x, y) => [s.left + (x - s.view.l) * s.view.k, s.top + (y - s.view.t) * s.view.k], empty = () => { s.bag.length = 0; }, tap = (x, y) => { touch('down', ...screen(x, y)); go(60); touch('up', ...screen(x, y)); go(60); };
      W.things.length = 0;   // nothing lying about to be picked up by accident
      // every part of the reef, near and far
      const spots = []; for (let k = 0; k < W.up.dist.length; k += 1 + Math.floor(W.up.dist.length / 90)) if (W.up.dist[k] > 400) { const x = (k % W.nw + .5) * 40, y = (Math.floor(k / W.nw) + .5) * 40; if (!W.vents.some(v => Math.abs(v.x - x) < 130 && y < v.y + 60 && y > v.y - 400)) spots.push([x, y]); }   // bubbles would fill his tank

      // air: lasts as long as it should, and fills in about two seconds at the top, and over bubbles
      const open = spots.find(([x, y]) => !W.vents.some(v => Math.abs(v.x - x) < 300)); put(...open); s.air = 1; let secs = 0; while (m.mode === 'swim' && secs < 200) { go(160); secs += .16; }
      if (Math.abs(secs - s.L.air) > 2) no(`the air lasted ${secs.toFixed(0)} s, not ${s.L.air}`); if (m.mode !== 'ride') no('no ride up when the air was gone');
      put(W.start.x, 20); m.y = 20; s.air = .02; go(2300); if (s.air < .97) no('two seconds at the top did not fill the tank'); const vent = W.vents[0]; put(vent.x, vent.y - 110); s.air = .2; go(3200); if (s.air < .9) no(`bubbles filled the tank only to ${s.air.toFixed(2)}`);

      // the ride up, from everywhere: a held finger and taps don't stop it, it's about twice as quick as swimming or more, and it ends with a breath
      let rides = 0, longest = 0;
      for (const [x, y] of spots) {
        put(x, y); s.air = 0; touch('down', s.left + s.w / 2, s.top + s.hgt - 5); go(700); if (m.mode !== 'ride') { no('the ride did not start'); continue; } let t = 0, far = 0, ox = m.x, oy = m.y;
        while (m.mode === 'ride' && t < 15000) { go(16); t += 16; far += Math.hypot(m.x - ox, m.y - oy); ox = m.x; oy = m.y; if (t % 480 === 0) { touch('down', s.left + 300, s.top + s.hgt - 20, 2); touch('up', s.left + 300, s.top + s.hgt - 20, 2); } if (R.clearance(W, m.x, m.y) < 0 && m.y > 20) { no(`it went through rock at ${m.x | 0}, ${m.y | 0}`); break; } }
        if (t > 1500 && far / (t / 1000) < R.SPEED * 1.7) no(`only ${(far / t * 1000).toFixed(0)} a second on the way up`); longest = Math.max(longest, t); if (m.mode !== 'gasp') no(`the ride from ${x}, ${y} ended in ${m.mode}`); go(2200); if (m.mode === 'gasp' || s.air < .99) no('no breath at the end'); touch('up', 0, 0); rides++;
      }
      if (rides < 22) no(`only ${rides} rides tried`); if (longest > 9000) no(`a ride took ${longest} ms`);

      // the bag: slower as it fills, and over-full it drops things, which can be got back
      const fill = n => { empty(); for (let i = 0; i < n; i++) s.bag.push({ kind: 'fan', n: i, t: 9, from: [0, 0] }); }, speed = () => { put(W.start.x, 200); s.air = 1; touch('down', ...screen(m.x + 560, 210)); go(900); const v = m.v; touch('up', 0, 0, 1, 'pointercancel'); return v; };
      empty(); const fast = speed(); fill(4); const half = speed(); fill(8); const slow = speed(); if (!(fast > half && half > slow)) no(`speeds ${fast | 0}, ${half | 0}, ${slow | 0}`); if (slow / fast < .58) no(`with a full bag he swims at ${(slow / fast).toFixed(2)} of his speed`);
      put(...open); s.air = 1; empty(); for (let i = 0; i < 9; i++) R.pick(s, 'fan', m.x, m.y); if (s.bag.length !== 9) no(`${s.bag.length} picked up, not 9`); go(4000); if (R.load(s) > R.BAG) no('an over-full bag dropped nothing'); if (!W.things.length) no('what fell out is not there'); for (let i = 0; i < 30 && W.things.some(t => t.sink); i++) { s.air = 1; go(4000); }
      for (const t of W.things) { const k = R.nodeAt(W, t.x, t.y - 44); if (t.sink) no('still sinking'); if (k < 0 || W.up.dist[k] < 0 || Math.hypot((k % W.nw + .5) * 40 - t.x, (Math.floor(k / W.nw) + .5) * 40 - t.y) > 130) no(`it fell where he can't get it: ${t.x | 0}, ${t.y | 0}`); } W.things.length = 0;
      fill(3); const u = Math.min(s.w / 1180, s.hgt / 788), slot = [s.left + 48 * u, s.top + 200 * u]; touch('down', ...slot); go(60); touch('up', ...slot); go(60); if (s.bag.length !== 2) no('a tap on the bag let nothing go'); if (s.goal || s.steer) no('a tap on the bag steered him'); W.things.length = 0; empty();

      // clams: three knocks, not two; then shut, and in a while there's another pearl
      const clam = W.clams[0]; put(clam.x, clam.y - 50); s.air = 1; tap(clam.x, clam.y - 24); go(300); tap(clam.x, clam.y - 24); go(900); if (s.bag.length) no('two knocks were enough'); if (clam.open !== 2) no(`two knocks opened it ${clam.open}`); tap(clam.x, clam.y - 24); go(900); if (s.bag.length !== 1 || s.bag[0].kind !== 'pearl') no('three knocks and no pearl');
      tap(clam.x, clam.y - 24); go(600); if (s.bag.length !== 1) no('a second pearl at once'); for (let i = 0; i < 12; i++) { s.air = 1; go(5000); } if (clam.empty > 0 || clam.open) no('the clam never got another pearl'); empty();
      // from further off, one tap sends him there and is the first knock
      const two = W.clams[1]; put(two.x, two.y - 190); if (Math.hypot(two.x - m.x, two.y - m.y) < 380) { s.air = 1; tap(two.x, two.y - 24); go(3000); if (!two.open) no('a tap from further off did not knock'); } empty();
      // seaweed: one tap is three snips, and it grows back
      for (const kind of ['ribbon', 'grapes']) { const weed = W.weeds.find(w => w.kind === kind); put(weed.x, weed.y - 60); s.air = 1; tap(weed.x, weed.y - 40); go(2400); if (s.bag.length !== 1 || s.bag[0].kind !== kind) no(`${kind} was not picked: ${s.bag.map(b => b.kind)}`); for (let i = 0; i < 9; i++) { s.air = 1; go(5000); } if (weed.back > 0) no(`${kind} did not grow back`); empty(); }
      // a bite: nothing else can touch him for a few seconds, and he keeps most of his air
      put(...open); s.air = .8; s.safe = 0; R.hurt(s, m.x + 30, m.y, 'ouch'); const hurts = s.hurts; if (!(s.safe > 2) || R.hurt(s, m.x, m.y, 'ouch') || s.hurts !== hurts) no('bitten twice at once'); if (s.air < .6) no('a bite took too much air'); calm(); empty();

      // fingers: a resting palm, a finger lifted, a hidden page, a pause
      put(W.start.x, 200); s.air = 1; touch('down', s.left + s.w - 6, s.top + s.hgt - 6, 9); go(400); touch('down', ...screen(m.x - 200, 200), 1); go(200); if (!s.steer || s.steer.id !== 1) no('the newest finger is not steering');
      touch('down', s.left + s.w - 20, s.top + s.hgt - 9, 8); go(500); touch('move', ...screen(m.x - 260, 220), 1); go(20); touch('move', ...screen(m.x - 290, 230), 1); if (!s.steer || s.steer.id !== 1) no('a palm put down took over'); touch('up', 0, 0, 1); touch('up', 0, 0, 8); go(300); const x = m.x; go(1500); if (Math.abs(m.x - x) > 160 || s.steer) no('he went on without a finger'); touch('up', 0, 0, 9);
      touch('down', ...screen(m.x + 200, 200), 1); dispatchEvent(new Event('blur')); if (s.steer) no('a hidden page did not let go'); const t = s.t; LagoonDiver.pause(); LagoonDiver.resume(); if (s.t !== t) no('time went by in a pause'); LagoonDiver.stop(); if (LagoonDiver._st()) no('still there after stop'); root.remove(); return wrong; }""", level)
    assert not wrong, '; '.join(wrong[:8])
