#!/usr/bin/env python3
"""Makes the BOARDS line in wood.js (the wooden shape puzzles). Needs: pip install shapely.
Run from the repo folder: python3 tools/wood-boards.py
Each board is an outline and the lines that cut it up; the pieces fall out of that, so they always fit exactly.
To add one, copy an entry in B: name, levels it's used in, outline, cuts, and (optional) a colour for a point in each piece."""
import json, math, re
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union, polygonize
from shapely.affinity import scale

def arc(cx, cy, r, a0, a1):
    n = max(2, int(abs(a1 - a0) / 4) + 1)
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / (n - 1))), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / (n - 1)))) for i in range(n)]
circ = lambda x, y, r: Polygon(arc(x, y, r, 0, 360)[:-1])
poly = lambda *p: Polygon(p)
mirror = lambda g: scale(g, -1, 1, origin=(0, 0))
hull = lambda *g: unary_union(g).convex_hull
q2, q3 = math.sqrt(2), math.sqrt(3)
COL = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'white']

egg = Polygon(arc(0, 0, 1, 0, 180) + arc(1, 0, 2, 180, 225) + arc(0, -1, 2 - q2, 225, 315) + arc(-1, 0, 2, 315, 360))
wingU, wingL = hull(circ(1.5, -.95, 1.1), Point(0, .1)).intersection(box(0, -9, 9, .1)), hull(circ(1.2, 1.05, .85), Point(0, .1)).intersection(box(0, .1, 9, 9))
hexa = [(2 / q3 * math.cos(math.radians(60 * i)), 2 / q3 * math.sin(math.radians(60 * i))) for i in range(6)]
tips = [(2 * math.cos(math.radians(60 * i + 30)), 2 * math.sin(math.radians(60 * i + 30))) for i in range(6)]
# the square of blocks: one letter a block, five blocks to a piece (and one of four); the same letter side by side is one piece
grid = ["byyyyooo", "boooywwo", "bboggwwo", "bYorggwB", "YYrrrgOB", "YPPrOOOB", "YPkkUOUB", "PPkkUUUB"]
names = dict(b='blue', B='blue', O='orange', y='yellow', Y='yellow', o='orange', w='white', g='green', r='red', P='purple', k='pink', U='green')
gcuts, gcols = [], []
for r in range(8):
    for c in range(8):
        gcols.append(((c + .5, r + .5), names[grid[r][c]]))
        if c < 7 and grid[r][c] != grid[r][c + 1]: gcuts.append(((c + 1, r), (c + 1, r + 1)))
        if r < 7 and grid[r][c] != grid[r + 1][c]: gcuts.append(((c, r + 1), (c + 1, r + 1)))

