"""Little World: saved worlds, building by touch, and being interrupted part way. Used by run-tests.py."""
import json

# a world saved by release 112, before the building table: every building there was, each kind of thing, and a full bag
OLD_SAVE = {'v': 1, 'seed': 4242, 't': 777, 'objs': [['build', 25 + n, 20, 0, n, 700, 0] for n in range(8)] + [['tree', 20, 30, 2, 1, 0, 0], ['rock', 22, 30, 1, 0, 0, 0],
    ['stump', 24, 30, 0, 0, 650.5, 0], ['sapling', 26, 30, 0, 0, 760.3, 0], ['grass', 28, 30, 0, 0, 700.1, 1200], ['flower', 30, 30, 0, 4, -9, 0]],
    'drops': [['log', 31.25, 25.5]], 'inv': {'log': 9, 'stone': 8, 'fiber': 7, 'flower': 6, 'sapling': 5, 'pelt': 4}, 'player': [32.5, 24.5]}
PLENTY = {'log': 20, 'stone': 20, 'fiber': 20, 'flower': 20, 'sapling': 20, 'pelt': 20, 'wheat': 0, 'loaf': 0, 'apple': 0, 'pie': 0}
EVERYTHING = ['firepit', 'bench', 'fence', 'scarecrow', 'flowerbox', 'well', 'tent', 'house', 'sawmill', 'quarry', 'storehouse', 'farm', 'bakery', 'combiner', 'splitter', 'taker', 'orchard', 'pies']
WORLD = 'LittleWorld._st().w'


def begin(app, still=False, **save):
    """Little World on the whole screen with this saved world: a clear patch round the man unless it says otherwise, no wolves and no troll.
    still: its time only goes on when step says so"""
    saved = {'v': 1, 'seed': 7, 't': 100, 'objs': [], 'drops': [], 'inv': PLENTY, 'player': [32.5, 24.5], 'tableSeen': True, 'open': EVERYTHING, **save}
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
      for (const o of w.cells) if (o && o.k === 'build') { made(o.v); LittleWorld._belts.inside(o).forEach(it => add(it)); } else if (o && o.k === 'belt') o.on.forEach(q => add(q.item, q.n)); return all; }""")


def open_table(app, n):
    app.tap_on('.bld'); app.pause(60); app.tap_on('.groupTab[data-g="%s"]' % app.run('n => document.querySelector(`.bcard[data-b="${n}"]`).dataset.in', n)); app.pause(40); app.tap_on(f'.bcard[data-b="{n}"]'); app.pause(80); assert app.run('!!LittleWorld._st().table'), f'the table did not open for building {n}'


def put(app, item, n):
    """Drag a bundle of n onto the blueprint"""
    x, y, to_x, to_y = app.run("([item, n]) => { const T = LittleWorld._st().table, q = T.cells.find(c => c.item === item && c.n === n), g = T.groups.find(c => c.item === item); return [q.x, q.y, g.x + g.w / 2, g.y + g.h / 2]; }", [item, n])
    app.drag((x, y), (to_x, to_y), 4); app.pause(30)


def plan_to(app, x, y):
    """Drag the blueprint until its top left is on this square"""
    at = app.run('[LittleWorld._st().plan.x, LittleWorld._st().plan.y]'); app.drag(spot(app, *at), spot(app, x, y), 5); app.pause(50)


def into(app, item): return app.run('item => LittleWorld._st().table.in[item]', item)
def close_table(app): app.tap(*app.run('[LittleWorld._st().table.close.x, LittleWorld._st().table.close.y]')); app.pause(60); assert not app.run('!!LittleWorld._st().table'), 'the table did not close'


# a world saved by the release after that, with belts, when every building still had a single square
OLD_TOWN = {'v': 1, 'seed': 77, 't': 400, 'objs': [['build', 28, 22, 0, 8, 90, 0, {'side': 0, 'out': None, 'got': {}, 'done': 3.5, 'busy': True}], ['build', 30, 27, 0, 9, 90, 0, {'side': 3, 'out': 'stone', 'got': {}, 'done': 0, 'busy': False}],
    ['build', 36, 22, 0, 10, 90, 0], ['build', 26, 27, 0, 8, 90, 0, {'side': 0, 'out': None, 'got': {}, 'done': 1, 'busy': True}], ['build', 27, 26, 0, 2, 90, 0], ['build', 25, 27, 0, 2, 90, 0], ['tree', 29, 21, 4, 0, 0, 0], ['tree', 26, 28, 4, 0, 0, 0], ['grass', 37, 23, 0, 0, 300, 1200]],
    'drops': [], 'belts': [[x, 22, 0, None, [['log', 0.4, 0]] if x == 31 else []] for x in range(29, 36)] + [[30, y, 3, None, []] for y in range(23, 27)], 'inv': {'log': 3, 'stone': 2, 'fiber': 1, 'flower': 0, 'sapling': 0, 'pelt': 0}, 'waiting': [8], 'tableSeen': True, 'player': [33.5, 25.5]}


def grown_well(app, old):
    """Every building from an old world is still there, over the square it had, and nothing's on top of anything else"""
    now = app.run("() => { LittleWorld._save(); return JSON.parse(localStorage.getItem('littleWorld1')); }"); builds = [o for o in now['objs'] if o[0] == 'build']; was = [o for o in old['objs'] if o[0] == 'build']
    over = lambda o: {(o[1] + dx, o[2] + dy) for dx in range(o[7]['w']) for dy in range(o[7]['h'])}; taken = [at for o in builds for at in over(o)] + [(b[0], b[1]) for b in now['belts']] + [(o[1], o[2]) for o in now['objs'] if o[0] != 'build']
    assert len(taken) == len(set(taken)), 'two things on one square'; assert len(builds) == len(was)
    for o in was: assert [b for b in builds if b[4] == o[4] and (o[1], o[2]) in over(b)], f'the building at {o[1:3]} is gone'
    rest = lambda save: sorted(json.dumps([round(value, 1) if isinstance(value, float) else value for value in thing]) for thing in save['objs'] if thing[0] not in ('build', 'grass', 'flower')); assert rest(now) == rest(old), 'the trees and rocks in an old world changed'
    assert now['seed'] == old['seed'] and now['inv'] == {**old['inv'], 'wheat': 0, 'loaf': 0, 'apple': 0, 'pie': 0}, 'the bag changed in an old world'
    assert now['open'][:11] == EVERYTHING[:11], 'something has gone from the build menu of an old world'
    assert [round(v, 2) for v in now['player']] == old['player'] and now['waiting'] == old.get('waiting', []); again = app.run("() => { openAgain(); cancelAnimationFrame(LittleWorld._st().raf); LittleWorld._save(); return JSON.parse(localStorage.getItem('littleWorld1')); }"); assert again['objs'] == now['objs'] and again['belts'] == now['belts'], 'it changes again every time it is opened'
    return builds


