"""Готовит графические ассеты для online.html из файлов Poly Haven (CC0).
Выход: _src/game/gfx_assets.json — небо (JPEG), окружение (RGBE), детали земли (JPEG, упакованы по каналам)."""
import cv2, numpy as np, base64, json, sys
PH = '/home/claude/ph/'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/src/game/gfx_assets.json'

def rd_hdr(p): return cv2.imread(p, cv2.IMREAD_UNCHANGED)[:, :, ::-1].astype(np.float32)
def b64jpg(rgb8, q):
    ok, b = cv2.imencode('.jpg', np.ascontiguousarray(rgb8[:, :, ::-1]), [cv2.IMWRITE_JPEG_QUALITY, q, cv2.IMWRITE_JPEG_OPTIMIZE, 1])
    return 'data:image/jpeg;base64,' + base64.b64encode(b.tobytes()).decode()
def lin2srgb(x): x = np.clip(x, 0, 1); return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)

# ---------- поворот панорамы: солнце HDRI -> направление солнца игры ----------
# three.js SphereGeometry: x = -cos(2πu)·sinθ, z = sin(2πu)·sinθ ; купол смотрим изнутри, развёртку зеркалим по u (см. ниже)
SUN = np.array([-8, 14, 10.]); SUN /= np.linalg.norm(SUN)
u_game = (np.arctan2(SUN[2], -SUN[0]) / (2 * np.pi)) % 1.0

def prep(h):
    W = h.shape[1]
    lum = h @ [0.2126, 0.7152, 0.0722]
    y, x = np.unravel_index(lum.argmax(), lum.shape)
    h = h[:, ::-1]                       # зеркалим: изнутри сферы картинка не перевёрнута
    u_sun = 1 - (x + 0.5) / W
    sh = int(round((u_game - u_sun) * W)) % W
    return np.roll(h, sh, axis=1)

H2 = prep(rd_hdr(PH + 'sky2k.hdr'))
Hh, Ww = H2.shape[:2]
up = H2[: Hh // 2]
hor = H2[Hh // 2 - Hh // 64: Hh // 2].mean((0, 1))           # цвет у горизонта (линейный)
K = 1.0 / np.percentile(up[: Hh // 2 - 8] @ [0.2126, 0.7152, 0.0722], 99.0)
# видимое небо: верхняя полусфера как есть, ниже горизонта — плавно в цвет горизонта
sky = np.empty_like(H2)
sky[: Hh // 2] = up
fade = np.linspace(0, 1, Hh // 2)[:, None, None]
sky[Hh // 2:] = H2[Hh // 2: Hh // 2 + 1] * (1 - np.clip(fade * 12, 0, 1)) + hor * np.clip(fade * 12, 0, 1)
sky_l = lin2srgb(sky * K)
SKY_W = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
sky8 = cv2.resize((sky_l * 255 + 0.5).astype(np.uint8), (SKY_W, SKY_W // 2), interpolation=cv2.INTER_AREA)

# ---------- окружение для отражений и рассеянного света: 256x128 RGBE, солнце приглушено, низ — песок ----------
E = cv2.resize(H2, (256, 128), interpolation=cv2.INTER_AREA)
lumE = E @ [0.2126, 0.7152, 0.0722]
cap = np.percentile(lumE[:64], 99.5) * 3        # солнце светит направленным светом — в окружении его не дублируем
E = E * np.minimum(1, cap / np.maximum(lumE, 1e-6))[:, :, None]
ground = np.array([0.62, 0.52, 0.36]) * hor.mean() * 0.9   # песок/трава отражают небо
gy = np.arange(128)[:, None, None]
gw = np.clip((gy - 63.5) / 6, 0, 1)
E = E * (1 - gw) + ground * gw
def rgbe(img):
    m = img.max(2); e = np.ceil(np.log2(np.maximum(m, 1e-32))); sc = np.where(m > 1e-32, 256.0 / np.power(2.0, e), 0)
    out = np.zeros(img.shape[:2] + (4,), np.uint8)
    out[:, :, :3] = np.clip(img * sc[:, :, None], 0, 255).astype(np.uint8); out[:, :, 3] = np.where(m > 1e-32, e + 128, 0)
    return out
env = rgbe(E)[::-1]          # DataTexture: первая строка — низ (flipY не работает для данных)

# ---------- детали земли: яркость (отношение к среднему) и нормали, всё 512x512 ----------
DS = 512
def det(name, boost=1.0):
    a = cv2.imread(PH + f't/{name}_diff_1k.jpg')[:, :, ::-1].astype(np.float32) / 255
    a = np.power(a, 2.2) @ [0.2126, 0.7152, 0.0722]
    a = cv2.resize(a, (DS, DS), interpolation=cv2.INTER_AREA)
    r = a / a.mean(); r = 1 + (r - 1) * boost
    n = cv2.imread(PH + f't/{name}_nor_gl_1k.jpg')[:, :, ::-1]
    n = cv2.resize(n, (DS, DS), interpolation=cv2.INTER_AREA)
    return np.clip(r * 0.5, 0, 1), n[:, :, 0], n[:, :, 1]
sd, sx, sy = det('sand_01'); gd, gx, gy2 = det('leafy_grass', 1.5); ad, ax, ay = det('asphalt_track', 2.2)
def pair(d0, x0, y0, d1, x1, y1):   # 2 текстуры: (деталь A, деталь B, нормаль A.x) и (нормаль A.y, нормаль B.x, нормаль B.y)
    t1 = np.stack([(d0 * 255 + 0.5).astype(np.uint8), (d1 * 255 + 0.5).astype(np.uint8), x0], 2)
    t2 = np.stack([y0, x1, y1], 2); return b64jpg(t1, 88), b64jpg(t2, 88)
T1, T2 = pair(sd, sx, sy, gd, gx, gy2); A1, A2 = pair(ad, ax, ay, gd, gx, gy2)
A = {
    'sky': b64jpg(sky8, 84), 'skyK': float(K), 'hor': [float(v) for v in hor],
    'env': base64.b64encode(env.tobytes()).decode(), 'envW': 256, 'envH': 128,
    't1': T1, 't2': T2, 'a1': A1, 'a2': A2,
}
json.dump(A, open(OUT, 'w'), separators=(',', ':'))
print('skyK %.3f hor %s u_game %.3f' % (K, np.round(hor, 3), u_game), {k: len(v) for k, v in A.items() if isinstance(v, str)})
