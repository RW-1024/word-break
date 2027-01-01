"""Little World: saved worlds, building by touch, and being interrupted part way. Used by run-tests.py."""
import json

# a world saved by release 112, before the building table: every building there was, each kind of thing, and a full bag
OLD_SAVE = {'v': 1, 'seed': 4242, 't': 777, 'objs': [['build', 25 + n, 20, 0, n, 700, 0] for n in range(8)] + [['tree', 20, 30, 2, 1, 0, 0], ['rock', 22, 30, 1, 0, 0, 0],
    ['stump', 24, 30, 0, 0, 650.5, 0], ['sapling', 26, 30, 0, 0, 760.3, 0], ['grass', 28, 30, 0, 0, 700.1, 1200], ['flower', 30, 30, 0, 4, -9, 0]],
    'drops': [['log', 31.25, 25.5]], 'inv': {'log': 9, 'stone': 8, 'fiber': 7, 'flower': 6, 'sapling': 5, 'pelt': 4}, 'player': [32.5, 24.5]}
PLENTY = {'log': 20, 'stone': 20, 'fiber': 20, 'flower': 20, 'sapling': 2, 'pelt': 20}
WORLD = 'LittleWorld._st().w'


def begin(app, still=False, **save):
    """Little World on the whole screen with this saved world: a clear patch round the man unless it says otherwise, no wolves and no troll.
    still: its time only goes on when step says so"""
    saved = {'v': 1, 'seed': 7, 't': 100, 'objs': [], 'drops': [], 'inv': PLENTY, 'player': [32.5, 24.5], 'tableSeen': True, **save}
    app.run("""saved => { LittleWorld.stop(); document.getElementById('worldTest')?.remove(); localStorage.setItem('littleWorld1', JSON.stringify(saved)); window.openAgain = () => {
        document.getElementById('worldTest')?.remove(); const root = document.createElement('div'); root.id = 'worldTest'; root.style.cssText = 'position:fixed;inset:0;z-index:99'; document.body.append(root);
        LittleWorld.start({ root, sounds: false, narrate: true, wolves: false, troll: false, say: t => saidLines.push(t) }); Object.assign(LittleWorld._st().timers, { grass: 1e9, flower: 1e9, rock: 1e9, tree: 1e9 }); }; openAgain(); }""", saved)
    app.pause(150)
    if still: app.run('() => cancelAnimationFrame(LittleWorld._st().raf)')


def end(app): app.run("() => { LittleWorld.stop(); document.getElementById('worldTest').remove(); }")
def bag(app): return app.run(f'({{...{WORLD}.inv}})')
def step(app, secs): app.run('secs => LittleWorld._step(secs)', secs)
def spot(app, x, y): return app.run("([x, y]) => { const s = LittleWorld._st(); return [(x + 0.5) * s.ts - s.cam.x, (y + 0.5) * s.ts - s.cam.y]; }", [x, y])
def saved(app): return app.run("JSON.parse(localStorage.getItem('littleWorld1'))")


def all_of(app):
    """Every log, stone and so on there is: in the bag, on the ground, on belts, and what the buildings (up or waiting) are made of"""
    return app.run("""() => { const w = LittleWorld._st().w, { BUILDS } = LittleWorld._lists, all = { ...w.inv }, add = (it, n = 1) => { all[it] += n; };
      const made = v => Object.entries(BUILDS[v].cost).forEach(([it, n]) => add(it, n)); w.waiting.forEach(made); LittleWorld._st().drops.forEach(d => add(d.item));
      for (const o of w.cells) if (o && o.k === 'build') { made(o.v); if (o.out) add(o.out); } else if (o && o.k === 'belt') o.on.forEach(q => add(q.item)); return all; }""")


def open_table(app, n):
    app.tap_on('.bld'); app.pause(60); app.tap_on(f'.bcard[data-b="{n}"]'); app.pause(80); assert app.run('!!LittleWorld._st().table'), f'the table did not open for building {n}'


