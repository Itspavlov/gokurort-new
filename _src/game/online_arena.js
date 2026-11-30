// ================= ОНЛАЙН: КАРТИНГ-АРЕНА (трасса, площадка, трибуна, забор, ворота, деревья) =================
const ARD = __ARENADATA__;
const AR = { ax: -250, az: -7.35, ready: false, dead: false, cls: null, prog: null, maxd: 1, segs: [], trees: [], root: null, plateY: 0.09, cobY: 0.085 };
const arM = ARD.meta;
const AR_GATE_HALF = 4.1;

// --- маска проходимости: 0 стена, 1 асфальт, 2 газон (клетки 2 бита) ---
function arDecodeMask() {
  const raw = new Uint8Array(owB64(ARD.mask)), MW = arM.MW, MH = arM.MH, n = MW * MH, c = new Uint8Array(n);
  for (let k = 0; k < n; k++) c[k] = (raw[k >> 2] >> ((k & 3) * 2)) & 3;
  const cw = (arM.bx1 - arM.bx0) / MW;
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) { if (arM.bx0 + (i + 0.5) * cw > arM.gate[0] - 0.4) c[j * MW + i] = 0; }   // за калитку на карте не выезжаем
  AR.cls = c;
}
function arClsA(xa, za) {
  const MW = arM.MW, MH = arM.MH, i = Math.floor((xa - arM.bx0) / (arM.bx1 - arM.bx0) * MW), j = Math.floor((arM.bz1 - za) / (arM.bz1 - arM.bz0) * MH);
  if (i < 0 || j < 0 || i >= MW || j >= MH) return 0;
  return AR.cls[j * MW + i];
}
const arCls = (x, z) => arClsA(x - AR.ax, z - AR.az);
const arInRect = (x, z, m) => x > AR.ax + arM.bx0 - m && x < AR.ax + arM.bx1 + m && z > AR.az + arM.bz0 - m && z < AR.az + arM.bz1 + m;
const arCellOf = (x, z) => {
  const MW = arM.MW, MH = arM.MH, i = Math.floor((x - AR.ax - arM.bx0) / (arM.bx1 - arM.bx0) * MW), j = Math.floor((arM.bz1 - (z - AR.az)) / (arM.bz1 - arM.bz0) * MH);
  return (i < 0 || j < 0 || i >= MW || j >= MH) ? -1 : j * MW + i;
};

// --- прогресс по кругу: расстояние по клеткам от линии финиша (линия разрезает и трассу, и пит-лейн) ---
function arBuildProgress() {
  const MW = arM.MW, MH = arM.MH, n = MW * MH, cw = (arM.bx1 - arM.bx0) / MW, ch = (arM.bz1 - arM.bz0) / MH;
  const F = arM.F, td = arM.tdir, ed = arM.edir, cut = new Uint8Array(n), d = new Int32Array(n).fill(-1);
  const q = new Int32Array(n), ref = []; let qh = 0, qt = 0;
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const k = j * MW + i; if (!AR.cls[k]) continue;
    const xa = arM.bx0 + (i + 0.5) * cw, za = arM.bz1 - (j + 0.5) * ch, u = (xa - F[0]) * td[0] + (za - F[1]) * td[1], w = (xa - F[0]) * ed[0] + (za - F[1]) * ed[1];
    if (u > -1.3 && u < -0.45 && Math.abs(w) < 5) ref.push(k);
    if (w < -7 || w > 40) continue;
    if (Math.abs(u) < 0.45) cut[k] = 1; else if (u >= 0.45 && u < 0.45 + 0.4) { d[k] = 0; q[qt++] = k; }
  }
  let mx = 1;
  while (qh < qt) {
    const k = q[qh++], i = k % MW, j = (k / MW) | 0, dk = d[k] + 1;
    for (let s = 0; s < 4; s++) {
      const ni = i + (s === 0 ? 1 : s === 1 ? -1 : 0), nj = j + (s === 2 ? 1 : s === 3 ? -1 : 0);
      if (ni < 0 || nj < 0 || ni >= MW || nj >= MH) continue;
      const nk = nj * MW + ni; if (!AR.cls[nk] || cut[nk] || d[nk] >= 0) continue;
      d[nk] = dk; if (dk > mx) mx = dk; q[qt++] = nk;
    }
  }
  let lr = 0; ref.forEach((k) => { if (d[k] > lr) lr = d[k]; });
  AR.prog = d; AR.maxd = (lr > 50 ? lr : mx) + 1; AR.cut = cut;
}
// прогресс 0..1 в точке (мир), или -1 если клетка вне графа (стена/разрез)
function arProg(x, z) { const k = arCellOf(x, z); if (k < 0 || !AR.prog) return -1; const v = AR.prog[k]; return v < 0 ? -1 : v / AR.maxd; }