def world_old_save(app):
    begin(app, True, open=None, **OLD_SAVE); builds = grown_well(app, OLD_SAVE); assert [o for o in builds if o[4] == 7][0][7]['w'] == 2, 'there was room for the house to grow'; assert app.run("JSON.parse(localStorage.getItem('littleWorld1')).drops") == OLD_SAVE['drops']
    names = app.run('LittleWorld._lists.BUILDS.map(b => b.id)')[:11]; assert names == ['firepit', 'bench', 'fence', 'scarecrow', 'flowerbox', 'well', 'tent', 'house', 'sawmill', 'quarry', 'storehouse'], 'the order of the buildings changed: old worlds would turn into other buildings'
    # smashing one of them gives back all of it
    before = all_of(app); app.tap_on('.smash'); app.tap(*spot(app, 32, 20)); step(app, 12)
    assert app.run(f'{WORLD}.cells[20 * 64 + 32]') is None and bag(app)['log'] == 9 + 6 and bag(app)['stone'] == 8 + 4 and bag(app)['fiber'] >= 7 + 2 and all_of(app) == before, 'smashing a house did not give it all back'
    # mills, belts and a storehouse from before they had more than one square: shut in or not, all still working
    # the two releases after those: one stub for each building, and no amounts on the belts; then bundles, and everything in the menu
    begin(app, True, open=None, objs=[build(27, 23, 8, port=[28, 24, 0], on=[['log', 0.5, 0]], got={}, done=2, busy=True), build(36, 23, 10)], belts=[[x, 24, 0, None, [['stone', 0.5, 0]] if x == 30 else []] for x in range(29, 36)]); assert app.run(f'LittleWorld._belts.inside({WORLD}.makers[0])') == ['log']; step(app, 30); assert bag(app)['stone'] == 21 and bag(app)['log'] >= 23 and 'taker' not in app.run(f'{WORLD}.open')
    begin(app, True, open=None, all=True); assert app.run(f'{WORLD}.open') == EVERYTHING[:16]
    begin(app, True, open=None, **OLD_TOWN); builds = grown_well(app, OLD_TOWN); size = {(o[4], o[7]['w']) for o in builds}; assert {(9, 2), (10, 2), (8, 1)} <= size, size
    step(app, 60); got = bag(app); assert got['log'] >= 3 + 4 and got['stone'] >= 2 + 4, f'an old factory has stopped: {got}'
    end(app)


def world_building(app):
    begin(app); builds = app.run('LittleWorld._lists.BUILDS'); spots = [(27 + n % 3 * 3, 20 + n % 2 * 6) for n in range(len(builds))]
    for n, build in enumerate(builds):
        if build.get('soon'): continue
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
        x, y = spots[n]; plan_to(app, x, y); assert app.run('[LittleWorld._st().plan.x, LittleWorld._st().plan.y]') == [x, y], 'the blueprint is not where it was let go'
        assert app.run('LittleWorld._st().plan.w * LittleWorld._st().plan.h') == len(app.run('n => { const [w, h] = LittleWorld._lists.BUILDS[n].foot || [1, 1]; return Array(w * h).fill(0); }', n)); app.tap_on('.planYes'); step(app, 9); assert app.run('([x, y]) => LittleWorld._st().w.cells[y * 64 + x]?.v', [x, y]) == n and not app.run(f'{WORLD}.waiting.length'), f'the {build["id"]} did not go up'
        if build.get('makes'): app.run(f'() => {{ {WORLD}.makers[0].stubs.forEach(s => {{ s.on = []; }}); {WORLD}.makers[0].give = []; }}')   # what it's made already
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
    plan_to(app, 34, 24); assert app.run("document.querySelector('.planYes').classList.contains('no')"); app.tap_on('.planYes'); app.pause(60); assert app.run('!!LittleWorld._st().plan') and not app.run('LittleWorld._st().p.task'), 'it was built on a rock'
    plan_to(app, 35, 22); assert app.run("!document.querySelector('.planYes').classList.contains('no')"); app.tap_on('.planYes'); step(app, 8); assert app.run(f'{WORLD}.cells[22 * 64 + 35].k') == 'build' and bag(app)['fiber'] == before['fiber'] + 1
    # a big one shows exactly the squares something's in the way of, and the voice says what it is
    begin(app, waiting=[7], objs=[['rock', 35, 24, 3, 0, 0, 0], ['tree', 36, 21, 4, 0, 0, 0]], belts=[[38, 25, 0, None, []]]); app.pause(80); app.tap_on('.madeSlot'); app.pause(80); way = "document.querySelector('.planYes').classList.contains('no')"
    for x, y, line in ((34, 24, 'A rock is in the way!'), (35, 20, 'A tree is in the way!'), (37, 24, 'A belt is in the way!')): plan_to(app, x, y); assert app.run(way) and app.run('saidLines.slice(-1)[0]') == line, app.run('saidLines.slice(-3)')
    plan_to(app, 33, 21); assert not app.run(way); app.tap_on('.planYes'); step(app, 9); assert app.run(f"{WORLD}.cells.filter(o => o && (o.k === 'build' || o.k === 'part')).map(o => [o.x, o.y])") == [[33, 21], [34, 21], [33, 22], [34, 22]]
    # shut in by rocks: it's built all the same. Interrupted by a tap somewhere else: back in its place
    ring = [['rock', 32 + dx, 24 + dy, 3, 0, 0, 0] for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]
    begin(app, waiting=[1], objs=ring); app.pause(80); app.tap_on('.madeSlot'); app.pause(80); plan_to(app, 36, 24); app.tap_on('.planYes'); step(app, 1); assert app.run(f'{WORLD}.cells[24 * 64 + 36]?.v') == 1, "it wasn't built where he can't get to"
    begin(app, waiting=[1]); app.pause(80); app.tap_on('.madeSlot'); app.pause(80); plan_to(app, 38, 24); app.tap_on('.planYes'); app.pause(100); app.tap(*spot(app, 30, 23)); step(app, 4); app.pause(100); assert app.run(f'{WORLD}.waiting') == [1] and app.run(shown) == ['']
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
FEET = {7: [2, 2], 8: [2, 2], 9: [2, 2], 10: [2, 2], 11: [3, 2], 12: [2, 2], 13: [2, 2], 14: [2, 2], 15: [2, 2], 16: [2, 2], 17: [2, 2]}


