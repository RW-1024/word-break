/* Made sounds (the piano's notes, the app's beeps), played the same way as the songs and recordings: each is worked out
   here as a little sound file and played by an <audio> element. Until 28 Dec 2026 they were made live with Web Audio,
   which can go silent on a tablet with no error while songs and videos still play.
   playMade(key, secs, wave(t) -> -1..1, volume): the file is made once for each key and kept. Resolves to 'played' or
     what went wrong.          readyMade(key, secs, wave): make it now so it starts at once later.
   Phones only allow so many players at a time, so the ones used longest ago are let go. */
(() => {
  const RATE = 24000, KEEP = 24, made = new Map();   // key -> { a: Audio, url }
  let waiting = [];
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