def put(app, item, n):
    """Drag a bundle of n onto the blueprint"""
    x, y, to_x, to_y = app.run("([item, n]) => { const T = LittleWorld._st().table, q = T.cells.find(c => c.item === item && c.n === n), g = T.groups.find(c => c.item === item); return [q.x, q.y, g.x + g.w / 2, g.y + g.h / 2]; }", [item, n])
    app.drag((x, y), (to_x, to_y), 4); app.pause(30)


def into(app, item): return app.run('item => LittleWorld._st().table.in[item]', item)
def close_table(app): app.tap(*app.run('[LittleWorld._st().table.close.x, LittleWorld._st().table.close.y]')); app.pause(60); assert not app.run('!!LittleWorld._st().table'), 'the table did not close'


def world_old_save(app):
    begin(app, **OLD_SAVE); now = app.run('() => { LittleWorld._save(); return JSON.parse(localStorage.getItem("littleWorld1")); }')
    in_order = lambda things: sorted(json.dumps([round(value, 1) if isinstance(value, float) else value for value in thing]) for thing in things)
    assert in_order(now['objs']) == in_order(OLD_SAVE['objs']), 'the things in an old world changed'
    for what in ('seed', 'drops', 'inv'): assert now[what] == OLD_SAVE[what], f'{what} changed in an old world'
    assert [round(v, 2) for v in now['player']] == OLD_SAVE['player'] and not now['waiting']
    names = app.run('LittleWorld._lists.BUILDS.map(b => b.id)')[:8]; assert names == ['firepit', 'bench', 'fence', 'scarecrow', 'flowerbox', 'well', 'tent', 'house'], 'the order of the buildings changed: old worlds would turn into other buildings'
    # smashing one of them gives back all of it
    x, y = spot(app, 32, 20); before = all_of(app); app.tap_on('.smash'); app.tap(x, y); step(app, 12); app.pause(1300)
    assert app.run(f'{WORLD}.cells[20 * 64 + 32]') is None and bag(app)['log'] == 9 + 6 and bag(app)['stone'] == 8 + 4 and bag(app)['fiber'] == 7 + 2 and all_of(app) == before, 'smashing a house did not give it all back'
    end(app)