def build(x, y, n, **more):
    """A building with its top left square here"""
    w, h = FEET.get(n, [1, 1]); return ['build', x, y, 0, n, 0, 0, {'w': w, 'h': h, **more}]


def belts(*tiles): return [[x, y, way, None, []] for x, y, way in tiles]


def world_belts(app):
    """The rules, with no fingers: time goes on without waiting for it"""
    row = [(x, 24, 0) for x in range(29, 36)]; mill, store = build(27, 23, SAWMILL), build(36, 23, STOREHOUSE)
    # a mill, a belt and a storehouse fill the bag, in view and out of it
    for man in ([32.5, 27.5], [12.5, 40.5]):
        begin(app, True, objs=[mill, store], belts=belts(*row), player=man); before = bag(app); step(app, 60); got = bag(app)['log'] - before['log']
        assert 7 <= got <= 10, f'{got} logs in a minute'; assert {**bag(app), 'log': 0} == {**before, 'log': 0}
    # nowhere to go: the belt fills up, two to a square, and the mill stops; make room and it goes on
    begin(app, True, objs=[build(27, 23, QUARRY)], belts=belts((29, 24, 0), (30, 24, 0), (31, 24, 0))); step(app, 130); full = all_of(app); load = app.run(f'{WORLD}.belts.map(o => o.on.length)')
    assert sum(load) == 6 and min(load) and app.run(f"{WORLD}.makers[0].full"), f'a full belt: {load}'; step(app, 60); assert all_of(app) == full, 'a mill with nowhere to put things went on'
    app.tap(*spot(app, 31.1, 24)); step(app, 25); assert all_of(app)['stone'] == full['stone'] + 1 and bag(app)['stone'] == PLENTY['stone'] + 1, 'it did not start again'
    # no belt but its own: two wait on that, and a tap picks one up
    begin(app, True, objs=[mill]); step(app, 60); assert all_of(app)['log'] == PLENTY['log'] + 3 + 3; app.tap(*spot(app, 28.35, 24)); assert bag(app)['log'] == PLENTY['log'] + 1 and app.run(f'{WORLD}.makers[0].stubs[0].on.length') == 1
    # a belt taken out of the middle, with things on it: they go into the bag, the rest of the belt is still good
    begin(app, True, objs=[store], belts=[[x, 24, 0, None, [['log', 0.8, 0], ['stone', 0.1, 0]]] for x in range(29, 36)]); total = all_of(app); app.tap_on('.smash'); app.tap(*spot(app, 32, 24))
    assert app.run(f'{WORLD}.cells[24 * 64 + 32]') is None and all_of(app) == total, 'things on a belt were lost with it'; step(app, 30); assert all_of(app) == total and bag(app)['log'] == PLENTY['log'] + 1 + 3, bag(app)
    assert app.run(f'{WORLD}.belts.filter(o => o.x < 32).reduce((n, o) => n + o.on.length, 0)') == 6
    # a mill smashed with one on its own belt gives back what it cost, and that one
    begin(app, True, objs=[build(34, 24, SAWMILL)]); step(app, 6.5); total = all_of(app); app.tap_on('.smash'); app.tap(*spot(app, 34, 24)); step(app, 5); assert bag(app) == total and total['log'] == PLENTY['log'] + 4
    # a crossing: each goes straight on. A join: both arrive. Head on: neither gets by, and nothing's lost
    begin(app, True, objs=[store], belts=[[30, 24, 0, None, [['log', 0, 0]]], [31, 24, 0, 1, []], [32, 24, 0, None, []], [31, 23, 1, None, [['stone', 0, 1]]], [31, 25, 1, None, []], [31, 26, 1, None, []]]); step(app, 6)
    assert app.run(f'{WORLD}.belts.flatMap(o => o.on.map(q => [q.item, o.x, o.y]))') == [['log', 32, 24], ['stone', 31, 26]]
    begin(app, True, objs=[build(33, 24, STOREHOUSE)], belts=[[30, 24, 0, None, [['log', 0, 0]]], [31, 24, 0, None, []], [32, 24, 0, None, []], [31, 23, 1, None, [['stone', 0, 1]]]]); step(app, 8); assert bag(app) == {**PLENTY, 'log': 21, 'stone': 21}
    begin(app, True, belts=[[30, 24, 0, None, [['log', 0, 0]]], [31, 24, 2, None, [['stone', 0, 2]]]]); total = all_of(app); step(app, 10); assert all_of(app) == total and app.run(f'{WORLD}.belts.map(o => o.on.length)') == [1, 1]
    # saved and opened again, all as it was
    begin(app, True, objs=[mill, store], belts=belts(*row)); step(app, 41); total = all_of(app); look = f"{WORLD}.belts.map(o => [o.x, o.y, o.v, o.bend, o.on.map(q => [q.item, Math.round(q.at * 10)])])"; was = app.run(look); app.run('() => { LittleWorld.stop(); openAgain(); }'); assert all_of(app) == total; assert [line[:4] for line in app.run(look)] == [line[:4] for line in was]
    # no more on belts than the most there may be
    begin(app, True, objs=[mill], belts=belts((29, 24, 0), (30, 24, 0)) + [[x, y, 0, None, [['stone', 0.85, 0], ['stone', 0.35, 0]]] for y in range(8, 20) for x in range(20, 37)]); count = f'{WORLD}.belts.reduce((n, o) => n + o.on.length, 0)'; most = app.run('LittleWorld._lists.MOST_ON_BELTS'); assert app.run(count) > most; was = app.run(count); step(app, 25); assert app.run(count) == was and app.run(f'{WORLD}.makers[0].full')
    # a building that turns things into others needs only its line in the list: a bundle of two logs in, one stone out
    app.run("() => LittleWorld._lists.BUILDS.push({ id: 'testing', name: 'Testing', line: 'house', cost: { log: 1 }, size: [1, 1], spots: { log: [[0.5, 0.5]] }, makes: { inputs: { log: 2 }, output: 'stone', seconds: 3 } })"); new = app.run('LittleWorld._lists.BUILDS.length') - 1
    begin(app, True, objs=[build(32, 20, new), build(36, 19, STOREHOUSE)], belts=[[x, 20, 0, None, [['log', 0.6, 0, 2]] if x != 29 else []] for x in range(27, 32)] + belts(*((x, 20, 0) for x in range(33, 36)))); step(app, 30)
    left = app.run(f"(() => {{ const o = {WORLD}.makers[0]; return [o.got.log, o.stubs[0].on.length, o.busy]; }})()"); assert bag(app)['stone'] == PLENTY['stone'] + 4 and bag(app)['log'] == PLENTY['log'] and left == [None, 0, False], f'{left} {bag(app)}'
    app.run('() => { LittleWorld._lists.BUILDS.pop(); const w = LittleWorld._st().w; w.cells.fill(null); LittleWorld._belts.lookOver(); localStorage.removeItem("littleWorld1"); }'); end(app)


