"""How to play each learning game to its end by touch. GAMES lists them all: what's needed to switch each one on, the different
ways it can be set up, and the function that plays it. A new game needs a line here, or run-tests.py says so."""


# ----- Pick the picture
def play_pick(app, rounds=3):
    ready = "quiz && quiz.game === 'pick' && !quiz.locked && document.getElementById('intro').classList.contains('hidden') && document.querySelectorAll('#grid > *').length > 0"
    last = None
    for _ in range(rounds):
        app.wait(f'last => ({ready}) && quiz.start !== last', 25, last)
        app.pause(200); last = app.run('quiz.start')
        app.tap_on(f"#grid [data-id=\"{app.run('quiz.target.id')}\"]")


# ----- Say the word: a grown-up's Accept button, as there's no microphone here
def before_say(app):
    app.run("""() => { modelStates.sounds = { kind: 'sounds', state: 'ready' }; modelStates.words = { kind: 'words', state: 'ready' };
      ensureListener = async () => { listener = { on: true, talking() {}, mute() {}, stop() { this.on = false; } }; return listener; }; warmSay = async () => {}; }""")


def play_say(app, rounds=3):
    last = None
    for _ in range(rounds):
        app.wait("last => quiz && quiz.game === 'say' && !quiz.locked && quiz.start !== last && document.querySelector('[data-sd=ok]')", 25, last)
        app.pause(500); last = app.run('quiz.start'); app.tap_on('[data-sd=ok]'); app.wait('last => !quiz || quiz.start !== last', 20, last)


# ----- Line-ups
def play_lineup(app, levels=1):
    for level in range(levels):
        app.wait("NumberBugs.state && !NumberBugs.state.done && NumberBugs.state.timers.length", 25); app.pause(500)
        for _ in range(80):
            found = app.run("""() => { const s = NumberBugs.state; if (!s || s.done) return null; const b = s.bugs.find(b => !b.placed && !b.held); if (!b) return null;
              const r = b.el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }""")
            if not found: break
            app.finger('touchStart', found)
            home = app.run("""() => { const b = NumberBugs.state.bugs.find(b => b.held); if (!b) return null; const r = document.querySelector(`.nb .home[data-n="${b.n}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }""")
            if home:
                for step in range(1, 7): app.finger('touchMove', (found[0] + (home[0] - found[0]) * step / 6, found[1] + (home[1] - found[1]) * step / 6))
            app.finger('touchEnd'); app.pause(130)
        if level < levels - 1: app.wait("NumberBugs.state && !NumberBugs.state.done", 40)


# ----- Drawing over lines
def play_drawing(app):
    where = "point => { const m = DrawIt.state.svg.getScreenCTM(); return [m.a * point[0] + m.e, m.d * point[1] + m.f]; }"
    app.wait('DrawIt.state')
    for _ in range(200):
        app.wait("!DrawIt.state || DrawIt.state.done || !DrawIt.state.busy", 30)
        line = app.run(f"""() => {{ const s = DrawIt.state; if (!s || s.done) return null; const at = {where}; const level = s.levels[s.li];
          return {{ level, points: s.per[s.si] ? s.per[s.si].map(at) : [] }}; }}""")
        if not line: return
        if not line['points']: app.pause(100); continue
        points = line['points'] if len(line['points']) < 12 else line['points'][::2] + [line['points'][-1]]
        app.trace(points); app.pause(120)


def play_dots(app):
    app.wait("DotIt.state && !DotIt.state.busy")
    points = app.run("""() => { const s = DotIt.state, m = s.svg.getScreenCTM(); return s.samples.flat().map(p => [m.a * p[0] + m.e, m.d * p[1] + m.f]); }""")
    app.trace(points)


def play_colours(app):
    app.wait('FreeDraw.state'); app.pause(300)
    for line in range(app.run('FreeDraw.state.per.length')):
        points = app.run("""line => { const s = FreeDraw.state, m = s.svg.getScreenCTM(); return s.locked[line] ? null : s.per[line].map(p => [m.a * p[0] + m.e, m.d * p[1] + m.f]); }""", line)
        if points: app.trace(points if len(points) < 8 else points[::3] + [points[-1]])
    app.wait('FreeDraw.state.great'); app.tap_on('.fdplay')


# ----- Letters
def play_spelling(app):
    app.wait('SpellIt.state'); app.pause(400)
    for _ in range(app.run('SpellIt.state.slots.length')):
        app.tap(*app.run("""() => { const s = SpellIt.state, next = s.slots.find(slot => !slot.tile), tile = s.tiles.find(t => !t.placed && t.ch === next.ch), r = tile.el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }"""))
        app.pause(330)


def play_first_letter(app):
    for _ in range(app.run('breakLeft')):   # three from the menu, one in a break
        one_first_letter(app); app.wait('fresh => !quiz || quiz.start !== fresh', 30, app.run('quiz.start'))


def one_first_letter(app):
    app.wait('FirstIt.state && !FirstIt.state.done'); app.pause(500)
    for row in range(3):
        for _ in range(8):   # they bounce about, so one can be in the way of another
            spots = app.run("""row => { const s = FirstIt.state, r = s.rows[row]; if (r.filled) return null; const c = s.crits.find(c => c.L === r.p.letter && !c.home), mid = e => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }; return [mid(c.el), mid(r.slot)]; }""", row)
            if not spots: break
            app.drag(*spots); app.pause(500)


