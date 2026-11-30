"""Проекция трёх фото на модель Tripo (Т-поза, оси Леры). Подгонка каждого вида по силуэту, проверка видимости, смешивание по нормали.
Где фото не видно — остаётся текстура Tripo."""
import numpy as np, cv2, sys
from PIL import Image
from scipy import ndimage as ndi
d = np.load('/home/claude/tripo/dec.npz'); Q = d['P'].astype(np.float64); UV = d['UV']; I = d['I'].astype(np.int64)
TS = 4096
HEADY = 0.80 * Q[:, 1].max()
fn = np.cross(Q[I[:, 1]] - Q[I[:, 0]], Q[I[:, 2]] - Q[I[:, 0]]); VN = np.zeros_like(Q)
for k in range(3): np.add.at(VN, I[:, k], fn)
VN /= np.linalg.norm(VN, axis=1)[:, None] + 1e-12
def photo(f): return np.asarray(Image.open(f'/mnt/user-data/uploads/{f}-image.png').convert('RGB')).astype(np.float32)
def raster(u, v, shape):
    mk = np.zeros(shape, np.uint8); pts = np.stack([u, v], 1).astype(np.int32)
    for t in I: cv2.fillConvexPoly(mk, pts[t], 1)
    return mk
def fitview(mask, ax_u, sgn_u):   # подбор масштаба и сдвига по совпадению силуэтов
    ys, xs = np.where(mask); top, bot = ys.min(), ys.max()
    best = None
    for bot_ in range(bot - 14, bot + 1, 2):
        for k in (0.985, 0.995, 1.0, 1.005, 1.015):
            s = (bot_ - top) / Q[:, 1].max() * k
            u0 = sgn_u * Q[:, ax_u] * s; cx = (xs.min() + xs.max()) / 2 - (u0.min() + u0.max()) / 2
            for dx in (-6, -3, 0, 3, 6):
                u = cx + dx + u0; v = bot_ - Q[:, 1] * s
                small = (slice(None, None, 4), slice(None, None, 4))
                mk = raster(u / 4, v / 4, (mask.shape[0] // 4 + 1, mask.shape[1] // 4 + 1)); mm = mask[small][:mk.shape[0], :mk.shape[1]]
                mk = mk[:mm.shape[0], :mm.shape[1]]
                iou = (mk & mm).sum() / ((mk | mm).sum() + 1)
                if best is None or iou > best[0]: best = (iou, s, cx + dx, bot_)
    return best
F, Bk, Sd = photo('318c642a'), photo('784e44a7'), photo('34701359')
M = {k: np.load(f'/home/claude/char/mask_{k}.npy') for k in ('front', 'back', 'side')}
MK = {k: ndi.binary_erosion(v, iterations=3) for k, v in M.items()}
VIEWS = []
b = fitview(M['front'], 2, -1); print('front', b); s, cx, bt = b[1:]
VIEWS.append(dict(n='front', img=F, mk=MK['front'], d=np.array([1., 0, 0]), u=lambda X, s=s, cx=cx: cx - X[:, 2] * s, v=lambda X, s=s, bt=bt: bt - X[:, 1] * s, z=lambda X: X[:, 0], w=1.0))
b = fitview(M['back'], 2, 1); print('back', b); s, cx, bt = b[1:]
VIEWS.append(dict(n='back', img=Bk, mk=MK['back'], d=np.array([-1., 0, 0]), u=lambda X, s=s, cx=cx: cx + X[:, 2] * s, v=lambda X, s=s, bt=bt: bt - X[:, 1] * s, z=lambda X: -X[:, 0], w=1.0))
b = fitview(M['side'], 0, -1); print('side', b); s, cx, bt = b[1:]   # левый бок: вперёд (+x) влево на фото
VIEWS.append(dict(n='left', img=Sd, mk=MK['side'], d=np.array([0, 0, -1.]), u=lambda X, s=s, cx=cx: cx - X[:, 0] * s, v=lambda X, s=s, bt=bt: bt - X[:, 1] * s, z=lambda X: -X[:, 2], w=0.55))
Wd = Sd.shape[1]
VIEWS.append(dict(n='right', img=Sd[:, ::-1].copy(), mk=MK['side'][:, ::-1].copy(), d=np.array([0, 0, 1.]), u=lambda X, s=s, cx=cx: (Wd - 1) - (cx - X[:, 0] * s), v=lambda X, s=s, bt=bt: bt - X[:, 1] * s, z=lambda X: X[:, 2], w=0.5))
def zbuf(V):
    h, w = V['img'].shape[:2]; zb = np.full((h, w), -1e9, np.float32); u, v, dz = V['u'](Q), V['v'](Q), V['z'](Q)
    for t in I:
        xs_, ys_ = u[t], v[t]; x0, x1 = int(max(0, np.floor(xs_.min()))), int(min(w - 1, np.ceil(xs_.max()))); y0, y1 = int(max(0, np.floor(ys_.min()))), int(min(h - 1, np.ceil(ys_.max())))
        if x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); dd = (ys_[1] - ys_[2]) * (xs_[0] - xs_[2]) + (xs_[2] - xs_[1]) * (ys_[0] - ys_[2])
        if abs(dd) < 1e-9: continue
        a = ((ys_[1] - ys_[2]) * (gx - xs_[2]) + (xs_[2] - xs_[1]) * (gy - ys_[2])) / dd; b_ = ((ys_[2] - ys_[0]) * (gx - xs_[2]) + (xs_[0] - xs_[2]) * (gy - ys_[2])) / dd; c = 1 - a - b_
        ins = (a >= -0.01) & (b_ >= -0.01) & (c >= -0.01); z = a * dz[t[0]] + b_ * dz[t[1]] + c * dz[t[2]]
        sub = zb[y0:y1 + 1, x0:x1 + 1]; upd = ins & (z > sub); sub[upd] = z[upd]
    return zb
base = cv2.imread('/home/claude/tripo/base.jpg')[:, :, ::-1].astype(np.float32)
def render(V):   # z-буфер + картинка модели с её текстурой в координатах фото
    h, w = V['img'].shape[:2]; zb = np.full((h, w), -1e9, np.float32); im = np.zeros((h, w, 3), np.float32)
    u, v, dz = V['u'](Q), V['v'](Q), V['z'](Q); BT = base.shape[0]
    for t in I:
        xs_, ys_ = u[t], v[t]; x0, x1 = int(max(0, np.floor(xs_.min()))), int(min(w - 1, np.ceil(xs_.max()))); y0, y1 = int(max(0, np.floor(ys_.min()))), int(min(h - 1, np.ceil(ys_.max())))
        if x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); dd = (ys_[1] - ys_[2]) * (xs_[0] - xs_[2]) + (xs_[2] - xs_[1]) * (ys_[0] - ys_[2])
        if abs(dd) < 1e-9: continue
        a = ((ys_[1] - ys_[2]) * (gx - xs_[2]) + (xs_[2] - xs_[1]) * (gy - ys_[2])) / dd; b_ = ((ys_[2] - ys_[0]) * (gx - xs_[2]) + (xs_[0] - xs_[2]) * (gy - ys_[2])) / dd; c = 1 - a - b_
        ins = (a >= -0.01) & (b_ >= -0.01) & (c >= -0.01); z = a * dz[t[0]] + b_ * dz[t[1]] + c * dz[t[2]]
        sub = zb[y0:y1 + 1, x0:x1 + 1]; upd = ins & (z > sub)
        if not upd.any(): continue
        sub[upd] = z[upd]
        tu = (a * UV[t[0], 0] + b_ * UV[t[1], 0] + c * UV[t[2], 0])[upd]; tv = (a * UV[t[0], 1] + b_ * UV[t[1], 1] + c * UV[t[2], 1])[upd]
        im[y0:y1 + 1, x0:x1 + 1][upd] = base[np.clip(((1 - tv) * BT).astype(int), 0, BT - 1), np.clip((tu * BT).astype(int), 0, BT - 1)]
    return zb, im
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
VIEWS = [V for V in VIEWS if V['n'] == 'back']
for V in VIEWS:
    V['zb'], ren = render(V)
    g1 = cv2.cvtColor(ren.astype(np.uint8), cv2.COLOR_RGB2GRAY); g2 = cv2.cvtColor(V['img'].astype(np.uint8), cv2.COLOR_RGB2GRAY)
    fl = dis.calc(g1, g2, None)                         # точка модели (x,y) -> фото (x+fx, y+fy)
    fl = cv2.GaussianBlur(fl, (0, 0), 6); fl = np.clip(fl, -25, 25)
    V['fl'] = fl * 0; cv2.imwrite(f"/home/claude/tripo/ren_{V['n']}.jpg", ren[:, :, ::-1])
    print(V['n'], 'flow mean px', float(np.abs(fl[V['zb'] > -1e8]).mean()))
