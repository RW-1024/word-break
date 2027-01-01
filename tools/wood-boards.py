#!/usr/bin/env python3
"""Makes the BOARDS line in wood.js (the wooden shape puzzles) and the pictures of them on the parents' page.
Needs: pip install shapely pillow
Run from the repo folder:
  python3 tools/wood-boards.py             work out every board, check it, and write BOARDS into wood.js
  python3 tools/wood-boards.py --pictures  the same, then draw img/games/woodc1-3.jpg (every finished puzzle of each
                                           complexity) and woodl1-3.jpg (one puzzle with each level of hint)

Each board is an outline and the lines that cut it up; the pieces fall out of that, so they fit together. check() proves
it on the rounded numbers that go into wood.js: the pieces cover the outline, none lies over another, none is a sliver,
no two of a colour share a side, and there's the right number of them for the complexity.
To add a board, copy an entry in BOARDS. To cut one into blocks, draw it with letters, as the big square is."""
import itertools, json, math, re, sys
import shapely
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union, polygonize
from shapely.affinity import scale

# ----- shapes to build outlines from (y goes down)
def arc(cx, cy, r, a0, a1):
    n = max(2, int(abs(a1 - a0) / 4) + 1)
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / (n - 1))), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / (n - 1)))) for i in range(n)]
circ = lambda x, y, r: Polygon(arc(x, y, r, 0, 360)[:-1])
poly = lambda *p: Polygon(p)
mirror = lambda g, x=0: scale(g, -1, 1, origin=(x, 0))
hull = lambda *g: unary_union(g).convex_hull
join = lambda *g: unary_union(g)
soft = lambda g, r: g.buffer(-r).buffer(r).intersection(g)   # the corners that stick out rounded off
q2, q3 = math.sqrt(2), math.sqrt(3)

# ----- boards drawn with letters: one letter a block, and the same letter side by side is one piece. The letter says its colour
LETTERS = dict(r='red', o='orange', y='yellow', g='green', b='blue', p='purple', k='pink', w='white')   # capitals are the same colours
def blocks(rows):
    """squares: the cuts between the letters, and the colours"""
    cuts, cols = [], []
    at = lambda c, r: rows[r][c] if r < len(rows) and c < len(rows[r]) else '.'
    for r, row in enumerate(rows):
        for c, letter in enumerate(row):
            if letter == '.': continue
            cols.append(((c + .5, r + .5), LETTERS[letter.lower()]))
            if at(c + 1, r) not in ('.', letter): cuts.append(((c + 1, r), (c + 1, r + 1)))
            if at(c, r + 1) not in ('.', letter): cuts.append(((c, r + 1), (c + 1, r + 1)))
    return cuts, cols
def triangle(c, r):
    """the corners of triangle c along row r, on a grid of triangles with sides of 1; they point up and down by turns"""
    h, x = q3 / 2, c / 2
    return [(x, (r + 1) * h), (x + 1, (r + 1) * h), (x + .5, r * h)] if (c + r) % 2 == 0 else [(x, r * h), (x + 1, r * h), (x + .5, (r + 1) * h)]
def triangles(rows):
    """the same with triangles"""
    sides, cols = {}, []
    for r, row in enumerate(rows):
        for c, letter in enumerate(row):
            if letter == '.': continue
            t = triangle(c, r); cols.append(((sum(x for x, _ in t) / 3, sum(y for _, y in t) / 3), LETTERS[letter.lower()]))
            for a, b in itertools.combinations(t, 2): sides.setdefault(frozenset((round(x, 6), round(y, 6)) for x, y in (a, b)), []).append(letter)
    return [tuple(side) for side, letters in sides.items() if len(set(letters)) > 1], cols

