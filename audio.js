/* One sound output for made sounds (the piano's notes, and the app's beeps), kept alive. Android can pause or drop a
   page's sound while the page carries on: another app or the voice takes over, the screen locks, headphones go in.
   Then sounds made on it are silent with no error. liveAudio() gives an AudioContext that is really running: it asks
   a paused one to start again, and swaps a dead one (closed, stuck, or its clock stopped) for a new one.
   Coming back to the page, or lifting a finger, also wakes it. */
(() => {
  let ac = null, seen = 0, clock = -1, stuckAt = 0;
  const wake = () => { if (ac && ac.state !== 'running' && ac.state !== 'closed') ac.resume().catch(() => {}); };
  window.liveAudio = () => {
    const now = performance.now();
    if (ac) {
      const live = ac.state === 'running', frozen = live && now - seen > 400 && ac.currentTime === clock;
      if (live) stuckAt = 0; else if (!stuckAt) stuckAt = now;
      if (ac.state === 'closed' || frozen || (stuckAt && now - stuckAt > 700)) { const old = ac; ac = null; stuckAt = 0; try { if (old.state !== 'closed') old.close().catch(() => {}); } catch (e) {} }
    }
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (now - seen > 400 || ac.currentTime !== clock) { seen = now; clock = ac.currentTime; }
    wake();
    return ac;
  };
  for (const ev of ['pointerup', 'touchend', 'click']) addEventListener(ev, wake, true);   // on a touch screen these count as "the person did something", which starting sound needs
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
})();
