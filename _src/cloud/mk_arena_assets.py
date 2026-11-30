"""Собирает ассеты HD-арены в _src/game/arena_hd.json (всё base64)."""
import numpy as np, json, base64, cv2, io
from PIL import Image
K = '/home/claude/kart/'
L = json.load(open(K + 'layout.json'))
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def jpg(img_rgb, q=85):
    ok, b = cv2.imencode('.jpg', np.ascontiguousarray(img_rgb[:, :, ::-1]), [cv2.IMWRITE_JPEG_QUALITY, q, cv2.IMWRITE_JPEG_OPTIMIZE, 1])
    return 'data:image/jpeg;base64,' + base64.b64encode(b.tobytes()).decode()
def webp(im, q=82):
    bio = io.BytesIO(); im.save(bio, 'WEBP', quality=q, method=6); return 'data:image/webp;base64,' + base64.b64encode(bio.getvalue()).decode()
def mesh(npz, uq):
    d = np.load(npz)
    return {'p': b64(np.round(d['p'] * 900).astype(np.int16)), 'n': b64(np.round(d['n'] * 127).astype(np.int8)),
            'uv': b64(np.round(d['uv'] * uq).astype(np.int16)), 'uq': uq, 'i': b64(d['i'].astype(np.uint16))}
A = {'bb': L['bb']}
# земля: альбедо и запечённый свет (R — небо/AO, G — солнце), строки: верх = z max (как flipY в three.js)
g = cv2.imread(K + 'ground_albedo.png')[:, :, ::-1]
A['ground'] = jpg(g, 84)
bk = np.load(K + 'bake.npz'); ao, sh = bk['ao'][::-1], bk['sh'][::-1]      # пиксели Blender: снизу вверх
ao = cv2.GaussianBlur(cv2.medianBlur(ao.astype(np.float32), 5), (0, 0), 2.0); sh = cv2.GaussianBlur(cv2.medianBlur(sh.astype(np.float32), 3), (0, 0), 0.9)   # убрать шум сэмплов
bimg = np.stack([np.clip(ao, 0, 1), np.clip(sh, 0, 1), np.zeros_like(ao)], 2)
A['bake'] = jpg((bimg * 255 + 0.5).astype(np.uint8), 86)
# бордюры
A['kerb'] = mesh(K + 'kerbs.npz', 512); A['kerbTex'] = jpg(cv2.imread(K + 'kerb.jpg')[:, :, ::-1], 86)
# шина
A['tire'] = mesh(K + 'tire.npz', 32000)
T = '/home/claude/ph/m/old_tyre/textures/old_tyre_'
rd = lambda f, s=512: cv2.resize(cv2.imread(T + f)[:, :, ::-1], (s, s), interpolation=cv2.INTER_AREA)
A['tireD'] = jpg(rd('diff_1k.jpg'), 84); A['tireN'] = jpg(rd('nor_gl_1k.jpg'), 88); A['tireR'] = jpg(rd('arm_1k.jpg'), 84)
ti = np.array(L['tires'])
rng = np.random.default_rng(11)
paint = np.zeros(len(ti), np.int8)
cols = (np.floor(ti[:, 0] * 2) * 131 + np.floor(ti[:, 1] * 2) * 17).astype(np.int64)   # одна стопка — одна краска
u = (np.sin(cols * 12.9898) * 43758.5453) % 1
paint[u < 0.12] = 1; paint[(u >= 0.12) & (u < 0.17)] = 2
A['tires'] = b64(np.c_[np.round(ti[:, 0] * 100), np.round(ti[:, 1] * 100), np.round(ti[:, 2] * 1000), ti[:, 3], paint].astype(np.int16))
A['tireN_'] = int(len(ti))
# импостеры: деревья 8 видов x 512 (2 ряда), кусты 8 x 256 (3 ряда)
def atlas(names, px, H):
    at = Image.new('RGBA', (8 * px, H), (0, 0, 0, 0)); meta = []
    for r, n in enumerate(names):
        for k in range(8):
            im = Image.open(f'{K}imp/{n}/v{k}.png').convert('RGBA').resize((px, px), Image.LANCZOS)
            at.paste(im, (k * px, r * px))
        meta.append(json.load(open(f'{K}imp/{n}/meta.json')))
    # цвет под прозрачными пикселями: растянуть соседний, чтобы на мипмапах не было тёмной каймы
    a = np.array(at).astype(np.float32); al = a[..., 3:] / 255
    rgb = a[..., :3] * al; w = al.copy()
    for s in (2, 4, 8, 16):
        rgb2 = cv2.GaussianBlur(rgb, (0, 0), s); w2 = cv2.GaussianBlur(w, (0, 0), s)[..., None]
        fill = rgb2 / np.maximum(w2, 1e-4); m = (w[..., 0] < 0.5)
        rgb[m] = np.where(w2[m] > 1e-3, fill[m], rgb[m]); w[m] = np.maximum(w[m], np.minimum(1, w2[m] * 4))
    a[..., :3] = np.where(al > 0.02, a[..., :3], rgb)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), meta
ta, tm = atlas(['tree0', 'tree1'], 512, 1024); ba, bm = atlas(['bush0', 'bush1', 'bush2'], 256, 1024)
A['treeAt'] = webp(ta, 84); A['bushAt'] = webp(ba, 84)
A['treeM'] = [{'S': m['S'], 'H': m['H']} for m in tm]; A['bushM'] = [{'S': m['S'], 'H': m['H']} for m in bm]
A['trees'] = [[t[0], t[1], t[2], 0 if i % 3 == 0 else 1] for i, t in enumerate(L['trees'])]
A['bushes'] = [[b[0], b[1], b[3], b[4]] for b in L['bushes']]
json.dump(A, open('/home/claude/src/game/arena_hd.json', 'w'), separators=(',', ':'))
print({k: len(v) for k, v in A.items() if isinstance(v, str)}, 'total KB', sum(len(v) for v in A.values() if isinstance(v, str)) // 1024)
