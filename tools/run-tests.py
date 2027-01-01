#!/usr/bin/env python3
"""Plays every learning game by touch, in a hidden browser, and checks the app still does what it did. Run it before every push.

    python3 tools/run-tests.py                 everything, about 5 minutes
    python3 tools/run-tests.py pipes piano     only the tests with these words in their names
    python3 tools/run-tests.py --list          the names of the tests
    python3 tools/run-tests.py --update        accept what the app has now (tools/tests/expected.json), after a change that was meant.
                                               Look at what that changed (git diff) before committing it.

What it does:
  play      each game, set up each way, from the menu to its end: back at the menu, saved in Progress, nothing left on
  leave     each game: the PIN screen while it's loading and part way through, and a reload
  places    each game in a break in Little World and before "games first" opens; games during a show
  settings  tablets with settings from an older version end up right
  same      every setting, game, spoken line and grown-ups' screen is the same as in expected.json

It can't check: listening (Say the word is played with the grown-up's Accept button), how it sounds, how fast it feels, or web photos.
Needs Python Playwright with Chromium. Nothing is sent anywhere. A new game goes in tools/tests/players.py."""
import concurrent.futures, json, os, re, shutil, sys, tempfile, time, traceback
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from app_driver import App, QuietServer, REPO, SLOW_STORAGE
import players
from bunny_rules import bunny_rules
from stack_rules import stack_rules
from rows_rules import rows_rules
from crew_rules import crew_rules
from world_rules import world_building, world_old_save, world_interrupted, world_belts, world_belts_by_touch
from factory_rules import factory_rules
from robot_rules import robot_rules
from world_rules import world_building, world_old_save, world_interrupted, world_belts, world_belts_by_touch, world_machines, world_people, world_on_the_menu
from diver_rules import diver_rules

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests')
EXPECTED = os.path.join(HERE, 'expected.json')
AT_ONCE = 6
FOLDER = os.environ.get('WORD_BREAK_FOLDER', REPO)   # another copy of the app, to compare with


def begin(app, game, **settings):
    """The menu with this game on it, ready to play"""
    switch, _, _, _ = players.GAMES[game]
    if game in ('say', 'words'): players.before_say(app)
    app.menu_only(**{switch: True}, **settings)


def finished(app, game):
    app.back_at_menu()
    left = app.left_running(); assert not left, f'left on after it finished: {left}'
    logged = set(app.logged()); names = players.GAMES[game][3]
    assert logged and logged <= names, f'saved in Progress as {logged or "nothing"}, not {names}'


# ---------------------------------------------------------------- the tests: each gets the app, and can return things to compare
# what each game is told when it starts (its level, its settings): kept to compare, as a setting that stops getting through is easy to miss
LISTEN_IN = """() => { window.toldGames = {};
  for (const name of Object.keys(window)) { const engine = window[name]; if (!engine || typeof engine !== 'object' || typeof engine.start !== 'function' || typeof engine.stop !== 'function' || name === 'LittleWorld') continue;
    const begin = engine.start; engine.start = function (options) { toldGames[name] = Object.fromEntries(Object.keys(options).filter(key => !['root', 'say', 'sfx', 'burst', 'onDone', 'glyph'].includes(key)).sort().map(key => [key, ['boolean', 'number'].includes(typeof options[key]) ? options[key] : Array.isArray(options[key]) ? 'list' : typeof options[key]])); return begin.apply(this, arguments); }; } }"""


def play(app, game, settings):
    begin(app, game, **settings); app.run(f'({LISTEN_IN})()')
    app.choose(game); players.GAMES[game][2](app); finished(app, game)
    line = app.run("(async () => (await getAll('log')).pop())()")
    return {'progress line': {'about': line['groupId'], 'has': sorted(line)}, 'told': app.run('toldGames')}


def leave(app, game):
    # Say the word is let off the reload: its speech model isn't ready again yet, so it isn't on the menu and the choice is cleared
    settings = players.GAMES[game][1][0]
    begin(app, game, **settings)
    app.run(f'({SLOW_STORAGE})()')
    for wait in (0, 60, 200, 1500):
        app.run("id => startChoice(id)", game); app.pause(wait)
        app.run("openPin('home')"); app.pause(900)
        assert not app.left_running(), f'still on under the PIN screen, opened after {wait} ms: {app.left_running()}'
        assert app.run('choice') == game, 'it forgot which game was picked'
        app.cancel_pin(); app.pause(100)
        assert app.run("current === 'home' && !!document.querySelector('.lgame')"), 'no menu after the PIN screen was closed'
    app.pause(1200); assert not app.left_running() and not app.run('!!quiz'), 'it started by itself after the PIN screen was closed'
    app.open()
    assert app.run('choice') == game or game in ('say', 'words'), 'a reload lets them out of a game they picked'
    app.run('id => startChoice(id)', game); app.run("openParent()"); app.pause(1500)
    assert not app.left_running(), f"still on behind the grown-ups' screen: {app.left_running()}"
    begin(app, game, **settings); app.choose(game); players.GAMES[game][2](app); finished(app, game)   # and it still works after all that


def little_world(app, game):
    settings = players.GAMES[game][1][0]
    if game in ('say', 'words'): players.before_say(app)
    app.hand_over(noMedia=False, rewardGames=True, funWorld=True, breakMode='interval', worldPlaySecs=10, worldPerBreak=1, **{players.GAMES[game][0]: True}, **settings)
    app.run("() => { startFun('world'); funSecs = 60; }")
    app.wait('funBreak && !!quiz', 15)
    app.run("openPin('game')"); app.pause(250); app.cancel_pin()   # a grown-up looks in, and goes away again
    app.wait("current === 'game' && !document.getElementById('quiz').classList.contains('hidden')", 10)
    one_question(app, game)
    app.wait('!funBreak && !quiz && !LittleWorld.paused', 40)
    assert not app.left_running(), f'left on under Little World: {app.left_running()}'
    assert set(app.logged()) <= players.GAMES[game][3]


def games_first(app, game):
    settings = players.GAMES[game][1][0]
    if game in ('say', 'words'): players.before_say(app)
    app.hand_over(noMedia=False, rewardGames=True, funWorld=True, breakMode='unlock', unlockGames=1, **{players.GAMES[game][0]: True}, **settings)
    app.tap_on('#unlockBtn')
    one_question(app, game)
    app.wait("unlocked && !quiz && !playOnly && current === 'home'", 40)
    assert not app.left_running(), f'left on behind the picker: {app.left_running()}'
    assert app.run("!document.querySelector('.ep.game').classList.contains('locked')"), "the picker didn't open"


def one_question(app, game):
    """In a break, a game of short questions is one of them (from the menu it's a few)"""
    if game == 'pick': players.play_pick(app, 1)
    elif game in ('say', 'words'): players.play_say(app, 1)
    else: players.GAMES[game][2](app)