B = [
 ('T', [1], poly((0, 0), (2*q2, 0), (2*q2, 1), (2, 1), (2, 1+2*q2), (1, 1+2*q2), (1, 1), (0, 1)),
  [((0, 0), (2, 2)), ((q2, 0), (q2+1, 1))], [((.2, .7), 'yellow'), ((1, .5), 'green'), ((2.6, .3), 'red'), ((1.5, 3), 'blue')]),
 ('Tree', [1], unary_union([poly((0, -3), (1.15, -1.4), (-1.15, -1.4)), poly((0, -2.6), (1.6, 0), (-1.6, 0)), poly((0, -1.5), (2.05, 1.5), (-2.05, 1.5)), box(-.4, 1.4, .4, 2.5)]),
  [((-2, -1.4), (2, -1.4)), ((-2, 0), (2, 0)), ((-.4, 1.5), (.4, 1.5))], [((0, -2), 'yellow'), ((0, -.7), 'green'), ((0, 1), 'blue'), ((0, 2), 'red')]),
 ('Ice cream', [1], unary_union([poly((-1.05, 0), (1.05, 0), (0, 2.7)), circ(0, -.5, 1.15), circ(0, -1.75, .92), circ(0, -2.8, .38)]),
  [((-1.3, 0), (1.3, 0)), ((-1.3, -1.25), (1.3, -1.25)), ((-.6, -2.58), (.6, -2.58)), ((0, 0), (0, 2.7))], [((0, -2.8), 'red'), ((0, -2), 'white'), ((0, -.6), 'pink'), ((-.3, .5), 'orange'), ((.3, .5), 'yellow')]),
 ('House', [1], unary_union([poly((-1.8, 0), (1.8, 0), (0, -1.6)), box(.75, -1.5, 1.2, -.3), box(-1.4, -.01, 1.4, 2)]),
  [((-1.8, 0), (1.8, 0)), ((0, -1.6), (1.8, 0)), ((-.4, .75), (.4, .75)), ((-.4, .75), (-.4, 2)), ((.4, .75), (.4, 2)), ((0, 0), (0, .75))], [((0, -.5), 'red'), ((1, -1.3), 'purple'), ((-1, 1), 'yellow'), ((1, 1), 'orange'), ((0, 1.5), 'blue')]),
 ('Boat', [1], unary_union([poly((-2.1, 0), (2.1, 0), (1.35, 1.1), (-1.35, 1.1)), poly((0, -2.7), (1.7, 0), (0, 0)), poly((0, -2), (0, 0), (-1.35, 0))]),
  [((-2.1, 0), (2.1, 0)), ((0, -2.7), (0, 0)), ((.45, 0), (-.45, 1.1))], [((.5, -.5), 'yellow'), ((-.5, -.5), 'orange'), ((-1, .5), 'blue'), ((1, .5), 'green')]),
 ('Heart', [1, 2], unary_union([poly((0, 0), (1, 1), (0, 2), (-1, 1)), circ(.5, .5, q2/2), circ(-.5, .5, q2/2)]),
  [((0, 0), (1, 1)), ((0, 0), (-1, 1)), ((-1, 1), (1, 1)), ((0, 0), (0, 2))], [((.8, .3), 'red'), ((-.8, .3), 'pink'), ((-.2, .7), 'yellow'), ((.2, .7), 'orange'), ((-.3, 1.3), 'purple'), ((.3, 1.3), 'blue')]),
 ('Egg', [2, 3], egg, [((-1, 0), (1, 0)), ((-1, 0), (.4152, -1.4152)), ((1, 0), (-.4152, -1.4152)), ((0, -1.6), (0, 0)), ((1-q2, 0), (0, q2-1)), ((q2-1, 0), (0, q2-1)), ((0, q2-1), (0, 1))],
  [((-.1, -1.4), 'white'), ((.1, -1.4), 'purple'), ((-.7, -.7), 'red'), ((.7, -.7), 'orange'), ((-.2, -.3), 'yellow'), ((.2, -.3), 'blue'), ((-.5, .5), 'green'), ((.5, .5), 'red'), ((0, .1), 'purple')]),
 ('Circle', [2, 3], circ(0, 0, 1), [((-q3/2, -.5), (q3/2, -.5)), ((-q3/2, .5), (q3/2, .5)), ((0, -1), (q3/2, .5)), ((-.5/q3, -.5), (-q3/2, .5)), ((.5/q3, -.5), (-.5/q3, .5)), ((0, 0), (1/q3, 0))],
  [((-.4, -.7), 'green'), ((.4, -.7), 'purple'), ((-.7, -.2), 'yellow'), ((-.25, 0), 'pink'), ((.3, -.1), 'white'), ((.3, .3), 'blue'), ((.8, .1), 'orange'), ((0, .8), 'red')]),
 ('Fish', [2], unary_union([scale(circ(0, 0, 1), 2, 1.3), poly((1.3, 0), (3.1, -1.3), (2.65, 0), (3.1, 1.3)), poly((-.6, -1.1), (.5, -1.85), (.95, -1))]),
  [((-1, -1.3), (-1, 1.3)), ((-1, 0), (3, 0)), ((.45, -1.4), (.45, 1.4)), ((1.72, -.7), (1.72, .7)), ((-.6, -1.283), (1, -1.17))], None),
 ('Rocket', [2], unary_union([Polygon(arc(1.6, -.9, 2.6, 180, 232) + arc(-1.6, -.9, 2.6, 308, 360)), box(-1, -.91, 1, 2), poly((-1, .5), (-1.9, 1.7), (-1.9, 2.4), (-1, 2)), poly((1, .5), (1.9, 1.7), (1.9, 2.4), (1, 2)), poly((-.65, 2), (.65, 2), (0, 3.2))]),
  [((-1, -.9), (1, -.9)), ((-1, .5), (1, .5)), ((-1, 2), (1, 2)), ((-1, .5), (-1, 2)), ((1, .5), (1, 2)), ((-1, .5), (1, 2))], [((0, -1.5), 'red'), ((0, 0), 'white'), ((-.5, 1.5), 'blue'), ((.5, 1), 'green'), ((-1.4, 1.6), 'purple'), ((1.4, 1.6), 'pink'), ((0, 2.4), 'orange')]),
 ('Butterfly', [2, 3], unary_union([wingU, mirror(wingU), wingL, mirror(wingL), box(-.24, -1.35, .24, 1.6), circ(0, -1.35, .24), circ(0, 1.6, .24)]),
  [((-.24, -1.4), (-.24, 1.65)), ((.24, -1.4), (.24, 1.65)), ((.24, .1), (2.2, .1)), ((-.24, .1), (-2.2, .1)), ((.24, .02), (2.9, -1.8)), ((-.24, .02), (-2.9, -1.8))],
  [((0, 0), 'yellow'), ((1, -1), 'orange'), ((-1, -1), 'pink'), ((1.8, -.6), 'red'), ((-1.8, -.6), 'purple'), ((1.2, 1), 'blue'), ((-1.2, 1), 'green')]),
 ('Square', [2, 3], box(0, 0, 4, 4), [((0, 4), (4, 0)), ((0, 0), (3, 3)), ((4, 2), (2, 4)), ((3, 1), (4, 2)), ((1, 3), (3, 3))],
  [((2, .5), 'blue'), ((.5, 2), 'red'), ((3.6, 3.6), 'green'), ((3, 2), 'yellow'), ((3.8, 1), 'orange'), ((2, 2.7), 'pink'), ((1.5, 3.5), 'purple')]),
 ('Star', [3], Polygon([p for i in range(6) for p in (hexa[i], tips[i])]), [(hexa[i], hexa[(i + 1) % 6]) for i in range(6)] + [((0, 0), hexa[i]) for i in (0, 2, 4)], None),
 ('Big square', [3], box(0, 0, 8, 8), gcuts, gcols),
]

