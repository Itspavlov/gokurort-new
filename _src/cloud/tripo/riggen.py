"""Модель Tripo -> скелет Леры. Выход: hero4.json/.txt/.jpg в формате игры (поза покоя Леры, те же кости и анимации)."""
import numpy as np, json, sys, base64, cv2
sys.path.insert(0, '/home/claude/char'); sys.path.insert(0, '/home/claude/tripo')
from rig import load, qmat, world
from tpose import tpose
from fitmap import fmap
from scipy.spatial import cKDTree
m, P, UV0, J, Wt, N, I0 = load(); B = m['bones']; nb = len(B)
QL, WT_L, lq = tpose(m, P, J, Wt, 0.0)
d = np.load('/home/claude/tripo/dec.npz'); T = d['P'].astype(np.float64); TUV = d['UV']; TI = d['I'].astype(np.int64)
# 1) суставы в Т-позе на фигуре Tripo, смещения костей в осях родителя
JT = np.array([fmap(w[:3, 3]) for w in WT_L])
newp = []
for i, b in enumerate(B):
    if b['parent'] < 0: newp.append(JT[i]); continue
    Rp = WT_L[b['parent']][:3, :3]; newp.append(Rp.T @ (JT[i] - JT[b['parent']]))
m2 = json.loads(json.dumps(m))
for i, b in enumerate(m2['bones']): b['p'] = [float(v) for v in newp[i]]
def worldm(mm, qs):
    out = []
    for i, b in enumerate(mm['bones']):
        L = np.eye(4); L[:3, :3] = qmat(qs[i]); L[:3, 3] = b['p']; out.append(L if b['parent'] < 0 else out[b['parent']] @ L)
    return out
WT = worldm(m2, lq); WR = worldm(m2, [b['q'] for b in m2['bones']])
print('check T joints', np.abs(np.array([w[:3, 3] for w in WT]) - JT).max())
# 2) веса: ближайшие точки подогнанной Леры (её Т-поза через ту же подгонку), сглаживание по сетке
LW = fmap(QL); tree = cKDTree(LW)
dist, idx = tree.query(T, k=6)
wd = 1 / (dist + 1e-4) ** 2; wd /= wd.sum(1, keepdims=True)
Wfull = np.zeros((len(T), nb), np.float32)
for k in range(6):
    np.add.at(Wfull, (np.arange(len(T))[:, None].repeat(4, 1), J[idx[:, k]]), (Wt[idx[:, k]] * wd[:, k:k + 1]).astype(np.float32))
# соседство по позиции (сшиваем UV-швы), сглаживание
key = np.round(T * 1e5).astype(np.int64); _, weld = np.unique(key, axis=0, return_inverse=True); weld = weld.reshape(-1)
nw = weld.max() + 1
Ww = np.zeros((nw, nb), np.float32); np.add.at(Ww, weld, Wfull); cntw = np.bincount(weld, minlength=nw)[:, None]; Ww /= cntw
E2 = np.r_[np.c_[weld[TI[:, 0]], weld[TI[:, 1]]], np.c_[weld[TI[:, 1]], weld[TI[:, 2]]], np.c_[weld[TI[:, 2]], weld[TI[:, 0]]]]
E2 = np.r_[E2, E2[:, ::-1]]
deg = np.bincount(E2[:, 0], minlength=nw)[:, None].astype(np.float32)
for it in range(4):
    S_ = np.zeros_like(Ww); np.add.at(S_, E2[:, 0], Ww[E2[:, 1]]); Ww = 0.5 * Ww + 0.5 * S_ / np.maximum(deg, 1)
Wfull = Ww[weld]
top = np.argsort(-Wfull, 1)[:, :4]; tw = np.take_along_axis(Wfull, top, 1); tw /= tw.sum(1, keepdims=True)
# 3) перевод Т-поза -> поза покоя Леры
M = np.array([WR[i] @ np.linalg.inv(WT[i]) for i in range(nb)])
Th = np.c_[T, np.ones(len(T))]; R = np.zeros((len(T), 3))
for k in range(4): R += tw[:, k:k + 1] * np.einsum('nij,nj->ni', M[top[:, k]], Th)[:, :3]
R[:, 1] -= R[:, 1].min()
# нормали по сшитой сетке
fn = np.cross(R[TI[:, 1]] - R[TI[:, 0]], R[TI[:, 2]] - R[TI[:, 0]]); Nw = np.zeros((nw, 3))
for k in range(3): np.add.at(Nw, weld[TI[:, k]], fn)
Nn = Nw[weld]; Nn /= np.linalg.norm(Nn, axis=1)[:, None] + 1e-12
# 4) экспорт
n = len(R); wq = np.round(tw * 255).astype(np.int32); wq[:, 0] += 255 - wq.sum(1)
parts = [R.astype(np.float32).tobytes(), np.round(np.c_[TUV[:, 0], 1 - TUV[:, 1]].clip(0, 1) * 65535).astype(np.uint16).tobytes(),
         top.astype(np.uint8).tobytes(), wq.clip(0, 255).astype(np.uint8).tobytes(), np.round(Nn * 127).astype(np.int8).tobytes()]
off = {}; buf = b''
for nm, pb in zip(['pos', 'uv', 'jt', 'wt', 'nrm'], parts): off[nm] = len(buf); buf += pb
if len(buf) % 2: buf += b'\0'
off['idx'] = len(buf); buf += TI.astype(np.uint16).tobytes()
meta = {'bones': m2['bones'], 'ibm': [list(np.linalg.inv(WR[i]).T.reshape(-1).astype(float)) for i in range(nb)], 'H': float(R[:, 1].max()), 'fmt': 2, 'off': off, 'n': int(n), 'tris': int(len(TI))}
# мировые кватернионы покоя (wq) для процедурных поз: из WR
from scipy.spatial.transform import Rotation as Rot
for i, b in enumerate(meta['bones']): b['wq'] = [float(v) for v in Rot.from_matrix(WR[i][:3, :3]).as_quat()]
json.dump(meta, open('/home/claude/tripo/hero4.json', 'w'))
open('/home/claude/tripo/hero4.txt', 'w').write(base64.b64encode(buf).decode())
np.save('/home/claude/tripo/rest.npy', R)
print('n', n, 'tris', len(TI), 'H', meta['H'], 'KB', len(buf) * 4 // 3 // 1024)