def show_with_games(app):
    app.hand_over(noMedia=False, rewardMedia=True, breakMode='interval', interval=5, perBreak=2, gamePick=True, pickCount='2', introShow=False, autoNext=False)
    app.run("openParent('eps')")
    app.page.set_input_files('#fileVideos', os.path.join(HERE, 'short-clip.webm'))
    app.wait('videos.length === 1', 20); app.run("document.getElementById('handOver').click()"); app.pause(400)
    app.run('() => { S.interval = 5; }')
    app.tap_on('.ep[data-id]'); app.wait("current === 'player' && !video.paused", 10)
    app.wait('video.paused && !!quiz', 15); at = app.run('video.currentTime')
    players.play_pick(app, 2)
    app.wait('!quiz && !video.paused', 15); assert app.run('video.currentTime') >= at, "the show didn't carry on from where it was"
    app.wait("current === 'home'", 20)
    assert app.run("(async () => (await get('kv', 'recentPicks')).length)()") == 1, "it isn't counted as played"


def carries_on_after_games(app):
    """Several different games in a row, taking turns, with no menu"""
    app.hand_over(noMedia=True, pickGames=False, perBreak=1, gamePick=True, pickCount='2', gameNumbers=True, numL1=True, numL2=False, numL3=False, gameObjects=True, objL1=True, objL2=False, objL3=False)
    app.tap_on('#playBtn'); order = []
    for _ in range(4):
        app.wait('!!quiz', 20); name = app.run('quiz.game'); order.append(name)
        {'pick': lambda: players.play_pick(app, 1), 'numbers': lambda: players.play_lineup(app), 'objects': lambda: players.play_dots(app)}[name]()
        app.wait('started => !quiz || quiz.start !== started', 30, app.run('quiz && quiz.start'))
    assert order == ['pick', 'numbers', 'objects', 'pick'], f'the order was {order}'


def play_again(app):
    """The page after a game: a tap left over from the game does nothing, then the same game again, and the PIN screen over it"""
    app.menu_only(gameObjects=True, gamePiano=True, objL1=True, objL2=False, objL3=False); app.choose('objects'); players.play_dots(app)
    app.wait("!document.getElementById('scorePage').classList.contains('hidden')", 20); app.tap_on('[data-score="again"]'); app.pause(300)
    assert app.run('!quiz'), 'a tap as the page came up started a game'
    app.pause(700); app.tap_on('[data-score="again"]'); app.wait('DotIt.state && !DotIt.state.busy', 10)
    assert app.run("choice === 'objects' && document.getElementById('scorePage').classList.contains('hidden')"); players.play_dots(app)
    app.wait("!document.getElementById('scorePage').classList.contains('hidden')", 20); app.run("openPin('home')"); app.pause(300); app.cancel_pin(); app.pause(200)
    assert app.run("document.getElementById('scorePage').classList.contains('hidden') && document.querySelectorAll('.lgame:not(.locked)').length === 2"), 'the menu is not back after the PIN screen'


def sand_runs_out(app):
    """Spot the match: it ends when the sand has run out, with what they've found, and the sand stops under the PIN screen's cover"""
    app.menu_only(gameSpot=True, spotLevel='2', spotMins=0.5); app.choose('spot'); players.play_spot(app, 1); app.wait("SpotMatch._st().score === 1 && SpotMatch._st().state === 'run'", 15)
    left = app.run("() => { document.getElementById('quiz').classList.add('hidden'); return SpotMatch._st().left; }"); app.pause(1200)
    assert app.run("SpotMatch._st().left") > left - 200, 'the sand runs while nobody can see it'
    app.run("() => { document.getElementById('quiz').classList.remove('hidden'); SpotMatch._st().left = 3000; }"); app.wait("!document.getElementById('scorePage').classList.contains('hidden')", 20)
    assert '1 of 7' in app.run("document.getElementById('scorePage').textContent") and app.run("document.querySelectorAll('.scoreStars .won').length") == 1


def marbles_never_stick(app):
    """Marble tower, with no screen: marbles into every way in to every piece; then random towers, some with pieces taken out, turned
    round, swapped and undone while marbles are in them. Every marble gets to the ground, and everything that moves is ready again"""
    wrong = app.run("""() => {
      const { KINDS, FINISH, COLS, RUNS, DROPS, kindOf, makeWorld } = MarbleTower._lab, bad = [], any = list => list[Math.floor(Math.random() * list.length)], home = W => W.ms.every(W.resting);
      const waiting = { hold: s => s.go || s.a, bucket: s => s.tip || s.a, spring: s => s.fire || s.load, domino: s => s.on, shooter: s => !s.ready || s.fire, hammer: s => s.a !== 1 || s.go || s.fire, arm: s => !s.home, seesaw: s => Math.abs(s.a - s.down * 0.24) > 0.001 };
      const run = (W, secs, each) => { let t = 0; while (t < secs && !(t > 1 && !(each && each(t)) && home(W))) { W.step(1 / 120); t += 1 / 120; for (const m of W.ms) if (!(m.x > 0 && m.x < COLS && m.y > -1)) return 'a marble got out'; } return home(W) ? '' : 'a marble is stuck'; };
      const check = (W, added, what, problem) => { for (let i = 0; i < 600; i++) W.step(1 / 120);
        if (!problem && W.ms.length + W.collected !== added) problem = 'a marble was lost'; if (!problem && W.rescued) problem = 'a marble had to be rescued';
        for (const p of W.pieces) if (!problem && waiting[p.K.id] && waiting[p.K.id](p.st)) problem = p.K.id + " isn't ready again"; if (problem) bad.push(what + ': ' + problem); };
      for (const id in KINDS) for (const drop of RUNS[id] ? DROPS[RUNS[id][1]] : [0]) for (const [way] of kindOf(id, drop).feet) for (const f of [false, true]) for (const n of [1, 2, 9]) {
        const W = makeWorld(), p = W.put(id, { c: 1, y: 0, f, drop }); let added = 0; check(W, n, `${id} ${drop}, way in ${way}, ${n} marbles`, run(W, 150, () => added < n && (W.add(f ? p.K.w - way : 1 + way, 0, p) && added++, added < n))); }
      for (let k = 0; k < 250; k++) {
        const W = makeWorld(), ids = Object.keys(KINDS), runs = Object.keys(RUNS), grow = () => { const id = any(Math.random() < 0.35 ? runs : ids), at = any(W.places(id)); if (at) W.put(id, at); }; for (let i = Math.random() * 12; i > 0; i--) grow(); for (let c = 0; c < COLS; c++) W.setGround(c, any(Object.keys(FINISH)));
        const n = 4 + Math.floor(Math.random() * 20), edits = k % 2, hurry = k % 4 > 1 ? 5 + Math.random() * 20 : 1e9; let added = 0, was = null;   // hurry: when the end comes, and pieces stop holding marbles back
        const problem = run(W, 400, t => { if (t > hurry) W.patience = 1.2; if (added < n && Math.random() < 0.02) { const top = any(W.open); W.add(top ? top.c : 5, 0); added++; }
          if (edits && t < 20 && Math.random() < 0.01) { const what = Math.floor(Math.random() * 5), p = any(W.pieces); if (what === 0 && p) W.take(p); else if (what === 1 && p) W.flip(p); else if (what === 2) grow(); else if (what === 3) was = JSON.stringify(W.save()); else if (was) W.load(JSON.parse(was)); }
          return added < n || (edits && t < 20); });
        check(W, added, 'random tower ' + JSON.stringify(W.save().p), problem); }
      return bad; }""")
    assert not wrong, f'{len(wrong)} went wrong, the first: {wrong[0][:300]}'
    # a tower kept by an older version, from when there were 5 columns, is still there, in the middle
    kept = app.run("() => { const W = MarbleTower._lab.makeWorld(); W.load({ v: 1, p: [['pegs', 2, 0, 0, 1], ['shooter', 2, 2, 1, 2], ['slide', 0, 5, 0, 3]], g: [0, 0, 'xylo', 0, 'bowl'] }); return [W.pieces.map(p => [p.K.id, p.c, p.y, p.f]), W.ground.map(g => g.K.id).indexOf('xylo')]; }")
    assert kept == [[['pegs', 5, 0, False], ['shooter', 5, 1, True], ['slide', 3, 2.5, False]], 5], f'an older tower came back as {kept}'
