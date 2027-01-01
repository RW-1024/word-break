/* Sounds made here, not files. Two ways to play them:
   playNow(key, secs, wave(t) -> -1..1, volume): starts the moment it's called, and any number overlap, the same one
     included (Web Audio, from a buffer made once for each key). For the piano. Returns false if the tablet isn't
     letting this kind of sound run just then, so the caller can use playMade. The output is kept alive: a paused one is
     started again, and a dead one (closed, stuck, or its clock stopped) is swapped for a new one.
   playMade(same): as a little sound file in an <audio> element, the way the songs play. Only the backup for the piano:
     starting one holds up the whole screen on an iPad, for about 0.8 s (speed report, 2 Jan 2027). Resolves to 'played' or what went wrong.
   playClip(blob): a recorded voice line, the quick way.
   readyNow, readyMade(key, secs, wave): make it now so it starts at once later. */
(() => {
  const RATE = 24000, KEEP = 30, made = new Map();   // key -> { a: Audio, url }
  let waiting = [];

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
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = buffer(key, secs, wave); g.gain.value = volume; s.connect(g).connect(out); s.start();
      voices.push(s); s.onended = () => { voices = voices.filter(v => v !== s); g.disconnect(); };
      if (voices.length > MOST) voices.shift().stop();
      return true;
    } catch (e) { return false; }
  };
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

  /* ---------- as a sound file ---------- */
  function file(secs, wave) {
    const n = Math.ceil(secs * RATE), b = new ArrayBuffer(44 + n * 2), v = new DataView(b), str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, wave(i / RATE))) * 32767, true);
    return new Blob([b], { type: 'audio/wav' });
  }
  function get(key, secs, wave) {
    let m = made.get(key);
    if (m) made.delete(key);
    else { const url = URL.createObjectURL(file(secs, wave)), a = new Audio(); a.preload = 'auto'; a.src = url; m = { a, url }; }
    made.set(key, m);   // newest last
    for (const [k, old] of made) { if (made.size <= KEEP) break; if (!old.a.paused) continue; made.delete(k); old.a.removeAttribute('src'); old.a.load(); URL.revokeObjectURL(old.url); }
    return m.a;
  }
  window.readyMade = (key, secs, wave) => { try { get(key, secs, wave); } catch (e) {} };
  window.playMade = async (key, secs, wave, volume = 1) => {
    try {
      const a = get(key, secs, wave); a.volume = volume; if (a.currentTime) a.currentTime = 0;
      try { await a.play(); } catch (e) {
        if (e.name !== 'NotAllowedError') throw e;
        waiting.push({ a, at: Date.now() });   // the very first touch: sound is only allowed once the finger lifts
      }
      return 'played';
    } catch (e) { return e.name + ': ' + e.message; }
  };
  addEventListener('pointerup', () => setTimeout(() => { const w = waiting; waiting = []; w.forEach(x => Date.now() - x.at < 900 && x.a.play().catch(() => {})); }), true);
})();