# ----- outlines used more than once
tree = join(poly((0, -3), (1.5, -1.5), (-1.5, -1.5)), poly((-.5, -1.5), (.5, -1.5), (2, 0), (-2, 0)), poly((-1, 0), (1, 0), (2.5, 1.5), (-2.5, 1.5)), box(-.5, 1.5, .5, 2.5))
house = poly((0, -2), (1, -1), (1, -1.75), (1.5, -1.75), (1.5, -.5), (2, 0), (1.5, 0), (1.5, 2.5), (-1.5, 2.5), (-1.5, 0), (-2, 0))
boat = join(poly((-2.5, 0), (2.5, 0), (1.5, 1), (-1.5, 1)), poly((0, -2.75), (2, 0), (0, 0)), poly((0, -2), (0, 0), (-1.5, 0)))
fish = join(scale(circ(0, 0, 1), 2, 1.3), poly((1.3, 0), (3.1, -1.3), (2.65, 0), (3.1, 1.3)), poly((-.6, -1.1), (.5, -1.85), (.95, -1)))
fin = ((-.6, -1.283), (1, -1.17))
rocket = join(Polygon(arc(1.6, -1, 2.6, 180, 232) + arc(-1.6, -1, 2.6, 308, 360)), box(-1, -1.01, 1, 2), poly((-1, .5), (-2, 1.5), (-2, 2.5), (-1, 2)), poly((1, .5), (2, 1.5), (2, 2.5), (1, 2)), poly((-.65, 2), (.65, 2), (0, 3.2)))
rocket_parts = [((-1, -1), (1, -1)), ((-1, 2), (1, 2)), ((-1, .5), (-1, 2)), ((1, .5), (1, 2))]
wingU, wingL = hull(circ(1.5, -.95, 1.1), Point(0, .1)).intersection(box(0, -9, 9, .1)), hull(circ(1.2, 1.05, .85), Point(0, .1)).intersection(box(0, .1, 9, 9))
butterfly = join(wingU, mirror(wingU), wingL, mirror(wingL), box(-.24, -1.35, .24, 1.6), circ(0, -1.35, .24), circ(0, 1.6, .24))
butterfly_parts = [((-.24, -1.4), (-.24, 1.65)), ((.24, -1.4), (.24, 1.65)), ((.24, .1), (2.2, .1)), ((-.24, .1), (-2.2, .1))]
egg = Polygon(arc(0, 0, 1, 0, 180) + arc(1, 0, 2, 180, 225) + arc(0, -1, 2 - q2, 225, 315) + arc(-1, 0, 2, 315, 360))
hexa = [(2 / q3 * math.cos(math.radians(60 * i)), 2 / q3 * math.sin(math.radians(60 * i))) for i in range(6)]
tips = [(2 * math.cos(math.radians(60 * i + 30)), 2 * math.sin(math.radians(60 * i + 30))) for i in range(6)]
# the hard boards' outlines, in blocks of 1
castle = join(box(0, 1, 9, 8), *(box(x, 0, x + 1, 1) for x in (0, 2, 6, 8))).difference(join(box(3, 1, 6, 2), box(3, 2, 4, 3), box(5, 2, 6, 3), box(4, 6, 5, 9), circ(4.5, 6, .5)))
train = join(box(0, 0, 5, 1), box(0, 1, 4, 5), soft(box(3, 2, 9, 7), .4).intersection(box(3, 2, 9, 5)), poly((6.8, 0), (8.2, 0), (8, 1), (8, 2), (7, 2), (7, 1)), box(0, 5, 9, 6), poly((9, 5), (10, 6), (9, 6)), *(circ(x, 6, 1) for x in (2, 5, 8)))
elephant = join(soft(box(1, 0, 5, 4), 1.1), soft(join(box(0, 2, 2, 3.2), box(0, 2, 1, 7)), .48), soft(box(3.5, 1, 10, 7), 1.5).intersection(box(4, 1, 10, 5)), box(4, 3, 6, 5), soft(join(box(4, 4, 6, 8), box(8, 3.5, 10, 8)), .3))
arm_and_leg = join(soft(join(box(0, 4, 2.5, 5), box(0, 5, 1, 7)), .3), box(2, 7.9, 4, 10))
robot = join(circ(4.5, .5, .5), box(4.3, .5, 4.7, 1.1), soft(box(2, 1, 7, 3), .3), box(3, 2.9, 6, 4.1), box(2, 4, 7, 8), arm_and_leg, mirror(arm_and_leg, 4.5))

big_star = join(poly((0, 6 * q3 / 2), (6, 6 * q3 / 2), (3, 0)), poly((0, q3), (6, q3), (3, 4 * q3)))

# ----- the grid a board's pieces sit on: squares ('sq'), squares with both diagonals drawn ('sqx') or triangles ('tri'),
# how far apart along a row, how far between rows, and one point on it. Only the outside of a board may be curved for this.
# Boards with no grid have cuts at odd angles; their pieces snap to where they belong, and by their corners.
squares = lambda size, x=0, y=0: ('sq', size, size, x, y)