// --- меши ---
function arTex(uri, aniso) {
  const t = new THREE.Texture(), im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = uri; t.anisotropy = aniso || 4; return t;
}
function arMesh(d, mat) {
  const q = ARD.q, p16 = new Int16Array(owB64(d.p)), pos = new Float32Array(p16.length);
  for (let i = 0; i < p16.length; i++) pos[i] = p16[i] / q;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(owB64(d.n)), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(owB64(d.uv)), 2, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(owB64(d.i)), 1));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; return m;
}
function arGroundMesh() {
  const h = arM.hull, n = h.length; let cx = 0, cz = 0; h.forEach((p) => { cx += p[0] / n; cz += p[1] / n; });
  const P = new Float32Array((n + 1) * 3), U = new Float32Array((n + 1) * 2), Nn = new Float32Array((n + 1) * 3), I = [];
  const put = (i, x, z) => { P[i * 3] = x; P[i * 3 + 1] = 0; P[i * 3 + 2] = z; Nn[i * 3 + 1] = 1; U[i * 2] = (x - arM.bx0) / (arM.bx1 - arM.bx0); U[i * 2 + 1] = (z - arM.bz0) / (arM.bz1 - arM.bz0); };
  put(0, cx, cz); h.forEach((p, i) => put(i + 1, p[0], p[1]));
  for (let i = 0; i < n; i++) {
    const a = 0, b = i + 1, c = (i + 1) % n + 1;
    const ny = (P[b * 3 + 2] - P[a * 3 + 2]) * (P[c * 3] - P[a * 3]) - (P[b * 3] - P[a * 3]) * (P[c * 3 + 2] - P[a * 3 + 2]);
    if (ny >= 0) I.push(a, b, c); else I.push(a, c, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: arTex(ARD.ground, 6), color: 0xf2f2f2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.receiveShadow = true; m.renderOrder = -1; m.frustumCulled = false; return m;
}

// --- забор: штакетник по краю площадки (с воротами на востоке) ---
function arFenceBuild() {
  const h = arM.hull, n = h.length; let cx = 0, cz = 0; h.forEach((p) => { cx += p[0] / n; cz += p[1] / n; });
  const hh = h.map((p) => { const dx = cx - p[0], dz = cz - p[1], l = Math.hypot(dx, dz) || 1; return [p[0] + dx / l * 0.5, p[1] + dz / l * 0.5]; });
  const gz = arM.gate[1], pts = [];
  for (let i = 0; i < n; i++) {
    const a = hh[i], b = hh[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(len / 0.6));
    for (let t = 0; t < k; t++) { const u = t / k, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u; pts.push({ x, z, gate: x > 26 && Math.abs(z - gz) < AR_GATE_HALF }); }
  }
  const segs = [], runs = []; let run = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    if (!a.gate && !b.gate) { segs.push([a.x, a.z, b.x, b.z]); if (!run) { run = [a]; runs.push(run); } run.push(b); } else run = null;
  }
  AR.segs = segs;
  // геометрия: плоскости штакетника и столбы
  const Pp = [], Uu = [], Nn = [], Ii = [], H = 1.55; let vb = 0;
  runs.forEach((r) => {
    let acc = 0;
    for (let i = 0; i + 1 < r.length; i++) {
      const a = r[i], b = r[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / (l || 1), nz = (b.x - a.x) / (l || 1);
      Pp.push(a.x, 0, a.z, b.x, 0, b.z, b.x, H, b.z, a.x, H, a.z); Uu.push(acc / 1.4, 0, (acc + l) / 1.4, 0, (acc + l) / 1.4, 1, acc / 1.4, 1);
      for (let k = 0; k < 4; k++) Nn.push(nx, 0, nz);
      Ii.push(vb, vb + 1, vb + 2, vb, vb + 2, vb + 3); vb += 4; acc += l;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Pp), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Uu), 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Nn), 3)); g.setIndex(Ii);
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 8; i++) {
    const L = 226 + (owHash(i * 7 + 3) * 22 | 0); x.fillStyle = 'rgb(' + L + ',' + (L - 12) + ',' + (L - 34) + ')'; x.fillRect(i * 16 + 1, 8, 14, 120);
    x.fillStyle = 'rgba(120,90,50,.28)'; x.fillRect(i * 16 + 4 + (i % 3) * 3, 14, 1, 100);
    x.beginPath(); x.moveTo(i * 16 + 1, 8); x.lineTo(i * 16 + 8, 0); x.lineTo(i * 16 + 15, 8); x.closePath(); x.fillStyle = 'rgb(' + L + ',' + (L - 12) + ',' + (L - 34) + ')'; x.fill();
  }
  x.fillStyle = '#e5304c'; x.fillRect(0, 100, 128, 14); x.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 4; i++) x.fillRect(i * 32 + 4, 100, 12, 14);
  const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 4;
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide })); m.frustumCulled = false;
  const grp = new THREE.Group(); grp.add(m);
  // столбы
  const post = new THREE.BoxGeometry(0.2, H + 0.25, 0.2); post.translate(0, (H + 0.25) / 2, 0);
  const posts = []; runs.forEach((r) => { for (let i = 0; i < r.length; i += 4) posts.push(r[i]); });
  const im = new THREE.InstancedMesh(post, new THREE.MeshLambertMaterial({ color: 0x6b4a2a }), posts.length), D = new THREE.Object3D();
  posts.forEach((p, i) => { D.position.set(p.x, 0, p.z); D.updateMatrix(); im.setMatrixAt(i, D.matrix); }); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; grp.add(im);
  return grp;
}
// пешеход упирается в забор (с обеих сторон)
function arenaPush(p) {
  if (!AR.ready || AR.dead || !arInRect(p.x, p.z, 3)) return;
  const lx = p.x - AR.ax, lz = p.z - AR.az, S = AR.segs, R = 0.5;
  for (let i = 0; i < S.length; i++) {
    const s = S[i], dx = s[2] - s[0], dz = s[3] - s[1], L2 = dx * dx + dz * dz; if (L2 < 1e-6) continue;
    const t = Math.max(0, Math.min(1, ((lx - s[0]) * dx + (lz - s[1]) * dz) / L2)), qx = s[0] + dx * t, qz = s[1] + dz * t, ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
    if (d < R) {
      if (d > 0.001) { p.x += ex / d * (R - d); p.z += ez / d * (R - d); }
      else { const nl = Math.hypot(dx, dz) || 1; p.x += -dz / nl * R; p.z += dx / nl * R; }
    }
  }
  for (let i = 0; i < AR.trees.length; i++) { const c = AR.trees[i], dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz); if (d < 0.55 && d > 0.001) { p.x = c.x + dx / d * 0.55; p.z = c.z + dz / d * 0.55; } }
}

