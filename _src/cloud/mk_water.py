"""Бесшовная карта нормалей мелкой ряби (сумма волн по спектру), 512x512 -> gfx_assets.json['wn']."""
import numpy as np, cv2, base64, json
N = 512; rng = np.random.default_rng(5)
y, x = np.mgrid[0:N, 0:N] / N
h = np.zeros((N, N))
for k in range(90):
    # целые частоты -> бесшовно; длины волн 1/4..1/40 тайла, направления вокруг ветра
    f = rng.uniform(4, 40); ang = rng.normal(0.4, 0.8)
    kx, ky = np.round(np.cos(ang) * f), np.round(np.sin(ang) * f)
    if kx == 0 and ky == 0: continue
    amp = 1.0 / (np.hypot(kx, ky) ** 1.6)
    h += amp * np.sin(2 * np.pi * (kx * x + ky * y) + rng.uniform(0, 6.283))
h = (h - h.mean()) / h.std()
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5
s = 2.2; n = np.dstack([-gx * s, gy * s, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
img = ((n * 0.5 + 0.5) * 255 + 0.5).astype(np.uint8)
ok, b = cv2.imencode('.jpg', img[:, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90])
A = json.load(open('/home/claude/src/game/gfx_assets.json')); A['wn'] = 'data:image/jpeg;base64,' + base64.b64encode(b.tobytes()).decode()
json.dump(A, open('/home/claude/src/game/gfx_assets.json', 'w'), separators=(',', ':'))
cv2.imwrite('/home/claude/shots/wn.png', img[:, :, ::-1]); print('wn KB', len(b) // 1024)