# boards whose pieces all sit on a grid: squares ('sq'), squares with both diagonals drawn ('sqx') or triangles ('tri'),
# how far apart along a row, how far between rows, and one point on it. The rest snap by their corners.
GRID = {'Big square': ('sq', 1, 1, 0, 0), 'Square': ('sqx', 1, 1, 0, 0), 'Star': ('tri', 2 / q3, 1, 0, 0), 'Circle': ('tri', 1 / q3, .5, 0, 0)}
# boards that are hard enough to need hints: the places of some pieces are shaded, one more each time they start again
HINTS = {'Big square'}

out = []
for name, levels, shape, cuts, cols in B:
    assert shape.geom_type == 'Polygon', name
    size = max(shape.bounds[2] - shape.bounds[0], shape.bounds[3] - shape.bounds[1]); ox, oy = shape.bounds[:2]
    def ext(a, b):
        L = math.dist(a, b); e = size * 1e-4; ux, uy = (b[0]-a[0])/L*e, (b[1]-a[1])/L*e
        return LineString([(a[0]-ux, a[1]-uy), (b[0]+ux, b[1]+uy)])
    parts = [p for p in polygonize(unary_union([shape.exterior] + [ext(*c) for c in cuts])) if shape.contains(p.representative_point()) and p.area > size * size * 1e-4]
    parts = [Polygon(p.exterior).simplify(size * 4e-4) for p in parts]
    assert abs(sum(p.area for p in parts) - shape.area) < shape.area * 5e-3, (name, sum(p.area for p in parts), shape.area)
    assert abs(unary_union(parts).area - sum(p.area for p in parts)) < shape.area * 5e-3
    parts.sort(key=lambda p: (round(p.centroid.y / size, 1), p.centroid.x))
    got = []
    for i, p in enumerate(parts):
        want = {c for pt, c in (cols or []) if p.contains(Point(pt))}; assert len(want) <= 1, (name, want)
        if want: got.append(want.pop()); continue
        assert not cols, (name, 'no colour', p.representative_point())
        near = [got[j] for j in range(i) if parts[j].distance(p) < size * .01]
        got.append(min(COL, key=lambda c: (c in near, got.count(c), COL.index(c))))
    # grp: which pieces are the same shape
    grp = []
    centred = [Polygon([(x - (p.bounds[0]+p.bounds[2])/2, y - (p.bounds[1]+p.bounds[3])/2) for x, y in p.exterior.coords]) for p in parts]
    for i, c in enumerate(centred): grp.append(next((grp[j] for j in range(i) if c.symmetric_difference(centred[j]).area < c.area * .02), i))
    k = 1000 / size
    pts = lambda p: [round(v) for x, y in list(p.exterior.coords)[:-1] for v in ((x - ox) * k, (y - oy) * k)]
    out.append({'name': name, 'levels': levels, 'w': round((shape.bounds[2]-ox)*k), 'h': round((shape.bounds[3]-oy)*k), 'outline': pts(shape.simplify(size * 4e-4)), 'pieces': [[c, g, pts(p)] for c, g, p in zip(got, grp, parts)]})
    if name in GRID: g = GRID[name]; out[-1]['grid'] = [g[0], round(g[1] * k, 2), round(g[2] * k, 2), round((g[3] - ox) * k, 2), round((g[4] - oy) * k, 2)]
    if name in HINTS: out[-1]['hints'] = True
    print(name, levels, len(parts), got, grp if len(set(grp)) < len(grp) else '')
line = '  const BOARDS = [\n' + ',\n'.join('    ' + json.dumps(b, separators=(',', ':')) for b in out) + '\n  ];   // end of BOARDS\n'
s = open('wood.js').read()
s, n = re.subn(r'  const BOARDS = \[\n.*?\];   // end of BOARDS\n', lambda m: line, s, flags=re.S); assert n == 1
open('wood.js', 'w').write(s)
