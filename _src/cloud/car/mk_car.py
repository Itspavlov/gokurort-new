"""cardata2.json: Supra, разделённая на кузов / стёкла кузова / двери (панель + рамка + стекло) / колёса."""
import json, base64, numpy as np
d = json.load(open('/home/claude/src/game/cardata_s.json')); q = d['q']
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def dec(m):
    p = np.frombuffer(base64.b64decode(m['p']), np.int16).reshape(-1, 3) / q
    n = np.frombuffer(base64.b64decode(m['n']), np.int8).reshape(-1, 3) / 127
    uv = np.frombuffer(base64.b64decode(m['uv']), np.uint16).reshape(-1, 2) / 65535
    i = np.frombuffer(base64.b64decode(m['i']), np.uint16).reshape(-1, 3).astype(np.int64)
    return p, n, uv, i
def enc(p, n, uv, i, pv=(0, 0, 0)):
    return {'p': b64(np.round(p * q).astype(np.int16)), 'n': b64(np.round(np.clip(n, -1, 1) * 127).astype(np.int8)),
            'uv': b64(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)), 'i': b64(i.astype(np.uint16)),
            'nv': int(len(p)), 'nt': int(len(i)), 'pv': [float(v) for v in pv]}
def subset(p, n, uv, i, tris, shift=np.zeros(3)):
    T = i[tris]; u, inv = np.unique(T.ravel(), return_inverse=True)
    return p[u] - shift, n[u], uv[u], inv.reshape(-1, 3)
def vnormals(p, i):
    fn = np.cross(p[i[:, 1]] - p[i[:, 0]], p[i[:, 2]] - p[i[:, 0]]); vn = np.zeros_like(p)
    for c in range(3): np.add.at(vn, i[:, c], fn)
    return vn / (np.linalg.norm(vn, axis=1)[:, None] + 1e-9)
def clip(p, n, uv, tri, ax, val, keep_ge):
    # обрезка треугольников плоскостью coord[ax] = val; оставляем сторону >= (keep_ge) или <=; вершины добавляются
    p = list(map(tuple, p)); n = list(map(tuple, n)); uv = list(map(tuple, uv)); out = []
    sd = lambda v: (p[v][ax] - val) * (1 if keep_ge else -1)
    def mid(a, b):
        ta = sd(a) / (sd(a) - sd(b)); pa, pb = np.array(p[a]), np.array(p[b])
        p.append(tuple(pa + (pb - pa) * ta)); n.append(tuple(np.array(n[a]) + (np.array(n[b]) - np.array(n[a])) * ta)); uv.append(tuple(np.array(uv[a]) + (np.array(uv[b]) - np.array(uv[a])) * ta))
        return len(p) - 1
    for t in tri:
        ins = [sd(v) >= 0 for v in t]
        if all(ins): out.append(tuple(t)); continue
        if not any(ins): continue
        poly = []
        for k in range(3):
            a, b = t[k], t[(k + 1) % 3]
            if sd(a) >= 0: poly.append(a)
            if (sd(a) >= 0) != (sd(b) >= 0): poly.append(mid(a, b))
        for k in range(1, len(poly) - 1): out.append((poly[0], poly[k], poly[k + 1]))
    return np.array(p), np.array(n), np.array(uv), np.array(out, np.int64).reshape(-1, 3)
S = np.load('/home/claude/car/split.npz'); PN = np.load('/home/claude/car/panes.npz')
P, N, UV, I = dec(d['parts']['body'])
out = dict(d); parts = dict(d['parts']); out['parts'] = parts
C0 = P[I].mean(1)
ZR, ZF = 0.617 - 1.30, 0.617          # шов двери сзади и спереди (мир)
band = (C0[:, 2] > -0.95) & (C0[:, 2] < 0.75) & (C0[:, 1] > 0.26) & (C0[:, 1] < 1.0) & (np.abs(C0[:, 0]) > 0.72)
def cut_body(sel):
    keep = np.setdiff1d(sel, np.where(band)[0]); bb = np.intersect1d(sel, np.where(band)[0])
    sp, sn, su, st = subset(P, N, UV, I, keep)
    parts_ = [(sp, sn, su, st)]
    for half, ax_keep in ((bb[C0[bb, 2] < 0], False), (bb[C0[bb, 2] >= 0], True)):
        if not len(half): continue
        hp, hn, hu, ht = subset(P, N, UV, I, half)
        hp, hn, hu, ht = clip(hp, hn, hu, ht, 2, ZR if not ax_keep else ZF, ax_keep)
        parts_.append((hp, hn, hu, ht))
    pp, nn, uu, tt, off = [], [], [], [], 0
    for a_, b_, c_, d_ in parts_: pp.append(a_); nn.append(b_); uu.append(c_); tt.append(d_ + off); off += len(a_)
    return np.concatenate(pp), np.concatenate(nn), np.concatenate(uu), np.concatenate(tt)
