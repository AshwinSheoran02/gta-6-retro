"""Turns the island layout (layout.pkl from make_layout.py) into src/world.json for the game."""
import json, math, pickle, random, sys
from shapely.geometry import *
from shapely.ops import unary_union, linemerge
from shapely.prepared import prep
from shapely import affinity
random.seed(8)
D = pickle.load(open(sys.argv[1], 'rb'))
geoms = lambda g: [q for q in getattr(g, 'geoms', [g]) if not q.is_empty]
rnd = lambda pts: [[round(x, 1), round(y, 1)] for x, y in pts]
def polys(g, tol=.35, least=4):
    out = []
    for q in geoms(g):
        q = q.simplify(tol)
        if q.geom_type == 'Polygon' and q.area > least:
            out.append(dict(o=rnd(q.exterior.coords[:-1]), h=[rnd(i.coords[:-1]) for i in q.interiors if Polygon(i).area > 3]))
    return out
lines = [(l, 14 if k == 'avenue' else 9) for _, k, l in D['R']] + [(l, 9) for l in D['ST']]
width = lambda p: max((w for l, w in lines if l.distance(p) < .3), default=9)
# --- road graph
nodes, edges = [], []
def node(p):
    for i, n in enumerate(nodes):
        if math.dist(n, p) < 3.5: return i
    nodes.append((p[0], p[1])); return len(nodes) - 1
pieces = [g for g in unary_union([l for l, _ in lines]).geoms if g.length > 2.6]
raw = [(node(g.coords[0]), node(g.coords[-1]), g) for g in pieces]
deg = {}
for a, b, _ in raw: deg[a] = deg.get(a, 0) + 1; deg[b] = deg.get(b, 0) + 1
changed = True
while changed:  # join pieces that only continue the same road
    changed = False
    for n, d in list(deg.items()):
        if d != 2: continue
        two = [e for e in raw if n in e[:2]]
        if len(two) != 2: continue
        A, B = two
        ca = list(A[2].coords) if A[1] == n else list(A[2].coords)[::-1]; a = A[0] if A[1] == n else A[1]
        cb = list(B[2].coords) if B[0] == n else list(B[2].coords)[::-1]; b = B[1] if B[0] == n else B[0]
        if a == b: continue
        raw.remove(A); raw.remove(B); raw.append((a, b, LineString(ca + cb[1:]))); deg[n] = 0; changed = True; break
used = sorted({i for a, b, _ in raw for i in (a, b)}); re_ = {o: i for i, o in enumerate(used)}
for a, b, g in raw:
    c = list(g.coords); c[0] = nodes[a]; c[-1] = nodes[b]
    l = LineString(c).simplify(.25)
    edges.append(dict(a=re_[a], b=re_[b], w=width(g.interpolate(.5, normalized=True)), p=rnd(l.coords)))
nodes = [nodes[i] for i in used]
roads = unary_union(list(D['RP'].values()))
solid = D['main'].difference(unary_union([D['basin'], D['creeks'], D['slips']]))
B = D['B']; bu = unary_union([b[0] for b in B])
# --- piers and marinas (walkable, over water)
def shorepoint(x, y):
    e = D['main'].boundary; s = e.project(Point(x, y)); a = e.interpolate(s); b = e.interpolate(s + 1); return a, math.atan2(b.y - a.y, b.x - a.x)
decks, berths = [], []
for x, y in ((255, 400), (520, 345)):
    a, t = shorepoint(x, y)
    for k in (-2, -1, 0, 1, 2):
        px, py = a.x + math.cos(t) * k * 17, a.y + math.sin(t) * k * 17
        for d in (1, -1):
            n = (-math.sin(t) * d, math.cos(t) * d)
            if not solid.contains(Point(px + n[0] * 14, py + n[1] * 14)):
                decks.append(LineString([(px - n[0] * 7, py - n[1] * 7), (px + n[0] * 30, py + n[1] * 30)]).buffer(1.5, cap_style=2))
                berths.append([round(px + n[0] * 20 + math.cos(t) * 5, 1), round(py + n[1] * 20 + math.sin(t) * 5, 1), round(math.atan2(n[1], n[0]), 2)])
