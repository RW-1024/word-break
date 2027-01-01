/* Sounds that start the moment they're asked for, any number at once (Web Audio).
   playNow(key, secs, wave(t) -> -1..1, volume): a sound made here, from a buffer made once for each key. Returns false if the
     tablet isn't letting sound run just then. The output is kept alive: a paused one is started again, and a dead one (closed,
     stuck, or its clock stopped) is swapped for a new one.
   hushNow(start): stops the ones whose keys start with that, part way through.
   readyNow(key, secs, wave): make it now so it starts at once later.
   playClip(blob): a recorded voice line.
   Never as an audio file (new Audio) from a game: starting one freezes an iPad's whole screen for about 0.8 s (2 Jan 2027). */
(() => {
  const RATE = 24000;

  /* ---------- at once, overlapping ---------- */
  const buffers = new Map(), MOST = 28;   // MOST: sounds at once; past that the oldest is let go
  let ac = null, out = null, seen = 0, clock = -1, stuckAt = 0, voices = [];
  const wake = () => { if (ac && ac.state !== 'running' && ac.state !== 'closed') ac.resume().catch(() => {}); };
  function live() {
    const now = performance.now();
    if (ac) {
      const on = ac.state === 'running', frozen = on && seen && now - seen > 400 && ac.currentTime === clock;
      if (on) stuckAt = 0; else if (!stuckAt) stuckAt = now;
      if (ac.state === 'closed' || frozen || (stuckAt && now - stuckAt > 700)) { const old = ac; ac = null; stuckAt = 0; seen = 0; try { if (old.state !== 'closed') old.close().catch(() => {}); } catch (e) {} }
    }
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      out = ac.createDynamicsCompressor(); out.threshold.value = -12; out.ratio.value = 12; out.attack.value = 0.002; const all = ac.createGain(); all.gain.value = 0.7; out.connect(all); all.connect(ac.destination);   // so a handful of keys doesn't crackle
      voices = [];
    }
    if (!seen || now - seen > 400) { seen = now; clock = ac.currentTime; }
    wake(); return ac;
  }
  function buffer(key, secs, wave) {
    let b = buffers.get(key);
    if (!b) { const n = Math.ceil(secs * RATE); b = new AudioBuffer({ length: n, sampleRate: RATE, numberOfChannels: 1 }); const d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = wave(i / RATE); buffers.set(key, b); }
    return b;
  }
  window.readyNow = (key, secs, wave) => { try { live(); buffer(key, secs, wave); } catch (e) {} };
  window.playNow = (key, secs, wave, volume = 1) => {
    try {
      const c = live(); if (c.state !== 'running') return false;
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = buffer(key, secs, wave); g.gain.value = volume; s.connect(g).connect(out); s.key = key; s.start();
      voices.push(s); s.onended = () => { voices = voices.filter(v => v !== s); g.disconnect(); };
      if (voices.length > MOST) voices.shift().stop();
      return true;
    } catch (e) { return false; }
  };
  window.hushNow = start => { for (const v of voices) if (v.key.startsWith(start)) try { v.stop(); } catch (e) {} };   // stops sounds part way, by the start of their keys: for long, slow notes
  // a recording (a Blob), the same quick way: { done: a promise for its end, pause() }. Null if the tablet won't let it sound just now
  const clips = new WeakMap();   // Blob -> a promise for its buffer, or null if it can't be read
  window.playClip = blob => {
    let c; try { c = live(); } catch (e) { return null; } if (c.state !== 'running') return null;
    let source = null, over = false, end; const done = new Promise(res => { end = ok => { over = true; res(ok); }; });
    if (!clips.has(blob)) clips.set(blob, blob.arrayBuffer().then(b => c.decodeAudioData(b)).catch(() => null));
    clips.get(blob).then(b => {
      if (over) return; if (!b) return end(false);
      source = c.createBufferSource(); source.buffer = b; source.connect(c.destination); source.onended = () => end(true); source.start();
      setTimeout(() => end(true), b.duration * 1000 + 1500);   // if the tablet drops the sound part way, nothing waits for it for ever
    }).catch(() => end(false));
    return { done, pause() { if (over) return; end(true); try { source && source.stop(); } catch (e) {} } };
  };
  for (const ev of ['pointerup', 'touchend', 'click']) addEventListener(ev, wake, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
})();