bp_, bn_, bu_, bt_ = cut_body(S['body'])
TX = np.load('/home/claude/car/car_tex.npy') / 255; THh, TWw = TX.shape[:2]
cc = bp_[bt_].mean(1); uu = bu_[bt_].mean(1)
tcol = TX[np.clip(((1 - uu[:, 1]) * THh).astype(int), 0, THh - 1), np.clip((uu[:, 0] * TWw).astype(int), 0, TWw - 1)]
dk = (tcol @ [.3, .59, .11] < 0.4) & (np.abs(cc[:, 0]) > 0.6) & (cc[:, 1] > 0.3) & (cc[:, 1] < 1.0) & (((cc[:, 2] > -1.1) & (cc[:, 2] < -0.5)) | ((cc[:, 2] > 0.5) & (cc[:, 2] < 0.85)))
for wz in (1.28, -1.29): dk &= ~(np.hypot(cc[:, 2] - wz, cc[:, 1] - 0.38) < 0.41)
print('тёмные у стыков -> лак', int(dk.sum()))
EXTRA = (bp_, bn_, bu_, bt_[dk])
parts['body'] = enc(bp_, bn_, bu_, bt_[~dk])
parts['GB'] = enc(*subset(P, N, UV, I, S['GB']))
ap, an, au, at = cut_body(S['BP'])
u2, inv2 = np.unique(EXTRA[3].ravel(), return_inverse=True)
ap = np.r_[ap, EXTRA[0][u2]]; an = np.r_[an, EXTRA[1][u2]]; au = np.r_[au, EXTRA[2][u2]]; at = np.r_[at, inv2.reshape(-1, 3) + len(ap) - len(u2)]
parts['BP'] = enc(ap, an, au, at)
for side, dk in (('L', 'DL'), ('R', 'DR')):
    pv = np.array(d['parts'][dk]['pv']); sgn = 1 if side == 'L' else -1
    gs = S['G' + side]; cz = C0[gs, 2] - pv[2]; cy = C0[gs, 1]
    gs = gs[(cz > -1.29) & (cz < 0.0) & (cy > 0.96) & (cy < 1.3)]            # только то, что над дверью
    parts['K' + side] = enc(*subset(P, N, UV, I, gs, shift=pv), pv=pv)       # рамка окна — на двери
    V, T = PN[side + 'V'], PN[side + 'I']
    parts['W' + side] = enc(V, vnormals(V, T), np.zeros((len(V), 2)), T, pv=pv)          # стекло двери
    QV, QT = PN['Q' + side + 'V'], PN['Q' + side + 'I']
    if len(QT): parts['Q' + side] = enc(QV, vnormals(QV, QT), np.zeros((len(QV), 2)), QT)
    # панель двери: лицевая сторона наружу (для внутренней обшивки по gl_FrontFacing)
    dp, dn, duv, di = dec(d['parts'][dk])
    fn = np.cross(dp[di[:, 1]] - dp[di[:, 0]], dp[di[:, 2]] - dp[di[:, 0]]); fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-12
    flip = (fn[:, 0] * sgn < 0) & (np.abs(fn[:, 0]) > 0.25); di = di.copy(); di[flip] = di[flip][:, [0, 2, 1]]
    dp, dn, duv, di = clip(dp, dn, duv, di, 2, -1.345, True)       # ровный задний край двери по шву
    parts[dk] = enc(dp, vnormals(dp, di), duv, di, pv=pv)
json.dump(out, open('/home/claude/src/game/cardata2.json', 'w'), separators=(',', ':'))
print({k: v['nt'] for k, v in parts.items()})
