"""Стёкла дверей: контур оконного проёма (дыра в боковой проекции) -> полигон -> триангуляция, x по плоскости рамки."""
import json, base64, numpy as np, cv2
def pane(hole, sgn, pv, allP, z0, y1, R):
    hole = cv2.dilate(hole, np.ones((7, 7), np.uint8))          # стекло заходит под рамку на ~8 мм
    cs, _ = cv2.findContours(hole, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea)[:, 0, :].astype(np.float32)
    c = cv2.approxPolyDP(c, 1.5, True)[:, 0, :]
    zz = z0 + c[:, 0] / R; yy = y1 - c[:, 1] / R
    # x: плоскость/поверхность по рамке вокруг проёма (вершины кузова/двери рядом с контуром)
    near = []
    for zi, yi in zip(zz, yy):
        dd = np.hypot(allP[:, 2] - zi, allP[:, 1] - yi); m = (dd < 0.035) & (allP[:, 0] * sgn > 0.45)
        if m.sum() >= 2: near.append(np.sort(allP[m, 0] * sgn)[-max(1, m.sum() // 3):].mean() * sgn)
        else: near.append(np.nan)
    xb = np.array(near); ok = ~np.isnan(xb); print(side, 'frame x samples', ok.sum(), np.round(np.nanpercentile(xb * sgn, [5, 50, 95]), 3))
    zz_, yy_ = zz, yy
    A = np.c_[zz[ok], yy[ok], np.ones(ok.sum())]; coef, *_ = np.linalg.lstsq(A, xb[ok], rcond=None)
    coef_inset = 0.006 * sgn; coef[2] -= coef_inset
    # внутренние точки для изгиба: сетка внутри контура
    path = Path(np.c_[zz, yy])
    gz, gy = np.meshgrid(np.linspace(zz.min(), zz.max(), 14), np.linspace(yy.min(), yy.max(), 7))
    inside = path.contains_points(np.c_[gz.ravel(), gy.ravel()], radius=-0.01)
    pz = np.r_[zz, gz.ravel()[inside]]; py = np.r_[yy, gy.ravel()[inside]]
    tri = Delaunay(np.c_[pz, py]).simplices
    cc = np.c_[pz[tri].mean(1), py[tri].mean(1)]
    tri = tri[path.contains_points(cc)]
    # изгиб стекла (завал внутрь кверху): плоскость по рамке + небольшой выпуклый прогиб по z
    px = sgn * (0.77 - 0.55 * (py - 1.0) - 0.06 * (pz + 0.7) / 0.9)
    zm = (pz - pz.mean()) / (np.ptp(pz) / 2); px += sgn * 0.012 * (1 - zm ** 2)
    V = np.c_[px, py, pz] - pv          # в осях петли двери
    # нормали наружу (+x для левой, -x для правой): порядок обхода
    fn = np.cross(V[tri[:, 1]] - V[tri[:, 0]], V[tri[:, 2]] - V[tri[:, 0]])
    flip = fn[:, 0] * sgn < 0; tri[flip] = tri[flip][:, [0, 2, 1]]
    return V, tri
from scipy.spatial import Delaunay
from matplotlib.path import Path
d = json.load(open('/home/claude/src/game/cardata_s.json')); q = d['q']
def dec(m):
    p = np.frombuffer(base64.b64decode(m['p']), np.int16).reshape(-1, 3) / q
    i = np.frombuffer(base64.b64decode(m['i']), np.uint16).reshape(-1, 3).astype(np.int64); return p, i
P, I = dec(d['parts']['body']); S = np.load('/home/claude/car/split.npz')
R = 400   # пикселей на метр
out = {}
for side, sgn, key, dk in (('L', 1, 'GL', 'DL'), ('R', -1, 'GR', 'DR')):
    pv = np.array(d['parts'][dk]['pv'])
    DP, DI = dec(d['parts'][dk]); DP = DP + pv
    C = P[I].mean(1)
    sel = (C[:, 0] * sgn > 0.3) & (C[:, 1] > 0.6)
    z0, z1, y0, y1 = -1.4, 1.2, 0.6, 1.5
    W, H = int((z1 - z0) * R), int((y1 - y0) * R)
    mask = np.zeros((H, W), np.uint8)
    def draw(PP, II):
        for t in II:
            pts = np.array([[(PP[v, 2] - z0) * R, (y1 - PP[v, 1]) * R] for v in t], np.int32)
            cv2.fillPoly(mask, [pts], 255)
    draw(P, I[sel]); draw(DP, DI)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    # дыры: связные области фона, не касающиеся края
    inv = (mask == 0).astype(np.uint8); n, lab, st, cen = cv2.connectedComponentsWithStats(inv)
    best = None
    for k in range(1, n):
        x, y, w, h, a = st[k]
        if x == 0 or y == 0 or x + w >= W or y + h >= H: continue
        zc = z0 + (x + w / 2) / R; yc = y1 - (y + h / 2) / R
        if yc > 0.95 and a > 0.05 * R * R and (best is None or a > best[1]): best = (k, a, zc, yc)
    k = best[0]
    allP = np.r_[P[np.unique(I[sel])], DP]
    V, tri = pane((lab == k).astype(np.uint8) * 255, sgn, pv, allP, z0, y1, R)
    qs = []
    for k2 in range(1, n):
        x, y, w, h, a2 = st[k2]
        if k2 == k or x == 0 or y == 0 or x + w >= W or y + h >= H: continue
        zc = z0 + (x + w / 2) / R; yc = y1 - (y + h / 2) / R
        if yc > 0.95 and a2 > 0.01 * R * R and zc < best[2]:
            qv, qt = pane((lab == k2).astype(np.uint8) * 255, sgn, np.zeros(3), allP, z0, y1, R); qs.append((qv, qt)); print(side, 'quarter', round(zc, 2), round(yc, 2), a2 / R / R)
    QV = np.concatenate([q_[0] for q_ in qs]) if qs else np.zeros((0, 3)); off = 0; QT = []
    for qv, qt in qs: QT.append(qt + off); off += len(qv)
    QT = np.concatenate(QT) if QT else np.zeros((0, 3), int)
    out['Q' + side] = (QV.astype(np.float32), QT.astype(np.int32))
    out[side] = (V.astype(np.float32), tri.astype(np.int32))
    out[side] = (V.astype(np.float32), tri.astype(np.int32))
    print(side, 'hole area m2 %.3f' % (best[1] / R / R), 'center z %.2f y %.2f' % (best[2], best[3]), 'verts', len(V), 'tris', len(tri))
np.savez('/home/claude/car/panes.npz', LV=out['L'][0], LI=out['L'][1], RV=out['R'][0], RI=out['R'][1], QLV=out['QL'][0], QLI=out['QL'][1], QRV=out['QR'][0], QRI=out['QR'][1])