WAYS = f"Object.fromEntries({WORLD}.belts.filter(o => !o.owner).map(o => [o.x + ',' + o.y, o.cross == null ? o.v : [o.v, o.cross]]))"
def end_at(app, x, y): return app.run("([x, y]) => { const s = LittleWorld._st(), o = s.w.belts.find(o => o.x === x && o.y === y), [hx, hy] = LittleWorld._belts.handleAt(o); return [hx * s.ts - s.cam.x, hy * s.ts - s.cam.y]; }", [x, y])


def line(app, start, *tiles):
    """Take hold of the end of the belt on this square and draw it through these squares"""
    places = [tuple(end_at(app, *start))] + [spot(app, *tile) for tile in tiles]; points = places[:1]
    for (x, y), (to_x, to_y) in zip(places, places[1:]): points += [(x + (to_x - x) * k / 10, y + (to_y - y) * k / 10) for k in range(1, 11)]
    app.trace(points); app.pause(40)


def world_belts_by_touch(app):
    # from a mill's own belt to a storehouse, square by square and round the corner, and it works. No tool to choose first
    begin(app, True, objs=[build(27, 21, SAWMILL), build(34, 25, STOREHOUSE), ['grass', 30, 22, 0, 0, 90, 1200]]); line(app, (28, 22), (34, 22), (34, 25))
    assert app.run(WAYS) == {**{f'{x},22': 0 for x in range(29, 34)}, '34,22': 1, '34,23': 1, '34,24': 1}, app.run(WAYS); assert 'Belt!' in app.run('saidLines'); step(app, 30); assert bag(app)['log'] >= 21 and bag(app)['fiber'] == 21
    # its end at the storehouse can be taken again: back along it makes it shorter, and on from there somewhere else
    line(app, (34, 24), (34, 22), (32, 22)); assert app.run(WAYS) == {f'{x},22': 0 for x in range(29, 33)}, app.run(WAYS); line(app, (32, 22), (32, 22), (32, 26), (34, 26)); now = app.run(WAYS); assert now['32,22'] == 1 and now['33,26'] == 0 and len(now) == 9, now
    step(app, 30); got = bag(app)['log']; step(app, 21); assert bag(app)['log'] >= got + 1
    # all the way back to the mill, then out of another side of it
    total = all_of(app)['log']; line(app, (33, 26), (32, 26), (32, 22), (28, 22)); assert app.run(WAYS) == {} and app.run(f'{WORLD}.makers[0].stubs[0].on.length') <= 2 and all_of(app)['log'] == total; line(app, (28, 22), (28, 22), (28, 25)); assert app.run(WAYS) == {'28,23': 1, '28,24': 1, '28,25': 1}, app.run(WAYS); assert app.run(f'{WORLD}.makers[0].stubs[0].v') == 1
    # the man walks over belts; a tap on an end is a tap like any other
    begin(app, True, belts=belts(*((28, y, 1) for y in range(20, 26)))); app.tap(*spot(app, 30, 26)); step(app, 5); app.tap(*spot(app, 28, 25)); step(app, 5); assert app.run('Math.floor(LittleWorld._st().p.x)') == 28, 'belts are in his way'; app.tap(*spot(app, 25, 23)); step(app, 5); assert app.run('LittleWorld._st().p.x') < 26
    # straight over another belt is a crossing; ending on it joins it; dragged back off, the other one is as it was
    begin(app, True, objs=[build(29, 19, SAWMILL)], belts=belts(*((x, 24, 0) for x in range(27, 35)))); line(app, (30, 20), (32, 20), (32, 26)); now = app.run(WAYS); assert now['32,24'] == [0, 1] and now['32,26'] == 1, now
    line(app, (32, 26), (32, 24)); now = app.run(WAYS); assert now['32,24'] == [0, 1] or now['32,24'] == 0, now; line(app, (32, 23), (32, 22)); now = app.run(WAYS); assert now['32,24'] == 0 and '32,25' not in now and '32,23' not in now, now
    line(app, (32, 22), (32, 22), (32, 24)); now = app.run(WAYS); assert now['32,24'] == 0 and now['32,23'] == 1; step(app, 40); assert app.run(f"{WORLD}.belts.filter(o => o.y === 24 && o.x > 32).some(o => o.on.length)"), 'nothing came across where they join'
    # round a tree that's in the way
    begin(app, True, objs=[build(27, 22, SAWMILL), ['tree', 31, 23, 4, 0, 0, 0]]); line(app, (28, 23), (34, 23)); now = app.run(WAYS); assert '31,23' not in now and now['29,23'] == 0 and now['34,23'] == 0 and len(now) >= 7, now
    # the smash button sweeps pieces up
    total = all_of(app); app.tap_on('.smash'); app.trace([spot(app, x, 23) for x in (29, 30, 30.4)]); assert not {'29,23', '30,23'} & set(app.run(WAYS)) and all_of(app) == total; app.tap_on('.smash')
    # a log dragged out of the bag onto a belt rides on it; a tap takes it off again
    begin(app, True, belts=belts((29, 23, 0), (30, 23, 0), (31, 23, 0))); app.drag(app.middle('.slot[data-item="log"]'), spot(app, 29, 23), 6); step(app, 3); assert app.run(f'{WORLD}.belts.reduce((n, o) => n + o.on.length, 0)') == 1 and bag(app)['log'] == PLENTY['log'] - 1; step(app, 5); app.tap(*spot(app, 31.35, 23)); assert bag(app) == PLENTY
    # a pause half way along a line keeps what's drawn, and leaves nothing under the finger
    x, y = end_at(app, 31, 23); app.finger('touchStart', (x, y)); app.finger('touchMove', spot(app, 33, 23)); app.finger('touchMove', spot(app, 34, 23)); app.pause(80); app.run('LittleWorld.pause()'); app.finger('touchMove', spot(app, 36, 23)); app.finger('touchEnd'); app.run('LittleWorld.resume()'); app.pause(50); now = app.run(WAYS); assert "34,23" in now and "35,23" not in now and not app.run("!!LittleWorld._st().line"), now
    # a building tapped wiggles and says its name, and that's all
    begin(app, True, objs=[build(34, 23, 7)]); app.tap(*spot(app, 34.5, 24)); assert app.run('saidLines.slice(-1)[0]') == 'House!' and app.run(f'{WORLD}.builds[0].wiggle') > 0 and not app.run('LittleWorld._st().p.task')
    # anything at all, for a while: nothing breaks, and there's as much of everything as at the start
    app.run('() => LittleWorld._lists.BUILDS.forEach(b => { if (b.makes) { b.makes.was = b.makes.seconds; b.makes.seconds = 1e9; } })')
    begin(app, objs=[build(33, 21, STOREHOUSE), build(28, 26, STOREHOUSE), build(37, 27, 1), build(28, 20, SAWMILL), build(36, 24, QUARRY), build(32, 27, SAWMILL)], belts=belts((31, 24, 0), (32, 24, 0), (33, 24, 1))); total = all_of(app)
    wrong = app.run("""() => { let n = 11; const r = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648, s = LittleWorld._st(), cv = s.cv, at = () => ({ x: 120 + r() * (s.vw - 240), y: 120 + r() * (s.vh - 260) }), wrong = [];
      const send = (type, p, el = cv) => el.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: p.x, clientY: p.y, bubbles: true, cancelable: true }));
      for (let i = 0; i < 600; i++) {
        for (const it of ['log', 'stone', 'flower']) { const on = s.w.belts[Math.floor(r() * s.w.belts.length)]; if (on && s.w.inv[it] > 3 && on.on.length === 0) { s.w.inv[it]--; on.on.push({ item: it, n: 1, at: r() * 0.9, d: on.v, step: -1 }); } }
        if (r() < 0.25) { const b = s.w.belts.filter(o => !o.owner), o = b[Math.floor(r() * b.length)]; if (o) { document.querySelector('.smash').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, bubbles: true })); const p = { x: (o.x + 0.5) * s.ts - s.cam.x, y: (o.y + 0.5) * s.ts - s.cam.y }; send('pointerdown', p); send('pointerup', p); if (s.smashing) document.querySelector('.smash').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, bubbles: true })); } continue; }
        const ends = s.w.belts.filter(o => o.end), o = ends[Math.floor(r() * ends.length)], [hx, hy] = LittleWorld._belts.handleAt(o); let p = { x: hx * s.ts - s.cam.x, y: hy * s.ts - s.cam.y }; send('pointerdown', p);
        for (let k = 0; k < 2 + r() * 6; k++) { const to = at(); for (let j = 1; j < 6; j++) send('pointermove', { x: p.x + (to.x - p.x) * j / 5, y: p.y + (to.y - p.y) * j / 5 }); p = to; if (r() < 0.3) LittleWorld._step(0.5); }
        if (r() < 0.1) { LittleWorld.pause(); LittleWorld.resume(); } send('pointerup', p); LittleWorld._step(r() * 3);
        for (const o of s.w.belts) if (!o.owner && s.w.cells[o.y * 64 + o.x] !== o) wrong.push('a belt that is not on its square'); if (s.line) wrong.push('a line left over'); if (s.w.cells.filter(o => o && o.k === 'build').length !== 6) wrong.push('a building went');
      } return [...new Set(wrong)]; }""")
    assert not wrong, wrong; app.pause(1200); now = all_of(app); assert now == total, f'{total} became {now}'; odd = app.run(f"{WORLD}.belts.filter(o => o.on.length > 8 || o.on.some(q => !(q.at >= 0 && q.at < 1))).map(o => o.on.map(q => [q.at, q.d]))"); assert not odd, odd
    app.run('() => LittleWorld._lists.BUILDS.forEach(b => { if (b.makes) b.makes.seconds = b.makes.was; })'); end(app)