def every_contraption(app):
    """Crazy contraptions: each machine's answer gets there, no machine does with any of its parts left out, and nothing overlaps"""
    wrong = app.run("""() => { const wrong = [];
      for (const m of Contraptions._all) {
        const all = m.gaps.map((_, i) => i); if (!Contraptions._run(m.id, all).won) wrong.push(m.id + " doesn't work");
        for (let some = 0; some < 2 ** all.length - 1; some++) { const parts = all.filter(i => some >> i & 1); if (Contraptions._run(m.id, parts).won) wrong.push(m.id + ' works with only ' + parts); }
        if (JSON.stringify(Contraptions._run(m.id, all)) !== JSON.stringify(Contraptions._run(m.id, all.slice().reverse()))) wrong.push(m.id + ' depends on the order the parts went in');
      }
      return wrong; }""")
    assert not wrong, '; '.join(wrong[:6])
    assert app.run("[1, 2, 3].map(level => Contraptions.list(level).length)") == [8, 8, 8]


def contraption_goes_wrong(app):
    """Crazy contraptions: GO with a part missing goes back to the start with nothing lost, GO again stops it, and then it can still be done"""
    app.menu_only(gameContraptions=True, contraptionLevel='2'); app.choose('contraptions'); app.wait("Contraptions._st() && Contraptions._st().mode === 'edit'")
    first = app.run('Contraptions._next()'); app.drag(first['from'], first['to'], 6); app.pause(600); app.tap_on('.contraptionGo'); app.wait("Contraptions._st().mode === 'run'", 3)
    other = app.run('Contraptions._next()'); app.drag(other['from'], other['to'], 6)
    assert app.run("Contraptions._st().pieces.filter(p => p.c !== null).length") == 1, 'a part went in while it was running'
    app.wait("Contraptions._st().mode === 'edit' && Contraptions._st().runs === 1", 30)
    assert app.run("Contraptions._st().pieces.filter(p => p.c !== null).length") == 1, "the part that was put in didn't stay"
    app.tap_on('.contraptionGo'); app.pause(900); app.tap_on('.contraptionGo'); app.wait("Contraptions._st().mode === 'edit'", 4)
    players.play_contraptions(app); app.wait("!document.getElementById('scorePage').classList.contains('hidden')", 20)
    assert app.run("document.querySelectorAll('.scoreStars .won').length") == 3, 'looking at it with parts missing counted against them'