# name, outline, cuts, a colour for a point in each piece (or None to have them chosen), grid
BOARDS = {
 1: [   # 4 to 6 big pieces
  ('T', poly((0, 0), (3, 0), (3, 1), (2, 1), (2, 4), (1, 4), (1, 1), (0, 1)), [((0, 0), (2, 2)), ((1.5, 0), (2.5, 1))],
   [((.2, .7), 'yellow'), ((1.2, .5), 'green'), ((2.8, .3), 'red'), ((1.5, 3), 'blue')], squares(.5)),
  ('Tree', tree, [((-2, -1.5), (2, -1.5)), ((-2, 0), (2, 0)), ((-.5, 1.5), (.5, 1.5))], [((0, -2), 'yellow'), ((0, -.7), 'green'), ((0, 1), 'blue'), ((0, 2), 'red')], squares(.5)),
  ('Ice cream', join(poly((-1.05, 0), (1.05, 0), (0, 2.7)), circ(0, -.5, 1.15), circ(0, -1.75, .92), circ(0, -2.75, .38)),
   [((-1.3, 0), (1.3, 0)), ((-1.3, -1.3), (1.3, -1.3)), ((-.6, -2.6), (.6, -2.6)), ((0, 0), (0, 2.7))], [((0, -2.8), 'red'), ((0, -2), 'white'), ((0, -.6), 'pink'), ((-.3, .5), 'orange'), ((.3, .5), 'yellow')], squares(.65)),
  ('House', house, [((-2, 0), (2, 0)), ((1, -1), (1.5, -.5)), ((-.5, 1), (.5, 1)), ((-.5, 1), (-.5, 2.5)), ((.5, 1), (.5, 2.5)), ((0, 0), (0, 1))],
   [((0, -.5), 'red'), ((1.2, -1.3), 'purple'), ((-1, 1), 'yellow'), ((1, 1), 'orange'), ((0, 2), 'blue')], squares(.5)),
  ('Boat', boat, [((-2.5, 0), (2.5, 0)), ((0, -2.75), (0, 0)), ((.5, 0), (-.5, 1))], [((.5, -.5), 'yellow'), ((-.5, -.5), 'orange'), ((-1, .5), 'blue'), ((1, .5), 'green')], squares(.5)),
  ('Heart', join(poly((0, 0), (1, 1), (0, 2), (-1, 1)), circ(.5, .5, q2/2), circ(-.5, .5, q2/2)), [((0, 0), (1, 1)), ((0, 0), (-1, 1)), ((-1, 1), (1, 1)), ((0, 0), (0, 2))],
   [((.8, .3), 'red'), ((-.8, .3), 'pink'), ((-.2, .7), 'yellow'), ((.2, .7), 'orange'), ((-.3, 1.3), 'purple'), ((.3, 1.3), 'blue')], ('sqx', .5, .5, 0, 0)),
  ('Fish', fish, [((-.75, -1.3), (-.75, 1.3)), ((-.75, 0), (1.75, 0)), ((1.75, -.7), (1.75, .7)), fin], [((-1.5, 0), 'orange'), ((0, -.5), 'yellow'), ((0, .5), 'blue'), ((2.3, 0), 'red'), ((.4, -1.5), 'green')], squares(.5, .25)),
  ('Rocket', rocket, rocket_parts, [((0, -1.5), 'red'), ((0, 0), 'yellow'), ((-1.4, 1.6), 'blue'), ((1.4, 1.6), 'green'), ((0, 2.4), 'orange')], squares(.5)),
  ('Butterfly', butterfly, butterfly_parts, [((0, 0), 'yellow'), ((1, -1), 'pink'), ((-1, -1), 'purple'), ((1.2, 1), 'blue'), ((-1.2, 1), 'orange')], None),
  ('Square', box(0, 0, 4, 4), [((0, 4), (4, 0)), ((0, 0), (2, 2)), ((4, 2), (2, 4))], [((2, .5), 'yellow'), ((.5, 2), 'red'), ((3.6, 3.6), 'green'), ((3, 2), 'blue')], ('sqx', 1, 1, 0, 0)),
 ],
 2: [   # 6 to 9 pieces
  ('Egg', egg, [((-1, 0), (1, 0)), ((-1, 0), (.4152, -1.4152)), ((1, 0), (-.4152, -1.4152)), ((0, -1.6), (0, 0)), ((1-q2, 0), (0, q2-1)), ((q2-1, 0), (0, q2-1)), ((0, q2-1), (0, 1))],
   [((-.1, -1.4), 'white'), ((.1, -1.4), 'purple'), ((-.7, -.7), 'red'), ((.7, -.7), 'orange'), ((-.2, -.3), 'yellow'), ((.2, -.3), 'blue'), ((-.5, .5), 'green'), ((.5, .5), 'red'), ((0, .1), 'purple')], None),
  ('Circle', circ(0, 0, 1), [((-q3/2, -.5), (q3/2, -.5)), ((-q3/2, .5), (q3/2, .5)), ((0, -1), (q3/2, .5)), ((-.5/q3, -.5), (-q3/2, .5)), ((.5/q3, -.5), (-.5/q3, .5)), ((0, 0), (1/q3, 0))],
   [((-.4, -.7), 'green'), ((.4, -.7), 'purple'), ((-.7, -.2), 'yellow'), ((-.25, 0), 'pink'), ((.3, -.1), 'white'), ((.3, .3), 'blue'), ((.8, .1), 'orange'), ((0, .8), 'red')], ('tri', 1 / q3, .5, 0, 0)),
  ('Fish', fish, [((-1.25, -1.3), (-1.25, 1.3)), ((-1.25, 0), (3, 0)), ((.25, -1.4), (.25, 1.4)), ((1.75, -.7), (1.75, .7)), fin], None, squares(.5, .25)),
  ('Rocket', rocket, rocket_parts + [((-1, .5), (1, .5)), ((-1, .5), (1, 2))], [((0, -1.5), 'red'), ((0, 0), 'white'), ((-.5, 1.5), 'blue'), ((.5, 1), 'green'), ((-1.4, 1.6), 'purple'), ((1.4, 1.6), 'pink'), ((0, 2.4), 'orange')], squares(.5)),
  ('Butterfly', butterfly, butterfly_parts + [((.24, .02), (2.9, -1.8)), ((-.24, .02), (-2.9, -1.8))],
   [((0, 0), 'yellow'), ((1, -1), 'orange'), ((-1, -1), 'pink'), ((1.8, -.6), 'red'), ((-1.8, -.6), 'purple'), ((1.2, 1), 'blue'), ((-1.2, 1), 'green')], None),
  ('Square', box(0, 0, 4, 4), [((0, 4), (4, 0)), ((0, 0), (3, 3)), ((4, 2), (2, 4)), ((3, 1), (4, 2)), ((1, 3), (3, 3))],
   [((2, .5), 'blue'), ((.5, 2), 'red'), ((3.6, 3.6), 'green'), ((3, 2), 'yellow'), ((3.8, 1), 'orange'), ((2, 2.7), 'pink'), ((1.5, 3.5), 'purple')], ('sqx', 1, 1, 0, 0)),
  ('Star', Polygon([p for i in range(6) for p in (hexa[i], tips[i])]), [(hexa[i], hexa[(i + 1) % 6]) for i in range(6)] + [((0, 0), hexa[i]) for i in (0, 2, 4)], None, ('tri', 2 / q3, 1, 0, 0)),
  ('House', house, [((-2, 0), (2, 0)), ((1, -1), (1.5, -.5)), ((0, -2), (0, 0)), ((-.5, 0), (-.5, 2.5)), ((.5, 0), (.5, 2.5)), ((-.5, 1), (.5, 1)), ((-1.5, 1.5), (-.5, .5))],
   [((-.5, -.5), 'red'), ((.5, -.5), 'orange'), ((1.2, -1.3), 'purple'), ((-1.2, .3), 'yellow'), ((-.7, 2), 'green'), ((0, .5), 'pink'), ((0, 2), 'blue'), ((1, 1), 'yellow')], squares(.5)),
  ('Boat', boat, [((-2.5, 0), (2.5, 0)), ((0, -2.75), (0, 0)), ((-1, 0), (0, 1)), ((1, 0), (0, 1)), ((0, -1), (1.5, -1)), ((0, -1), (-1, -1))],
   [((.3, -1.5), 'red'), ((.5, -.5), 'yellow'), ((-.2, -1.3), 'pink'), ((-.5, -.5), 'orange'), ((-1.5, .3), 'blue'), ((0, .3), 'white'), ((1.5, .3), 'green')], squares(.5)),
  ('Tree', tree, [((-2, -1.5), (2, -1.5)), ((-2, 0), (2, 0)), ((-.5, 1.5), (.5, 1.5)), ((-.5, -1.5), (1, 0)), ((0, 0), (-1.5, 1.5)), ((0, 0), (1.5, 1.5))],
   [((0, -2), 'yellow'), ((-.5, -.7), 'green'), ((.7, -.9), 'blue'), ((-1.2, .7), 'purple'), ((0, 1), 'orange'), ((1.2, .7), 'pink'), ((0, 2), 'red')], squares(.5)),
 ],
 3: [   # 9 to 13 pieces. With just the grid these start with a piece's place shaded in
  ('Big square', box(0, 0, 8, 8), *blocks(["byyyyooo", "boooywwo", "bboggwwo", "bYorggwB", "YYrrrgOB", "YPPrOOOB", "YPkkGOGB", "PPkkGGGB"]), squares(1)),
  ('Castle', castle, *blocks(["P.P...K.y", "PPP...Kyy", "rrr.o.KKy", "rroooggKy", "YYYYogggw", "YkkkRRbww", "pppk.Rbbw", "pppk.RRbb"]), squares(1)),
  ('Train', train, *blocks(["ppwww.kkk.", "ppww...k..", "ppyyyykkk.", "bgggyBooo.", "bbbgBBBoo.", "brrgRRBGGG", ".rr.RR.GG."]), squares(1)),
  ('Elephant', elephant, *blocks([".rrbb.....", ".rppbbKKKK", "rrpkkbgBKo", "GrppkkgBoo", "G...kggBBo", "G...yg..Bw", "G...yy..ww", "....yy..ww"]), squares(1)),
  ('Robot', robot, *blocks(["....p....", "..ypppW..", "..yypWW..", "...ybW...", "ooKybWggg", "o.KKbbk.g", "o.Krrkk.g", "..wrrkO..", "..ww.OO..", "..ww.OO.."]), squares(1)),
  ('Big star', big_star, *triangles(["....PPP.....", "...PPPPb....", "YYYPbbbbyyyy", "YYYwwwwpyyy.", "kkkkowppggg.", "kkooopprgggg", "...orrrr....", "....rrr....."]), ('tri', 1, q3 / 2, 0, 0)),
 ],
}
COUNTS = {1: (4, 6), 2: (6, 9), 3: (9, 13)}   # the fewest and most pieces
THIN = 55   # the narrowest a piece may be at its widest part, in the numbers used in wood.js (a board's longer side is 1000)

