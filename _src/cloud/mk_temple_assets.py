"""Ассеты храма на горе -> _src/game/temple_assets.json.
Фото-текстуры Poly Haven (CC0) + процедурная резьба (лотосы, решётки, мандала), коврик, ОМ, статуя (рельефный меш по картинке)."""
import numpy as np, cv2, json, base64, io, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as ndi
PH = '/home/claude/ph/t2/'; OUT = {}
rng = np.random.default_rng(7)
def b64img(a, fmt='jpg', q=85):
    a = np.ascontiguousarray(a)
    if fmt == 'jpg':
        ok, b = cv2.imencode('.jpg', a[:, :, ::-1] if a.ndim == 3 else a, [cv2.IMWRITE_JPEG_QUALITY, q]); return 'data:image/jpeg;base64,' + base64.b64encode(b.tobytes()).decode()
    bio = io.BytesIO(); Image.fromarray(a).save(bio, 'WEBP', quality=q, method=6); return 'data:image/webp;base64,' + base64.b64encode(bio.getvalue()).decode()
def rd(name, s=512):
    a = cv2.imread(PH + name)[:, :, ::-1]; return cv2.resize(a, (s, s), interpolation=cv2.INTER_AREA)
def normal_from_h(h, k):
    h = h.astype(np.float32)
    gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3)
    n = np.dstack([-gx * k, gy * k, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return ((n * 0.5 + 0.5) * 255 + 0.5).astype(np.uint8)
def recolor(a, target, keep=0.55):   # к среднему цвету target, сохраняя контраст
    f = a.astype(np.float32) / 255; m = f.reshape(-1, 3).mean(0); t = np.array(target, np.float32) / 255
    out = (f - m) * keep + t; return np.clip(out * 255, 0, 255).astype(np.uint8)

# ---------- фото-материалы ----------
OUT['wallD'] = b64img(recolor(rd('sandstone_blocks_08_diff_1k.jpg'), (232, 218, 192), 0.8), q=84); OUT['wallN'] = b64img(rd('sandstone_blocks_08_nor_gl_1k.jpg'), q=86)
OUT['marbD'] = b64img(recolor(rd('marble_01_diff_1k.jpg'), (226, 205, 172), 0.9), q=84); OUT['marbN'] = b64img(rd('marble_01_nor_gl_1k.jpg', 256), q=86)
OUT['roofD'] = b64img(recolor(rd('clay_roof_tiles_02_diff_1k.jpg'), (104, 70, 72), 0.7), q=84); OUT['roofN'] = b64img(rd('clay_roof_tiles_02_nor_gl_1k.jpg'), q=86)
OUT['woodD'] = b64img(recolor(rd('lacquered_cherry_wood_diff_1k.jpg', 256), (118, 66, 36), 1.6), q=86)
OUT['rockD'] = b64img(rd('rock_face_03_diff_1k.jpg'), q=82); OUT['rockN'] = b64img(rd('rock_face_03_nor_gl_1k.jpg'), q=84)
OUT['grassD'] = b64img(rd('rocky_terrain_02_diff_1k.jpg'), q=82)
OUT['pathD'] = b64img(recolor(rd('stone_tiles_02_diff_1k.jpg'), (196, 186, 170), 0.8), q=82)

# ---------- резьба: лотос анфас (барельеф фасада) ----------
def petal(H, cx, cy, ang, L, W, h, sharp=0.9):
    S = H.shape[0]; y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    dx, dy = x - cx, y - cy; c, s = math.cos(ang), math.sin(ang)
    u = (dx * c + dy * s) / L; v = (-dx * s + dy * c) / W
    w = np.where((u > 0) & (u < 1), np.power(np.clip(np.sin(np.pi * np.clip(u, 0, 1) ** 0.8), 0, 1), sharp), 0)
    inside = np.abs(v) < w
    prof = np.sqrt(np.clip(1 - (v / np.maximum(w, 1e-3)) ** 2, 0, 1)) * (0.55 + 0.45 * np.sin(np.pi * np.clip(u, 0, 1)))
    rim = np.clip(1 - np.abs(np.abs(v) - w * 0.88) / (w * 0.08 + 1e-3), 0, 1) * inside * 0.25   # кант по краю лепестка
    hv = np.where(inside, h * (prof + rim), 0); np.maximum(H, hv, out=H)
def lotus_front(S=512):
    H = np.zeros((S, S), np.float32); cx, cy = S / 2, S * 0.78
    for k, (n, L, W, h, a0) in enumerate([(9, 0.42, 0.075, 0.55, 1.35), (7, 0.36, 0.07, 0.75, 1.15), (5, 0.30, 0.065, 0.95, 0.85), (1, 0.30, 0.07, 1.0, 0)]):
        for i in range(n):
            a = -math.pi / 2 + (np.linspace(-a0, a0, n)[i] if n > 1 else 0)
            petal(H, cx, cy, a, L * S, W * S, h)
    for sd in (-1, 1):   # боковые листья, стелются в стороны
        petal(H, cx, cy + S * 0.01, math.pi / 2 - math.pi / 2 - (0 if sd > 0 else math.pi) - sd * 0.12, S * 0.36, S * 0.05, 0.4)
        petal(H, cx, cy + S * 0.04, - (0 if sd > 0 else math.pi) + sd * 0.1, S * 0.3, S * 0.04, 0.3)
    yy, xx = np.mgrid[0:S, 0:S]; ring = np.abs(np.hypot(xx - S / 2, yy - S / 2) - S * 0.47) < S * 0.012
    H = np.maximum(H, ring * 0.3); H = cv2.GaussianBlur(H, (0, 0), 1.2)
    return H
def relief_maps(H, base=(236, 222, 198), k=6.0, ao=0.55):
    H = H.astype(np.float32)
    N = normal_from_h(H, k)
    cav = np.clip((cv2.GaussianBlur(H, (0, 0), 6) - H) * 3, 0, 1)
    shade = 1 - ao * cav - 0.18 * (H < 0.02)
    D = np.clip(np.array(base, np.float32)[None, None] * shade[..., None] * (1 + rng.normal(0, 0.015, H.shape)[..., None]), 0, 255).astype(np.uint8)
    return D, N
H = lotus_front(); D, N = relief_maps(H); OUT['lotusD'] = b64img(D, q=86); OUT['lotusN'] = b64img(N, q=88)

# ---------- орнамент панелей (бесшовный): розетки и лозы ----------
S = 256; y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S
Hp = np.zeros((S, S), np.float32)
for cx, cy in [(0.25, 0.25), (0.75, 0.75), (0.75, 0.25), (0.25, 0.75)]:
    for ox in (-1, 0, 1):
        for oy in (-1, 0, 1):
            dx, dy = x - cx - ox, y - cy - oy; r = np.hypot(dx, dy); th = np.arctan2(dy, dx)
            pet = np.clip(1 - r / (0.16 * (0.65 + 0.35 * np.abs(np.cos(th * 4)))), 0, 1)
            Hp = np.maximum(Hp, np.sqrt(pet) * 0.8)
vine = np.clip(1 - np.abs(np.sin((x + y) * np.pi * 2) * 0.5 + np.sin((x - y) * np.pi * 2) * 0.5) / 0.08, 0, 1) * 0.35
Hp = cv2.GaussianBlur(np.maximum(Hp, vine), (0, 0), 1.0)
D, N = relief_maps(Hp, k=4.0); OUT['panelD'] = b64img(D, q=84); OUT['panelN'] = b64img(N, q=86)

# ---------- решётка-джали (альфа) ----------
S = 256; im = Image.new('L', (S, S), 0); d = ImageDraw.Draw(im)
for i in range(-1, 3):
    for j in range(-1, 3):
        cx, cy = i * S / 2 + S / 4, j * S / 2 + S / 4
        for k in range(8):
            a = k * math.pi / 4; d.line([(cx, cy), (cx + math.cos(a) * S * 0.36, cy + math.sin(a) * S * 0.36)], fill=255, width=7)
        d.ellipse([cx - S * .13, cy - S * .13, cx + S * .13, cy + S * .13], outline=255, width=7)
        d.ellipse([cx - S * .05, cy - S * .05, cx + S * .05, cy + S * .05], fill=255)
d.rectangle([0, 0, S - 1, S - 1], outline=255, width=6)
A = np.array(im); rgb = np.zeros((S, S, 3), np.uint8); rgb[:] = (96, 56, 30)
hh = cv2.GaussianBlur(A.astype(np.float32) / 255, (0, 0), 2); rgb = np.clip(rgb * (0.7 + 0.5 * hh[..., None]), 0, 255).astype(np.uint8)
OUT['jali'] = b64img(np.dstack([rgb, A]), 'webp', 88)

# ---------- резные двери ----------
W, Hh = 256, 512; Hd = np.zeros((Hh, W), np.float32)
Hd[:, :] = 0.0; Hd[10:-10, 10:-10] = 0.25; Hd[22:-22, 22:-22] = 0.0
for cy in (130, 300, 440):
    sub = np.zeros((W, W), np.float32)
    for k in range(12): petal(sub, W / 2, W / 2, k * math.pi / 6, W * 0.38, W * 0.07, 0.8)
    for k in range(8): petal(sub, W / 2, W / 2, k * math.pi / 4 + 0.39, W * 0.22, W * 0.06, 1.0)
    ys = max(0, cy - W // 2); Hd[ys:ys + W, :] = np.maximum(Hd[ys:ys + W, :], sub[:min(W, Hh - ys)])
Hd = cv2.GaussianBlur(Hd, (0, 0), 1.0)
wood = cv2.resize(cv2.imread(PH + 'lacquered_cherry_wood_diff_1k.jpg')[:, :, ::-1], (W, Hh))
wood = recolor(wood, (120, 66, 34), 1.6).astype(np.float32)
cav = np.clip((cv2.GaussianBlur(Hd, (0, 0), 5) - Hd) * 3, 0, 1)
D = np.clip(wood * (1 - 0.6 * cav[..., None]) * (0.85 + 0.35 * Hd[..., None]), 0, 255).astype(np.uint8)
OUT['doorD'] = b64img(D, q=86); OUT['doorN'] = b64img(normal_from_h(Hd, 5), q=86)

# ---------- мандала потолка (резное дерево) и лотос в полу (инкрустация) ----------
def mandala(S):
    H = np.zeros((S, S), np.float32)
    for n, L, Wd, h, off in [(24, 0.47, 0.035, 0.45, 0), (16, 0.38, 0.05, 0.65, 0.1), (12, 0.28, 0.06, 0.85, 0), (8, 0.18, 0.06, 1.0, 0.39)]:
        for k in range(n): petal(H, S / 2, S / 2, k * 2 * math.pi / n + off, L * S, Wd * S, h)
    yy, xx = np.mgrid[0:S, 0:S]; r = np.hypot(xx - S / 2, yy - S / 2) / S
    for rr in (0.485, 0.39, 0.06): H = np.maximum(H, (np.abs(r - rr) < 0.008) * 0.5)
    return cv2.GaussianBlur(H, (0, 0), 1.0)
Hm = mandala(512).astype(np.float32)
wood512 = recolor(cv2.resize(cv2.imread(PH + 'lacquered_cherry_wood_diff_1k.jpg')[:, :, ::-1], (512, 512)), (150, 92, 48), 1.4).astype(np.float32)
cav = np.clip((cv2.GaussianBlur(Hm, (0, 0), 6) - Hm) * 3, 0, 1)
OUT['mandD'] = b64img(np.clip(wood512 * (1 - 0.55 * cav[..., None]) * (0.8 + 0.45 * Hm[..., None]) + np.array([30, 20, 6]) * Hm[..., None], 0, 255).astype(np.uint8), q=86)
OUT['mandN'] = b64img(normal_from_h(Hm, 5), q=86)
lap = np.abs(cv2.Laplacian(cv2.GaussianBlur(Hm, (0, 0), 1.2), cv2.CV_32F)); inl = np.clip(lap * 14, 0, 1)
inl = np.maximum(inl, np.clip((Hm - 0.95) * 10, 0, 1))
col = np.zeros((512, 512, 3), np.uint8); col[:] = (238, 222, 190)
OUT['inlay'] = b64img(np.dstack([col, (inl * 230).astype(np.uint8)]), 'webp', 86)

# ---------- коврик для йоги (фиолетовый, лотос + ОМ + мандалы по углам) ----------
Wm, Hm2 = 256, 768
base = np.zeros((Hm2, Wm, 3), np.float32); base[:] = (104, 44, 132)
weave = (np.sin(np.arange(Wm)[None, :] * 1.9) * np.sin(np.arange(Hm2)[:, None] * 1.9)) * 6 + rng.normal(0, 4, (Hm2, Wm))
base += weave[..., None]
lay = Image.new('L', (Wm, Hm2), 0); d = ImageDraw.Draw(lay)
cx, cy = Wm / 2, Hm2 * 0.5
def petal_poly(cx, cy, ang, L, Wd, n=24):
    pts = []
    for t in list(np.linspace(0, 1, n)) + list(np.linspace(1, 0, n)):
        side = 1 if len(pts) < n else -1
        w = Wd * math.sin(math.pi * t) ** 0.8 * side; u = L * t
        pts.append((cx + u * math.cos(ang) - w * math.sin(ang), cy + u * math.sin(ang) + w * math.cos(ang)))
    return pts
for a, L, Wd in [(0, 95, 22), (-0.45, 88, 20), (0.45, 88, 20), (-0.9, 76, 18), (0.9, 76, 18), (-1.3, 62, 14), (1.3, 62, 14)]:
    d.polygon(petal_poly(cx, cy + 30, -math.pi / 2 + a, L, Wd), outline=255, width=3)
d.line([(cx - 110, cy + 34), (cx - 60, cy + 30)], fill=255, width=3); d.line([(cx + 60, cy + 30), (cx + 110, cy + 34)], fill=255, width=3)
for k in range(4): d.ellipse([cx - 4, cy + 60 + k * 18, cx + 4, cy + 68 + k * 18], fill=255)
d.line([(cx, cy + 140), (cx, cy + 300)], fill=255, width=2); d.line([(cx, cy - 170), (cx, cy - 300)], fill=255, width=2)
f = ImageFont.truetype('/home/claude/temple/fonts/deva.ttf', 74); d.text((cx - 38, cy - 205), 'ॐ', font=f, fill=255)
for (ccx, ccy) in [(0, 0), (Wm, 0), (0, Hm2), (Wm, Hm2)]:
    for r in (34, 52, 70):
        for k in range(14):
            a = k * math.pi / 7; d.polygon(petal_poly(ccx, ccy, a, r, 8 + r * 0.08, 10), outline=255, width=2)
A = np.array(lay).astype(np.float32) / 255
mat = base * (1 - A[..., None] * 0.85) + np.array([232, 214, 190]) * A[..., None] * 0.85
OUT['matD'] = b64img(np.clip(mat, 0, 255).astype(np.uint8), q=86)

# ---------- ОМ (светящийся) ----------
om = Image.new('L', (256, 256), 0); d = ImageDraw.Draw(om); f = ImageFont.truetype('/home/claude/temple/fonts/deva.ttf', 220)
bb = d.textbbox((0, 0), 'ॐ', font=f); d.text(((256 - (bb[2] - bb[0])) / 2 - bb[0], (256 - (bb[3] - bb[1])) / 2 - bb[1]), 'ॐ', font=f, fill=255)
OUT['om'] = b64img(np.dstack([np.full((256, 256, 3), 255, np.uint8), np.array(om)]), 'webp', 90)

# ---------- фонарь (ажурный металл) ----------
S = 128; im = Image.new('L', (S, S), 255); d = ImageDraw.Draw(im)
for i in range(4):
    for j in range(4):
        cx, cy = i * 32 + 16, j * 32 + 16
        d.ellipse([cx - 11, cy - 11, cx + 11, cy + 11], fill=0); d.polygon([(cx, cy - 15), (cx + 6, cy), (cx, cy + 15), (cx - 6, cy)], fill=0)
A = 255 - np.array(im)   # дырочки светятся
OUT['lantern'] = b64img(np.dstack([np.full((S, S, 3), 255, np.uint8), A]), 'webp', 88)

# ---------- статуя: рельефный меш по картинке ----------
src = cv2.imread('/mnt/user-data/uploads/169a8f9e-image.png', cv2.IMREAD_COLOR)[:, :, ::-1]
diff = np.abs(src.astype(np.int16) - 255).sum(2)
bg = diff < 40; lab, n = ndi.label(bg); edge_l = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
mask = ~np.isin(lab, list(edge_l)); mask = ndi.binary_opening(mask, iterations=2); mask = ndi.binary_fill_holes(mask)
ys, xs = np.where(mask); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
crop = src[y0:y1, x0:x1]; m = mask[y0:y1, x0:x1].astype(np.uint8) * 255
TH = 512; TW = int(round(crop.shape[1] * TH / crop.shape[0])); TW += TW % 2
crop = cv2.resize(crop, (TW, TH), interpolation=cv2.INTER_AREA); m = cv2.resize(m, (TW, TH), interpolation=cv2.INTER_AREA)
m = cv2.GaussianBlur(m, (0, 0), 0.7)
OUT['buddha'] = b64img(np.dstack([crop, m]), 'webp', 90)
mb = m > 127; dist = ndi.distance_transform_edt(mb).astype(np.float32)
R = TW * 0.16; z = R * np.sqrt(np.clip(1 - (1 - np.clip(dist / R, 0, 1)) ** 2, 0, 1))
lum = cv2.GaussianBlur(cv2.cvtColor(crop, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255, (0, 0), 3)
z = z + (lum - lum[mb].mean()) * R * 0.25 * np.clip(dist / 6, 0, 1)
z = cv2.GaussianBlur(z, (0, 0), 1.5) * mb
step = 4; gy_, gx_ = np.mgrid[0:TH + 1:step, 0:TW + 1:step]; gy_ = np.clip(gy_, 0, TH - 1); gx_ = np.clip(gx_, 0, TW - 1)
mbd = ndi.binary_dilation(mb, iterations=step + 1)
inside = mbd[gy_, gx_]; Hn, Wn = inside.shape
P, UVs, I = [], [], []
idx = -np.ones((2, Hn, Wn), np.int64)
sc = 1.0 / TH   # высота статуи = 1 (масштаб в игре)
for side, sg in ((0, 1), (1, -1)):
    for j in range(Hn):
        for i in range(Wn):
            if not inside[j, i]: continue
            yy, xx = gy_[j, i], gx_[j, i]
            zz = z[yy, xx] * (1.0 if sg > 0 else 0.55) * sg
            idx[side, j, i] = len(P); P.append(((xx - TW / 2) * sc, (TH - yy) * sc, zz * sc)); UVs.append((xx / TW, 1 - yy / TH))
    for j in range(Hn - 1):
        for i in range(Wn - 1):
            a, b, c, e = idx[side, j, i], idx[side, j, i + 1], idx[side, j + 1, i], idx[side, j + 1, i + 1]
            if min(a, b, c, e) < 0: continue
            if sg > 0: I += [(a, c, b), (b, c, e)]
            else: I += [(a, b, c), (b, e, c)]
P = np.array(P, np.float32); UVs = np.array(UVs, np.float32); I = np.array(I, np.int64)
OUT['bud'] = {'p': base64.b64encode(np.round(P * 10000).astype(np.int16).tobytes()).decode(), 'uv': base64.b64encode(np.round(UVs * 65535).astype(np.uint16).tobytes()).decode(),
              'i': base64.b64encode(I.astype(np.uint16 if len(P) < 65536 else np.uint32).tobytes()).decode(), 'n': int(len(P)), 'w': TW / TH, 'big': bool(len(P) >= 65536)}
print('statue verts', len(P), 'tris', len(I))
s = json.dumps(OUT, separators=(',', ':')); open('/home/claude/src/game/temple_assets.json', 'w').write(s)
print({k: len(v) // 1024 for k, v in OUT.items() if isinstance(v, str)}, 'TOTAL KB', len(s) // 1024)
# превью
prev = [('lotusD', 'jpg'), ('panelD', 'jpg'), ('jali', 'webp'), ('doorD', 'jpg'), ('mandD', 'jpg'), ('matD', 'jpg'), ('inlay', 'webp')]
ims = []
for k, _ in prev:
    b = base64.b64decode(OUT[k].split(',')[1]); im = Image.open(io.BytesIO(b)).convert('RGBA'); bgc = Image.new('RGBA', im.size, (60, 90, 60, 255)); bgc.alpha_composite(im); ims.append(bgc.convert('RGB').resize((200, int(200 * im.size[1] / im.size[0]))))
Wt = sum(i.size[0] for i in ims); Ht = max(i.size[1] for i in ims); o = Image.new('RGB', (Wt, Ht), 'white'); x = 0
for i in ims: o.paste(i, (x, 0)); x += i.size[0]
o.save('/home/claude/temple/assets_prev.png')

# ================= предметы медитации: чашка, чайник, подсвечник, доска с гвоздями =================
def speckle(h, w, base, k=18, dots=0.004, dotc=(120, 70, 35)):
    a = np.zeros((h, w, 3), np.float32); a[:] = base; a += rng.normal(0, k * 0.25, (h, w, 1))
    m = rng.random((h, w)) < dots; a[m] = a[m] * 0.4 + np.array(dotc) * 0.6
    return a
def sakura(d, x0, y0, s, flower=(232, 96, 90), petals=5, bud=(214, 70, 80), br=(70, 45, 30), seed=0):
    r = np.random.default_rng(seed); pts = [(x0, y0)]
    for i in range(7): pts.append((pts[-1][0] + s * (0.11 + r.random() * 0.06), pts[-1][1] - s * (0.03 + r.random() * 0.05)))
    d.line(pts, fill=br, width=max(2, int(s * 0.025)))
    for i in range(1, len(pts)):
        if i % 2 == 0:
            bx, by = pts[i]; ex, ey = bx + s * 0.08, by - s * 0.14; d.line([(bx, by), (ex, ey)], fill=br, width=max(1, int(s * 0.012)))
            d.ellipse([ex - s * .015, ey - s * .015, ex + s * .015, ey + s * .015], fill=bud)
        if i in (2, 4, 6):
            cx, cy = pts[i][0] + s * 0.02, pts[i][1] + s * 0.04; rr = s * 0.045
            for k in range(petals):
                a = k * 2 * math.pi / petals; px, py = cx + math.cos(a) * rr, cy + math.sin(a) * rr
                d.ellipse([px - rr * 0.75, py - rr * 0.75, px + rr * 0.75, py + rr * 0.75], fill=flower)
            d.ellipse([cx - rr * .3, cy - rr * .3, cx + rr * .3, cy + rr * .3], fill=(120, 40, 30))
# чашка: развёртка 512x256 (u по окружности, v снизу вверх)
W, Hc = 512, 256
cup = speckle(Hc, W, (226, 210, 184))
yy = np.arange(Hc)[:, None]
bottom = np.clip((yy - Hc * 0.68) / (Hc * 0.12), 0, 1)[..., None]
cup = cup * (1 - bottom) + speckle(Hc, W, (112, 64, 34), 22, 0.02, (60, 30, 15)) * bottom
rim = np.clip(1 - yy / (Hc * 0.06), 0, 1)[..., None]; cup = cup * (1 - rim * 0.6) + np.array([150, 90, 45]) * rim * 0.6
im = Image.fromarray(np.clip(cup, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
d.ellipse([300, 70, 360, 130], fill=(205, 52, 40))
d.polygon([(230, 170), (330, 104), (345, 108), (440, 170)], fill=(88, 88, 92)); d.polygon([(318, 112), (330, 104), (345, 108), (356, 118), (340, 122), (330, 116)], fill=(240, 240, 240))
sakura(d, 20, 150, 300, seed=1)
OUT['cupD'] = b64img(np.array(im.filter(ImageFilter.GaussianBlur(0.6))), q=86)
# чайник: развёртка 512x256
tp = speckle(Hc, W, (168, 156, 136), 20, 0.01, (110, 75, 45))
grad = np.clip((yy - Hc * 0.55) / (Hc * 0.4), 0, 1)[..., None]; tp = tp * (1 - grad * 0.55) + np.array([70, 55, 40]) * grad * 0.55
im = Image.fromarray(np.clip(tp, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
sakura(d, 120, 170, 330, flower=(246, 232, 222), bud=(200, 110, 110), seed=3)
OUT['potD'] = b64img(np.array(im.filter(ImageFilter.GaussianBlur(0.5))), q=86)
# подсвечник: бежевая керамика, гравировка лотос + ОМ
W2, H2 = 512, 192
cd_ = speckle(H2, W2, (214, 186, 152), 14, 0.01, (170, 120, 70))
lay = Image.new('L', (W2, H2), 0); d = ImageDraw.Draw(lay)
for cxx in (128, 384):
    for a, L, Wd in [(0, 70, 26), (-0.55, 64, 22), (0.55, 64, 22), (-1.1, 52, 16), (1.1, 52, 16)]:
        d.polygon(petal_poly(cxx, 150, -math.pi / 2 + a, L, Wd), outline=255, width=4)
    f = ImageFont.truetype('/home/claude/temple/fonts/deva.ttf', 40); d.text((cxx - 20, 88), 'ॐ', font=f, fill=255)
A = cv2.GaussianBlur(np.array(lay).astype(np.float32) / 255, (0, 0), 0.8)
cd_ = cd_ * (1 - A[..., None] * 0.35) + np.array([160, 110, 60]) * A[..., None] * 0.35
OUT['candleD'] = b64img(np.clip(cd_, 0, 255).astype(np.uint8), q=86)
# доска с гвоздями: верх (дерево, рамка) и бока (лотосы, ОМ)
wd = cv2.resize(cv2.imread(PH + 'lacquered_cherry_wood_diff_1k.jpg')[:, :, ::-1], (512, 256)); wd = recolor(wd, (150, 84, 44), 1.5).astype(np.float32)
im = Image.fromarray(np.clip(wd, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
d.rounded_rectangle([10, 10, 501, 245], 18, outline=(222, 170, 110), width=4); d.rounded_rectangle([22, 22, 489, 233], 12, outline=(222, 170, 110), width=2)
OUT['nailTop'] = b64img(np.array(im), q=84)
im = Image.fromarray(np.clip(wd[:96], 0, 255).astype(np.uint8)).resize((512, 96)); d = ImageDraw.Draw(im)
for cxx in (90, 420):
    for a, L, Wd in [(0, 40, 14), (-0.6, 36, 12), (0.6, 36, 12), (-1.15, 28, 9), (1.15, 28, 9)]: d.polygon(petal_poly(cxx, 82, -math.pi / 2 + a, L, Wd), outline=(232, 180, 120), width=2)
d.ellipse([228, 20, 284, 76], outline=(232, 180, 120), width=3); f = ImageFont.truetype('/home/claude/temple/fonts/deva.ttf', 36); d.text((240, 16), 'ॐ', font=f, fill=(232, 180, 120))
d.line([(140, 60), (220, 48)], fill=(232, 180, 120), width=2); d.line([(292, 48), (370, 60)], fill=(232, 180, 120), width=2)
OUT['nailSide'] = b64img(np.array(im), q=84)
s = json.dumps(OUT, separators=(',', ':')); open('/home/claude/src/game/temple_assets.json', 'w').write(s)
print('with props KB', len(s) // 1024)
cv2.imwrite('/home/claude/temple/props_prev.png', np.vstack([cv2.resize(cv2.imdecode(np.frombuffer(base64.b64decode(OUT[k].split(',')[1]), np.uint8), 1), (512, 160)) for k in ['cupD', 'potD', 'candleD', 'nailTop', 'nailSide']]))
