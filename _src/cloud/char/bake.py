"""Перенос внешности с трёх фото на текстуру ригнутой модели Леры (её UV, её скелет).
Модель в Т-позе (как на фото) -> для каждого текселя: 3D-точка и нормаль -> проекция в фото спереди/сзади/сбоку (+зеркало) с проверкой видимости."""
import sys, json, numpy as np, cv2
sys.path.insert(0, '/home/claude/char')
from rig import load
from tpose import tpose
from PIL import Image
ELEV = float(sys.argv[1]) if len(sys.argv) > 1 else -0.06
TS = 2048
m, P, UV, J, Wt, N, I = load()
Q, W, lq = tpose(m, P, J, Wt, ELEV)
fn = np.cross(Q[I[:, 1]] - Q[I[:, 0]], Q[I[:, 2]] - Q[I[:, 0]]); VN = np.zeros_like(Q)
for k in range(3): np.add.at(VN, I[:, k], fn)
VN /= np.linalg.norm(VN, axis=1)[:, None] + 1e-12
H = Q[:, 1].max()
def photo(f): return np.asarray(Image.open(f'/mnt/user-data/uploads/{f}-image.png').convert('RGB')).astype(np.float32)
F, Bk, Sd = photo('318c642a'), photo('784e44a7'), photo('34701359')
masks = {k: np.load(f'mask_{k}.npy') for k in ('front', 'back', 'side')}
from scipy import ndimage as ndi
MK = {k: ndi.binary_erosion(v, iterations=3) for k, v in masks.items()}
def fit(mask, top, sole, horiz):   # масштаб по росту, центр по середине бёдер
    s = (sole - top) / H; row = int(sole - 0.5 * s); xs = np.where(mask[row])[0]; return s, (xs.min() + xs.max()) / 2
VIEWS = []
s, cx = fit(masks['front'], 47, 1380, None)
FACE = dict(cx=540.5, cy=179.0, ex=540.5, ey=154.0, px=546.0, py=143.0, sx=0.85, sy=0.96, r0=35.0, r1=75.0)
def front_uv(X):
    u = cx - X[:, 2] * s; v = 1380 - X[:, 1] * s; f = FACE
    r = np.hypot(u - f['cx'], v - f['cy']); w = np.clip(1 - (r - f['r0']) / (f['r1'] - f['r0']), 0, 1) * (X[:, 1] > 0.78 * H)
    uw = f['px'] + (u - f['ex']) * f['sx']; vw = f['py'] + (v - f['ey']) * f['sy']
    return u + w * (uw - u), v + w * (vw - v)
VIEWS.append(dict(name='front', mk=MK['front'], img=F, d=np.array([1, 0, 0]), u=lambda X: front_uv(X)[0], v=lambda X: front_uv(X)[1], depth=lambda X: X[:, 0]))
s2, cxb = fit(masks['back'], 49, 1386, None); VIEWS.append(dict(name='back', mk=MK['back'], img=Bk, d=np.array([-1, 0, 0]), u=lambda X: cxb + X[:, 2] * s2, v=lambda X: 1386 - X[:, 1] * s2, depth=lambda X: -X[:, 0]))
# сбоку: фото — левый бок (камера со стороны -Z), вперёд (+X) = влево на фото. Центр по груди
s3 = (1384 - 40) / H; yc = int(1384 - 0.72 * s3); xs = np.where(masks['side'][yc])[0]
band = (np.abs(Q[:, 1] - 0.72) < 0.01) & (np.abs(Q[:, 2]) < 0.12); xm = (Q[band, 0].min() + Q[band, 0].max()) / 2
cxs = (xs.min() + xs.max()) / 2 + xm * s3
VIEWS.append(dict(name='left', mk=MK['side'], img=Sd, d=np.array([0, 0, -1]), u=lambda X: cxs - X[:, 0] * s3, v=lambda X: 1384 - X[:, 1] * s3, depth=lambda X: -X[:, 2]))
SdM = Sd[:, ::-1].copy(); Wd = Sd.shape[1]
VIEWS.append(dict(name='right', mk=MK['side'][:, ::-1], img=SdM, d=np.array([0, 0, 1]), u=lambda X: (Wd - 1) - (cxs - X[:, 0] * s3), v=lambda X: 1384 - X[:, 1] * s3, depth=lambda X: X[:, 2]))
# буфер глубины каждого вида
for V in VIEWS:
    h, w = V['img'].shape[:2]; zb = np.full((h, w), -1e9, np.float32)
    u, v, dz = V['u'](Q), V['v'](Q), V['depth'](Q)
    for t in I:
        xs_, ys_ = u[t], v[t]; x0, x1 = int(max(0, np.floor(xs_.min()))), int(min(w - 1, np.ceil(xs_.max()))); y0, y1 = int(max(0, np.floor(ys_.min()))), int(min(h - 1, np.ceil(ys_.max())))
        if x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        d = (ys_[1] - ys_[2]) * (xs_[0] - xs_[2]) + (xs_[2] - xs_[1]) * (ys_[0] - ys_[2])
        if abs(d) < 1e-9: continue
        a = ((ys_[1] - ys_[2]) * (gx - xs_[2]) + (xs_[2] - xs_[1]) * (gy - ys_[2])) / d; b = ((ys_[2] - ys_[0]) * (gx - xs_[2]) + (xs_[0] - xs_[2]) * (gy - ys_[2])) / d; c = 1 - a - b
        ins = (a >= -0.01) & (b >= -0.01) & (c >= -0.01)
        z = a * dz[t[0]] + b * dz[t[1]] + c * dz[t[2]]
        sub = zb[y0:y1 + 1, x0:x1 + 1]; upd = ins & (z > sub); sub[upd] = z[upd]
    V['zb'] = zb; V['su'] = u; V['sv'] = v
    print('zbuf', V['name'])