def colours(parts, cols, size, name):
    got = []
    for i, p in enumerate(parts):
        want = {c for pt, c in (cols or []) if p.contains(Point(pt))}; assert len(want) <= 1, (name, want)
        assert want or not cols, (name, 'no colour', p.representative_point())
        near = [got[j] for j in range(i) if parts[j].distance(p) < size * .01]
        got.append(want.pop() if want else min(LETTERS.values(), key=lambda c: (c in near, got.count(c), list(LETTERS.values()).index(c))))
    return got

def board(complexity, name, shape, cuts, cols, grid):
    """cut up, and written the way wood.js wants it"""
    assert shape.geom_type == 'Polygon', name
    left, top, right, bottom = shape.bounds; size = max(right - left, bottom - top); k = 1000 / size
    def longer(a, b):   # a touch longer, so it's sure to meet the lines at its ends
        d = math.dist(a, b) / (size * 1e-4); ux, uy = (b[0] - a[0]) / d, (b[1] - a[1]) / d
        return LineString([(a[0] - ux, a[1] - uy), (b[0] + ux, b[1] + uy)])
    parts = [p for p in polygonize(shapely.unary_union([shape.exterior] + [longer(*c) for c in cuts], grid_size=size * 1e-6)) if shape.contains(p.representative_point()) and p.area > size * size * 1e-4]
    parts = [Polygon(p.exterior).simplify(size * 4e-4) for p in parts]
    parts.sort(key=lambda p: (round(p.centroid.y / size, 1), p.centroid.x))
    same = []   # which pieces are the same shape
    centred = [Polygon([(x - (p.bounds[0] + p.bounds[2]) / 2, y - (p.bounds[1] + p.bounds[3]) / 2) for x, y in p.exterior.coords]) for p in parts]
    for i, c in enumerate(centred): same.append(next((same[j] for j in range(i) if c.symmetric_difference(centred[j]).area < c.area * .02), i))
    points = lambda p: [round(v) for x, y in list(p.exterior.coords)[:-1] for v in ((x - left) * k, (y - top) * k)]
    made = {'name': name, 'complexity': complexity, 'w': round((right - left) * k), 'h': round((bottom - top) * k), 'outline': points(shape.simplify(size * 4e-4)),
            'pieces': [[c, s, points(p)] for c, s, p in zip(colours(parts, cols, size, name), same, parts)]}
    if grid: made['grid'] = [grid[0], round(grid[1] * k, 2), round(grid[2] * k, 2), round((grid[3] - left) * k, 2), round((grid[4] - top) * k, 2)]
    return made

