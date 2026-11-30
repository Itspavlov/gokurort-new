import json, base64, numpy as np
d = json.load(open('/home/claude/src/game/cardata2.json')); q = d['q']; S = np.load('/home/claude/car/door_inner.npz')
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
for k, nk in (('DL', 'NL'), ('DR', 'NR')):
    m = d['parts'][k]
    P = np.frombuffer(base64.b64decode(m['p']), np.int16).reshape(-1, 3); N = np.frombuffer(base64.b64decode(m['n']), np.int8).reshape(-1, 3)
    U = np.frombuffer(base64.b64decode(m['uv']), np.uint16).reshape(-1, 2); I = np.frombuffer(base64.b64decode(m['i']), np.uint16).reshape(-1, 3).astype(int)
    inn = np.zeros(len(I), bool); inn[S[k]] = True
    for key, sel in ((k, ~inn), (nk, inn)):
        u, inv = np.unique(I[sel].ravel(), return_inverse=True)
        d['parts'][key] = {'p': b64(P[u]), 'n': b64(N[u]), 'uv': b64(U[u]), 'i': b64(inv.astype(np.uint16)), 'nv': int(len(u)), 'nt': int(sel.sum()), 'pv': m['pv']}
json.dump(d, open('/home/claude/src/game/cardata2.json', 'w'), separators=(',', ':'))
print({k: d['parts'][k]['nt'] for k in ('DL', 'NL', 'DR', 'NR')})
