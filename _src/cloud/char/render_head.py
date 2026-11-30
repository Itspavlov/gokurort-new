import sys, numpy as np, cv2
sys.path.insert(0, '/home/claude/char')
from rig import load
from tpose import tpose
m, P, UV, J, Wt, N, I = load(); Q, W, lq = tpose(m, P, J, Wt, -0.06)
H = Q[:, 1].max(); s = (1380 - 47) / H; cx = 541.5
tex = cv2.imread(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/site/game/hero2_orig.jpg')[:, :, ::-1].astype(np.float32); TS = tex.shape[0]
u = cx - Q[:, 2] * s; v = 1380 - Q[:, 1] * s; dz = Q[:, 0]
x0, x1, y0, y1 = 420, 670, 20, 330
img = np.zeros((y1 - y0, x1 - x0, 3), np.float32); zb = np.full((y1 - y0, x1 - x0), -1e9)
for t in I:
    xs, ys = u[t], v[t]
    if xs.max() < x0 or xs.min() > x1 or ys.max() < y0 or ys.min() > y1: continue
    a0, a1 = int(max(x0, np.floor(xs.min()))), int(min(x1 - 1, np.ceil(xs.max()))); b0, b1 = int(max(y0, np.floor(ys.min()))), int(min(y1 - 1, np.ceil(ys.max())))
    gx, gy = np.meshgrid(np.arange(a0, a1 + 1) + 0.5, np.arange(b0, b1 + 1) + 0.5)
    d = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
    if abs(d) < 1e-9: continue
    A = ((ys[1] - ys[2]) * (gx - xs[2]) + (xs[2] - xs[1]) * (gy - ys[2])) / d; B = ((ys[2] - ys[0]) * (gx - xs[2]) + (xs[0] - xs[2]) * (gy - ys[2])) / d; C = 1 - A - B
    ins = (A >= 0) & (B >= 0) & (C >= 0); z = A * dz[t[0]] + B * dz[t[1]] + C * dz[t[2]]
    sub = zb[b0 - y0:b1 - y0 + 1, a0 - x0:a1 - x0 + 1]; upd = ins & (z > sub)
    if not upd.any(): continue
    sub[upd] = z[upd]
    uu = (A * UV[t[0], 0] + B * UV[t[1], 0] + C * UV[t[2], 0])[upd] * TS; vv = (A * UV[t[0], 1] + B * UV[t[1], 1] + C * UV[t[2], 1])[upd] * TS
    im = img[b0 - y0:b1 - y0 + 1, a0 - x0:a1 - x0 + 1]; im[upd] = tex[np.clip(vv.astype(int), 0, TS - 1), np.clip(uu.astype(int), 0, TS - 1)]
cv2.imwrite(sys.argv[2] if len(sys.argv) > 2 else 'head_mesh.png', img[:, :, ::-1].astype(np.uint8))
