import numpy as np, cv2
uvm = np.load('face_uv.npy'); ren = cv2.imread('face_ren.png').astype(np.float32); ph = cv2.imread('face_ph.png').astype(np.float32)
H, W = ren.shape[:2]
out = ren.copy(); mask_all = np.zeros((H, W), np.float32)
yy, xx = np.mgrid[0:H, 0:W]
for (mx, my), (px, py) in [((222, 243), (210, 213)), ((410, 240), (400, 210))]:
    M = np.float32([[1, 0, mx - px], [0, 1, my - py]])
    patch = cv2.warpAffine(ph, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)   # пиксель (x,y) <- фото (x+dx, y+dy)
    e = np.clip(1 - (((xx - mx) / 78.0) ** 2 + ((yy - my) / 46.0) ** 2), 0, 1); e = np.clip(e * 2.2, 0, 1); e = cv2.GaussianBlur(e, (0, 0), 6)
    ring = (e > 0.05) & (e < 0.4)
    gain = (ren[ring].mean(0) + 1) / (patch[ring].mean(0) + 1); patch = patch * gain
    out = out * (1 - e[..., None]) + patch * e[..., None]; mask_all = np.maximum(mask_all, e)
# тёмная полоса на щеке (справа от носа) и мелкие трещины-швы: закрашиваем по соседям
lum = cv2.cvtColor(out.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
loc = cv2.GaussianBlur(lum, (0, 0), 7)
crack = ((loc - lum) > 28) & (mask_all < 0.3)
skin = np.zeros_like(crack); skin[120:520, 130:500] = True
crack &= skin
crack[230:340, 430:500] |= ((loc - lum) > 10)[230:340, 430:500]
crack = cv2.dilate(crack.astype(np.uint8), np.ones((5, 5), np.uint8))
out = cv2.inpaint(np.clip(out, 0, 255).astype(np.uint8), crack, 7, cv2.INPAINT_TELEA).astype(np.float32)
mask_all = np.maximum(mask_all, cv2.GaussianBlur(crack.astype(np.float32), (0, 0), 2))
cv2.imwrite('face_fixed.png', out.astype(np.uint8)); np.save('face_mask.npy', mask_all)
o = np.hstack([ren, out, ph]).astype(np.uint8); cv2.imwrite('face_cmp.png', o)
# в текстуру: усредняем пиксели рендера по текселям
tex = cv2.imread('tex_photo.jpg').astype(np.float32); TS = tex.shape[0]
sel = (mask_all > 0.01) & (uvm.sum(2) > 0)
tx = np.clip((uvm[..., 0] * TS).astype(int), 0, TS - 1)[sel]; ty = np.clip(((1 - uvm[..., 1]) * TS).astype(int), 0, TS - 1)[sel]
acc = np.zeros((TS, TS, 3), np.float32); cnt = np.zeros((TS, TS), np.float32); wk = np.zeros((TS, TS), np.float32)
np.add.at(acc, (ty, tx), out[sel]); np.add.at(cnt, (ty, tx), 1); np.add.at(wk, (ty, tx), mask_all[sel])
hit = cnt > 0; a = (wk[hit] / cnt[hit])[:, None]
tex[hit] = tex[hit] * (1 - a) + (acc[hit] / cnt[hit][:, None]) * a
print('texels changed', int(hit.sum()))
cv2.imwrite('tex_eyes.jpg', np.clip(tex, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