# ----- Playground
# Every page, and each thing on it with the kids; then home from a page in the middle. Each kid is checked while they're on something
def play_playground(app, seen=lambda step: None):
    app.wait('Playground._st()'); app.pause(400)
    state = lambda what: app.run(f"(() => {{ const s = Playground._st(); return {what}; }})()")
    at = lambda x, y: app.run("([x, y]) => { const s = Playground._st(), r = s.wrap.getBoundingClientRect(); return [r.left + s.left + x * s.unit, r.top + s.top + y * s.unit]; }", [x, y])
    kids = lambda: state("s.kids.map(k => ({ x: k.x, y: k.y, pose: k.pose, state: k.state, rot: k.rot, size: k.size, on: k.on && k.on.id, held: !!k.held }))")
    def middle(which):   # of a kid, whichever way up they are
        return at(*state(f"(k => {{ const r = k.rot * Math.PI / 180, h = k.c.hip * k.size; return [k.x + h * Math.sin(r), k.y - h * Math.cos(r)]; }})(s.kids[{which}])"))
    def put(which, x, y): app.drag(middle(which), at(x, y)); app.pause(60)
    def page(number):
        while state('s.pageI') != number: was = state('s.pageI'); app.tap(*at(376, 72)); app.pause(650); assert state('s.pageI') == (was + 1) % 7, "the arrow didn't change the page"
        app.wait("Playground._st().kids.every(k => k.state === 'idle' && k.size === 1)")
    def doing(thing, poses, seconds=15):   # each kid (or as many as there are poses) gets to their pose on this thing
        for which, pose in enumerate(poses):
            if pose: app.wait(f"(k => k.on && k.on.id === '{thing}' && k.pose === '{pose}' && Math.abs(k.size - k.on.at.s) < .01)(Playground._st().kids[{which}])", seconds)
    def grab(which):   # picked up straight away, in the middle of something, and followed; then put back on the path
        app.finger('touchStart', middle(which)); held = kids()[which]; assert held['held'], f"kid {which} wasn't picked up: {held}"
        app.finger('touchMove', at(200, 30)); app.wait(f"Math.abs(Playground._st().kids[{which}].y - 56) < 3", 3)
        app.finger('touchMove', at(200, 236)); app.wait(f"Playground._st().kids[{which}].y > 250", 3); app.finger('touchEnd')
        app.wait(f"Playground._st().kids[{which}].state === 'idle'", 6)

    put(0, 120, 120); doing('slide', ['slideLadder']); grab(0)                  # picked up half way up the ladder
    put(0, 120, 120); put(1, 120, 120); put(2, 235, 75); doing('slide', [None, None, 'slideSit']); doing('slide', ['slideSit'], 12); seen(1)
    page(1); [put(which, 200, 110) for which in range(3)]                       # all three in the basket
    doing('swings', ['swingBasket'] * 3); app.pause(1500); seen(2); grab(2)
    put(0, 290, 120); put(1, 80, 90); put(2, 80, 90)                            # the smallest on a big swing, and two for the same baby swing
    doing('swings', ['swingBig', 'swingBaby', 'swingBaby']); [grab(which) for which in range(3)]
    [put(which, 90 + 20 * which, 180) for which in range(3)]                    # all three in line, and across the logs
    doing('balanceLogs', ['logsBalance'] * 3, 15); seen(3); grab(1)
    page(2); [put(which, 85 + 33 * which, 160) for which in range(3)]
    doing('trampoline', ['bounce'] * 3); app.wait("Playground._st().kids.some(k => k.y < 140)", 8); seen(4); [grab(which) for which in range(3)]
    put(1, 255, 80); doing('grassyMound', [None, 'moundRoll']); grab(1)
    put(0, 200, 140); doing('grassyMound', ['moundRun']); doing('grassyMound', ['moundRoll'], 10); seen(5)
    page(3); put(0, 200, 70); doing('fort', ['fortHang']); grab(0)
    put(0, 82, 110); put(1, 200, 70); put(2, 318, 100); doing('fort', [None, None, 'fortPole']); doing('fort', ['fortLadder', 'fortHang']); [grab(which) for which in range(3)]
    [put(which, x, 165) for which, x in enumerate((97, 200, 299))]; doing('ducks', ['duckSit'] * 3); seen(6)
    page(4); put(0, 105, 100); doing('flyingFox', ['zipHang']); app.pause(1300); grab(0); put(1, 62, 130); doing('flyingFox', [None, 'gripOn']); grab(1)
    put(0, 245, 180); put(1, 315, 160); put(2, 355, 180); doing('waterPlay', ['waterPump', 'waterWait', 'waterJump']); seen(7); app.wait("Playground._st().kids[1].pose === 'waterWet'", 12)
    page(5); put(0, 175, 145); doing('climbingNet', ['gripOn']); doing('climbingNet', ['topWave'], 12); grab(0)
    put(0, 92, 175); put(1, 134, 175); doing('seesaw', ['seesawSit'] * 2); app.wait("Playground._st().kids.slice(0, 2).every(k => k.rot < -5)", 3)   # two on one side: down it goes
    put(2, 308, 170); doing('seesaw', ['seesawSit'] * 3); app.wait("Playground._st().kids[0].rot > 5", 6); seen(8)
    page(6); put(0, 200, 140); put(1, 370, 140); doing('tunnel', ['tunnelCrawl', 'tunnelCrawl']); app.pause(700); grab(0)   # from inside the tunnel
    [put(which, 90 + 34 * which, 165) for which in range(3)]; doing('roundabout', ['stand'] * 3); seen(9)
    app.tap(*at(24, 72)); app.pause(650); app.tap(*at(24, 72)); app.pause(650); app.tap(*at(24, 72)); app.pause(650)                                        # back the other way
    page(3); put(0, 82, 110); put(1, 200, 70); put(2, 200, 165); app.pause(300)
    app.tap(*at(322, 228))   # time to go home, with one climbing, one hanging and one on a duck
    app.wait("Playground._st().kids.every(k => k.state === 'walk' || k.pose === 'stroller')", 6)


