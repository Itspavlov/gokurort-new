"""Лицо модели спереди в 4x разрешении фото: картинка + карта UV на каждый пиксель (для правки глаз в текстуре)."""
import numpy as np, cv2
d = np.load('/home/claude/tripo/dec.npz'); Q = d['P'].astype(np.float64); UV = d['UV']; I = d['I'].astype(np.int64)
s, cx, bt = 1320.4148976138285, 545.21066788299, 1374
K = 4; X0, Y0, Wd, Hd = 470, 90, 150, 140   # окно лица в координатах фото
u = (cx - Q[:, 2] * s - X0) * K; v = (bt - Q[:, 1] * s - Y0) * K; dz = Q[:, 0]
W, H = Wd * K, Hd * K; zb = np.full((H, W), -1e9); uvm = np.zeros((H, W, 2), np.float32)
tex = cv2.imread('/home/claude/tripo/tex_photo.jpg')[:, :, ::-1]; TS = tex.shape[0]
sel = (Q[I].mean(1)[:, 1] > 0.8)
for t in I[sel]:
    xs, ys = u[t], v[t]
    if xs.max() < 0 or xs.min() > W or ys.max() < 0 or ys.min() > H: continue
    a0, a1 = int(max(0, np.floor(xs.min()))), int(min(W - 1, np.ceil(xs.max()))); b0, b1 = int(max(0, np.floor(ys.min()))), int(min(H - 1, np.ceil(ys.max())))
    gx, gy = np.meshgrid(np.arange(a0, a1 + 1) + 0.5, np.arange(b0, b1 + 1) + 0.5); dd = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
    if abs(dd) < 1e-9: continue
    A = ((ys[1] - ys[2]) * (gx - xs[2]) + (xs[2] - xs[1]) * (gy - ys[2])) / dd; B = ((ys[2] - ys[0]) * (gx - xs[2]) + (xs[0] - xs[2]) * (gy - ys[2])) / dd; C = 1 - A - B
    ins = (A >= 0) & (B >= 0) & (C >= 0); z = A * dz[t[0]] + B * dz[t[1]] + C * dz[t[2]]
    sub = zb[b0:b1 + 1, a0:a1 + 1]; upd = ins & (z > sub)
    if not upd.any(): continue
    sub[upd] = z[upd]
    for k in range(2): uvm[b0:b1 + 1, a0:a1 + 1, k][upd] = (A * UV[t[0], k] + B * UV[t[1], k] + C * UV[t[2], k])[upd]
img = tex[np.clip(((1 - uvm[..., 1]) * TS).astype(int), 0, TS - 1), np.clip((uvm[..., 0] * TS).astype(int), 0, TS - 1)] * (zb > -1e8)[..., None]
np.save('/home/claude/tripo/face_uv.npy', uvm); cv2.imwrite('/home/claude/tripo/face_ren.png', img[:, :, ::-1].astype(np.uint8))
ph = cv2.imread('/mnt/user-data/uploads/318c642a-image.png')[Y0:Y0 + Hd, X0:X0 + Wd]; ph = cv2.resize(ph, (W, H), interpolation=cv2.INTER_CUBIC)
cv2.imwrite('/home/claude/tripo/face_ph.png', ph)
o = np.hstack([img[:, :, ::-1].astype(np.uint8), ph]).copy()
for x in range(0, o.shape[1], 50): cv2.line(o, (x, 0), (x, o.shape[0]), (0, 255, 0) if x % 200 == 0 else (0, 110, 0), 1)
for y in range(0, o.shape[0], 50): cv2.line(o, (0, y), (o.shape[1], y), (0, 255, 0) if y % 200 == 0 else (0, 110, 0), 1)
cv2.imwrite('/home/claude/tripo/face_grid.png', o)