# ---------------------------------------------------------------- bundles, and the machines that change their amounts
FARM, BAKERY, COMBINER, SPLITTER, TAKER = 11, 12, 13, 14, 15
def along(x0, x1, y, *loads): return [[x, y, 0, None, [[item, 0.5, 0, n] for at, item, n in loads if at == x]] for x in range(x0, x1)]
def on_belts(app): return app.run(f"{WORLD}.belts.flatMap(o => o.on.map(q => [q.item, q.n, o.x, o.y]))")


def world_machines(app):
    """Bundles through each machine: the right amounts come out, none lost, and what can't be used waits where it can be got back"""
    bin_ = build(40, 23, STOREHOUSE); said = lambda: app.run('saidLines')
    def check(total, why): assert all_of(app) == total, f'{why}: {total} became {all_of(app)}'
    # a combiner ties together one bundle from each belt
    for loads, tied in (((1, 1, 1), 3), ((2, 1), 3), ((1, 4), 5), ((3, 3), 6), ((2, 2, 2), 6), ((5,), 5)):
        begin(app, True, objs=[build(33, 23, COMBINER)], belts=sum((belt for belt in ([[32, 23, 0, None, [['wheat', 0.1, 0, loads[0]]]]], [[32, 24, 0, None, [['wheat', 0.1, 0, loads[1]]]]] if len(loads) > 1 else [], [[33, 22, 1, None, [['wheat', 0.1, 1, loads[2]]]]] if len(loads) > 2 else [])), [])); total = all_of(app)
        step(app, 6); assert [q[:2] for q in on_belts(app)] == [['wheat', tied]], f'{loads} tied together made {on_belts(app)}'; check(total, 'the combiner')
    assert 'Three and three... six!' in said() and 'One and one and one... three!' in said() and 'Four and one... five!' in said()
    # it waits for the slowest; more than six won't go in, and can be picked up off the belt, and then it goes on
    begin(app, True, objs=[build(33, 23, COMBINER)], belts=[[32, 23, 0, None, [['wheat', 0.1, 0, 4]]], [32, 24, 0, None, []]]); total = all_of(app); step(app, 10); assert not on_belts(app) and app.run(f'LittleWorld._belts.inside({WORLD}.makers[0]).length') == 4
    app.run(f"() => {{ {WORLD}.belts.find(o => o.y === 24 && !o.owner).on.push({{ item: 'wheat', n: 3, at: 0, d: 0, step: -1 }}); }}"); total['wheat'] += 3; step(app, 4); assert app.run(f'{WORLD}.makers[0].no.why') == 'much' and on_belts(app) == [['wheat', 3, 32, 24]] and 'Too many!' in said(); check(total, 'too many')
    app.tap(*spot(app, 32.35, 24)); assert bag(app)['wheat'] == 3 and not on_belts(app); check(total, 'picked up'); app.pause(1300); app.drag(app.middle('.slot[data-item="wheat"]'), spot(app, 32, 24), 6); step(app, 9); assert [q[:2] for q in on_belts(app)] == [['wheat', 5]], [on_belts(app), app.run(f'LittleWorld._belts.inside({WORLD}.makers[0])'), bag(app), app.run('LittleWorld._st().drops.length')]; check(total, 'after that')
    # a belt taken away while it waits: it goes on with what it has
    begin(app, True, objs=[build(33, 23, COMBINER)], belts=[[32, 23, 0, None, [['wheat', 0.1, 0, 2]]], [32, 24, 0, None, []]]); total = all_of(app); step(app, 3); app.tap_on('.smash'); app.tap(*spot(app, 32, 24)); app.tap_on('.smash'); step(app, 4); assert [q[:2] for q in on_belts(app)] == [['wheat', 2]]; check(total, 'a belt taken away')
    # a splitter halves; the bigger half of an odd one comes out first; single ones go out of each side in turn. A taker takes one off
    for machine, n, outs in ((SPLITTER, 6, [3, 3]), (SPLITTER, 4, [2, 2]), (SPLITTER, 2, [1, 1]), (SPLITTER, 3, [2, 1]), (SPLITTER, 5, [3, 2]), (TAKER, 3, [2, 1]), (TAKER, 6, [5, 1]), (TAKER, 1, [0, 1])):
        begin(app, True, objs=[build(33, 23, machine)], belts=[[32, 24, 0, None, [['loaf', 0.1, 0, n]]]]); total = all_of(app); step(app, 6); assert app.run(f'{WORLD}.makers[0].stubs.map(s => s.on.reduce((all, q) => all + q.n, 0))') == outs, f'{machine}, {n}: {on_belts(app)}'; check(total, 'split')
    begin(app, True, objs=[build(33, 23, SPLITTER)], belts=along(28, 33, 24, (28, 'loaf', 1), (29, 'loaf', 1), (31, 'loaf', 1), (32, 'loaf', 1))); total = all_of(app); step(app, 14); assert app.run(f'{WORLD}.makers[0].stubs.map(s => s.on.length)') == [2, 2]; check(total, 'single ones')
    # backed up on one side, everything waits, nothing's lost; smashed, it all comes back
    begin(app, True, objs=[build(33, 23, TAKER)], belts=along(26, 33, 24, *((x, 'loaf', 3) for x in range(26, 33)))); total = all_of(app); step(app, 40); check(total, 'backed up'); assert app.run(f'{WORLD}.makers[0].full'); app.tap_on('.smash'); app.tap(*spot(app, 34, 24)); step(app, 10); check(total, 'smashed')
    # the bakery takes one bundle of exactly three. Ones and twos aren't added up: they wait at the door
    for n, good in ((1, False), (2, False), (3, True), (4, False)):
        begin(app, True, objs=[build(33, 23, BAKERY)], belts=[[31, 24, 0, None, [['wheat', 0.1, 0, n]]], [32, 24, 0, None, [['wheat', 0.1, 0, n]]]]); total = all_of(app); step(app, 9); now = on_belts(app)
        if good: assert [q[:2] for q in now if q[0] == 'loaf'] and all_of(app)['loaf'] + all_of(app)['wheat'] // 3 == 2, now
        else: check(total, 'refused'); assert [q[:2] for q in now] == [['wheat', n]] * 2 and app.run(f'{WORLD}.makers[0].no.why') == 'amount' and said()[-1] == 'Three, please!'; app.tap(*spot(app, 32.35, 24)); assert bag(app)['wheat'] == n
    # the whole chain by itself: three farms, a combiner, a bakery, a storehouse
    factory = dict(objs=[build(24, 18, FARM), build(24, 21, FARM), build(24, 24, FARM), build(31, 21, COMBINER), build(35, 21, BAKERY), build(39, 21, STOREHOUSE)],
        belts=[[x, 19, 0, None, []] for x in range(27, 31)] + [[31, 19, 1, None, []], [31, 20, 1, None, []]] + [[x, 22, 0, None, []] for x in (27, 28, 29, 30, 33, 34, 37, 38)] + [[x, 25, 0, None, []] for x in range(27, 31)] + [[31, 25, 3, None, []], [31, 24, 3, None, []], [31, 23, 3, None, []]])
    begin(app, True, player=[36.5, 27.5], **factory); step(app, 60); assert bag(app)['loaf'] >= 4 and bag(app)['wheat'] == 0, f'a loaf factory made {bag(app)["loaf"]}'
    # closed half way and opened again, it goes on exactly as if it hadn't been
    still = "JSON.stringify([LittleWorld._st().w.belts.map(o => [o.x, o.y, o.v, o.on.map(q => [q.item, q.n, Math.round(q.at * 20)])]), LittleWorld._st().w.makers.map(o => [o.got, o.held, o.load, o.give, o.busy, Math.round(o.done * 2)])])"
    total = all_of(app); was = app.run(still); app.run('() => { LittleWorld.stop(); openAgain(); cancelAnimationFrame(LittleWorld._st().raf); }'); assert all_of(app) == total and app.run(still) == was, 'it came back different'; step(app, 30); assert bag(app)['loaf'] >= total['loaf'] + 2
    end(app)