# ----- Little Swimmer: hold a finger towards the nearest food, with a palm resting in the corner; a few bites, then time is nearly up
def play_swimmer(app):
    app.wait('LittleSwimmer._st()'); app.pause(300); palm = (1230, 760); app.finger('touchStart', palm)
    for _ in range(250):
        state = app.run("""() => { const s = LittleSwimmer._st(), v = s.view, food = s.swarms.flatMap(w => w.krill).concat(s.puffs.filter(p => !(p.away > 0)), s.plants.flatMap(p => p.bits.filter(b => b.q && !(b.back > 0)).map(b => b.q)))
            .filter(f => f.x > v.l + 90 && f.x < v.r - 90 && f.y > v.t + 60 && f.y < v.b - 90).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
          return { ate: s.ate.plants + s.ate.krill, at: food ? [(food.x - v.l) * v.k, (food.y - v.t) * v.k] : [s.w * .3, s.hgt * .5], steering: !!s.steer && Math.hypot(s.steer.x - 1230, s.steer.y - 760) > 1 }; }""")
        if state['ate'] >= 4: break
        app.finger('touchStart' if _ == 0 else 'touchMove', palm, state['at']); app.pause(70)
        if _ > 15: assert state['steering'], 'the resting palm is steering'
    assert state['ate'] >= 4, f"it only ate {state['ate']}"
    app.finger('touchEnd'); app.run('() => { LittleSwimmer._st().left = 300; }')


# ----- Lantern Lagoon: swims the way its own search says, with a palm resting in the corner, until three things are in the bag; then it's nearly dinner time
def play_diver(app, enough=3):
    app.wait('LagoonDiver._st() && LagoonDiver._st().opened'); app.pause(900); palm = (1235, 765); app.finger('touchStart', palm); held = False; before = app.run('LagoonDiver._st().me.x')
    for turn in range(900):
        state = app.run('() => { const s = LagoonDiver._st(); return { next: LagoonDiver._next(), has: s.bag.length + s.got.length, steering: !!s.steer && Math.hypot(s.steer.x - 1235, s.steer.y - 765) > 1 }; }')
        if state['has'] >= enough: break
        step = state['next'] or {'wait': 1}
        if 'hold' in step:
            app.finger('touchMove' if held else 'touchStart', palm, step['hold']); app.pause(90)
            if held and turn > 15: assert state['steering'], 'the resting palm is steering'
            held = True
        elif 'tap' in step:
            if held: app.finger('touchEnd'); app.finger('touchStart', palm); held = False
            app.finger('touchStart', palm, step['tap']); app.pause(45); app.finger('touchEnd'); app.finger('touchStart', palm); app.pause(330)
        else: app.pause(90)
    app.finger('touchEnd'); assert state['has'] >= enough, f"it only found {state['has']}"
    app.run('() => { LagoonDiver._st().lasts = 0; }')   # time to go home: the ride up, the boat and the beach are all played


# ----- Carrots and Cuddles: goes where its own search says to go next. Real presses: held on the bunny until the path that's showing is a good one
def play_bunny(app, home=True, seen=lambda step: None):
    app.wait('BunnyHop._st()'); app.pause(300); last = None
    for turn in range(3000):
        step = app.run('BunnyHop._next()')
        if not step: break
        seen(step)
        if 'press' in step:
            x, y = step['press']; app.finger('touchStart', (x, y)); app.pause(60)
            if step['facing'] != step['dir']: app.finger('touchMove', (x + 34 * step['dir'], y)); app.pause(40)
            for _ in range(600):
                now = app.run('BunnyHop._next()')
                if not now or 'press' not in now or now.get('good'): break
                app.pause(8)
            app.finger('touchEnd'); app.pause(120)
        elif 'go' in step: app.tap(*step['go']); app.pause(150)
        else: app.pause(60)
    assert app.run("!BunnyHop._st() || BunnyHop._st().state === 'finale'"), 'the bunny never got to the end'
    if home and app.run('!!BunnyHop._st()'): app.pause(600); app.run('() => { const s = BunnyHop._st(); if (s) s.show.T = Math.max(s.show.T, 9.5); }')   # most of the cuddle


# ----- Block Crew: drags each friend where its own help would, three times as fast, with a palm resting on the glass half the time
def play_crew(app):
    app.wait('BlockCrew._st()'); app.run('() => { BlockCrew._st().rate = 3; }'); palm = (1262, 786)
    for turn in range(3000):
        step = app.run('BlockCrew._next()')
        if not step: break
        if 'from' not in step: app.pause(40); continue
        (x0, y0), (x1, y1) = step['from'], step['to']; path = [(x0 + (x1 - x0) * i / 7, y0 + (y1 - y0) * i / 7) for i in range(8)]
        if turn % 2:
            app.finger('touchStart', palm); app.finger('touchStart', palm, path[0])
            for at in path[1:]: app.finger('touchMove', palm, at)
            app.pause(30); app.finger('touchEnd', palm); app.finger('touchEnd')
        else: app.drag(path[0], path[-1], 7)
        app.pause(60)
    assert app.run("!BlockCrew._st() || BlockCrew._st().tries === 1"), "the help's own moves didn't work first time"