def mouse_rules(app):
    """Push and squeak: the rules, on little mazes drawn here. m the mouse, x a crate, # brick, k a cat, c a cheese, ~ carpet, O the hole"""
    wrong = app.run("""() => { const wrong = [], Q = PushAndSqueak._rules, N = Q.C * Q.R, is = (what, got, want) => { if (Math.abs(got - want) > 0.021 * Math.abs(want) + 1e-9 || Number.isNaN(got)) wrong.push(`${what}: ${got}, not ${want}`); };
      const make = rows => { const cell = new Uint8Array(N).fill(1), map = { cell, crates: [], cheeses: [], cats: [], hole: 0, door: 1, plug: 1, left: true }; let mouse = 0;
        rows.forEach((row, y) => [...row].forEach((ch, x) => { const i = (y + 2) * Q.C + x; cell[i] = ch === '#' ? 1 : ch === '~' ? 2 : ch === 'O' ? 3 : 0; if (ch === 'x') map.crates.push(i); if (ch === 'c') map.cheeses.push(i); if (ch === 'k') map.cats.push(i); if (ch === 'm') mouse = i; if (ch === 'O') map.hole = i; }));
        if (!map.cheeses.length) { map.cheeses.push(N - 1); cell[N - 1] = 0; }
        const w = Q.makeWorld(map, { rnd: Q.random(5) }); Object.assign(w.mouse, { i: mouse, to: mouse, px: mouse % Q.C, py: Math.floor(mouse / Q.C), state: 'on' }); w.out = true; w.at = (x, y) => (y + 2) * Q.C + x; w.heard = [];
        w.go = (secs, until) => { let t = 0; while (t < secs && !(until && until())) { Q.step(w, 0.005); t += 0.005; w.heard.push(...w.news.map(n => n.what)); w.news = []; } return t; }; return w; };
      const time = (rows, pull, held) => { const w = make(rows); w.mouse.held = Array(held).fill(0); const did = Q.shift(w, 0, pull); return [did, w.go(5, () => !w.mouse.act), w]; };
      const [one, quick, w1] = time(['mx    ~'], false, 0), [two, slow, w2] = time(['mxx   ~'], false, 0), [pull, back, w3] = time([' mx   ~'], true, 0), [three, , w4] = time(['mxxx  ~'], false, 0);
      if (one !== 'push' || w1.crates[0].i !== w1.at(2, 0) || w1.mouse.i !== w1.at(1, 0)) wrong.push('one crate is not pushed one square, with the mouse behind it');
      if (two !== 'push' || w2.crates[0].i !== w2.at(2, 0) || w2.crates[1].i !== w2.at(3, 0)) wrong.push('two in a row are not pushed together'); is('pushing two, against one', slow / quick, 2);
      if (pull !== 'pull' || w3.crates[0].i !== w3.at(1, 0) || w3.mouse.i !== w3.at(0, 0)) wrong.push('one is not pulled'); is('pulling one, against pushing one', back / quick, 2);
      if (three !== 'heavy' || w4.crates.some((c, n) => c.i !== w4.at(n + 1, 0)) || w4.mouse.i !== w4.at(0, 0)) wrong.push('three in a row moved');
      if (Q.shift(make(['mx#']), 0, false) !== 'wall' || Q.shift(make(['mx~']), 0, false) !== 'wall' || Q.shift(make(['mxk']), 0, false) !== 'wall') wrong.push('a crate went into brick, onto the carpet or onto a cat');
      const row = make([' mxx ']); Q.shift(row, 0, true); row.go(1); if (row.crates[1].i !== row.at(3, 0)) wrong.push('pulling moved two');
      // carrying
      const run = held => { const w = make(['m                    ']); w.mouse.held = Array(held).fill(0); Q.goTo(w, w.at(20, 0)); return w.go(60, () => w.mouse.i === w.at(20, 0)); }; const empty = run(0); let before = empty;
      for (let held = 1; held <= 6; held++) { const t = run(held); if (t <= before * 1.05) wrong.push('no slower with ' + held); before = t; } is('running with nothing', empty, 20 / Q.RUN);
      for (const kind of Q.CATS) if (kind.chase >= Q.RUN * Q.LOAD[1] || kind.chase <= Q.RUN * 0.5) wrong.push(kind.id + "'s speed");
      if (time(['mx    ~'], false, 2)[1] <= quick * 1.1) wrong.push('pushing is no slower with cheese');
      // seeing
      const see = rows => { const w = make(rows.map((row, y) => y ? row : row + ' '.repeat(21 - row.length))), c = w.cats[0]; c.dir = 2; c.t = 99; c.turn = 99; w.go(0.2); if (c.state === 'sleep') wrong.push('asleep, so it proves nothing: ' + rows[0]); return c.state === 'alert'; };
      if (!see(['m        k'])) wrong.push('a cat does not see along a row'); if (see(['m   x    k'])) wrong.push('a cat sees through a crate'); if (see(['m   #    k'])) wrong.push('a cat sees through brick'); if (see(['m         ', '      k   '])) wrong.push('a cat sees round a corner'); if (see(['O~m~      k']) !== false) wrong.push('a cat sees into the safe room');
      const behind = make(['m     k              ']); Object.assign(behind.cats[0], { dir: 0, t: 99, turn: 99 }); behind.go(0.2); if (behind.cats[0].state !== 'rest') wrong.push('a cat sees behind it');
      // and a crate pushed across in front of it hides the mouse
      const hide = make(['    m                ', '#x###################', '#    ################']); hide.cats.length = 0; if (!Q.sees(hide, hide.at(9, 0), hide.at(1, 0))) wrong.push('the row is not clear'); hide.mouse.i = hide.mouse.to = hide.at(1, 2); hide.mouse.py = 4; hide.mouse.px = 1; Q.shift(hide, 3, false); hide.go(1); if (Q.sees(hide, hide.at(9, 0), hide.at(0, 0))) wrong.push('a crate pushed into the way hides nothing');
      // chased, it gets round two corners in time: the cat goes to where it was last seen, looks about, and gives up
      const lost = make(['k    m  ', '####### ', '####### ', '        ', ' #######', '         O~          ']); Object.assign(lost.cats[0], { dir: 0, t: 99, turn: 99 }); lost.go(0.1); const seen = lost.cats[0].state; lost.mouse.held = []; Q.goTo(lost, lost.at(6, 5)); let looked = false; lost.go(25, () => { looked = looked || lost.cats[0].state === 'look'; return looked && lost.cats[0].state === 'walk'; }); if (seen !== 'alert' || !lost.heard.includes('chase') || !looked || lost.caught) wrong.push(`the chase: ${seen}, ${looked ? 'looked about' : 'never looked about'}, caught ${lost.caught}`);
      // shut in: asleep; let out: awake
      const den = make(['#####~#    ', '#k x m     ', '#####~#    ']); den.cats[0].t = 99; den.cats[0].dir = 3; den.go(0.3); if (den.cats[0].state !== 'sleep' || !den.heard.includes('night')) wrong.push('a cat shut in does not sleep');
      Q.goTo(den, den.at(4, 1)); den.go(2); Q.shift(den, 2, true); den.go(0.3); if (den.cats[0].state !== 'sleep') wrong.push('it woke while still shut in'); den.go(1); Q.goTo(den, den.at(6, 0)); 
      const out = make(['           ', ' kxm       ', '           ']); out.cats[0].t = 99; for (const y of [0, 2]) for (const x of [0, 1, 2]) out.cell[out.at(x, y)] = 1; out.changed = true; out.go(0.3); const slept = out.cats[0].state; out.cell[out.at(1, 0)] = out.cell[out.at(2, 0)] = 0; out.changed = true; out.go(0.1); if (slept !== 'sleep' || out.cats[0].state !== 'wake') wrong.push('a cat let out does not wake: ' + slept + ', ' + out.cats[0].state);
      // caught: what it held stays there, what's home stays home, crates stay, and a mouse comes out of the hole
      const gone = make(['O~~   m  x  ', '###### #### ', '###### #### ', '######     k']); gone.total = 9; gone.home = [5]; gone.mouse.held = [0, 1, 2]; Object.assign(gone.cats[0], { i: gone.at(4, 0), to: gone.at(4, 0), px: 4, py: 2, state: 'chase', wind: 9, seen: gone.at(6, 0) });
      gone.go(3, () => gone.heard.includes('gulp')); const fell = gone.loose.map(q => q.i).filter(i => i !== N - 1);
      if (gone.caught !== 1 || !fell.includes(gone.at(6, 0)) || new Set(fell).size !== 3 || fell.some(i => Math.abs(i % Q.C - 6) + Math.abs(Math.floor(i / Q.C) - 2) > 2)) wrong.push('the cheese is not left where it was caught: ' + fell);
      if (gone.mouse.held.length || gone.home.join() !== '5' || gone.crates[0].i !== gone.at(9, 0)) wrong.push('something else was lost when it was caught');
      const wait = gone.go(5, () => gone.mouse.state === 'on'); if (gone.mouse.i !== gone.map.hole || wait > 2.5 || gone.cats[0].state === 'chase') wrong.push('no new mouse came out of the hole in time');
      // a crate pushed onto a cheese flips it to the mouse; cheese is safe at home
      const flip = make(['O~~  mxc ']); flip.total = 2; Q.shift(flip, 0, false); flip.go(1); if (flip.mouse.held.length !== 1) wrong.push('the cheese was not flipped over'); Q.goTo(flip, flip.map.hole); flip.go(5); if (flip.home.length !== 1) wrong.push('it did not get home');
      // shut in for good by crates that can't be moved: one falls to bits
      const walled = make(['O~~##########', '######m xxx c', '#############']); walled.cell[walled.at(6, 0)] = 1; walled.crates.forEach(c => c); walled.go(8); if (!walled.heard.includes('crack')) wrong.push('shut in by three crates, and nothing helps');
      return wrong; }""")
    assert not wrong, '; '.join(wrong)