as_polygon = lambda numbers: Polygon(list(zip(numbers[::2], numbers[1::2])))
def on_grid(grid, x, y):
    """is it on one of the grid's lines?"""
    kind, across, down, ox, oy = grid; x, y = x - ox, y - oy; near = lambda v, step: abs(v - round(v / step) * step) < 2.5
    if near(y, down): return True
    return near(x - y / down * across / 2, across) or near(x + y / down * across / 2, across) if kind == 'tri' else near(x, across) or (kind == 'sqx' and (near(x - y, across) or near(x + y, across)))
def check(made):
    """stops with the reason if the pieces don't make the shape, or a child would find one hard to use"""
    name, outline, pieces = f"{made['name']} ({made['complexity']})", as_polygon(made['outline']), [as_polygon(p[2]) for p in made['pieces']]
    fewest, most = COUNTS[made['complexity']]; assert fewest <= len(pieces) <= most, (name, len(pieces), 'pieces')
    assert outline.is_valid and all(p.is_valid for p in pieces), (name, 'an outline crosses itself')
    wide = lambda g: not g.buffer(-1.5).is_empty   # more than the whole numbers being rounded
    gaps = outline.symmetric_difference(unary_union(pieces)); assert not wide(gaps), (name, 'the pieces don\'t cover the shape', gaps.area)
    for (i, p), (j, q) in itertools.combinations(enumerate(pieces), 2):
        assert not wide(p.intersection(q)), (name, 'overlap', i, j)
        beside = p.buffer(2).intersection(q.buffer(2)).area / 4 > 12   # they share a side, not just a corner
        assert not (beside and made['pieces'][i][0] == made['pieces'][j][0]), (name, 'the same colour side by side', made['pieces'][i], made['pieces'][j])
    for p, (colour, _, _) in zip(pieces, made['pieces']):
        assert not p.buffer(-THIN / 2).is_empty, (name, 'a sliver', colour)
        assert p.buffer(-3).buffer(30).contains(p), (name, 'a spike', colour)
    if 'grid' in made:
        inner = outline.buffer(-6)
        for p in pieces:
            for x, y in p.exterior.coords: assert not inner.contains(Point(x, y)) or on_grid(made['grid'], x, y), (name, 'a cut off the grid', x, y)