# ----- Toy Factory: does what its own help would do next, twice as fast, after a few things that don't fit
def play_factory(app, home=True):
    app.wait('ToyFactory._st()'); app.run('() => { ToyFactory._st().rate = 2; }'); drags = 0
    for _ in range(4000):
        step = app.run('ToyFactory._next()')
        if not step or step.get('wait') == 'parade': break
        if 'tap' in step: app.tap(*step['tap'])
        elif 'from' in step:
            drags += 1; (x0, y0), (x1, y1) = step['from'], step['to']; palm = (1240, 780)
            if drags == 2:   # a palm comes down half way through, and stays when the finger lifts
                half = ((x0 + x1) / 2, (y0 + y1) / 2); app.finger('touchStart', (x0, y0)); app.finger('touchMove', half); app.finger('touchStart', half, palm); app.finger('touchMove', (x1, y1), palm); app.pause(40)
                assert app.run('!!(ToyFactory._st().finger && ToyFactory._st().finger.p)'), 'a second finger dropped it'
                app.finger('touchEnd'); app.pause(30)
            else: app.drag((x0, y0), (x1, y1), 6)
        app.pause(50)
    assert app.run("!ToyFactory._st() || ToyFactory._st().mode === 'parade'"), 'the toys were never finished'


# ----- Sleepyhead Tower: carries each animal to the best place its own help knows, three times as fast; then a few more past the star, and done
def play_stack(app, home=True):
    app.wait('SleepyTower._st()'); app.run('() => { SleepyTower._st().rate = 3; }'); pieces = 0; more = 2; rules = 'SleepyTower._st().T'
    for _ in range(4000):
        step = app.run('SleepyTower._next()')
        if not step: break
        if 'press' in step:
            app.pause(300)
            if more == 2: app.tap_on('.stackRight'); app.wait(f'{rules}.beyond'); more = 1
            else: app.tap_on('.stackLeft')
        elif more <= 0 and app.run(f'{rules}.beyond'): app.tap_on('.stackDone'); app.wait("!SleepyTower._st() || SleepyTower._st().mode === 'end'", 5); break
        elif 'tap' in step: turns = app.run(f'{rules}.hand.turns'); app.tap(*step['tap']); app.wait(f'turns => !{rules}.hand || {rules}.hand.turns !== turns', 5, turns)
        elif 'from' in step:
            (x0, y0), (x1, y1) = step['from'], step['to']; placed = app.run(f'{rules}.placed'); palm = (1240, 770); pieces += 1; more -= more < 2
            path = [(x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6) for i in range(7)]
            if pieces == 2:   # a palm comes down half way through, and stays when the finger lifts
                app.finger('touchStart', path[0])
                for at in path[1:4]: app.finger('touchMove', at)
                app.finger('touchStart', path[3], palm)
                for at in path[4:]: app.finger('touchMove', at, palm)
                app.pause(40); assert app.run(f'{rules}.placed') == placed, 'a second finger dropped it'
                app.finger('touchEnd'); app.pause(30)
            else: app.trace(path)
            app.wait(f'placed => !SleepyTower._st() || {rules}.placed > placed', 5, placed)
        app.pause(40)
    assert app.run("!SleepyTower._st() || SleepyTower._st().mode === 'end'"), 'the star was never lit'


# ----- Robot Rumble: drags some parts on, taps some, jumps, then the time is up
def play_robot(app):
    app.wait('RobotRumble._st() && RobotRumble._st().opened')
    for turn in range(6):
        before = app.run('RobotRumble._st().added'); part = app.run("() => { const all = RobotRumble._belt(), s = RobotRumble._st(); return all.sort((a, b) => Math.abs(a.x - s.w / 2) - Math.abs(b.x - s.w / 2))[0]; }")
        if turn % 2: app.tap(part['x'], part['y'])
        else: app.drag((part['x'], part['y']), app.run('RobotRumble._robot()'))
        app.wait('before => RobotRumble._st().added === before + 1', 5, before)
    app.tap(640, 120); assert app.run('RobotRumble._st().vy > 0'), "a tap above the belt didn't make it jump"
    app.wait('RobotRumble._st().up === 0'); app.run('() => { RobotRumble._st().left = .1; }')
    app.wait("!RobotRumble._st() || RobotRumble._st().state === 'party'", 40)


# ----- Memory, spot the match, puzzles
def play_memory(app):
    app.wait("document.querySelector('.mm .deck')", 30); app.pause(700); app.tap_on('.mm .deck')
    for _ in range(12):
        app.wait("!MemoryGame._st() || (MemoryGame._st().cards.length && !MemoryGame._st().busy)", 20)
        pair = app.run("""() => { const s = MemoryGame._st(); if (!s) return null; const one = s.cards.find(c => c.slot < 0); if (!one) return null; return [one, s.cards.find(c => c !== one && c.p === one.p)].map(c => { const r = c.el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); }""")
        if not pair: return
        for card in pair: app.tap(*card); app.pause(150)
        app.wait("!MemoryGame._st() || !MemoryGame._st().open.length", 15)
        if app.run("!MemoryGame._st() || MemoryGame._st().found === MemoryGame._st().n"): return


def play_spot(app, matches=99):
    app.wait('SpotMatch._st()')
    for _ in range(matches):
        app.wait("!SpotMatch._st() || SpotMatch._st().state === 'run'", 25)
        match = app.run("""() => { const s = SpotMatch._st(); if (!s) return null; const shared = s.pile.items.filter(i => s.deck.items.includes(i)); if (shared.length !== 1) return 'wrong';
          return [s.pile, s.deck].map(card => { const r = card.tiles.find(t => t.it === shared[0]).el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); }""")
        assert match != 'wrong', 'the two cards have none, or more than one, the same'
        if not match: return
        score = app.run('SpotMatch._st().score')
        for picture in match: app.tap(*picture); app.pause(80)
        app.wait('score => !SpotMatch._st() || SpotMatch._st().score > score', 15, score)
        if app.run('!SpotMatch._st() || SpotMatch._st().score === SpotMatch._st().wins'): return