def mouse_touches(app):
    """Push and squeak by touch: a tap pushes, holding a drag keeps going with another finger on the screen, and it can be let go; then pause"""
    app.run("() => { const begin = PushAndSqueak.start; PushAndSqueak.start = options => begin({ ...options, seed: 1 }); }")
    app.menu_only(gameMouse=True, mouseLevel='0'); app.choose('mouse'); app.wait('PushAndSqueak._st() && PushAndSqueak._st().begun')
    still = "(() => { const m = PushAndSqueak._st().w.mouse; return m.state === 'on' && !m.act && m.to === m.i && !m.path.length; })()"
    plug = "(() => { const s = PushAndSqueak._st(), c = s.w.crates.find(c => c.id === %s); return [(c.px + 1) * s.u - s.cam.x, (c.py + 1) * s.u - s.cam.y, c.i]; })()"
    app.wait(still); door = app.run("PushAndSqueak._st().w.crateAt[PushAndSqueak._st().w.map.plug]"); way = app.run("PushAndSqueak._st().w.map.left ? 1 : -1"); crate = lambda: app.run(plug % door); size = app.run('PushAndSqueak._st().u')
    was = crate(); app.tap(*was[:2]); app.pause(500); app.wait(still); assert crate()[2] == was[2] + way, 'a tap did not push it one square'
    was = crate(); app.tap(was[0], was[1]); app.pause(500); app.wait(still); assert crate()[2] == was[2] + way
    was = crate(); x, y = was[:2]; app.finger('touchStart', (x, y))   # now back again: pulled, with a hand coming to rest on the screen
    for step in range(1, 7): app.finger('touchMove', (x - way * size * step * 0.12, y))
    app.finger('touchStart', (x - way * size * 0.72, y), (640, 780)); app.pause(2000)
    app.wait('([id, want]) => PushAndSqueak._st().w.crates[id].i === want', 10, [door, was[2] - 2 * way]); app.pause(900); assert crate()[2] == was[2] - 2 * way, 'it should stop at the carpet'
    app.finger('touchEnd'); app.wait(still)
    resting = crate()[2]; app.pause(700); assert crate()[2] == resting, 'it went on moving after the finger lifted'
    app.run('PushAndSqueak.pause()'); t = app.run('PushAndSqueak._st().t'); app.pause(300); assert app.run('PushAndSqueak._st().t') == t; app.run('PushAndSqueak.resume()'); app.pause(300); assert app.run('PushAndSqueak._st().t') > t
    app.run('stopGames()'); assert app.run('!PushAndSqueak._st()') and not app.left_running()


def quick_cards(app):
    """Memory game: a third card straight away covers the last two"""
    app.menu_only(gameMemory=True, memPairs=3); app.choose('memory'); app.wait("document.querySelector('.mm .deck')", 30); app.pause(700); app.tap_on('.mm .deck')
    app.wait("MemoryGame._st().cards.length && !MemoryGame._st().busy", 20)
    at = app.run("""() => { const all = MemoryGame._st().cards, one = all[0], two = all.find(c => c.p !== one.p), three = all.find(c => c !== one && c !== two);
      return [one, two, three].map(c => { const r = c.el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); }""")
    for card in at: app.tap(*card); app.pause(60)
    assert app.run("MemoryGame._st().open.length === 1 && document.querySelectorAll('.mcard.up').length === 1"), 'the last two are still up'


def game_folders(app):
    """The menu with every game on is folders; they open, close and play; a few games are shown without folders"""
    players.before_say(app); every = {switch: True for switch, *_ in players.GAMES.values()}
    app.menu_only(**{**every, 'gamePiano': True}, objL1=True, objL2=False, objL3=False)
    seen = app.run("""() => { const all = [...document.querySelectorAll('#episodes .ep')], out = []; for (const tile of all) { if (tile.dataset.folderId) { openGameFolder(tile.dataset.folderId); out.push(...[...document.querySelectorAll('#folderOpen .lgame')].map(g => g.dataset.gameId)); closeGameFolder(); } else out.push(tile.dataset.gameId); } return [all.length, out.sort()]; }""")
    assert seen == [7, sorted(players.GAMES)], f'not every game can be reached from the menu: {seen}'
    hidden = "document.getElementById('folderOpen').classList.contains('hidden')"
    app.tap_on('[data-folder-id="drawing"]'); app.pause(500); assert not app.run(hidden), "the folder didn't open"
    app.tap(8, 400); app.pause(200); assert app.run(hidden), "a tap outside didn't close it"
    app.tap_on('[data-folder-id="drawing"]'); app.pause(400); app.tap_on('.folderShut'); app.pause(200); assert app.run(hidden), "the ✕ didn't close it"
    app.tap_on('[data-folder-id="drawing"]'); app.pause(400); app.run("openPin('home')"); app.pause(200); app.cancel_pin(); app.pause(200); assert app.run(hidden), 'still open after the PIN screen'
    app.choose('objects'); app.wait('DotIt.state && !DotIt.state.busy')
    app.run("openPin('home')"); app.pause(200); app.cancel_pin(); app.pause(200)
    assert app.run("[...document.querySelectorAll('#episodes .ep')].map(tile => tile.dataset.gameId)") == ['objects'], 'it has to be only the game to finish'
    app.choose('objects'); players.play_dots(app); app.back_at_menu(); assert app.run("document.querySelectorAll('#episodes .ep').length") == 7
    app.choose('piano'); app.wait('Piano._st()')   # the only one of its kind: no folder
    app.menu_only(gameObjects=True, gameShapes=True, gamePiano=True); assert app.run("document.querySelectorAll('#episodes .lgame').length") == 3
    # the grown-ups' list: a kind's tick turns all its games on or off
    app.run("openParent('games')"); app.wait("document.querySelectorAll('.gcard').length === GAMES.length")
    box = "document.querySelector('[data-allof=drawing]')"; assert app.run(f'{box}.indeterminate'), 'two of four on should show as some'
    app.run(f'{box}.click()'); app.pause(400); assert app.run("GAMES.filter(game => game.folder === 'drawing').every(game => S[game.key]) && !S.gamePuzzle")
    app.run(f'{box}.click()'); app.pause(400); assert app.run("GAMES.filter(game => game.folder === 'drawing').every(game => !S[game.key]) && S.gamePiano")


def lit_after_wrong_key(app):
    """Piano: a key they pressed by mistake still goes yellow when it's the one to play"""
    app.menu_only(gamePiano=True, pianoTunes=1); app.choose('piano'); app.wait('Piano._st() && Piano._st().turn')
    for _ in range(4):
        later = app.run("() => { const s = Piano._st(), now = s.steps[s.at][0] % 7, i = s.steps.findIndex((step, n) => n > s.at && step[0] % 7 !== now); return i < 0 ? null : [i, s.steps[i][0]]; }")
        if not later: break
        app.tap_on(f'.pn .key[data-i="{later[1]}"]'); app.pause(80)   # a mistake now, and the right one in a moment
        while app.run('Piano._st().at') < later[0]: app.tap_on('.pn .key.lit'); app.pause(60)
        plain = app.run("[...document.querySelectorAll('.pn .w.lit')].filter(key => getComputedStyle(key).animationName !== 'pnLit').length")
        assert app.run("document.querySelectorAll('.pn .w.lit').length") > 0 and not plain, 'the next key is not yellow'