a, _ = shorepoint(790, 60); t = math.atan2(60 - a.y, 790 - a.x)
end = (a.x + math.cos(t) * 78, a.y + math.sin(t) * 78)
pier = LineString([(a.x - math.cos(t) * 30, a.y - math.sin(t) * 30), end]).buffer(4.5, cap_style=2)
head = affinity.rotate(box(end[0] - 17, end[1] - 26, end[0] + 17, end[1] + 26), math.degrees(t), origin=end)
decks += [pier.union(head)]
# --- props
clear = unary_union([bu.buffer(1.2), D['walk'].buffer(.4), D['beach'], D['creeks'].buffer(1.5), D['basin'].buffer(2), D['slips'].buffer(3)] + D['LOT'] + D['POOL'] + D['DRIVE'] + decks)
ok = prep(solid.buffer(-2).difference(clear)); sw = prep(D['swamp']); pk = prep(unary_union(D['parks'])); trees = []; grid = {}
W, H = D['size']
port = prep(unary_union([b[0].buffer(18) for b in B if b[1] == 'port']))
for _ in range(60000):
    x, y = random.uniform(0, W), random.uniform(0, H); p = Point(x, y)
    if not ok.contains(p): continue
    k = .5 if sw.contains(p) else .3 if pk.contains(p) else .02 if port.contains(p) else .09
    if random.random() > k: continue
    c = (int(x // 5), int(y // 5)); gap = 4.2 if sw.contains(p) else 5.6
    if any(math.dist((x, y), q) < gap for i in (-1, 0, 1) for j in (-1, 0, 1) for q in grid.get((c[0] + i, c[1] + j), [])): continue
    grid.setdefault(c, []).append((x, y)); trees.append([round(x, 1), round(y, 1), round(random.uniform(.8, 1.35), 2), 1 if sw.contains(p) else 0])
palms, lamps = [], []
jn = [Point(n) for n in nodes]
drives = unary_union(D['DRIVE']).buffer(1.2)
for e in edges:
    l = LineString(e['p']); s = 9; i = 0
    while s < l.length - 6:
        p = l.interpolate(s); q = l.interpolate(s + .5); t = math.atan2(q.y - p.y, q.x - p.x)
        for sd in ((1, -1) if e['w'] == 14 else ((1,) if i % 2 else (-1,))):
            o = e['w'] / 2 + 1.5; x, y = p.x - math.sin(t) * o * sd, p.y + math.cos(t) * o * sd; P = Point(x, y)
            if roads.distance(P) < 1.2 or not solid.contains(P) or drives.contains(P): continue
            if i % 2 == 0: lamps.append([round(x, 1), round(y, 1), round(t + (-math.pi / 2 if sd > 0 else math.pi / 2), 2)])
            elif e['w'] == 14: palms.append([round(x, 1), round(y, 1), round(random.uniform(.85, 1.2), 2)])
        s += 13 if e['w'] == 14 else 17; i += 1
bch = D['beach']; bb = bch.bounds; pb = prep(bch.buffer(-5).difference(unary_union(decks).buffer(3))); umb = []
while len(umb) < 70:
    x, y = random.uniform(bb[0], bb[2]), random.uniform(bb[1], bb[3])
    if pb.contains(Point(x, y)) and all(math.dist((x, y), u) > 6 for u in umb): umb.append((round(x, 1), round(y, 1)))
edgeb = bch.buffer(2.5).difference(bch).intersection(solid)
for _ in range(9000):
    x, y = random.uniform(bb[0], bb[2]), random.uniform(bb[1], bb[3] + 5); P = Point(x, y)
    if edgeb.contains(P) and not clear.contains(P) and all(math.dist((x, y), p[:2]) > 8 for p in palms[-160:]): palms.append([round(x, 1), round(y, 1), round(random.uniform(.9, 1.3), 2)])
# containers at the docks
cont = []; yard = prep(solid.buffer(-2).difference(unary_union([bu.buffer(1.5), D['walk'].buffer(1), D['slips'].buffer(3)] + D['LOT'])))
for px, py, an in ((981, 338, 2), (1040, 318, -8), (915, 345, 8)):
    for i in range(-4, 4):
        for j in range(-5, 5):
            if i % 3 == 2 and random.random() < .8: continue
            t = math.radians(an); x, y = i * 7, j * 3.3; X, Y = px + x * math.cos(t) - y * math.sin(t), py + x * math.sin(t) + y * math.cos(t)
            if random.random() < .8 and yard.contains(affinity.rotate(box(X - 3.1, Y - 1.3, X + 3.1, Y + 1.3), an)): cont.append([round(X, 1), round(Y, 1), round(t, 3), random.choice([1, 1, 2])])
# parked cars: driveways, lots, kerbs
park = []
for q, d in zip([b[0] for b in B if b[1] in ('res', 'villa')], [d for d in D['DRIVE'] if d.geom_type == 'MultiPolygon']):
    if random.random() < .5:
        g = max(d.geoms, key=lambda z: z.area); r = g.minimum_rotated_rectangle.exterior.coords; i = 0 if math.dist(r[0], r[1]) > math.dist(r[1], r[2]) else 1
        t = math.atan2(r[i + 1][1] - r[i][1], r[i + 1][0] - r[i][0]); c = g.centroid
        if roads.distance(c) > 3.2: park.append([round(c.x, 1), round(c.y, 1), round(t, 2)])
for l in D['LOT']:
    r = list(l.minimum_rotated_rectangle.exterior.coords); a, b, c = r[0], r[1], r[2]
    if math.dist(a, b) < math.dist(b, c): a, b, c = b, c, r[3]
    L, T = math.dist(a, b), math.dist(b, c); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); v = ((c[0] - b[0]) / T, (c[1] - b[1]) / T)
    for y in (3.6, T - 3.6):
        x = 2.6
        while x < L - 2:
            if random.random() < .45: park.append([round(a[0] + u[0] * x + v[0] * y, 1), round(a[1] + u[1] * x + v[1] * y, 1), round(math.atan2(v[1], v[0]), 2)])
            x += 3.2
out = dict(size=[W, H], land=polys(D['land']), solid=polys(solid), beach=polys(bch), swamp=polys(D['swamp'].intersection(solid)), parks=polys(unary_union(D['parks'])), lots=polys(unary_union(D['LOT'])), pools=polys(unary_union(D['POOL']), .05), drives=polys(unary_union(D['DRIVE']), .1, .4), walk=polys(D['walk'].intersection(solid.buffer(6)), .15), road=polys(roads, .12), decks=polys(unary_union(decks), .05),
           nodes=rnd(nodes), edges=edges, island=rnd([D['ISLE'].centroid.coords[0]])[0],
           buildings=[dict(o=rnd(q.simplify(.05).exterior.coords[:-1]), z=z, h=h, a=round(math.radians(an), 3)) for q, z, h, an in B],
           trees=trees, palms=palms, lamps=lamps, umbrellas=umb, containers=cont, parked=park, berths=berths, pier=[round(end[0], 1), round(end[1], 1), round(t, 3)])
json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'))
print({k: len(v) for k, v in out.items()}, 'dead ends', [i for i in range(len(nodes)) if sum((e['a'] == i) + (e['b'] == i) for e in edges) == 1])
