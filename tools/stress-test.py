#!/usr/bin/env python3
"""Looks for games left running: random taps, finishing, the PIN screen and mode changes, with slow storage, watching for two
games on the screen at once, or one running where nobody can see it. Nothing is sent anywhere; outside requests are blocked.

    python3 tools/stress-test.py              3 runs of 250 actions, about 4 minutes
    python3 tools/stress-test.py 600 7 8      600 actions, seeds 7 and 8

Needs Python Playwright with Chromium. Ends with an error if anything was found, with the actions that led to it."""
import functools, http.server, os, random, re, sys, threading
from playwright.sync_api import sync_playwright

folder = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
actions = int(sys.argv[1]) if len(sys.argv) > 1 else 250
seeds = [int(seed) for seed in sys.argv[2:]] or [1, 2, 3]


class QuietServer(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass


SETUP = """() => {
  window.trail = []; window.found = []; window.lastGame = null;
  window.note = text => { trail.push(text); if (trail.length > 40) trail.shift(); };
  const list = [...new Set(GAMES.map(game => game.engine).filter(Boolean))];   // every engine, so a new game is covered without changing this file
  for (const name of list) { const engine = window[name], begin = engine.start; engine.start = function (options) { note('start ' + name); lastGame = { name, engine, options }; return begin.call(this, options); }; }
  // storage as slow as a busy tablet's
  const stored = Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'onsuccess');
  Object.defineProperty(IDBRequest.prototype, 'onsuccess', { configurable: true, get() { return stored.get.call(this); }, set(handler) { stored.set.call(this, event => setTimeout(() => handler.call(this, event), Math.random() * 250)); } });
  let badFor = 0;
  setInterval(() => {
    const showing = ['bugs', 'draw', 'spell', 'first'].filter(id => document.getElementById(id).childElementCount > 0), two = document.getElementById('draw').childElementCount > 1;
    const unseen = showing.length > 0 && (document.getElementById('quiz').classList.contains('hidden') || !['home', 'player', 'game'].includes(current));
    const listening = listener && listener.on && quiz && quiz.game !== 'say';
    badFor = showing.length > 1 || two || unseen || listening ? badFor + 1 : 0;
    if (badFor === 10) found.push(`${unseen ? 'running unseen' : listening ? 'still listening' : 'two at once'}: ${showing} on the ${current} screen, after: ${trail.slice(-12).join(', ')}`);
  }, 50);
  for (const game of GAMES) S[game.key] = !['gameSay', 'gameWords'].includes(game.key);
  Object.assign(S, { noMedia: true, pickGames: false, puzPics: 'cartoons', worldPlaySecs: 10, unlockGames: 2, pickCount: '4', introShow: false }); renderHome(); show('home');
}"""
ACT = """action => {
  note(action); const covered = !document.getElementById('quiz').classList.contains('hidden');
  const begin = () => {
    if (current !== 'home' || !document.getElementById('quiz').classList.contains('hidden')) return;
    if (!S.noMedia) { if (gatedGame() && !unlocked) startUnlock(funFolder()); else { unlocked = !gatedGame(); startFun('world'); } return; }
    if (!pickMode()) { startPlayOnly(); return; }
    const folders = [...document.querySelectorAll('#episodes .gameFolder')], folder = folders[Math.floor(Math.random() * folders.length)]; if (folder) openGameFolder(folder.dataset.folderId);
    const open = [...document.querySelectorAll('.lgame:not(.locked)')], tapped = open[Math.floor(Math.random() * open.length)]; if (tapped) startChoice(tapped.dataset.gameId);
  };
  if (action === 'tap' || action === 'double tap') { begin(); if (action === 'double tap') setTimeout(begin, 120); }
  if (action === 'finish' && quiz && quiz.game === 'pick' && !quiz.locked) {   // no engine of its own: tap the right picture
    const right = document.querySelector(`#grid [data-id="${quiz.target.id}"]`); if (right) right.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
  }
  if (action === 'finish' && lastGame && quiz) {   // the way each engine ends: most stop themselves first
    const { name, engine, options } = lastGame; lastGame = null; if (!['NumberBugs', 'DrawIt', 'DotIt', 'FreeDraw', 'SpellIt', 'FirstIt'].includes(name)) engine.stop();
    try { options.onDone && options.onDone({ tries: 1, deck: 'Animals', pairs: 6, stars: null, tunes: [], found: 1, goal: 3 }); } catch (error) { note('error ' + error.message); }
  }
  if (action === 'PIN' && ['home', 'game'].includes(current)) openPin(current);
  if (action === 'back') { if (current === 'pin') [...document.querySelectorAll('#pinPad button')].find(key => key.textContent === '✕').click(); else if (current === 'game' && !funBreak) document.getElementById('gHome').click(); }
  if (action === 'mode') { const pick = Math.floor(Math.random() * 4); S.noMedia = pick < 2; S.pickGames = pick === 1; S.breakMode = pick === 2 ? 'unlock' : 'interval'; note('mode ' + pick); }
  if (action === 'hand over') { openParent(); document.getElementById('handOver').click(); }
}"""

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietServer, directory=folder))
threading.Thread(target=server.serve_forever, daemon=True).start()
site = f'http://localhost:{server.server_address[1]}/'
bad = 0
with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    for seed in seeds:
        random.seed(seed); errors = []
        context = browser.new_context(viewport={'width': 1280, 'height': 800}, has_touch=True)
        context.route('**/*', lambda route: route.continue_() if route.request.url.startswith((site, 'data:', 'blob:')) else route.abort())
        page = context.new_page(); page.on('pageerror', lambda error: errors.append(str(error))); page.on('dialog', lambda dialog: dialog.dismiss())
        page.goto(site + 'index.html'); page.wait_for_function("typeof S !== 'undefined' && S.v && words.length > 5"); page.wait_for_timeout(300)
        page.evaluate(SETUP)
        for _ in range(actions):
            page.evaluate(ACT, random.choices(['tap', 'double tap', 'finish', 'PIN', 'back', 'wait', 'mode', 'hand over'], [5, 1, 8, 3, 4, 5, .8, 1.2])[0])
            page.wait_for_timeout(random.choice([20, 60, 150, 300, 500, 900]))
        found = page.evaluate('found'); bad += len(found) + len(set(errors))
        print(f'seed {seed}: {len(found)} left running, {len(set(errors))} kinds of page error')
        for line in found[:5] + sorted(set(errors))[:5]: print('  ', line)
        context.close()
    browser.close()
sys.exit(1 if bad else 0)