def one_after_another(app):
    """Every game with an engine, one after another in one sitting: each is laid out as it is when it's the only one played"""
    ids = [game for game in players.GAMES if game not in ('pick', 'say', 'words')]; every = {players.GAMES[game][0]: True for game in ids}
    laid_out = """() => { const seen = {}; for (const e of document.querySelector(gameOfId(choice).place).querySelectorAll('*')) { const name = String(e.className.baseVal ?? e.className).split(' ')[0]; if (name && !(name in seen)) { const c = getComputedStyle(e); seen[name] = [c.position, c.borderRadius].join(' '); } } return seen; }"""
    def look(game):
        app.menu_only(**every); app.run('id => startChoice(id)', game); app.wait('quiz && quiz.ready', 20); app.pause(250)
        seen = app.run(laid_out); app.run('stopGames()'); return seen
    alone = {}
    for game in ids: app.open(); alone[game] = look(game)
    for order in (ids, ids[::-1]):
        app.open()
        for game in order:
            now = look(game); wrong = [name for name in now if name in alone[game] and now[name] != alone[game][name]]
            assert not wrong, f'{game} is laid out differently after the others: {wrong[:5]}'


def quick_sounds(app):
    """The app's little sounds and a recorded voice line all start the quick way: starting one as a file freezes an iPad"""
    app.run("""() => { window.filesStarted = 0; const real = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { filesStarted++; return real.call(this); }; }""")
    app.menu_only(gameSlide=True, gameMemory=True); app.tap(5, 400); app.pause(300)
    took = app.run("""async () => {
      const rate = 8000, n = rate / 2, v = new DataView(new ArrayBuffer(44 + n * 2)), str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));   // half a second of a hum
      str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
      for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(i / 5) * 3000, true);
      const clip = new Blob([v.buffer], { type: 'audio/wav' }); tone([660, 880]);
      const t = performance.now(); await playBlob(clip); const whole = performance.now() - t;
      const t2 = performance.now(), cut = playBlob(clip); await sleep(100); stopSpeech(); await cut; return [whole, performance.now() - t2]; }""")
    assert 400 < took[0] < 3000 and took[1] < 450, f'a recorded line took {took[0]:.0f} ms, and one that was stopped {took[1]:.0f}'
    assert app.run('filesStarted') == 0, 'a sound was started as a file'


def speed_check(app):
    """The speed check: counts what's running, notes a slow touch with what was on, goes red for a second game or a second copy of the app, and the report says so"""
    app.menu_only(gameObjects=True, gameMemory=True, memPairs=3); app.pause(1200)
    readout = "document.getElementById('speedReadout').textContent"; assert app.run(readout).startswith('0 on'), app.run(readout)
    app.choose('memory'); app.wait("document.querySelector('.mm .deck')", 30); app.pause(1200); assert app.run(readout).startswith('1 on'), app.run(readout)
    app.run("() => document.addEventListener('pointerdown', () => { const until = performance.now() + 350; while (performance.now() < until); }, { once: true, capture: true })")
    app.tap_on('.mm .deck'); app.wait('speedLog.length > 0', 5)
    assert app.run("speedLog[0].ms >= 300 && speedLog[0].worked >= 300 && speedLog[0].on[0] === 'memory' && document.getElementById('speedReadout').className === 'bad'"), app.run('JSON.stringify(speedLog[0])')
    other = app.context.new_page(); other.goto(app.site + 'index.html'); app.run("new BroadcastChannel('wordBreakCopies').postMessage({ ask: true })"); app.wait('speedCopies === 2', 40); other.close()
    app.pause(3200); app.open(); assert app.run('speedLog.length') > 0, 'the slow moments are lost when the app is closed'
    app.run("openParent('set')"); app.pause(400); report = app.run("document.getElementById('speedText').value")
    assert 'on: memory' in report and 'Speech models in memory: none' in report and app.run("document.getElementById('speedReadout').classList.contains('hidden')"), report[:600]
    app.run("document.getElementById('speedPhotoBtn').click()"); app.wait("document.getElementById('speedNewest').textContent === 'NEWEST'", 8)
    assert app.run("(() => { const p = document.getElementById('speedPage'); return p.scrollHeight <= p.clientHeight && p.scrollWidth <= p.clientWidth; })()"), "the report to photograph doesn't fit on the screen"
    app.run("document.getElementById('speedPage').click()"); assert app.run("!document.getElementById('speedPage')")


def one_at_a_time(app):
    """Starting any engine stops every other"""
    app.menu_only(gameNumbers=True); app.choose('numbers'); app.wait('NumberBugs.state')
    app.run("breakGame = 'slide'; nextQuestion()"); app.wait('Playground._st()', 5)
    assert app.run('!NumberBugs.state'), 'the number game was still on under the playground'
    app.run("breakGame = 'piano'; nextQuestion()"); app.wait('Piano._st()', 5); assert app.run('!Playground._st()'), 'the playground was still on under the piano'
    app.run('stopGames()'); assert not app.left_running()


def two_corners(app):
    """A grown-up gets in by holding two corners, with the PIN; the wrong PIN doesn't work"""
    app.menu_only(gamePiano=True); app.choose('piano'); app.wait('Piano._st()')
    w, h = app.screen['width'], app.screen['height']
    app.finger('touchStart', (20, 20)); app.finger('touchStart', (20, 20), (w - 20, h - 20)); app.pause(2300); app.finger('touchEnd')
    assert app.run('current') == 'pin', "holding the corners didn't open the PIN screen"
    for key in '9999': app.tap_on(f'#pinPad [data-k="{key}"]')
    app.pause(500); assert app.run('current') == 'pin', 'the wrong PIN got in'
    for key in app.run('String(S.pin)'): app.tap_on(f'#pinPad [data-k="{key}"]')
    app.pause(300); assert app.run('current') == 'parent', "the right PIN didn't get in"
    assert not app.left_running() and app.run('choice') == 'piano'


