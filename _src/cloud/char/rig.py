import json, base64, numpy as np
def qmat(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def load(base='/home/claude/site/game/hero2'):
    m = json.load(open(base + '.json')); buf = base64.b64decode(open(base + '.txt').read().strip()); o = m['off']; n = m['n']
    P = np.frombuffer(buf, np.float32, n * 3, o['pos']).reshape(-1, 3).astype(np.float64)
    UV = np.frombuffer(buf, np.uint16, n * 2, o['uv']).reshape(-1, 2) / 65535
    J = np.frombuffer(buf, np.uint8, n * 4, o['jt']).reshape(-1, 4); Wt = np.frombuffer(buf, np.uint8, n * 4, o['wt']).reshape(-1, 4) / 255
    N = np.frombuffer(buf, np.int8, n * 3, o['nrm']).reshape(-1, 3) / 127
    I = np.frombuffer(buf, np.uint16, m['tris'] * 3, o['idx']).reshape(-1, 3).astype(np.int64)
    return m, P, UV, J, Wt, N, I
def world(m, local_q=None):
    B = m['bones']; W = []
    for i, b in enumerate(B):
        L = np.eye(4); L[:3, :3] = qmat(local_q[i] if local_q is not None else b['q']); L[:3, 3] = b['p']
        W.append(L if b['parent'] < 0 else W[b['parent']] @ L)
    return W
def skin(m, P, J, Wt, Wn):
    ibm = [np.array(a).reshape(4, 4).T for a in m['ibm']]   # three.js fromArray: column-major
    S = np.array([Wn[i] @ ibm[i] for i in range(len(Wn))])
    Ph = np.c_[P, np.ones(len(P))]; out = np.zeros((len(P), 3))
    for k in range(4): out += Wt[:, k:k + 1] * np.einsum('nij,nj->ni', S[J[:, k]], Ph)[:, :3]
    return out
