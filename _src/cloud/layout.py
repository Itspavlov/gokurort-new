"""Раскладка арены картинга по маске проходимости: шины, бордюры, кусты. Координаты — локальные арены (x, z), y вверх."""
import numpy as np, json
from skimage import measure
from scipy import ndimage as ndi

d = json.load(open('/home/claude/src/game/arenadata2.json')); M = d['meta']
c = np.load('/home/claude/kart/mask.npy'); MH, MW = c.shape
bx0, bx1, bz0, bz1 = M['bx0'], M['bx1'], M['bz0'], M['bz1']
cw, ch = (bx1 - bx0) / MW, (bz1 - bz0) / MH
tr = json.load(open('/home/claude/kart/artrees.json'))
trees = [(t['x'] - tr['ax'], t['z'] - tr['az'], t['h'], t['ry'], t['s']) for t in tr['trees']]
deck = M['deck']   # x0,x1,z0,z1,h — трибуна

def w2c(x, z): return (bz1 - z) / ch - 0.5, (x - bx0) / cw - 0.5          # (row, col)
def c2w(r, cc): return bx0 + (cc + 0.5) * cw, bz1 - (r + 0.5) * ch
def cls_at(x, z):
    r, cc = w2c(x, z); r, cc = int(round(r)), int(round(cc))
    if r < 0 or cc < 0 or r >= MH or cc >= MW: return 0
    return int(c[r, cc])
def in_deck(x, z, m=0.8): return deck[0] - m < x < deck[1] + m and deck[2] - m < z < deck[3] + m

asph = ndi.binary_opening(c == 1, iterations=1).astype(float)
asph = ndi.gaussian_filter(asph, 1.2)
cons = measure.find_contours(asph, 0.5)

def resample(P, step):
    seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    if seg[-1] < step: return P[:1], seg[-1]
    s = np.arange(0, seg[-1], step)
    return np.stack([np.interp(s, seg, P[:, 0]), np.interp(s, seg, P[:, 1])], 1), seg[-1]

tires, kerbs, runs_t = [], [], []
for C in cons:
    P = np.array([c2w(r, cc) for r, cc in C])         # world-local xz
    if len(P) < 8: continue
    closed = np.allclose(C[0], C[-1])
    Q, L = resample(P, 0.12)
    if L < 2: continue
    T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9
    N = np.stack([-T[:, 1], T[:, 0]], 1)
    # нормаль наружу от асфальта
    s_in = np.array([cls_at(*(q + n * 0.25)) == 1 for q, n in zip(Q, N)])
    if s_in.mean() > 0.5: N = -N
    out = np.array([cls_at(*(q + n * 0.45)) for q, n in zip(Q, N)])
    out = ndi.median_filter(out, 9, mode='wrap' if closed else 'nearest')
    # сегменты по типу соседства
    k = 0
    while k < len(Q):
        t = out[k]; j = k
        while j < len(Q) and out[j] == t: j += 1
        run = slice(k, j); qq, nn = Q[run], N[run]
        if j - k >= 6:
            if t == 0:   # стена -> шины снаружи кромки, строго через 0.6 м
                pp = qq + nn * 0.36
                rs, _ = resample(pp, 0.6)
                for p in rs:
                    if not in_deck(*p) and abs(p[0]) < 33.4 and abs(p[1]) < 33.6:
                        i0 = len(runs_t); tires.append((p[0], p[1], 0.0, len(runs_t)))
                runs_t.append(1)
            elif t == 2:   # газон -> бордюр по кромке асфальта
                kerbs.append(np.c_[qq, nn].tolist())
        k = j

# убираем шину, если рядом (ближе 0.5 м) уже стоит шина из другой линии
from scipy.spatial import cKDTree
A = np.array(tires); keep = []; acc = []
order = np.argsort(A[:, 3], kind='stable')
for i in order:
    p = A[i]
    if acc:
        kd_ok = [j for j in acc if abs(A[j, 0] - p[0]) < 0.6 and abs(A[j, 1] - p[1]) < 0.6 and np.hypot(A[j, 0] - p[0], A[j, 1] - p[1]) < 0.45]
        if kd_ok: continue
    acc.append(i)
A = A[acc]; rng0 = np.random.default_rng(5)
tires = np.c_[A[:, :2], rng0.uniform(0, 6.283, len(A))]
# высота стопки: 2 шины, на прямых участках у трибуны — 3
rng = np.random.default_rng(7)
stack = [(x, z, yaw, lvl) for x, z, yaw in tires for lvl in range(2)]

# кусты: на газоне не ближе 2.6 м к асфальту и 1.6 м к стенам, не у деревьев
dist_a = ndi.distance_transform_edt(c != 1) * cw
dist_w = ndi.distance_transform_edt(c != 0) * cw
cand = np.argwhere((c == 2) & (dist_a > 2.6) & (dist_w > 1.6))
rng.shuffle(cand); bushes = []
for r, cc in cand:
    x, z = c2w(r, cc)
    if in_deck(x, z, 3): continue
    if any(np.hypot(x - t[0], z - t[1]) < 2.8 for t in trees): continue
    if any(np.hypot(x - b[0], z - b[1]) < 3.2 for b in bushes): continue
    bushes.append((x, z, float(rng.uniform(0, 6.283)), float(rng.uniform(0.75, 1.25)), int(rng.integers(0, 3))))
    if len(bushes) >= 46: break

json.dump({'tires': [list(map(float, t)) for t in stack], 'kerbs': kerbs, 'bushes': bushes, 'trees': trees, 'deck': deck,
           'bb': [bx0, bx1, bz0, bz1]}, open('/home/claude/kart/layout.json', 'w'))
print('tires', len(tires), 'stack', len(stack), 'kerb runs', len(kerbs), 'kerb len %.0f m' % sum(len(k) * 0.12 for k in kerbs), 'bushes', len(bushes), 'trees', len(trees))