def new_release(app):
    """An update arrives on the next open, works with no internet, and half an update opens the last complete one"""
    def copy_of(name, **changes):
        folder = tempfile.mkdtemp() + '/app'; shutil.copytree(FOLDER, folder, ignore=shutil.ignore_patterns('.git', 'tools', 'packs'))
        def change(file, find, put):
            text = open(f'{folder}/{file}').read(); changed = re.sub(find, put, text, flags=re.M); assert changed != text, file; open(f'{folder}/{file}', 'w').write(changed)
        change('sw.js', r'const V = \d+', f'const V = {name}'); change('index.html', r'\.js\?v=\d+', f'.js?v={name}'); change('index.html', r"^const APP_VERSION = '.*'", f"const APP_VERSION = 'test {name}'")
        change('app/game-list.js', "name: 'Piano'", f"name: 'Piano {name}'"); return folder
    version = lambda: app.run("[APP_VERSION, GAMES.find(game => game.id === 'piano').name]")
    settled = lambda number: (app.wait("async number => (await caches.keys()).includes('wordbreak-v' + number) && !!navigator.serviceWorker.controller && (await navigator.serviceWorker.getRegistration()).active?.state === 'activated'", 30, number), app.pause(1500))
    try:
        app.folder = first = copy_of(9001); app.open(); app.run("navigator.serviceWorker.register('sw.js')"); settled(9001)
        app.open(); assert version() == ['test 9001', 'Piano 9001'], version()
        app.folder = copy_of(9002); QuietServer.refuse = ('game-list.js',)   # half of it arrives
        app.open(); app.wait("typeof GAMES !== 'undefined'"); assert version() == ['test 9001', 'Piano 9001'], f'half an update: {version()}'
        assert 'saved' not in app.page.url, app.page.url
        # and with no saved copy to fall back on, it opens by itself once the files can be had
        app.run("navigator.serviceWorker.getRegistration().then(r => r.unregister())"); app.page.goto(app.site + 'index.html'); app.pause(1500); QuietServer.refuse = ()
        app.wait("typeof GAMES !== 'undefined' && typeof S !== 'undefined' && S.v && words.length > 5", 25); assert version() == ['test 9002', 'Piano 9002'], f'on its own: {version()}'
        app.folder = first; app.open(); app.run("navigator.serviceWorker.register('sw.js')"); settled(9001); app.open(); app.folder = copy_of(9002)
        QuietServer.refuse = ('',)   # no internet
        app.open(); assert version() == ['test 9001', 'Piano 9001'], f'no internet: {version()}'
        app.menu_only(gamePiano=True); app.choose('piano'); players.play_piano(app); app.back_at_menu()
        QuietServer.refuse = ()
        app.open(); assert version() == ['test 9002', 'Piano 9002'], f"the update didn't come: {version()}"
        app.run("navigator.serviceWorker.getRegistration().then(r => r.update())"); settled(9002); app.open()
        QuietServer.refuse = ('',); app.open(); assert version() == ['test 9002', 'Piano 9002'], f'no internet after the update: {version()}'
    finally: QuietServer.refuse = ()
    app.errors[:] = [error for error in app.errors if 'not defined' not in error and 'before initialization' not in error]   # the half that arrived complains before the saved copy opens


def grown_ups_controls(app):
    """Ticks and boxes on the Learning games tab are kept"""
    app.run("openParent('games')"); app.wait("document.querySelectorAll('.gcard').length === GAMES.length && !!document.querySelector('.gcard .gset .settings')")
    app.run("() => { document.querySelectorAll('.gset').forEach(more => more.open = true); }")
    wrong = app.run("""async () => {
      const bad = [], change = async box => { box.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(done => setTimeout(done, 25)); };
      for (const box of document.querySelectorAll('#gameList [data-game]')) { const was = S[box.dataset.game]; box.checked = !box.checked; await change(box); const kept = (await get('kv', 'settings'))[box.dataset.game]; if (kept === was) bad.push(box.dataset.game); }
      for (const box of document.querySelectorAll('#gameList [data-k], #gamesForm [data-k]')) {
        const name = box.dataset.k, was = JSON.stringify(S[name]);
        if (box.type === 'checkbox') box.checked = !box.checked; else if (box.tagName === 'SELECT') box.selectedIndex = (box.selectedIndex + 1) % box.options.length; else if (box.type === 'number') box.value = (+box.value || 0) + (name === 'sayWorkers' && +box.value > 2 ? -1 : 1); else box.value += ' x';
        await change(box); if (JSON.stringify((await get('kv', 'settings'))[name]) === was && !(box.tagName === 'SELECT' && box.options.length < 2)) bad.push(name);
      }
      return bad; }""")
    assert not wrong, f"changing these did nothing: {wrong}"


def old_settings(app, name, settings, more):
    app.run("""async ([settings, more]) => { await put('kv', settings, 'settings'); for (const key in more) await put('kv', more[key], key); }""", [settings, more])
    app.open(); app.pause(300)
    after = app.run("(async () => ({ settings: await get('kv', 'settings'), ready: gamesOn(), choice }))()")
    begins = app.run("GAMES.length") > 0; assert begins
    return {'settings after': {key: after['settings'][key] for key in sorted(after['settings'])}, 'games on': after['ready'], 'game picked': after['choice']}


def same_screens(app):
    """Everything there is to read: settings, games, spoken lines and each grown-ups' screen"""
    app.page.clock.set_fixed_time('2026-06-15T10:00:00Z')
    players.before_say(app)
    seen = app.run("""async () => {
      for (const game of GAMES) S[game.key] = true;
      const names = new Set(GAMES.map(game => game.id).concat('picktrain', 'hundred', 'drawnum', 'drawlet', 'drawsmall'));
      session = null; await put('kv', [{ id: 's1', start: Date.now() - 9e5, end: Date.now(), excluded: false }], 'sessions');
      let n = 0; for (const game of names) await put('log', { t: Date.now() - 1000 * ++n, sessionId: 's1', wordId: game + '1', word: '1', groupId: game, wrong: 0, picks: [], ms: 4000, episode: null, game });
      const tidy = html => { let text = html; mediaFolders.forEach((folder, i) => text = text.split(folder.id).join('folder' + i)); return text.replace(/blob:[^"')]+/g, 'blob').replace(/>\\s+</g, '>\\n<').replace(/></g, '>\\n<').trim().split('\\n'); };
      const screens = {};
      openParent();
      for (const tab of document.querySelectorAll('#parent .tab')) { tab.click(); await new Promise(done => setTimeout(done, 900)); screens[tab.textContent] = tidy(document.querySelector(`#parent .pane[data-pane="${tab.dataset.tab}"]`).innerHTML); }
      document.getElementById('handOver').click();
      Object.assign(S, { noMedia: true, pickGames: true }); renderHome(); const menu = tidy(document.getElementById('home').innerHTML).filter(line => !/data:image/.test(line));
      S.pickGames = false; renderHome(); const button = tidy(document.getElementById('home').innerHTML);
      Object.assign(S, { noMedia: false, rewardGames: true, breakMode: 'unlock' }); renderHome(); const picker = tidy(document.getElementById('home').innerHTML).filter(line => !/data:image/.test(line));
      return { 'default settings': DEFAULTS, 'games': GAMES.map(({ key, id, img, name, icon, short, note, kind }) => ({ key, id, img, name, icon, short, note, kind })),
        'order they take turns in': gamesOn(), 'spoken lines to record': phrasesInUse().map(line => `${line.where}: ${line.text}`), 'words': words.length, 'groups': wordGroups.map(group => group.id),
        'screens': { ...screens, 'the menu': menu, 'games only': button, 'games first': picker } };
    }""")
    seen['screens'] = {name: [re.sub(r'name="(r_\w+)_\w+"', r'name="\1"', line) for line in lines] for name, lines in seen['screens'].items()}
    seen['screens'] = {name: [re.sub(r'\d{1,2} \w{3} \d{4}, \d{1,2}:\d\d [ap]m', '(date)', re.sub(r'[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}', '(id)', line)) for line in lines] for name, lines in seen['screens'].items()}
    return seen


