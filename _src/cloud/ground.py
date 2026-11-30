"""Новая текстура земли арены 2048x2048: асфальт (накатанная траектория, пыль у кромки), газон (полосы покоса),
разметка из старой текстуры (только краска внутри асфальта), без нарисованных шин и бордюров."""
import numpy as np, json, cv2
from scipy import ndimage as ndi
L = json.load(open('/home/claude/kart/layout.json')); bx0, bx1, bz0, bz1 = L['bb']; deck = L['deck']
c = np.load('/home/claude/kart/mask.npy'); MH, MW = c.shape
N = 2048
xs = bx0 + (np.arange(N) + 0.5) / N * (bx1 - bx0); zs = bz1 - (np.arange(N) + 0.5) / N * (bz1 - bz0)
X, Z = np.meshgrid(xs, zs)
px_m = (bx1 - bx0) / N
def up(a, order=1): return cv2.resize(a.astype(np.float32), (N, N), interpolation=cv2.INTER_LINEAR if order else cv2.INTER_NEAREST)
asf = cv2.GaussianBlur(up(ndi.gaussian_filter((c == 1).astype(np.float32), 2.2)), (0, 0), 2.0)
A = np.clip((asf - 0.5) * 9 + 0.5, 0, 1)                     # асфальт, мягкий край
W = up(ndi.gaussian_filter((c == 0).astype(np.float32), 1.2))   # стены/шины
rng = np.random.default_rng(3)
def noise(scale_m, oct=4, seed=0):
    r = np.random.default_rng(seed); out = np.zeros((N, N), np.float32); amp = 1; tot = 0
    for o in range(oct):
        n = int(max(2, (bx1 - bx0) / scale_m * 2 ** o)); g = r.standard_normal((n, n)).astype(np.float32)
        out += cv2.resize(g, (N, N), interpolation=cv2.INTER_CUBIC) * amp; tot += amp; amp *= 0.5
    return out / tot
dA = ndi.distance_transform_edt(asf > 0.5) * px_m          # до края асфальта (внутри)
# --- газон ---
g_base = np.array([74, 94, 46], np.float32)
mow = np.sign(np.sin((X * 0.98 + Z * 0.2) / 1.6 * np.pi)) * 0.03     # полосы покоса ~1.6 м
mow = cv2.GaussianBlur(mow.astype(np.float32), (0, 0), 1.5)
n1 = noise(9, 4, 1); n2 = noise(2.5, 3, 2)
grass = g_base[None, None] * (1 + mow[..., None] + n1[..., None] * 0.06 + n2[..., None] * 0.05)
dry = np.clip(noise(14, 3, 5) * 1.0 - 0.45, 0, 1)[..., None]
grass = grass * (1 - dry * 0.35) + np.array([128, 122, 66], np.float32) * dry * 0.35
# у шин: протоптано, земля
worn = np.clip(W * 1.4, 0, 1)[..., None] * (0.55 + 0.45 * np.clip(noise(1.2, 2, 7)[..., None] + 0.5, 0, 1))
grass = grass * (1 - worn * 0.6) + np.array([92, 80, 56], np.float32) * worn * 0.6
# --- асфальт ---
na = noise(6, 4, 11); nb = noise(0.8, 2, 12)
asph = np.full((N, N, 3), 64, np.float32) * (1 + na[..., None] * 0.07 + nb[..., None] * 0.03)
rub = np.clip((dA - 1.0) / 1.4, 0, 1) * np.clip(1.3 - np.abs(noise(4, 3, 13)) * 1.8, 0, 1)   # накатанная траектория
asph *= (1 - 0.2 * rub[..., None])
dust = np.clip(1 - dA / 0.6, 0, 1) * 0.12                                        # пыль у кромки
asph = asph * (1 - dust[..., None]) + np.array([120, 112, 92], np.float32) * dust[..., None]
# --- разметка из старой текстуры ---
old = cv2.imread('/home/claude/kart/tex_ground.jpg')[:, :, ::-1]; old = cv2.resize(old, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32)
mx = old.max(2); mn = old.min(2); sat = (mx - mn) / np.maximum(mx, 1)
paint = ((mx > 165) & (sat < 0.25)) | ((sat > 0.45) & (mx > 120))
paint &= (dA > 1.35) & (np.abs(X - (bx0 + bx1) / 2) < (bx1 - bx0) / 2 - 1.8) & (np.abs(Z - (bz0 + bz1) / 2) < (bz1 - bz0) / 2 - 1.8)
paint = cv2.GaussianBlur(paint.astype(np.float32), (0, 0), 0.7)
wear = np.clip(0.75 + noise(0.6, 2, 21) * 0.35, 0.35, 1)[..., None]
col = asph * (1 - paint[..., None] * wear) + old * 0.92 * paint[..., None] * wear
# --- сборка ---
img = grass * (1 - A[..., None]) + col * A[..., None]
dk = ((X > deck[0] - 0.3) & (X < deck[1] + 0.3) & (Z > deck[2] - 0.3) & (Z < deck[3] + 0.3)).astype(np.float32)
dk = cv2.GaussianBlur(dk, (0, 0), 2)[..., None]
img = img * (1 - dk) + np.array([138, 136, 130], np.float32) * (1 + n2[..., None] * 0.04) * dk
img = np.clip(img, 0, 255).astype(np.uint8)
cv2.imwrite('/home/claude/kart/ground_albedo.png', img[:, :, ::-1])
cv2.imwrite('/home/claude/kart/ground_albedo_prev.jpg', cv2.resize(img[:, :, ::-1], (1024, 1024)), [cv2.IMWRITE_JPEG_QUALITY, 85])
print('ok', img.shape)