// --- вывеска «КАРТИНГ» и большой баннер ---
function arSignTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, '#1a2540'); bg.addColorStop(1, '#0d1426'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 256);
  const chk = (x0, x1) => { for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) { g.fillStyle = (i + k) % 2 ? '#fff' : '#111'; g.fillRect(x0 + (x1 - x0) / 4 * k, i * 14, (x1 - x0) / 4, 14); g.fillRect(x0 + (x1 - x0) / 4 * k, 256 - (i + 1) * 14, (x1 - x0) / 4, 14); } };
  chk(0, 96); chk(928, 1024);
  g.fillStyle = '#e5304c'; g.fillRect(96, 0, 832, 12); g.fillRect(96, 244, 832, 12);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 900 176px "Arial Black", Impact, "Helvetica Neue", Arial, sans-serif';
  g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#e5304c'; g.strokeText('КАРТИНГ', 512, 132); g.lineWidth = 6; g.strokeStyle = '#7a0f22'; g.strokeText('КАРТИНГ', 512, 132);
  g.fillStyle = '#fff'; g.fillText('КАРТИНГ', 512, 132);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function arEntrance() {
  const grp = new THREE.Group(), gz = arM.gate[1], gx = arM.gate[0] + 0.1, W = AR_GATE_HALF * 2 + 0.7, mat = (col) => new THREE.MeshLambertMaterial({ color: col });
  const bx = (w, h, d, col, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(col)); m.position.set(x, y, z); m.frustumCulled = false; grp.add(m); return m; };
  [-1, 1].forEach((s) => bx(0.4, 6.4, 0.4, 0x2b3350, gx, 3.2, gz + s * (AR_GATE_HALF + 0.2)));
  bx(0.5, 2.5, W + 0.4, 0x15203a, gx, 5.2, gz);
  const st = arSignTex(), pl = (rot, dx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, W / 4), new THREE.MeshBasicMaterial({ map: st })); m.position.set(gx + dx, 5.2, gz); m.rotation.y = rot; m.frustumCulled = false; grp.add(m); };
  pl(Math.PI / 2, 0.28); pl(-Math.PI / 2, -0.28);
  // баннер с фотографией справа от названия (если смотреть со стороны дороги)
  const B = ARD.banner, bw = 3.5, bh = bw * B.h / B.w, bz = gz - AR_GATE_HALF - 0.9 - bw / 2, by = 0.9 + bh / 2, bt = arTex(B.img, 4);
  [-1, 1].forEach((s) => bx(0.28, 0.9 + bh + 0.9, 0.28, 0x2b3350, gx, (0.9 + bh + 0.9) / 2, bz + s * (bw / 2 + 0.2)));
  bx(0.18, bh + 0.3, bw + 0.3, 0x15203a, gx - 0.02, by, bz);
  const bm = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: bt })); bm.position.set(gx + 0.1, by, bz); bm.rotation.y = Math.PI / 2; bm.frustumCulled = false; grp.add(bm);
  return grp;
}