# ---------------------------------------------------------------- the people
HOUSE, ORCHARD, PIES = 7, 16, 17
def home(app, what, n=0): return app.run(f'{WORLD}.homes[{n}].home.{what}')
def family(**more): return {'home': {'phase': 'want', 'since': -1, 'want': {'loaf': 2}, 'have': {}, 'fed': 1, 'nice': 1, **more}}


def world_people(app):
    """Families move in, would like something, are fed by belt or from the bag, and bring new things; nothing is ever lost or wanted in vain"""
    loaves = {**PLENTY, 'loaf': 6}; bread = lambda: all_of(app)['loaf']
    begin(app, True, objs=[build(34, 23, HOUSE)], inv=loaves); assert home(app, 'phase') == 'none'; step(app, 3); assert home(app, 'phase') == 'walk'; step(app, 4); assert home(app, 'phase') == 'want' and home(app, 'want') == {'loaf': 1} and 'Hello!' in app.run('saidLines') and 'One loaf, please!' in app.run('saidLines')
    # out of the bag and over the house: straight in. They eat, and are content, and the house gets something nice; another family comes
    def drag_to_house(item): app.drag(app.middle(f'.slot[data-item="{item}"]'), spot(app, 34.5, 23.5), 5); app.pause(30)
    drag_to_house('log'); assert bag(app)['log'] == 20 and home(app, 'phase') == 'want'; drag_to_house('loaf'); assert bag(app)['loaf'] == 5; step(app, 0.1); assert home(app, 'phase') == 'eat'; drag_to_house('loaf'); assert bag(app)['loaf'] == 5, 'a house that is eating took another'
    step(app, 6); assert home(app, 'phase') == 'happy' and home(app, 'nice') == 1 and app.run(f'{WORLD}.fed') == 1 and app.run(f'!!{WORLD}.guest'); step(app, 15); assert home(app, 'want') == {'loaf': 2}
    # two by two: it adds up what comes. Waiting as long as you like changes nothing
    step(app, 200); assert home(app, 'want') == {'loaf': 2} and home(app, 'phase') == 'want'; drag_to_house('loaf'); assert home(app, 'have') == {'loaf': 1} and bread() == 5; drag_to_house('loaf'); step(app, 7); assert home(app, 'fed') == 2
    # the next house is for the family that's waiting
    at = app.run(f'[{WORLD}.guest.x, {WORLD}.guest.y]'); begin(app, True, objs=[build(34, 23, HOUSE, **family()), build(28, 23, HOUSE)], guest={'x': at[0], 'y': at[1], 'since': 0}); step(app, 2); assert app.run(f'!{WORLD}.guest'); assert app.run(f'{WORLD}.homes.find(o => o.x === 28).home.from') == at
    # by belt: a two and a one make three. A bundle with too many waits at the door, and a tap gets it back
    begin(app, True, objs=[build(34, 23, HOUSE, **family(want={'loaf': 3}))], belts=[[32, 24, 0, None, [['loaf', 0.1, 0, 1]]], [33, 24, 0, None, [['loaf', 0.1, 0, 2]]]]); step(app, 1); assert home(app, 'have') == {'loaf': 2}; step(app, 2); assert home(app, 'phase') == 'eat'
    begin(app, True, objs=[build(34, 23, HOUSE, **family(want={'loaf': 1}))], belts=[[33, 24, 0, None, [['loaf', 0.1, 0, 3]]]]); step(app, 3); assert home(app, 'have') == {} and app.run(f'{WORLD}.homes[0].no.why') == 'much' and bread() == 3; app.tap(*spot(app, 33.2, 24)); assert bag(app)['loaf'] == 3
    # smashed while it waits, what has come comes back; what they're eating is eaten
    begin(app, True, objs=[build(34, 23, HOUSE, **family(want={'loaf': 3}, have={'loaf': 2}))]); total = all_of(app); assert total['loaf'] == 2; app.tap_on('.smash'); app.tap(*spot(app, 34, 24)); step(app, 10); assert all_of(app) == total and bag(app)['loaf'] == 2
    # closed in the middle of anything and opened again: the same
    for state in (family(have={'loaf': 1}), family(phase='walk', want=None), family(phase='eat', have={'loaf': 2}), family(phase='happy', want=None)):
        begin(app, True, objs=[build(34, 23, HOUSE, **state)]); step(app, 0.5); look = f"JSON.stringify([{WORLD}.homes.map(o => [o.home.phase, o.home.want, o.home.have, o.home.fed, o.home.nice, Math.round({WORLD}.t - o.home.since)]), {WORLD}.fed])"; was = app.run(look); app.run('() => { LittleWorld.stop(); openAgain(); cancelAnimationFrame(LittleWorld._st().raf); }'); assert app.run(look) == was, f'{was} came back as {app.run(look)}'
    # three farms, a combiner and a bakery feed a house all by themselves
    begin(app, True, player=[36.5, 27.5], objs=[build(24, 18, FARM), build(24, 21, FARM), build(24, 24, FARM), build(31, 21, COMBINER), build(35, 21, BAKERY), build(39, 21, HOUSE)],
        belts=[[x, 19, 0, None, []] for x in range(27, 31)] + [[31, 19, 1, None, []], [31, 20, 1, None, []]] + [[x, 22, 0, None, []] for x in (27, 28, 29, 30, 33, 34, 37, 38)] + [[x, 25, 0, None, []] for x in range(27, 31)] + [[31, 25, 3, None, []], [31, 24, 3, None, []], [31, 23, 3, None, []]])
    step(app, 150); assert home(app, 'fed') >= 3 and home(app, 'nice') >= 3, f"three farms fed the house {home(app, 'fed')} times"
    # pies: a bundle of two apples and a loaf
    begin(app, True, objs=[build(34, 23, PIES), build(38, 23, HOUSE, **family(want={'pie': 1, 'loaf': 1}, have={'loaf': 1}))], belts=[[33, 23, 0, None, [['apple', 0, 0, 2]]], [33, 24, 0, None, [['loaf', 0, 0, 1]]], [36, 24, 0, None, []], [37, 24, 0, None, []]]); step(app, 10); assert home(app, 'phase') == 'eat'
    # a new world's menu starts small and grows a little at a time, and there's nearly always something worth doing
    app.run("() => { LittleWorld.stop(); localStorage.removeItem('littleWorld1'); openAgain(); cancelAnimationFrame(LittleWorld._st().raf); }"); shown = lambda: app.run("() => { LittleWorld._step(1.2); const s = LittleWorld._st(); return [...s.w.open]; }"); goal = lambda: app.run('LittleWorld._st().goal && LittleWorld._st().goal.build')
    assert shown() == ['house', 'sawmill', 'quarry', 'farm'] and goal() == 'sawmill'; app.tap_on('.bld'); app.pause(50); assert app.run("[...document.querySelectorAll('.groupTab')].filter(e => e.offsetWidth).length") == 2; app.tap_on('.bld')
    def add(n, x, y): app.run("([n, x, y]) => { const s = LittleWorld._st(), w = s.w, [a, b] = LittleWorld._lists.BUILDS[n].foot, o = { k: 'build', x, y, w: a, h: b, v: n, born: w.t }; for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) w.cells[(y + j) * 64 + x + i] = i || j ? { k: 'part', x: x + i, y: y + j, of: o } : o; LittleWorld._belts.lookOver(); }", [n, x, y])
    add(SAWMILL, 26, 20); assert shown() and goal() == 'house'; add(HOUSE, 34, 20); shown(); assert goal() == 'farm'; add(FARM, 26, 24); step(app, 8); now = shown(); assert now[4:] == ['bakery', 'combiner'] and 'Something new!' in app.run('saidLines') and goal() == 'farm', now
    for fed, more in ((1, ['splitter', 'taker']), (2, ['storehouse', 'bench']), (3, ['orchard', 'pies']), (4, ['flowerbox', 'fence']), (5, ['firepit', 'well']), (6, ['scarecrow', 'tent'])): app.run(f'() => {{ {WORLD}.fed = {fed}; }}'); now = shown(); assert now[-2:] == more, now; assert len(shown()) == len(now), 'more than one step at a time'
    assert sorted(shown()) == sorted(EVERYTHING)
    # a tap on the little picture opens the menu at that card
    app.pause(3300); app.run("() => { LittleWorld._step(1); }"); app.tap_on('.goalPic'); app.pause(60); assert app.run("document.querySelector('.bmenu').classList.contains('on')") or app.run('!!LittleWorld._st().goal.feed')
    end(app)


