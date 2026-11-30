"""Supra: стёкла кузова по цвету текстуры + видимости снаружи; боковые стёкла -> на двери.
Работает на сырых массивах (оси игры: y вверх, +x — левый борт, +z — вперёд)."""
import bpy, sys, json, base64, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
d = json.load(open('/home/claude/src/game/cardata_s.json')); q = d['q']
T = np.load('/home/claude/car/car_tex.npy').astype(np.float32) / 255
TH, TW = T.shape[:2]
def dec(m):
    p = np.frombuffer(base64.b64decode(m['p']), np.int16).reshape(-1, 3) / q
    uv = np.frombuffer(base64.b64decode(m['uv']), np.uint16).reshape(-1, 2) / 65535
    i = np.frombuffer(base64.b64decode(m['i']), np.uint16).reshape(-1, 3).astype(np.int64)
    n = np.frombuffer(base64.b64decode(m['n']), np.int8).reshape(-1, 3) / 127
    return p, uv, i, n
P, UV, I, N = dec(d['parts']['body'])
# цвет треугольника: среднее по 4 точкам внутри (UV-пространство, flipY как в three.js)
def tex_at(u, v):
    x = np.clip((u * TW).astype(int), 0, TW - 1); y = np.clip(((1 - v) * TH).astype(int), 0, TH - 1); return T[y, x]
w = np.array([[1/3, 1/3, 1/3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]])
cols = np.zeros((len(I), 3))
for ww in w:
    uv = UV[I[:, 0]] * ww[0] + UV[I[:, 1]] * ww[1] + UV[I[:, 2]] * ww[2]
    cols += tex_at(uv[:, 0], uv[:, 1])
cols /= len(w)
mx, mn = cols.max(1), cols.min(1); sat = (mx - mn) / np.maximum(mx, 1e-3); lum = cols @ [0.3, 0.59, 0.11]
pink = (cols[:, 0] > cols[:, 1] + 0.12) & (cols[:, 0] > cols[:, 2]) & (sat > 0.18)
dark = (lum < 0.42) & ~pink & (sat < 0.3)
# видимость снаружи: луч по нормали (в обе стороны) не упирается в кузов и уходит от центра
C = P[I].mean(1); fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-12
bvh = BVHTree.FromPolygons([tuple(v) for v in P], [tuple(map(int, t)) for t in I])
cen = np.array([0, 0.75, 0])
ext = np.zeros(len(I), bool)
for k in np.where(dark & (C[:, 1] > 0.85))[0]:
    for s in (1, -1):
        dirv = fn[k] * s
        if np.dot(dirv, C[k] - cen) < 0: continue
        o = Vector(C[k] + dirv * 0.004)
        h = bvh.ray_cast(o, Vector(dirv), 5.0)
        if h[0] is None: ext[k] = True; break
glass = dark & ext & (C[:, 1] > 0.9)
# немного расширим по соседям (мелкие треугольники на стыках)
print('glass tris', int(glass.sum()), 'of', len(I))
# двери: петли и диапазон по z
dl, dr = d['parts']['DL'], d['parts']['DR']
def on_door(pv, sgn):
    z0, z1 = pv[2] - 1.42, pv[2] + 0.02
    return glass & (C[:, 0] * sgn > 0.45) & (C[:, 2] > z0) & (C[:, 2] < z1) & (C[:, 1] < 1.4)
gL, gR = on_door(dl['pv'], 1), on_door(dr['pv'], -1)
gB = glass & ~gL & ~gR
# тёмные пятна на боковинах (огрехи текстуры у стыков дверей и крыльев) -> перекрасить лаком
ext2 = (~pink) & ~glass & (np.abs(C[:, 0]) > 0.70) & (C[:, 2] > -1.12) & (C[:, 2] < 0.8) & (C[:, 1] > 0.22) & (C[:, 1] < 1.0)
ext2 |= (~pink) & ~glass & (lum > 0.08) & (np.abs(C[:, 0]) > 0.8) & (C[:, 1] > 0.3) & (C[:, 1] < 0.95) & (np.abs(fn[:, 0]) > 0.5)
for wz in (1.28, -1.29):
    ext2 &= ~(np.hypot(C[:, 2] - wz, C[:, 1] - 0.38) < 0.41)
rep = ext2
print('repaint tris', int(rep.sum()))
out = {'body': np.where(~glass & ~rep)[0], 'BP': np.where(rep)[0], 'GB': np.where(gB)[0], 'GL': np.where(gL)[0], 'GR': np.where(gR)[0]}
np.savez('/home/claude/car/split.npz', **out)
print({k: len(v) for k, v in out.items()})