def play_jigsaw(app):
    app.wait('Puzzle._st() && Puzzle._st().ready', 30)
    for _ in range(400):
        piece = app.run("""() => { const s = Puzzle._st(); if (!s || !s.ready) return null; const p = s.pieces.find(p => !p.home); if (!p) return null; const r = p.el.getBoundingClientRect(), w = s.wrap.getBoundingClientRect();
          return { at: [r.x + r.width / 2, r.y + r.height / 2], home: [w.x + s.bx + (p.c + .5) * s.cw, w.y + s.by + (p.r + .5) * s.ch + (s.work ? 0 : s.ch * .12)], turned: p.g.ang % 360 !== 0, alone: p.g.ps.length === 1 }; }""")
        if not piece: return
        if piece['turned']: app.tap(*piece['at']); app.pause(400 if piece['alone'] else 300); continue
        app.drag(piece['at'], piece['home'], 6); app.pause(230)


def play_wood(app):
    app.wait('WoodPuzzle._st() && WoodPuzzle._st().ready', 30)
    for index in range(app.run('WoodPuzzle._st().pieces.length')):
        app.drag(*app.run("""index => { const s = WoodPuzzle._st(), p = s.pieces[index], w = s.wrap.getBoundingClientRect();
          // take hold somewhere that's really on the piece, as near its middle as can be
          const [x, y] = p.dots.slice().sort((a, b) => Math.hypot(a[0] - p.cx, a[1] - p.cy) - Math.hypot(b[0] - p.cx, b[1] - p.cy))[0], dx = (x - p.cx) * s.k, dy = (y - p.cy) * s.k;
          return [[w.x + p.x + dx * s.mini, w.y + p.y + dy * s.mini], [w.x + s.bx + p.cx * s.k + dx, w.y + s.by + p.cy * s.k + dy + 14]]; }""", index)); app.pause(200)


# ----- Caterpillar Parade: a tap to turn a piece if it needs it, then a drag to the best place, sometimes with a palm resting. Three times as fast
def play_rows(app):
    app.wait('CaterpillarParade._st()'); app.pause(300); app.run('() => { CaterpillarParade._st().rate = 3; }'); drags = 0
    for _ in range(3000):
        step = app.run('CaterpillarParade._next()')
        if not step: break
        if 'tap' in step: app.tap(*step['tap']); app.pause(60)
        elif 'from' in step:
            drags += 1; (x, y), (to_x, to_y) = step['from'], step['to']; palm = [(app.screen['width'] - 12, 400)] if drags == 3 else []
            app.finger('touchStart', (x, y)); app.pause(40)
            for part in range(1, 6): app.finger('touchMove', (x + (to_x - x) * part / 5, y + (to_y - y) * part / 5), *(palm if part > 1 else [])); app.pause(16)
            # on a busy computer the page can be late, and the browser can take the touch away: then the piece just floats on, and it's tried again
            app.wait("place => { const s = CaterpillarParade._st(), h = s && s.hold; return !h && !s.inbox.length && !s.fingers.size || h && h.target && h.target.x === place[0] && h.target.y === place[1]; }", 8, [step['x'], step['y']])
            app.finger('touchEnd'); app.pause(60)
        else: app.pause(50)
    assert drags > 2 and app.run("!CaterpillarParade._st() || CaterpillarParade._st().mode === 'finale'"), 'the branches were never filled'


# ----- Mix and match people
def play_dress_up(app):
    app.wait('DressUp._st() && DressUp._st().ready', 30)
    for turn in range(30):
        # the next tile that isn't with its middle, and the one in its way
        swap = app.run("""() => { const s = DressUp._st(); if (!s || !s.ready) return null; const at = (row, col) => s.tiles.find(t => t.row === row && t.col === col), w = s.wrap.getBoundingClientRect();
          const mid = t => [w.x + s.x[t.col] + s.w / 2, w.y + s.y[t.row] + s.h / 2];
          for (let col = 0; col < s.cols.length; col++) for (const row of [0, 2]) { const person = at(1, col).person; if (at(row, col).person !== person) return [mid(s.tiles.find(t => t.row === row && t.person === person)), mid(at(row, col))]; }
          return null; }""")
        if not swap: return
        if turn % 2: app.tap(*swap[0]); app.pause(60); app.tap(*swap[1])
        else: app.drag(*swap)
        app.pause(330)


# ----- Piano, pipes
def play_piano(app):
    app.wait('Piano._st()')
    for _ in range(80):
        app.wait("!Piano._st() || Piano._st().turn", 20)
        if app.run('!Piano._st()'): return
        app.tap_on('.pn .key.lit'); app.pause(60)
        if app.run("!Piano._st().turn"): app.wait("!Piano._st() || Piano._st().turn", 20)


def play_pipes(app):
    app.wait("Pipes._st() && Pipes._st().mode === 'run'")
    look = """() => { const s = Pipes._st(), w = s.wrap.getBoundingClientRect(); return { u: s.u, x: w.x + s.gx, y: w.y + s.gy, solved: s.solved, tiles: s.tiles.map(t => { const m = t.side ? s.slotAt(t.slot) : { x: s.gx + (t.c + .5) * s.u, y: s.gy + (t.r + .5) * s.u };
      return { at: [w.x + m.x, w.y + m.y], fixed: t.kind === 'bolt', side: !!t.side, c: t.c, r: t.r, rot: t.rot % 4, mask: Pipes._mask(t), home: t.home0 || null }; }) }; }"""
    for _ in range(4):
        if app.run(look)['solved']: break
        for index in range(len(app.run(look)['tiles'])):
            tile = app.run(look)['tiles'][index]; home = tile['home']
            if not home or tile['fixed']: continue
            for _ in range(4):
                if (tile['rot'] == home['rot'] if home['rot'] >= 0 else tile['mask'] == home['right']): break
                app.tap(*tile['at']); tile = app.run(look)['tiles'][index]
            if tile['side'] or (tile['c'], tile['r']) != (home['c'], home['r']):
                board = app.run(look); app.drag(tile['at'], (board['x'] + (home['c'] + .5) * board['u'], board['y'] + (home['r'] + .5) * board['u']), 5); app.pause(25)
    assert app.run('Pipes._st().solved'), "the pipes aren't joined up"
    app.tap_on('.ppGo')


