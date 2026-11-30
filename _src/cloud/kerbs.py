"""Бордюры: полоса вдоль кромки асфальта (у газона), профиль с подъёмом 3 см, красно-белые полосы по 1 м.
Выход: kerbs.npz (p, n, uv, i) в локальных координатах арены (y вверх) + kerb.jpg (текстура)."""
import numpy as np, json, cv2
from scipy import ndimage as ndi
L = json.load(open('/home/claude/kart/layout.json'))
# профиль поперёк: (смещение наружу от кромки асфальта, высота); отрицательное — на асфальт
PROF = [(-0.62, 0.000), (-0.50, 0.006), (-0.30, 0.018), (-0.10, 0.030), (0.00, 0.030), (0.05, 0.016), (0.09, -0.01)]
P, U, I = [], [], []
for run in L['kerbs']:
    R = np.array(run)
    if len(R) < 10: continue
    q = ndi.gaussian_filter1d(R[:, :2], 4, axis=0, mode='nearest')
    seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    if seg[-1] < 1.5: continue
    s = np.linspace(0, seg[-1], max(3, int(seg[-1] / 0.3) + 1))
    Q = np.stack([np.interp(s, seg, q[:, 0]), np.interp(s, seg, q[:, 1])], 1)
    nn = np.stack([np.interp(s, seg, R[:, 2]), np.interp(s, seg, R[:, 3])], 1)
    T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    Nn = np.stack([-T[:, 1], T[:, 0]], 1)
    Nn *= np.sign((Nn * nn).sum(1))[:, None]            # наружу, к газону
    base = len(P)
    for k in range(len(Q)):
        for (o, h) in PROF:
            P.append((Q[k, 0] + Nn[k, 0] * o, h, Q[k, 1] + Nn[k, 1] * o))
            U.append((s[k] / 2.0, (o - PROF[0][0]) / (PROF[-1][0] - PROF[0][0])))
    m = len(PROF)
    for k in range(len(Q) - 1):
        for j in range(m - 1):
            a = base + k * m + j; b = a + m
            I += [(a, b, a + 1), (a + 1, b, b + 1)]
P = np.array(P, np.float32); U = np.array(U, np.float32); I = np.array(I, np.int32)
# выворачиваем треугольники нормалью вверх
v0, v1, v2 = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
fn = np.cross(v1 - v0, v2 - v0); flip = fn[:, 1] < 0; I[flip] = I[flip][:, [0, 2, 1]]
fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
Nv = np.zeros_like(P)
for c in range(3): np.add.at(Nv, I[:, c], fn)
Nv /= np.linalg.norm(Nv, axis=1)[:, None] + 1e-9
np.savez('/home/claude/kart/kerbs.npz', p=P, n=Nv, uv=U, i=I)
print('kerb verts', len(P), 'tris', len(I))

# текстура 512x128: u 0..1 = красная полоса + белая (по 1 м), v 0..1 поперёк (0 — асфальт)
W, H = 512, 128
sand = cv2.imread('/home/claude/ph/t/sand_01_diff_1k.jpg', 0).astype(np.float32) / 255
g1 = cv2.resize(sand, (W, H)); g1 = (g1 - g1.mean()) / g1.std()
u = (np.arange(W) + 0.5) / W; v = (np.arange(H) + 0.5) / H
red = np.array([178, 26, 32], np.float32); wht = np.array([228, 226, 218], np.float32)
col = np.where((u < 0.5)[None, :, None], red, wht) * np.ones((H, 1, 1))
# скос на стыке полос (краска заходит неровно)
col *= (1 + g1[..., None] * 0.035)
# резина и грязь: со стороны асфальта темнее, следы шин
rub = np.clip(1 - v / 0.45, 0, 1)[:, None] * (0.5 + 0.5 * np.clip(cv2.GaussianBlur(np.random.default_rng(4).random((H, W)).astype(np.float32), (0, 0), 5) * 4 - 1.6, 0, 1))
col = col * (1 - rub[..., None] * 0.45) + np.array([40, 38, 38], np.float32) * rub[..., None] * 0.45
# внешний скос — пыль с газона
dirt = np.clip((v - 0.86) / 0.14, 0, 1)[:, None] * np.ones((1, W))
col = col * (1 - dirt[..., None] * 0.4) + np.array([96, 90, 60], np.float32) * dirt[..., None] * 0.4
cv2.imwrite('/home/claude/kart/kerb.jpg', np.clip(col, 0, 255).astype(np.uint8)[::-1, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 88])