// --- деревья на газоне внутри арены ---
function arTreesBuild() {
  const MW = arM.MW, MH = arM.MH, cw = (arM.bx1 - arM.bx0) / MW, ch = (arM.bz1 - arM.bz0) / MH, R = Math.round(2.0 / cw), cand = [];
  const ok = (i, j) => { for (let a = -R; a <= R; a += 2) for (let b = -R; b <= R; b += 2) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= MW || jj >= MH || AR.cls[jj * MW + ii] !== 2) return false; } return true; };
  for (let j = R; j < MH - R; j += 3) for (let i = R; i < MW - R; i += 3) {
    if (AR.cls[j * MW + i] !== 2) continue;
    const xa = arM.bx0 + (i + 0.5) * cw, za = arM.bz1 - (j + 0.5) * ch;
    if (xa > 20 && Math.abs(za - arM.gate[1]) < 9) continue;
    if (Math.hypot(xa - arM.park[0][0], za - arM.park[0][1]) < 8) continue;
    if (!ok(i, j)) continue;
    cand.push({ x: xa, z: za, k: owHash(i * 131 + j * 17 + 5) });
  }
  cand.sort((a, b) => a.k - b.k);
  const out = [];
  for (let i = 0; i < cand.length && out.length < 28; i++) { const c = cand[i]; if (out.every((o) => Math.hypot(o.x - c.x, o.z - c.z) > 5.2)) out.push(c); }
  AR.trees = out.map((c, i) => ({ x: AR.ax + c.x, z: AR.az + c.z, h: 6.2 + owHash(i * 3 + 1) * 3.4, ry: owHash(i * 5 + 2) * 6.283, s: 0.9 + owHash(i * 7 + 3) * 0.3 }));
  if (!AR.trees.length || !OW.near) return null;
  const im = new THREE.InstancedMesh(OW.near.geometry, OW.near.material, AR.trees.length), D = new THREE.Object3D();
  AR.trees.forEach((t, i) => { const s = t.h / PINE.H; D.position.set(t.x, AR.plateY, t.z); D.rotation.set(0, t.ry, 0); D.scale.set(s * t.s, s, s * t.s); D.updateMatrix(); im.setMatrixAt(i, D.matrix); });
  im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.castShadow = true; return im;
}

function arenaInit() {
  if (AR.ready) return;
  arDecodeMask(); owSafe('прогресс-круга', arBuildProgress);
  const root = new THREE.Group(); root.position.set(AR.ax, AR.plateY, AR.az); AR.root = root;
  root.add(arGroundMesh());
  const tT = arTex(ARD.tex.track, 8), tS = arTex(ARD.tex.stand, 4), tP = arTex(ARD.tex.plat, 4);
  const mT = new THREE.MeshLambertMaterial({ map: tT, side: THREE.DoubleSide }), mS = new THREE.MeshLambertMaterial({ map: tS, side: THREE.DoubleSide }), mP = new THREE.MeshLambertMaterial({ map: tP, side: THREE.DoubleSide });
  ARD.meshes.ring.forEach((d) => root.add(arMesh(d, mT))); ARD.meshes.struct.forEach((d) => root.add(arMesh(d, mT)));
  ARD.meshes.stand.forEach((d) => root.add(arMesh(d, mS))); ARD.meshes.bush.forEach((d) => root.add(arMesh(d, mP)));
  scene.add(root);
  const wr = new THREE.Group(); wr.position.set(AR.ax, AR.plateY, AR.az); scene.add(wr);
  owSafe('забор', () => wr.add(arFenceBuild()));
  owSafe('ворота', () => wr.add(arEntrance()));
  owSafe('деревья-арена', () => { const t = arTreesBuild(); if (t) scene.add(t); });
  AR.ready = true;
}