def play_marbles(app):
    app.wait('MarbleTower._st() && MarbleTower._st().seen'); app.pause(400)
    count = lambda: app.run('MarbleTower._st().W.pieces.length')
    at = lambda x, y: app.run("([x, y]) => { const s = MarbleTower._st(), r = s.wrap.getBoundingClientRect(), lab = MarbleTower._lab; return [r.x + lab.toX(s, x), r.y + lab.toY(s, y)]; }", [x, y])
    before = count()
    app.drag(app.middle('.mtCell'), at(5.5, app.run('MarbleTower._st().W.height()') + .7)); app.pause(500)
    assert count() == before + 1, "the piece that was dragged over isn't in the tower"
    assert app.run('MarbleTower._st().W.pieces.some(p => p.K.run && p.id > 5)'), "the run to another tower didn't go in"
    app.tap_on('.mtTab[data-group=gentle]'); app.pause(150); app.tap_on('.mtCell'); app.pause(500); assert count() == before + 2, "a tap didn't put the piece on top"
    app.tap_on('.mtUndo'); app.pause(200); assert count() == before + 1, "undo didn't take it off"
    for _ in range(3): app.tap_on('.mtAdd'); app.pause(200)
    assert app.run('MarbleTower._st().W.ms.length') == 3, 'three taps are not three marbles'
    app.wait("!document.querySelector('.mtDone').hidden", 20); app.tap_on('.mtDone')
# ----- Glimmer Mine: taps on the nearest gem the shelf needs, or as far towards it as can be seen
def play_digger(app):
    app.wait('GemDigger._st() && GemDigger._st().cs'); app.pause(300)
    bad = app.run("level => { for (let seed = 1; seed <= 60; seed++) { const wrong = GemDigger._check(GemDigger._make(level, seed)); if (wrong.length) return wrong.join(); } return ''; }", app.run('+S.diggerLevel')); assert not bad, bad
    for turn in range(600):
        at = app.run("""() => { const s = GemDigger._st(); if (!s || ['won', 'show'].includes(s.mode) || (s.cart && s.cart.last)) return null;
          const wanted = k => s.want.some(w => w.k === k && s.have[k] < w.need), all = s.loose.filter(q => wanted(q.k)).concat(s.item.map((it, i) => it && it.t === 'gem' && wanted(it.k) && { x: i % s.cols, y: Math.floor(i / s.cols) }).filter(Boolean));
          const near = all.sort((a, b) => Math.hypot(a.x - s.p.x, a.y - s.p.y) - Math.hypot(b.x - s.p.x, b.y - s.p.y))[0]; if (!near) return [s.sw + s.vw / 2, s.H / 2];
          const [x, y] = GemDigger._screen(near.x, near.y); return [Math.max(s.sw + 30, Math.min(s.W - 30, x)), Math.max(30, Math.min(s.H - 190, y))]; }""")
        if not at: break
        if turn == 4: app.tap_on('.diggerLamp')
        app.tap(*at); app.pause(260)
# ----- Boom Cave: does what its own help would point to next, and runs when a fuse is burning; once with a second finger resting.
# At the walls: a pot that's too big first, then ones that fit, one of them dragged
def play_blast(app):
    app.wait("BoomCave._st() && BoomCave._st().mode === 'play'", 30); app.run('() => { BoomCave._st().rate = 3; }'); pots = stacked = 0; walls = {}
    for _ in range(2500):
        step = app.run('BoomCave._next()')
        if not step: break
        if 'bomb' in step:
            pots += 1; button = app.middle('.blastPot')
            if pots == 2:   # the button works with another finger down
                rest = app.run('BoomCave._screen(BoomCave._st().w.hero.i)'); app.finger('touchStart', rest); app.finger('touchStart', rest, button); app.pause(30)
                assert app.run('BoomCave._st().w.pots.length') == 1, 'the button did nothing with a finger resting on the cave'
                app.finger('touchEnd')
            else: app.tap(*button)
        elif 'wall' in step:
            stacked += 1; biggest = app.run('BoomCave._tray().reduce((a, b) => b.size > a.size ? b : a, { size: 0 })')
            if stacked == 1 and biggest['size']: app.tap(*biggest['at'])   # whatever's biggest: he has to manage from there
            elif stacked == 2: app.drag(step['tap'], app.run('(() => { const w = BoomCave._st().w, q = w.walls.find(q => q.left && q.stand === w.hero.to) || w.walls.find(q => q.left); return BoomCave._screen(q.cells[q.cells.length - q.left]); })()'), 6)
            else: app.tap(*step['tap'])
        elif 'tap' in step: app.tap(*step['tap'])
        if app.run('!!BoomCave._st()'): walls = app.run('({ left: BoomCave._st().w.walls.reduce((n, q) => n + q.left, 0), walls: BoomCave._st().w.walls.length })')
        app.pause(50)
    assert stacked >= walls['walls'] >= 2 and walls['left'] == 0, f'a wall was left standing: {walls}, {stacked} pots'
    assert pots > 2 and app.run('!BoomCave._st() || !!BoomCave._st().feast'), 'he never got to the chest'


