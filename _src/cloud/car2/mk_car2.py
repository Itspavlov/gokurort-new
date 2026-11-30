"""car2_raw.npz -> _src/game/car2data.json: части (группа, материал), позиции int16 (q=10000) от шарнира, нормали int8, индексы."""
import numpy as np, json, base64
m = json.load(open('/home/claude/car2/car2_meta.json')); a = np.load('/home/claude/car2/car2_raw.npz')
b64 = lambda x: base64.b64encode(np.ascontiguousarray(x).tobytes()).decode()
parts = []
for i, p in enumerate(m['parts']):
    P = a[f'p{i}']; N = a[f'n{i}']
    key = np.c_[np.round(P * 4000), np.round(N * 60)].astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    if len(first) > 65000: raise SystemExit('too many verts ' + p['mat'])
    parts.append({'g': p['g'], 'm': p['mat'], 'p': b64(np.round(P[first] * 10000).astype(np.int16)), 'n': b64(np.round(np.clip(N[first], -1, 1) * 127).astype(np.int8)), 'i': b64(inv.astype(np.uint16))})
out = {'q': 10000, 'parts': parts, 'pv': m['pivots']}
s = json.dumps(out, separators=(',', ':')); open('/home/claude/src/game/car2data.json', 'w').write(s)
print('parts', len(parts), 'KB', len(s) // 1024)