# запекание в UV
ymap = np.zeros((TS, TS), np.float32); rmap = np.full((TS, TS), 999, np.float32); acc = np.zeros((TS, TS, 3), np.float32); wsum = np.zeros((TS, TS), np.float32); cov = np.zeros((TS, TS), np.uint8)
U = UV[:, 0] * TS; Vv = UV[:, 1] * TS   # flipY=false: v вниз = строка
for ti, t in enumerate(I):
    xs_, ys_ = U[t], Vv[t]; x0, x1 = int(np.floor(xs_.min())), int(np.ceil(xs_.max())); y0, y1 = int(np.floor(ys_.min())), int(np.ceil(ys_.max()))
    x0, y0 = max(0, x0 - 1), max(0, y0 - 1); x1, y1 = min(TS - 1, x1 + 1), min(TS - 1, y1 + 1)
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    d = (ys_[1] - ys_[2]) * (xs_[0] - xs_[2]) + (xs_[2] - xs_[1]) * (ys_[0] - ys_[2])
    if abs(d) < 1e-12: continue
    a = ((ys_[1] - ys_[2]) * (gx - xs_[2]) + (xs_[2] - xs_[1]) * (gy - ys_[2])) / d; b = ((ys_[2] - ys_[0]) * (gx - xs_[2]) + (xs_[0] - xs_[2]) * (gy - ys_[2])) / d; c = 1 - a - b
    ins = (a >= -0.02) & (b >= -0.02) & (c >= -0.02)
    if not ins.any(): continue
    a, b, c = a[ins], b[ins], c[ins]; ry, rx = (gy[ins] - 0.5).astype(int), (gx[ins] - 0.5).astype(int)
    X = a[:, None] * Q[t[0]] + b[:, None] * Q[t[1]] + c[:, None] * Q[t[2]]
    Nn = a[:, None] * VN[t[0]] + b[:, None] * VN[t[1]] + c[:, None] * VN[t[2]]; Nn /= np.linalg.norm(Nn, axis=1)[:, None] + 1e-9
    col = np.zeros((len(a), 3), np.float32); ws = np.zeros(len(a), np.float32)
    for V in VIEWS:
        cosv = Nn @ V['d']; wv = np.clip(cosv, 0, 1) ** 3
        if V['name'] in ('left', 'right'): wv *= 0.8
        sel = wv > 1e-3
        if not sel.any(): continue
        u = V['u'](X[sel]); v = V['v'](X[sel]); z = V['depth'](X[sel]); h, w = V['img'].shape[:2]
        ok = (u >= 0) & (u < w - 1) & (v >= 0) & (v < h - 1)
        ui, vi = np.clip(u.astype(int), 0, w - 1), np.clip(v.astype(int), 0, h - 1)
        vis = ok & (z >= V['zb'][vi, ui] - 0.006) & V['mk'][vi, ui]
        idx = np.where(sel)[0][vis]
        if not len(idx): continue
        c_ = cv2.remap(V['img'], u[vis].astype(np.float32).reshape(-1, 1), v[vis].astype(np.float32).reshape(-1, 1), cv2.INTER_LINEAR).reshape(-1, 3)
        col[idx] += c_ * wv[idx][:, None]; ws[idx] += wv[idx]
    ymap[ry, rx] = X[:, 1]; rmap[ry, rx] = np.hypot((cx - X[:, 2] * s) - FACE['cx'], (1380 - X[:, 1] * s) - FACE['cy']) * np.where(X[:, 0] > 0, 1, 9)
    np.add.at(acc, (ry, rx), col); np.add.at(wsum, (ry, rx), ws); cov[ry, rx] = 1
out = acc / np.maximum(wsum, 1e-6)[..., None]
hole = (wsum < 1e-4) & (cov > 0)
print('texels', int(cov.sum()), 'без фото', int(hole.sum()))
old = cv2.resize(cv2.imread('/home/claude/site/game/hero2.jpg')[:, :, ::-1], (TS, TS)).astype(np.float32)
# дыры (места, не видные ни на одном фото) — заполняем соседними цветами
good = (wsum > 1e-4).astype(np.float32); res = out * good[..., None]; wgt = good.copy()
for r in (3, 7, 15, 31):
    k = cv2.GaussianBlur(res, (0, 0), r); kw = cv2.GaussianBlur(wgt, (0, 0), r)
    fill = (wgt < 0.5) & (kw > 1e-3); res[fill] = k[fill] / kw[fill][:, None]; wgt[fill] = 1
res[wgt < 0.5] = old[wgt < 0.5]
# пряди: где в исходной текстуре волосы, а с фото пришла кожа — оставляем волосы (в тон волос с фото)
ol = old @ [0.3, 0.59, 0.11]; nl = res @ [0.3, 0.59, 0.11]
hairO = (ol < 85) & (old[..., 0] >= old[..., 2]) & (ymap > 0.78 * H)
skinN = (nl > 105) & (res[..., 0] > res[..., 2] + 15)
fix = hairO & skinN & (rmap > 46)
photo_hair = np.array([92, 66, 52], np.float32); old_hair = old[hairO & ~skinN].mean(0) if (hairO & ~skinN).any() else old[hairO].mean(0)
res[fix] = old[fix] * (photo_hair / np.maximum(old_hair, 1))
print('пряди исправлено', int(fix.sum()))
np.save('bake_w.npy', wsum)
cv2.imwrite('hero3.jpg', np.clip(res, 0, 255).astype(np.uint8)[:, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90])
print('saved')