# ----- Scrapyard Scramble: a few of the moves its own help would make, each by touch (the small map, the robot, the small map, the place), and one
# dragged; a factory is told what to make; the pause button; then the other fort is nearly down, and the last moves are played fast
def play_scrap(app):
    st = 'ScrapyardScramble._st()'; app.wait(f"{st} && {st}.mode !== 'load'", 60); moves = 0
    if app.run(f"{st}.mode === 'ask'"): app.tap_on('.scrapButton[data-key=carry]'); app.wait(f"{st} && {st}.mode === 'play'", 60)   # the battle that was left
    bad = app.run(f'ScrapRules.check({st}.w.map)'); assert not bad, bad
    for turn in range(20):
        if moves == 5: break
        move = app.run('ScrapyardScramble._next()')
        if not move: app.pause(500); continue
        app.tap(*app.run('q => ScrapyardScramble._mini(q.from.x, q.from.y)', move)); app.pause(350)
        at = app.run(f"id => {{ const u = {st}.w.units.find(u => u.id === id); return u && ScrapyardScramble._screen(u.x, u.y); }}", move['id'])
        if not at: continue
        app.tap(*at); app.tap(*app.run('q => ScrapyardScramble._mini(q.to.x, q.to.y)', move)); app.pause(350)
        app.tap(*app.run('q => ScrapyardScramble._screen(q.to.x, q.to.y)', move)); moves += 1; app.pause(150)
    assert moves > 1, 'its own help had nothing to do'
    robot = app.run(f"() => {{ const s = {st}, u = s.w.units.find(u => u.side === 0 && u.type === 'robot'); return u && {{ id: u.id, x: u.x, y: u.y }}; }}")
    app.tap(*app.run('q => ScrapyardScramble._mini(q.x, q.y)', robot)); app.pause(450)
    here = app.run(f"id => {{ const u = {st}.w.units.find(u => u.id === id); return ScrapyardScramble._screen(u.x, u.y); }}", robot['id']); app.drag(here, (here[0] + (150 if here[0] < 500 else -150), here[1] + 10), 8); app.pause(100)
    factory = app.run(f"{st}.buttons.find(b => b.key.startsWith('factory')).key"); app.tap(*app.run('k => ScrapyardScramble._button(k)', factory)); app.pause(300); assert app.run(f'!!{st}.menu'), "the factory's menu didn't open"; app.tap(480, 20); app.pause(100)
    app.tap(*app.run("ScrapyardScramble._button('menu')")); app.pause(200); then = app.run(f'{st}.w.t'); app.pause(300); assert app.run(f'{st}.w.t') == then, "time didn't stop"; app.tap_on('.scrapButton[data-key=play]'); app.pause(200)
    # the other side gives up: no brain, no units, and its fort hanging by a thread. Whoever's nearest goes, a tap's worth of orders at a time
    for _ in range(90):
        if app.run(f"""() => {{ const s = {st}; if (!s || s.ending) return true; const w = s.w, fort = w.buildings.find(b => b.kind === 'fort' && b.side === 1); s.rate = 8; w.brains[1] = null; fort.hp = Math.min(fort.hp, 1); for (const gun of fort.guns) gun.hp = 0;
          for (const u of w.units) if (u.side === 1) u.hp = Math.min(u.hp, 1); ScrapRules.order(w, w.units.filter(u => u.side === 0).map(u => u.id), {{ building: fort.id }}); return false; }}"""): break
        app.pause(1000)
    app.wait(f"!{st} || !!{st}.ending", 20); assert app.run(f'!{st} || {st}.ending.won'), 'the other side won'
# ----- Crazy contraptions: the stored answer, a part at a time
def play_contraptions(app, go=True):
    app.wait("Contraptions._st() && Contraptions._st().mode === 'edit'")
    for _ in range(30):
        todo = app.run('Contraptions._next()')
        if not todo: break
        if 'tap' in todo: app.tap(*todo['tap'])
        else: app.drag(todo['from'], todo['to'], 6)
        app.pause(60)
    assert not app.run('Contraptions._next()'), "a part wouldn't go in"
    if go: app.tap_on('.contraptionGo'); app.wait("!Contraptions._st() || Contraptions._st().mode === 'done'", 30)
# ----- Push and squeak: does what its own help would point to next, five times as fast
def play_mouse(app):
    app.wait('PushAndSqueak._st()'); app.run('() => { PushAndSqueak._st().rate = 5; }')
    for _ in range(600):
        app.wait("!PushAndSqueak._st() || PushAndSqueak._st().feast || (PushAndSqueak._st().begun && PushAndSqueak._next() && PushAndSqueak._st().w.mouse.path.length === 0)", 60)
        step = app.run('PushAndSqueak._next()')
        if not step:
            if app.run('!PushAndSqueak._st() || !!PushAndSqueak._st().feast'): return
        elif 'tap' in step: app.tap(*step['tap'])
        elif not step['near']: app.tap(*step['stand'])
        else: app.drag(step['from'], step['to'], 5)
        app.pause(60)



# ----- Slip and Split: does what its own help would do next, by touch. Once, a palm is resting on the glass while a slime is carried
def play_slime(app, home=True, seen=lambda step: None):
    app.wait('SlimeDrop._st()'); app.run('() => { SlimeDrop._st().rate = 2; }'); palm = (20, 780); drags = 0
    for _ in range(4000):
        step = app.run('SlimeDrop._next()')
        if not step: break
        seen(step)
        if 'hold' in step: app.finger('touchStart', step['hold']); app.wait('!SlimeDrop._st() || SlimeDrop._st().menu', 5); app.finger('touchEnd')
        elif 'tap' in step: app.tap(*step['tap'])
        elif 'from' in step:
            drags += 1; (x0, y0), (x1, y1) = step['from'], step['to']; rest = [palm] if drags == 2 else []; path = [(x0 + (x1 - x0) * i / 7, y0 + (y1 - y0) * i / 7) for i in range(8)]
            if rest: app.finger('touchStart', *rest); app.finger('touchStart', *rest, path[0])
            else: app.finger('touchStart', path[0])
            for at in path[1:]: app.finger('touchMove', *rest, at); app.pause(12)
            app.finger('touchEnd', *rest)
            if rest: app.finger('touchEnd')
        app.pause(60)
    assert app.run("!SlimeDrop._st() || SlimeDrop._st().mode === 'end'"), 'the slimes never got to the pool'
    assert app.run('!SlimeDrop._st() || SlimeDrop._st().tries === 0'), 'its own help led to a wrong fit'