def every_test():
    tests = {}
    for game, (switch, setups, player, names) in players.GAMES.items():
        for settings in setups:
            told = ', '.join(f'{name} {value}' for name, value in settings.items() if value is not False)
            tests[f'play {game}' + (f' ({told})' if told else '')] = (play, (game, settings))
        tests[f'leave {game}'] = (leave, (game,))
        tests[f'places {game} in Little World'] = (little_world, (game,))
        tests[f'places {game} before games first'] = (games_first, (game,))
    tests['places games during a show'] = (show_with_games, ())
    tests['places taking turns'] = (carries_on_after_games, ())
    tests['places an update, half an update and no internet'] = (new_release, ())
    tests['play from folders'] = (game_folders, ())
    tests['play piano, yellow after a wrong key'] = (lit_after_wrong_key, ())
    tests['play every game in one sitting'] = (one_after_another, ())
    tests['settings speed check'] = (speed_check, ())
    tests['settings quick sounds'] = (quick_sounds, ())
    tests['play again'] = (play_again, ())
    tests['play spot, the sand runs out'] = (sand_runs_out, ())
    tests['play marbles, none lost or stuck'] = (marbles_never_stick, ())
    tests['play contraptions, every machine'] = (every_contraption, ())
    tests['play contraptions, one that goes wrong'] = (contraption_goes_wrong, ())
    tests['play mouse, the rules'] = (mouse_rules, ())
    tests['play mouse, by touch'] = (mouse_touches, ())
    tests['play bunny, the rules'] = (bunny_rules, ())
    tests['play stack, the rules'] = (stack_rules, ())
    tests['play rows, the rules'] = (rows_rules, ())
    tests['play crew, the rules'] = (crew_rules, ())
    tests['play world, an old save'] = (world_old_save, ())
    tests['play world, building by touch'] = (world_building, ())
    tests['play world, belts and mills'] = (world_belts, ())
    tests['play world, belts by touch'] = (world_belts_by_touch, ())
    tests['play world, bundles and machines'] = (world_machines, ())
    tests['play world, the people'] = (world_people, ())
    tests['places Little World on the menu'] = (world_on_the_menu, ())
    tests['play world, interrupted'] = (world_interrupted, ())
    tests['play factory, the rules'] = (factory_rules, ())
    tests['play robot, the rules'] = (robot_rules, ())
    tests['play diver, the rules'] = (diver_rules, ())
    tests['play memory, quick taps'] = (quick_cards, ())
    tests['leave one game at a time'] = (one_at_a_time, ())
    tests['leave two corners and the PIN'] = (two_corners, ())
    tests["settings grown-ups' controls"] = (grown_ups_controls, ())
    with open(os.path.join(HERE, 'old-settings.json')) as file:
        for name, old in json.load(file).items(): tests[f'settings from {name}'] = (old_settings, (name, old['settings'], old['saved']))
    tests['same screens'] = (same_screens, ())
    return tests


def run_one(name):
    test, given = every_test()[name]; started = time.time(); app = App(FOLDER); problem, seen = None, None
    try:
        with app:
            try: seen = test(app, *given)
            except Exception as error:
                where = [line for line in traceback.format_exc().splitlines() if 'line ' in line and '/tools/' in line][-1].strip()
                problem = f'{type(error).__name__}: {str(error).splitlines()[0]}  ({where.split("/tools/")[-1]})'
                try: os.makedirs('/tmp/word-break-tests', exist_ok=True); app.picture('/tmp/word-break-tests/' + re.sub(r'\W+', '-', name) + '.png')
                except Exception: pass
        if app.errors: problem = (problem + '; ' if problem else '') + 'errors in the page: ' + ' | '.join(sorted(set(app.errors))[:3])
    except Exception as error: problem = problem or f'the browser stopped: {error}'
    return name, problem, seen, time.time() - started


def just_open():
    try:
        with App(FOLDER): return None
    except Exception as error: return str(error)


def differences(was, now, where=''):
    if type(was) is dict and type(now) is dict:
        for key in list(was) + [key for key in now if key not in was]:
            if key not in now: yield f'{where}{key}: gone'
            elif key not in was: yield f'{where}{key}: new: {str(now[key])[:120]}'
            else: yield from differences(was[key], now[key], f'{where}{key} > ')
    elif type(was) is list and type(now) is list and was != now:
        import difflib
        text = lambda things: [json.dumps(thing, ensure_ascii=False, sort_keys=True) for thing in things]
        for line in list(difflib.unified_diff(text(was), text(now), lineterm='', n=0))[2:]:
            if not line.startswith('@@'): yield f'{where}{line[:220]}'
    elif was != now: yield f'{where[:-3]}: was {str(was)[:100]}, now {str(now)[:100]}'


def main():
    words = [word for word in sys.argv[1:] if not word.startswith('--')]; tests = list(every_test())
    if '--list' in sys.argv: print('\n'.join(tests)); return 0
    chosen = [name for name in tests if not words or any(word.lower() in name.lower() for word in words)]
    expected = json.load(open(EXPECTED)) if os.path.exists(EXPECTED) else {}
    # every game in the app has a player here
    app_games = set()
    failed, now = [], {}
    started = time.time()
    with concurrent.futures.ProcessPoolExecutor(1) as pool: opened = pool.submit(just_open).result()
    if opened: print('FAIL  ' + opened); return 1
    with concurrent.futures.ProcessPoolExecutor(AT_ONCE) as pool:
        for name, problem, seen, seconds in pool.map(run_one, chosen):
            if problem:   # once more on its own, as a slow moment can upset one: it has to be the same twice to count
                again = pool.submit(run_one, name).result(); problem, seen = again[1], again[2]; note = ' (second go)' if not problem else ''
            else: note = ''
            if seen is not None: now[name] = seen
            if seen is not None and not problem and '--update' not in sys.argv:
                changes = list(differences(expected.get(name, {}), seen))
                if changes: problem = 'not the same as before:\n        ' + '\n        '.join(changes[:12]) + (f'\n        and {len(changes) - 12} more' if len(changes) > 12 else '')
            if name == 'same screens' and seen: app_games = {game['id'] for game in seen['games']}
            print(f'{"FAIL" if problem else "ok":4}  {name}{note}  {seconds:.0f}s' + (f'\n      {problem}' if problem else ''), flush=True)
            if problem: failed.append(name)
    for game in sorted(app_games ^ set(players.GAMES)) if app_games else []: failed.append(game); print(f'FAIL  {game} is in the app or in tools/tests/players.py, but not both')
    if '--update' in sys.argv:
        with open(EXPECTED, 'w') as file: json.dump({**{name: value for name, value in expected.items() if name in tests}, **now}, file, indent=1, ensure_ascii=False, sort_keys=False); file.write('\n')
    print(f'\n{len(chosen) - len(failed)} of {len(chosen)} passed in {(time.time() - started) / 60:.1f} minutes' + (f'. FAILED: {", ".join(failed)}. Pictures of each: /tmp/word-break-tests' if failed else ''))
    return 1 if failed else 0


if __name__ == '__main__': sys.exit(main())