def world_building(app):
    begin(app); builds = app.run('LittleWorld._lists.BUILDS'); spots = [(28 + n % 5 * 2, 21 + n // 5 * 2) for n in range(len(builds))]
    for n, build in enumerate(builds):
        begin(app); before = all_of(app); bag_before = bag(app); open_table(app, n); time = app.run(f'{WORLD}.t'); assert app.run('LittleWorld._st().table.places.length') == sum(build['cost'].values())
        for item, count in build['cost'].items():
            done = 0
            while done < count:
                more = min(4, count - done, 3 if done == 0 and count > 3 else 4)
                if count - done < 4:   # one with more than there's room for: back it comes, and nothing's changed
                    said = app.run('saidLines.length'); put(app, item, count - done + 1); step(app, 1.2); assert into(app, item) == done, f'too many went into the {build["id"]}'; assert app.run('saidLines.slice(-1)[0]') == 'Too many!' and app.run('saidLines.length') == said + 1
                put(app, item, more); done += more; assert into(app, item) == done, f'{more} {item} did not go into the {build["id"]}: {into(app, item)}'
                assert bag(app) == bag_before or app.run('LittleWorld._st().table.done'), 'something left the bag before it was finished'
                step(app, 0.6)
        assert app.run(f'{WORLD}.t') == time, 'the world went on behind the table'
        assert all_of(app) == before and app.run(f'{WORLD}.waiting') == [n] and saved(app)['waiting'] == [n], f'the {build["id"]} is not paid for and kept'
        step(app, 5); assert app.run('!LittleWorld._st().table && LittleWorld._st().plan.b') == n, 'its blueprint did not come up'
        x, y = spots[n]; app.drag(spot(app, *app.run('[LittleWorld._st().plan.x, LittleWorld._st().plan.y]')), spot(app, x, y), 5); app.pause(50); assert app.run('[LittleWorld._st().plan.x, LittleWorld._st().plan.y]') == [x, y], 'the blueprint is not where it was let go'
        app.tap_on('.planYes'); step(app, 12); assert app.run('([x, y]) => LittleWorld._st().w.cells[y * 64 + x]?.v', [x, y]) == n and not app.run(f'{WORLD}.waiting.length'), f'the {build["id"]} did not go up'
        if build.get('makes'): app.run(f'() => {{ {WORLD}.makers[0].out = null; }}')   # what it's made already
        assert all_of(app) == before, 'something was lost or made'
    said = app.run('saidLines'); assert 'Three and three... six!' in said and 'Three and one... four!' in said and 'Three!' in said, f'the amounts are not said: {said[-8:]}'
    # one he can't afford yet opens too; what's in goes back when it's closed, and a bundle bigger than what he has stays put
    begin(app, inv={**PLENTY, 'log': 3, 'stone': 0, 'fiber': 0}); before = bag(app); open_table(app, 7); put(app, 'log', 4); assert into(app, 'log') == 0; put(app, 'log', 3); assert into(app, 'log') == 3; put(app, 'log', 1); assert into(app, 'log') == 3
    assert app.run('LittleWorld._st().table.places.length') == 12 and bag(app) == before; close_table(app); assert bag(app) == before and not app.run(f'{WORLD}.waiting.length'); open_table(app, 7); assert into(app, 'log') == 0; close_table(app)
    # several waiting: side by side, the same kind counted. Tap one out, tap its empty place: back in. Drag one out, and back onto the bag
    begin(app, waiting=[2, 2, 5, 0]); app.pause(100); shown = "[...document.querySelectorAll('.madeSlot')].filter(e => e.classList.contains('full')).map(e => e.querySelector('b').textContent)"
    assert app.run(shown) == ['', '', '2'], app.run(shown); app.tap_on('.madeSlot'); app.pause(150); assert app.run('LittleWorld._st().plan.b') == 0 and app.run(shown) == ['', '2']; app.tap_on('.planBack'); app.pause(150); assert app.run(shown) == ['', '', '2'] and not app.run('LittleWorld._st().plan')
    at = app.middle('.madeSlot'); app.drag(at, (400, 300), 6); app.pause(100); assert app.run('!!LittleWorld._st().plan'); x, y = app.run('[LittleWorld._st().plan.x, LittleWorld._st().plan.y]'); app.drag(spot(app, x, y), at, 6); app.pause(150); assert not app.run('LittleWorld._st().plan') and app.run(f'{WORLD}.waiting') == [2, 2, 5, 0]
    # a place that's taken is red: the tick does nothing there. Over grass it's fine, and the grass goes into the bag
    begin(app, waiting=[1], objs=[['rock', 34, 24, 3, 0, 0, 0], ['grass', 35, 22, 0, 0, 90, 1200]]); app.pause(80); app.tap_on('.madeSlot'); app.pause(100); before = bag(app)
    def plan_to(x, y): app.drag(spot(app, *app.run('[LittleWorld._st().plan.x, LittleWorld._st().plan.y]')), spot(app, x, y), 5); app.pause(60)
    plan_to(34, 24); assert app.run("document.querySelector('.planYes').classList.contains('no')"); app.tap_on('.planYes'); app.pause(60); assert app.run('!!LittleWorld._st().plan') and not app.run('LittleWorld._st().p.task'), 'it was built on a rock'
    plan_to(35, 22); assert app.run("!document.querySelector('.planYes').classList.contains('no')"); app.tap_on('.planYes'); step(app, 8); assert app.run(f'{WORLD}.cells[22 * 64 + 35].k') == 'build' and bag(app)['fiber'] == before['fiber'] + 1
    # shut in by rocks: it's built all the same. Interrupted by a tap somewhere else: back in its place
    ring = [['rock', 32 + dx, 24 + dy, 3, 0, 0, 0] for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]
    begin(app, waiting=[1], objs=ring); app.pause(80); app.tap_on('.madeSlot'); app.pause(80); plan_to(36, 24); app.tap_on('.planYes'); step(app, 1); assert app.run(f'{WORLD}.cells[24 * 64 + 36]?.v') == 1, "it wasn't built where he can't get to"
    begin(app, waiting=[1]); app.pause(80); app.tap_on('.madeSlot'); app.pause(80); plan_to(38, 24); app.tap_on('.planYes'); app.pause(100); app.tap(*spot(app, 30, 23)); step(app, 4); app.pause(100); assert app.run(f'{WORLD}.waiting') == [1] and app.run(shown) == ['']
    # dragged to the edge of the screen, the view moves along
    app.tap_on('.madeSlot'); app.pause(80); was = app.run('LittleWorld._st().cam.x'); app.finger('touchStart', spot(app, *app.run('[LittleWorld._st().plan.x, LittleWorld._st().plan.y]'))); app.finger('touchMove', (app.screen['width'] - 12, 300)); step(app, 1); app.finger('touchEnd'); assert app.run('LittleWorld._st().cam.x') > was + 200, "the view didn't move"
    app.tap_on('.planBack'); step(app, 4); assert abs(app.run('LittleWorld._st().cam.x') - was) < 120, "the view didn't come back to him"
    end(app)


def world_interrupted(app):
    """A pause, a learning break or the app closing while the table or the blueprint is open"""
    begin(app); before = bag(app); open_table(app, 7); put(app, 'log', 3); x, y = app.run("(() => { const q = LittleWorld._st().table.cells.find(c => c.item === 'log' && c.n === 2); return [q.x, q.y]; })()")
    app.finger('touchStart', (x, y)); app.finger('touchMove', (x, y - 200)); app.run('LittleWorld.pause()'); app.finger('touchMove', (x, y - 250)); app.finger('touchEnd'); assert into(app, 'log') == 3, 'a bundle went in during a pause'
    app.pause(100); app.tap(*app.run('[LittleWorld._st().table.close.x, LittleWorld._st().table.close.y]')); assert app.run('!!LittleWorld._st().table'), 'the table can be used during a pause'
    app.run('LittleWorld.resume()'); app.pause(60); put(app, 'log', 2); assert into(app, 'log') == 5, "the table doesn't carry on after a pause"
    app.run('() => { LittleWorld.stop(); openAgain(); }'); assert bag(app) == before and not app.run(f'{WORLD}.waiting.length'), 'closing the app at the table lost something'
    # closed the moment the last piece is in: it's built
    open_table(app, 1); put(app, 'log', 2); app.run('() => { LittleWorld.stop(); openAgain(); }'); assert app.run(f'{WORLD}.waiting') == [1] and bag(app)['log'] == before['log'] - 2
    # the blueprint
    app.pause(80); app.tap_on('.madeSlot'); app.pause(80); at = app.run('[LittleWorld._st().plan.x, LittleWorld._st().plan.y]'); app.finger('touchStart', spot(app, *at)); app.finger('touchMove', spot(app, at[0] + 1, at[1])); app.run('LittleWorld.pause()'); app.finger('touchMove', spot(app, at[0] + 3, at[1])); app.finger('touchEnd'); app.pause(60)
    assert app.run('LittleWorld._st().plan.x') == at[0] + 1; app.tap_on('.bag'); app.run('LittleWorld.resume()'); app.pause(100); app.tap_on('.planYes'); step(app, 8); assert app.run(f'{WORLD}.cells.filter(o => o && o.k === "build").length') == 1
    # smashed, and closed while the pieces are still in the air
    total = all_of(app); app.tap_on('.smash'); app.tap(*spot(app, at[0] + 1, at[1])); app.run("() => { for (let i = 0; i < 900 && LittleWorld._st().w.cells.some(o => o && o.k === 'build'); i++) LittleWorld._step(0.02); LittleWorld.stop(); openAgain(); }"); assert all_of(app) == total, 'pieces in the air were lost'
    end(app)
    # a real learning break over the table, then over the blueprint, in the app itself
    app.hand_over(noMedia=False, rewardGames=True, funWorld=True, breakMode='interval', worldPlaySecs=10, worldPerBreak=1, gameObjects=True, objL1=True, objL2=False, objL3=False, worldWolves=False, worldTroll=False)
    import players
    app.run("bag => { localStorage.removeItem('littleWorld1'); startFun('world'); Object.assign(LittleWorld._st().w.inv, bag); }", PLENTY)
    for stage in ('table', 'plan'):
        if stage == 'table': open_table(app, 7); put(app, 'log', 4)
        else: app.run('() => { LittleWorld._st().w.waiting = [3]; }'); app.pause(120); app.tap_on('.madeSlot')
        app.run('() => { funSecs = 60; }'); app.wait('funBreak && !!quiz', 15); players.play_dots(app); app.wait('!funBreak && !quiz && !LittleWorld.paused', 40)
        if stage == 'table': assert into(app, 'log') == 4, 'the break emptied the table'; put(app, 'log', 2); assert into(app, 'log') == 6; close_table(app); assert bag(app) == PLENTY
        else: assert app.run('LittleWorld._st().plan.b') == 3; app.tap_on('.planYes'); step(app, 9); assert app.run(f'{WORLD}.cells.some(o => o && o.k === "build" && o.v === 3)')
    app.run('exitFun()')


# ---------------------------------------------------------------- belts, mills and the storehouse
SAWMILL, QUARRY, STOREHOUSE = 8, 9, 10
def build(x, y, n): return ['build', x, y, 0, n, 0, 0]
def belts(*tiles): return [[x, y, way, None, []] for x, y, way in tiles]


def world_belts(app):
    """The rules, with no fingers: time goes on without waiting for it"""
    row = [(x, 24, 0) for x in range(29, 36)]
    # a mill, a belt and a storehouse fill the bag, in view and out of it
    for man in ([32.5, 27.5], [12.5, 40.5]):
        begin(app, True, objs=[build(28, 24, SAWMILL), build(36, 24, STOREHOUSE)], belts=belts(*row), player=man); before = bag(app); step(app, 60); got = bag(app)['log'] - before['log']
        assert 4 <= got <= 6, f'{got} logs in a minute'; assert {**bag(app), 'log': 0} == {**before, 'log': 0}
    # nowhere to go: the belt fills up, two to a tile, and the mill stops with one more waiting; make room and it goes on
    begin(app, True, objs=[build(28, 24, QUARRY)], belts=belts((29, 24, 0), (30, 24, 0), (31, 24, 0))); step(app, 100); full = all_of(app); load = app.run(f'{WORLD}.belts.map(o => o.on.length)')
    assert load == [2, 2, 2] and app.run(f"{WORLD}.makers[0].out") == 'stone', f'a full belt: {load}'; step(app, 60); assert all_of(app) == full, 'a mill with nowhere to put things went on'
    app.tap(*spot(app, 31.1, 24)); step(app, 25); assert all_of(app)['stone'] == full['stone'] + 1 and bag(app)['stone'] == PLENTY['stone'] + 1, 'it did not start again'
    # no belt at all: one waits outside, and a tap picks it up
    begin(app, True, objs=[build(28, 24, SAWMILL)]); step(app, 40); assert all_of(app)['log'] == PLENTY['log'] + 3 + 1; app.tap(*app.run("(() => { const s = LittleWorld._st(); return [(28.5 + 0.78) * s.ts - s.cam.x, (24.62) * s.ts - s.cam.y]; })()")); assert bag(app)['log'] == PLENTY['log'] + 1
    # a belt taken out of the middle, with things on it: they go into the bag, the rest of the belt is still good
    begin(app, True, objs=[build(36, 24, STOREHOUSE)], belts=[[x, 24, 0, None, [['log', 0.7, 0], ['stone', 0.1, 0]]] for x in range(29, 36)]); total = all_of(app); app.tap_on('.smash'); app.tap(*spot(app, 32, 24));
    assert app.run(f'{WORLD}.cells[24 * 64 + 32]') is None and all_of(app) == total, 'things on a belt were lost with it'; step(app, 30); assert all_of(app) == total and bag(app)['log'] == PLENTY['log'] + 1 + 3, bag(app)
    assert app.run(f'{WORLD}.belts.filter(o => o.x < 32).map(o => o.on.length)') == [2, 2, 2]
    # a mill smashed with one waiting outside gives back what it cost, and that one
    begin(app, True, objs=[build(34, 24, SAWMILL)]); step(app, 15); total = all_of(app); app.tap_on('.smash'); app.tap(*spot(app, 34, 24)); step(app, 10); assert bag(app) == total and total['log'] == PLENTY['log'] + 4
    # a crossing: each goes straight on. A join: both arrive. Head on: neither gets by, and nothing's lost
    begin(app, True, objs=[build(36, 24, STOREHOUSE)], belts=[[30, 24, 0, None, [['log', 0, 0]]], [31, 24, 0, 1, []], [32, 24, 0, None, []], [31, 23, 1, None, [['stone', 0, 1]]], [31, 25, 1, None, []], [31, 26, 1, None, []]]); step(app, 6)
    assert app.run(f'{WORLD}.belts.flatMap(o => o.on.map(q => [q.item, o.x, o.y]))') == [['log', 32, 24], ['stone', 31, 26]]
    begin(app, True, objs=[build(33, 24, STOREHOUSE)], belts=[[30, 24, 0, None, [['log', 0, 0]]], [31, 24, 0, None, []], [32, 24, 0, None, []], [31, 23, 1, None, [['stone', 0, 1]]]]); step(app, 8); assert bag(app) == {**PLENTY, 'log': 21, 'stone': 21}
    begin(app, True, belts=[[30, 24, 0, None, [['log', 0, 0]]], [31, 24, 2, None, [['stone', 0, 2]]]]); total = all_of(app); step(app, 10); assert all_of(app) == total and app.run(f'{WORLD}.belts.map(o => o.on.length)') == [1, 1]
    # saved and opened again, all as it was
    begin(app, True, objs=[build(28, 24, SAWMILL), build(36, 24, STOREHOUSE)], belts=belts(*row)); step(app, 33); total = all_of(app); look = f"{WORLD}.belts.map(o => [o.x, o.y, o.v, o.bend, o.on.map(q => [q.item, Math.round(q.at * 10)])])"; was = app.run(look); app.run('() => { LittleWorld.stop(); openAgain(); }'); assert all_of(app) == total; assert [line[:4] for line in app.run(look)] == [line[:4] for line in was]
    # no more on belts than the most there may be
    begin(app, True, objs=[build(28, 24, SAWMILL)], belts=belts((29, 24, 0), (30, 24, 0)) + [[x, y, 0, None, [['stone', 0.85, 0], ['stone', 0.35, 0]]] for y in range(8, 20) for x in range(20, 37)]); count = f'{WORLD}.belts.reduce((n, o) => n + o.on.length, 0)'; most = app.run('LittleWorld._lists.MOST_ON_BELTS'); assert app.run(count) > most; was = app.run(count); step(app, 25); assert app.run(count) == was and app.run(f'{WORLD}.makers[0].out') == 'log'
    # a building that turns things into others needs only its line in the list: two logs in, one stone out
    app.run("() => LittleWorld._lists.BUILDS.push({ id: 'testing', name: 'Testing', line: 'house', cost: { log: 1 }, size: [1, 1], spots: { log: [[0.5, 0.5]] }, makes: { inputs: { log: 2 }, output: 'stone', seconds: 3 } })"); new = app.run('LittleWorld._lists.BUILDS.length') - 1
    begin(app, True, objs=[build(32, 20, new), build(36, 20, STOREHOUSE)], belts=[[x, 20, 0, None, [['log', 0.6, 0]]] for x in range(27, 32)] + belts(*((x, 20, 0) for x in range(33, 36)))); total = all_of(app); step(app, 30)
    left = app.run(f"(() => {{ const o = {WORLD}.makers[0]; return [o.got.log, o.out, o.busy]; }})()"); assert bag(app)['stone'] == PLENTY['stone'] + 2 and bag(app)['log'] == PLENTY['log'] and left == [1, None, False], f'{left} {bag(app)}'
    app.run('() => { LittleWorld._lists.BUILDS.pop(); localStorage.removeItem("littleWorld1"); }'); app.run("() => { const w = LittleWorld._st().w; w.cells.fill(null); LittleWorld._belts.lookOver(); }"); end(app)


def line(app, *tiles):
    """Draw a line with a finger through these tiles"""
    places = [spot(app, *tile) for tile in tiles]; points = places[:1]
    for (x, y), (to_x, to_y) in zip(places, places[1:]): points += [(x + (to_x - x) * k / 8, y + (to_y - y) * k / 8) for k in range(1, 9)]
    app.trace(points); app.pause(40)


def world_belts_by_touch(app):
    ways = f"Object.fromEntries({WORLD}.belts.map(o => [o.x + ',' + o.y, o.cross == null ? o.v : [o.v, o.cross]]))"
    # from a mill to a storehouse: pieces between them, turning the corner, and it works
    begin(app, objs=[build(28, 22, SAWMILL), build(34, 25, STOREHOUSE), ['grass', 30, 22, 0, 0, 90, 1200]]); app.tap_on('.beltTool'); app.pause(60); line(app, (28, 22), (34, 22), (34, 25))
    assert app.run(ways) == {**{f'{x},22': 0 for x in range(29, 34)}, '34,22': 1, '34,23': 1, '34,24': 1}, app.run(ways); assert 'Belt!' in app.run('saidLines'); step(app, 30); app.pause(900); assert bag(app)['log'] >= 21 and bag(app)['fiber'] == 21
    # straight over it is a crossing; ending on it joins; along it the same way changes nothing
    line(app, (31, 20), (31, 24)); assert app.run(ways)['31,22'] == [0, 1]; line(app, (32, 20), (32, 22)); assert app.run(ways)['32,22'] == 0 and app.run(ways)['32,21'] == 1; was = app.run(ways); line(app, (29, 22), (33, 22)); assert app.run(ways) == was
    # the man walks over belts, and a tap with the belt button on goes back to walking
    app.tap(*spot(app, 30, 26)); app.pause(80); assert not app.run('LittleWorld._st().belting'); step(app, 5); app.tap(*spot(app, 30, 20)); step(app, 5); assert app.run('LittleWorld._st().p.y') < 21, 'belts are in his way'
    # round a tree that's in the way; back along the line while drawing undoes it; off a tree there's nothing
    begin(app, objs=[['tree', 31, 23, 4, 0, 0, 0]]); app.tap_on('.beltTool'); line(app, (29, 23), (34, 23)); now = app.run(ways); assert '31,23' not in now and now['29,23'] == 0 and now['34,23'] == 0 and len(now) >= 7, now
    begin(app); total = all_of(app); app.tap_on('.beltTool'); line(app, (29, 23), (34, 23), (31, 23)); assert app.run(ways) == {'29,23': 0, '30,23': 0, '31,23': 0}; line(app, (29, 25), (33, 25), (29, 25)); assert len(app.run(ways)) == 3
    # backwards along it from its end takes it up, as far as the finger goes; the smash button sweeps them up too
    line(app, (29, 21), (36, 21)); line(app, (36, 21), (33, 21)); assert {k for k in app.run(ways) if k.endswith(',21')} == {'29,21', '30,21', '31,21', '32,21'}; app.tap_on('.smash'); line(app, (29, 21), (33, 21)); assert not [k for k in app.run(ways) if k.endswith(',21')] and all_of(app) == total
    app.tap_on('.smash')
    # a log dragged out of the bag onto a belt rides on it; a tap takes it off again
    app.drag(app.middle('.slot[data-item="log"]'), spot(app, 29, 23), 6); step(app, 3); assert app.run(f'{WORLD}.belts.reduce((n, o) => n + o.on.length, 0)') == 1 and bag(app)['log'] == PLENTY['log'] - 1; step(app, 5); app.tap(*spot(app, 31.3, 23)); app.pause(900); assert bag(app) == PLENTY
    # a pause half way along a line keeps what's drawn, and leaves nothing under the finger
    app.tap_on('.beltTool'); app.finger('touchStart', spot(app, 29, 26)); app.finger('touchMove', spot(app, 31, 26)); app.run('LittleWorld.pause()'); app.finger('touchMove', spot(app, 34, 26)); app.finger('touchEnd'); app.run('LittleWorld.resume()'); app.pause(50); assert '31,26' in app.run(ways) and '32,26' not in app.run(ways) and not app.run('LittleWorld._st().line')
    # anything at all, for a while: nothing breaks, and there's as much of everything as at the start
    begin(app, objs=[build(33, 21, STOREHOUSE), build(28, 26, STOREHOUSE), build(36, 27, 1)]); total = all_of(app)
    app.run("""() => { let n = 11; const r = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648, s = LittleWorld._st(), cv = s.cv, at = () => ({ x: 120 + r() * (s.vw - 240), y: 120 + r() * (s.vh - 260) });
      const send = (type, p, el = cv) => el.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: p.x, clientY: p.y, bubbles: true, cancelable: true })), press = name => { const el = document.querySelector('.' + name); send('pointerdown', { x: 0, y: 0 }, el); send('pointerup', { x: 0, y: 0 }, el); };
      for (let i = 0; i < 500; i++) {
        const what = r(); if (what < 0.08) press('smash'); else if (what < 0.3 && !s.belting) press('beltTool');
        for (const it of ['log', 'stone', 'flower']) { const on = s.w.belts[Math.floor(r() * s.w.belts.length)]; if (on && s.w.inv[it] > 3 && on.on.length === 0) { s.w.inv[it]--; on.on.push({ item: it, at: r() * 0.9, d: on.v, step: -1 }); } }
        if (s.smashing && r() < 0.8) { const p = at(), o = s.w.cells[Math.floor((p.y + s.cam.y) / s.ts) * 64 + Math.floor((p.x + s.cam.x) / s.ts)]; if (!o || o.k === 'belt') { send('pointerdown', p); send('pointerup', p); } continue; }
        if (!s.belting) continue; let p = at(); send('pointerdown', p); for (let k = 0; k < 2 + r() * 8; k++) { const to = at(); for (let j = 1; j < 5; j++) send('pointermove', { x: p.x + (to.x - p.x) * j / 5, y: p.y + (to.y - p.y) * j / 5 }); p = to; if (r() < 0.3) LittleWorld._step(0.5); } if (r() < 0.1) { LittleWorld.pause(); LittleWorld.resume(); } send('pointerup', p); LittleWorld._step(r() * 3);
      } }""")
    app.pause(1500); now = all_of(app); assert now == total, f'{total} became {now}'; odd = app.run(f"{WORLD}.belts.filter(o => o.on.length > 8 || o.on.some(q => !(q.at >= 0 && q.at < 1))).map(o => o.on.map(q => [q.at, q.d]))"); assert not odd, odd
    end(app)