THREE = lambda prefix: [{f'{prefix}L{n}': n == level for n in (1, 2, 3)} for level in (1, 2, 3)]
# id of the game -> (its on/off setting, the ways to set it up, how to play it, what it's called in Progress)
GAMES = {
    'pick': ('gamePick', [{'pickCount': count, 'introHold': 0} for count in ('1', '3', '9', 'learn')], play_pick, {'pick', 'picktrain'}),
    'say': ('gameSay', [{'sayButtons': True, 'sayDebug': True}], play_say, {'say'}),
    'words': ('gameWords', [{'sayButtons': True, 'sayDebug': True}], play_say, {'words'}),
    'numbers': ('gameNumbers', THREE('num'), play_lineup, {'numbers', 'hundred'}),
    'letters': ('gameLetters', [{}, {'abcCase': 'lower'}], lambda app: play_lineup(app, 3), {'letters'}),
    'writing': ('gameWriting', [{'writeNumbers': n == 0, 'writeCapitals': n == 1, 'writeSmall': n == 2, 'drawDemo': n == 0, 'drawOrder': 'random'} for n in range(3)], play_drawing, {'drawnum', 'drawlet', 'drawsmall'}),
    'shapes': ('gameShapes', THREE('shape'), play_drawing, {'shapes'}),
    'objects': ('gameObjects', THREE('obj'), play_dots, {'objects'}),
    'scenes': ('gameScenes', THREE('scene'), play_drawing, {'scenes'}),
    'scenethings': ('gameSceneThings', [{}], play_colours, {'scenethings'}),
    'spell': ('gameSpell', THREE('spell'), play_spelling, {'spell'}),
    'first': ('gameFirst', [{'firstL1': True, 'firstL2': False}, {'firstL1': False, 'firstL2': True}], play_first_letter, {'first'}),
    'slide': ('gameSlide', [{'slideMins': 5}], play_playground, {'slide'}),
    'swimmer': ('gameSwimmer', [{'swimmerLevel': level} for level in '123'], play_swimmer, {'swimmer'}),
    'factory': ('gameFactory', [{'factoryLevel': level} for level in '123'], play_factory, {'factory'}),
    'bunny': ('gameBunny', [{'bunnyLevel': level} for level in '123'], play_bunny, {'bunny'}),
    'stack': ('gameStack', [{'stackLevel': level} for level in '123'], play_stack, {'stack'}),
    'slime': ('gameSlime', [{'slimeLevel': level} for level in '123'], play_slime, {'slime'}),
    'crew': ('gameCrew', [{'crewLevel': level} for level in '123'], play_crew, {'crew'}),
    'robot': ('gameRobot', [{'robotMins': 1, 'robotBelt': belt} for belt in ('slow', 'normal', 'fast')], play_robot, {'robot'}),
    'diver': ('gameDiver', [{'diverLevel': level} for level in '123'], play_diver, {'diver'}),
    'memory': ('gameMemory', [{'memPairs': 3}], play_memory, {'memory'}),
    'puzzle': ('gamePuzzle', [dict(level, puzPics='cartoons', **extra) for level in THREE('puz')[:2] for extra in ({}, {'puzFaint': False, 'puzTurned': True})], play_jigsaw, {'puzzle'}),
    'wood': ('gameWood', [{'woodComplexity': c, 'woodHints': h} for c, h in ('11', '12', '13', '21', '22', '23', '33')], play_wood, {'wood'}),
    'rows': ('gameRows', [{'rowsLevel': level} for level in '123'], play_rows, {'rows'}),
    'dressup': ('gameDressUp', THREE('dress'), play_dress_up, {'dressup'}),
    'piano': ('gamePiano', [dict(level, pianoTunes=1) for level in THREE('piano')], play_piano, {'piano'}),
    'contraptions': ('gameContraptions', [{'contraptionLevel': level} for level in '123'], play_contraptions, {'contraptions'}),
    'spot': ('gameSpot', [{'spotLevel': level} for level in '123'], play_spot, {'spot'}),
    'marbles': ('gameMarbles', [{'marbleLevel': level, 'marbleMins': 0.5} for level in '123'], play_marbles, {'marbles'}),
    'digger': ('gameDigger', [{'diggerLevel': level} for level in '123'] + [{'diggerLevel': '1', 'diggerHint': True, 'diggerGoblins': False}], play_digger, {'digger'}),
    'scrap': ('gameScrap', [{'scrapLevel': level} for level in '12345'] + [{'scrapLevel': '2', 'scrapHint': False, 'scrapSpeed': 'fast'}], play_scrap, {'scrap'}),
    'blast': ('gameBlast', [{'blastLevel': level} for level in '123'] + [{'blastLevel': '2', 'blastHint': False, 'blastGoblins': False}], play_blast, {'blast'}),
    'pipes': ('gamePipes', [dict(level, pipesSize=size, pipesSpeed='1', pipesBall='2') for level in THREE('pipes') for size in ('s', 'l')], play_pipes, {'pipes'}),
    'mouse': ('gameMouse', [{'mouseLevel': level} for level in '0123'] + [{'mouseLevel': '1', 'mouseBig': True}], play_mouse, {'mouse'}),
}