def world_on_the_menu(app):
    """Games only, picked from the menu: Little World is there when it's ticked, and can be left whenever they like, with nothing in between"""
    app.menu_only(gameObjects=True, gameShapes=True, objL1=True, objL2=False, objL3=False, funWorld=True, worldPlaySecs=10); tile = '#episodes [data-fun="world"]'
    assert app.run("document.querySelectorAll('#episodes .ep').length") == 3; app.run("localStorage.removeItem('littleWorld1')"); app.tap_on(tile); app.wait("current === 'game' && LittleWorld.running", 5)
    app.run('() => { LittleWorld._st().w.inv.log = 7; funSecs = 60; run.secs = 1e6; }'); app.pause(1500); assert app.run("!quiz && !funBreak && current === 'game' && !LittleWorld.paused"), 'a learning game came in between'
    app.tap_on('#gPause'); app.pause(100); assert app.run('LittleWorld.paused'); app.tap_on('#gPlay'); app.wait('!LittleWorld.paused', 5)
    app.tap_on('#gHome'); app.pause(300); assert app.run("current === 'home' && !LittleWorld.running && !choice && document.getElementById('scorePage').classList.contains('hidden') && document.querySelectorAll('#episodes .ep:not(.locked)').length") == 3, 'not simply back at the menu'
    app.tap_on(tile); app.wait('LittleWorld.running', 5); assert bag(app)['log'] == 7, "it didn't carry on from where it was"; app.run("openPin('game')"); app.pause(200); app.cancel_pin(); app.pause(300); assert app.run("current === 'game'"); app.tap_on('#gHome'); app.pause(300)
    # a learning game they've picked still has to be finished first
    import players
    app.choose('objects'); app.wait('DotIt.state && !DotIt.state.busy'); app.run("openPin('home')"); app.pause(200); app.cancel_pin(); app.pause(200); assert app.run(f"document.querySelector('{tile}').classList.contains('locked')"); app.tap_on(tile); app.pause(300); assert app.run("!LittleWorld.running && !playOnly && current === 'home'")
    app.choose('objects'); players.play_dots(app); app.back_at_menu(); assert app.run(f"!document.querySelector('{tile}').classList.contains('locked')")
    app.menu_only(gameObjects=True, funWorld=False); assert not app.run(f"!!document.querySelector('{tile}')")