# ----- pictures for the parents' page
def paint():
    """each colour's top and side, as wood.js has them"""
    return {name: (top, side) for name, top, side in re.findall(r"(\w+): \['(#\w+)', '(#\w+)'\]", re.search(r'const PAINT = .*', open('wood.js').read())[0])}
def draw_pictures(made):
    from PIL import Image, ImageDraw
    FINE, WOOD, HOLLOW, LINE = 3, '#e7cda4', '#b98d57', '#5b3a18'   # drawn FINE times bigger, then made smaller, so the edges are smooth
    PAINT = paint()
    def sheet(w, h):
        im = Image.new('RGB', (w * FINE, h * FINE), WOOD); pen = ImageDraw.Draw(im)
        for i, y in enumerate(range(6, h, 13)): pen.line([(x * FINE, (y + 3 * math.sin(x / 90 + i * 1.7)) * FINE) for x in range(0, w + 10, 10)], fill='#dfc295', width=FINE)
        return im, pen
    def piece(pen, numbers, colour, k, x, y, deep=4):
        spots = [((x + a * k) * FINE, (y + b * k) * FINE) for a, b in zip(numbers[::2], numbers[1::2])]; top, side = PAINT[colour]
        if deep: pen.polygon([(a, b + deep * FINE) for a, b in spots], fill=side)
        pen.polygon(spots, fill=top); pen.line(spots + spots[:2], fill=side, width=round(1.4 * FINE), joint='curve')
    def save(im, w, h, name): im.resize((w, h), Image.LANCZOS).save(f'img/games/{name}.jpg', quality=86, optimize=True)
    for complexity in BOARDS:
        W, H, GAP = 640, 400, 16; mine = [b for b in made if b['complexity'] == complexity]
        in_rows = lambda across: [mine[i:i + across] for i in range(0, len(mine), across)]
        # how big they can all be with this many in a row: the widest row fits across, and the tallest of each row down
        size = lambda rows: min([(W - GAP * (len(row) + 1)) / sum(b['w'] for b in row) for row in rows] + [(H - GAP * (len(rows) + 1)) / sum(max(b['h'] for b in row) for row in rows)])
        rows = max(map(in_rows, range(1, len(mine) + 1)), key=size); k = size(rows); im, pen = sheet(W, H)
        down = (H - sum(max(b['h'] for b in row) for row in rows) * k) / (len(rows) + 1); y = down
        for row in rows:
            high = max(b['h'] for b in row) * k; between = (W - sum(b['w'] for b in row) * k) / (len(row) + 1); x = between
            for b in row:
                for colour, _, numbers in b['pieces']: piece(pen, numbers, colour, k, x, y + (high - b['h'] * k) / 2, 0)
                x += b['w'] * k + between
            y += high + down
        save(im, W, H, f'woodc{complexity}')
    # one puzzle with each level of hint, two pieces in and the rest waiting
    b = next(b for b in made if b['name'] == 'House' and b['complexity'] == 2); W, H, k = 400, 250, .225; x, y = 24, (H - b['h'] * k) / 2
    for hints in (1, 2, 3):
        im, pen = sheet(W, H); spots = lambda numbers: [((x + a * k) * FINE, (y + c * k) * FINE) for a, c in zip(numbers[::2], numbers[1::2])]
        mask = Image.new('L', im.size, 0); ImageDraw.Draw(mask).polygon(spots(b['outline']), fill=255)
        inside = Image.new('RGB', im.size, HOLLOW); marks = ImageDraw.Draw(inside)
        for colour, _, numbers in b['pieces']:
            if hints == 1: marks.polygon(spots(numbers), fill=tuple(round(.5 * int(PAINT[colour][0][i:i + 2], 16) + .5 * (.35 * int(HOLLOW[i:i + 2], 16) + .65 * 255)) for i in (1, 3, 5)))
        for colour, _, numbers in b['pieces']:
            if hints < 3: marks.line(spots(numbers) + spots(numbers)[:2], fill=LINE, width=2 * FINE)
        if hints == 3:
            _, across, down, ox, oy = b['grid']
            for i in range(-12, 24):
                marks.line(spots([ox + i * across, 0, ox + i * across, 1000]), fill='#8f6836', width=FINE); marks.line(spots([0, oy + i * down, 1000, oy + i * down]), fill='#8f6836', width=FINE)
        im.paste(inside, (0, 0), mask); pen.line(spots(b['outline']) + spots(b['outline'])[:2], fill='#6d4a24', width=3 * FINE, joint='curve')
        places = iter([(250, 22), (295, 18), (245, 112), (300, 115), (350, 112), (298, 161)])
        for colour, _, numbers in b['pieces']:
            if colour in ('blue', 'red'): piece(pen, numbers, colour, k, x, y, 0)
            else: px, py = next(places); piece(pen, numbers, colour, k * .8, px - min(numbers[::2]) * k * .8, py - min(numbers[1::2]) * k * .8)
        save(im, W, H, f'woodl{hints}')

def main():
    made = [board(complexity, *entry) for complexity, entries in BOARDS.items() for entry in entries]
    for b in made: check(b); print(b['complexity'], b['name'], len(b['pieces']), 'pieces', b['grid'][0] if 'grid' in b else 'no grid')
    line = '  const BOARDS = [\n' + ',\n'.join('    ' + json.dumps(b, separators=(',', ':')) for b in made) + '\n  ];   // end of BOARDS\n'
    code, n = re.subn(r'  const BOARDS = \[\n.*?\];   // end of BOARDS\n', lambda m: line, open('wood.js').read(), flags=re.S); assert n == 1
    open('wood.js', 'w').write(code)
    if '--pictures' in sys.argv: draw_pictures(made)
if __name__ == '__main__': main()