acc = np.zeros((TS, TS, 3), np.float32); wsum = np.zeros((TS, TS), np.float32)
U = UV[:, 0] * TS; Vv = (1 - UV[:, 1]) * TS      # Blender uv: v вверх; картинка: строка 0 сверху
for t in I:
    xs_, ys_ = U[t], Vv[t]; x0, x1 = max(0, int(np.floor(xs_.min())) - 1), min(TS - 1, int(np.ceil(xs_.max())) + 1); y0, y1 = max(0, int(np.floor(ys_.min())) - 1), min(TS - 1, int(np.ceil(ys_.max())) + 1)
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5); dd = (ys_[1] - ys_[2]) * (xs_[0] - xs_[2]) + (xs_[2] - xs_[1]) * (ys_[0] - ys_[2])
    if abs(dd) < 1e-12: continue
    a = ((ys_[1] - ys_[2]) * (gx - xs_[2]) + (xs_[2] - xs_[1]) * (gy - ys_[2])) / dd; b_ = ((ys_[2] - ys_[0]) * (gx - xs_[2]) + (xs_[0] - xs_[2]) * (gy - ys_[2])) / dd; c = 1 - a - b_
    ins = (a >= -0.03) & (b_ >= -0.03) & (c >= -0.03)
    if not ins.any(): continue
    a, b_, c = a[ins], b_[ins], c[ins]; ry, rx = (gy[ins] - 0.5).astype(int), (gx[ins] - 0.5).astype(int)
    X = a[:, None] * Q[t[0]] + b_[:, None] * Q[t[1]] + c[:, None] * Q[t[2]]
    Nn = a[:, None] * VN[t[0]] + b_[:, None] * VN[t[1]] + c[:, None] * VN[t[2]]; Nn /= np.linalg.norm(Nn, axis=1)[:, None] + 1e-9
    col = np.zeros((len(a), 3), np.float32); ws = np.zeros(len(a), np.float32)
    for V in VIEWS:
        wv = np.clip((Nn @ V['d'] - 0.35) / 0.3, 0, 1) ** 2 * np.where(X[:, 1] > HEADY, 0.0, 1.0); sel = wv > 1e-3
        if not sel.any(): continue
        u = V['u'](X[sel]); v = V['v'](X[sel]); z = V['z'](X[sel]); h, w = V['img'].shape[:2]
        ok = (u >= 0) & (u < w - 1) & (v >= 0) & (v < h - 1); ui, vi = np.clip(u.astype(int), 0, w - 1), np.clip(v.astype(int), 0, h - 1)
        vis = ok & (z >= V['zb'][vi, ui] - 0.005) & V['mk'][vi, ui]; idx = np.where(sel)[0][vis]
        if not len(idx): continue
        uu_, vv_ = u[vis], v[vis]; f_ = V['fl'][np.clip(vv_.astype(int), 0, h - 1), np.clip(uu_.astype(int), 0, w - 1)]
        cc = cv2.remap(V['img'], (uu_ + f_[:, 0]).astype(np.float32).reshape(-1, 1), (vv_ + f_[:, 1]).astype(np.float32).reshape(-1, 1), cv2.INTER_LINEAR).reshape(-1, 3)
        col[idx] += cc * wv[idx][:, None]; ws[idx] += wv[idx]
    np.add.at(acc, (ry, rx), col); np.add.at(wsum, (ry, rx), ws)
ph = acc / np.maximum(wsum, 1e-6)[..., None]
# мягкий переход фото -> текстура Tripo там, где фото видно плохо
k = np.clip(wsum, 0, 1); k = cv2.GaussianBlur(k, (0, 0), 3)
out = ph * k[..., None] + base * (1 - k[..., None])
cv2.imwrite('/home/claude/tripo/tex_photo.jpg', np.clip(out, 0, 255).astype(np.uint8)[:, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 92])
np.save('/home/claude/tripo/wsum.npy', wsum.astype(np.float16)); print('covered', float((k > 0.5).mean()))
