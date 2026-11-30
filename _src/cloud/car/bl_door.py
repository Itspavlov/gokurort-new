import bpy, json, base64, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
d = json.load(open('/home/claude/src/game/cardata2.json')); q = d['q']; out = {}
for k, sg in (('DL', 1), ('DR', -1)):
    m = d['parts'][k]
    P = np.frombuffer(base64.b64decode(m['p']), np.int16).reshape(-1, 3) / q
    I = np.frombuffer(base64.b64decode(m['i']), np.uint16).reshape(-1, 3).astype(int)
    bvh = BVHTree.FromPolygons([tuple(v) for v in P], [tuple(map(int, t)) for t in I])
    C = P[I].mean(1); inner = np.zeros(len(I), bool)
    for j, c in enumerate(C):
        hits = 0
        for dv in ((sg, 0, 0), (sg, 0.35, 0), (sg, -0.35, 0)):
            dv = Vector(dv).normalized(); h = bvh.ray_cast(Vector(c) + dv * 0.003, dv, 2.0)
            if h[0] is not None: hits += 1
        inner[j] = hits >= 2
    out[k] = np.where(inner)[0]; print('DOOR', k, int(inner.sum()), 'of', len(I))
np.savez('/home/claude/car/door_inner.npz', **out)
