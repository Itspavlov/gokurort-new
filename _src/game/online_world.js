// ================= ОНЛАЙН: БОЛЬШАЯ КАРТА — дороги из брусчатки, сосны, трава, препятствия =================
const PINE = __PINEDATA__;
const TEX_COBBLE = '__COBBLE__';
const OW = { x0: -298, x1: 12, z0: -142, z1: 142, ready: false, roads: [], rects: [], grid: new Map(), circles: [], cells: new Map(), cs: 10, near: null, far: null, grass: null, t: 0, gl: [1e9, 1e9], gc: new Map(), tmp: null, col: null, err: [], off: false, root: null };
const OW_PARK = { x: -6.2, z: 17.5, h: -Math.PI / 2 };   // машина стоит на площадке слева от навеса с шезлонгами

function owErr(tag, e) {
  OW.err.push(tag + ': ' + ((e && e.message) || e)); try { console.error(tag, e); } catch (x) {}
  try {
    let d = document.getElementById('owerr');
    if (!d) { d = document.createElement('div'); d.id = 'owerr'; d.style.cssText = 'position:fixed;left:6px;right:6px;bottom:6px;z-index:99;font:11px monospace;color:#fff;background:rgba(160,20,20,.88);padding:4px 8px;border-radius:8px;pointer-events:none;white-space:pre-wrap;max-height:30vh;overflow:hidden'; document.body.appendChild(d); }
    d.textContent = OW.err.slice(0, 6).join('\n');
  } catch (x) {}
}
const owSafe = (tag, fn) => { try { return fn(); } catch (e) { owErr(tag, e); return null; } };
window.addEventListener('error', (ev) => owErr('js', ev.error || ev.message));
window.addEventListener('unhandledrejection', (ev) => owErr('promise', ev.reason));

const owHash = (i) => { let h = (i * 2654435761) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; return (h >>> 8) / 16777216; };
const owB64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
function owNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const h = (a, b) => owHash(a * 57 + b * 131 + 7), a = h(ix, iz), b = h(ix + 1, iz), c = h(ix, iz + 1), d = h(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

// ---------- дороги ----------
function owRound(pts, r) {   // скругляем углы ломаной
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1], v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]], l1 = Math.hypot(v1[0], v1[1]), l2 = Math.hypot(v2[0], v2[1]), rr = Math.min(r, l1 / 2, l2 / 2);
    const p1 = [b[0] + v1[0] / l1 * rr, b[1] + v1[1] / l1 * rr], p2 = [b[0] + v2[0] / l2 * rr, b[1] + v2[1] / l2 * rr];
    for (let k = 0; k <= 7; k++) { const t = k / 7, u = 1 - t; out.push([u * u * p1[0] + 2 * u * t * b[0] + t * t * p2[0], u * u * p1[1] + 2 * u * t * b[1] + t * t * p2[1]]); }
  }
  out.push(pts[pts.length - 1]); return out;
}
function owRoadsDef() {
  const R = [];
  R.push({ w: 9, p: [[-26, -138], [-26, 138]] });                                         // набережная улица вдоль пляжа
  R.push({ w: 8, p: owRound([[-26, -108], [-196, -108], [-196, 108], [-26, 108]], 24) });   // большое кольцо
  R.push({ w: 6.5, p: [[-196, 0], [-26, 0]] });
  R.push({ w: 6.5, p: [[-196, -54], [-26, -54]] });
  R.push({ w: 6.5, p: [[-196, 54], [-26, 54]] });
  R.push({ w: 6.5, p: [[-110, -108], [-110, 108]] });
  R.push({ w: 7, p: [[-26, OW_PARK.z], [-6, OW_PARK.z]] });
  R.push({ w: 7.5, p: [[-196, 0], [-219, 0]] });                                           // дорога к воротам картинг-арены                                 // съезд к площадке у пляжа
  OW.rects.push([-16, 12.5, -0.8, 22.5]);                                                   // площадка из брусчатки
  OW.roads = R;
  R.forEach((r) => { const pts = r.p, hw = r.w / 2; for (let i = 0; i + 1 < pts.length; i++) {
    const s = [pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], hw], m = hw + 3;
    for (let gx = Math.floor((Math.min(s[0], s[2]) - m) / 25); gx <= Math.floor((Math.max(s[0], s[2]) + m) / 25); gx++) for (let gz = Math.floor((Math.min(s[1], s[3]) - m) / 25); gz <= Math.floor((Math.max(s[1], s[3]) + m) / 25); gz++) {
      const k = gx + ',' + gz; let a = OW.grid.get(k); if (!a) OW.grid.set(k, a = []); a.push(s);
    } } });
}
function owRoadNear(x, z, m) {
  const a = OW.grid.get(Math.floor(x / 25) + ',' + Math.floor(z / 25));
  if (a) for (let i = 0; i < a.length; i++) {
    const s = a[i], dx = s[2] - s[0], dz = s[3] - s[1], L2 = dx * dx + dz * dz; if (L2 < 1e-6) continue;
    const t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / L2, 0, 1);
    if (Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t) < s[4] + m) return true;
  }
  for (let i = 0; i < OW.rects.length; i++) { const r = OW.rects[i]; if (x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m) return true; }
  return false;
}
function owQuad(L, x0, z0, x1, z1, d0, d1, y, sc, col, ext) {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz); if (len < 0.01) return;
  const ux = dx / len, uz = dz / len, nx = -uz, nz = ux, e = ext || 0;
  const ax = x0 - ux * e + nx * d0, az = z0 - uz * e + nz * d0, bx = x0 - ux * e + nx * d1, bz = z0 - uz * e + nz * d1, cx = x1 + ux * e + nx * d0, cz = z1 + uz * e + nz * d0, ex = x1 + ux * e + nx * d1, ez = z1 + uz * e + nz * d1;
  [[ax, az], [bx, bz], [cx, cz], [bx, bz], [ex, ez], [cx, cz]].forEach((q) => { L.p.push(q[0], y, q[1]); if (sc) L.u.push(q[0] / sc, q[1] / sc); if (col) L.c.push(col[0], col[1], col[2]); });
}
function owMesh(L, o) {
  const g = new THREE.BufferGeometry(), nr = new Float32Array(L.p.length); for (let i = 1; i < nr.length; i += 3) nr[i] = 1;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(L.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
  if (L.u.length) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(L.u), 2));
  if (L.c.length) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(L.c), 3));
  const mo = { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: o.po, polygonOffsetUnits: o.po }; if (o.map) mo.map = o.map; if (o.color != null) mo.color = o.color; if (L.c.length) mo.vertexColors = true;
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial(mo)); m.renderOrder = o.order; m.frustumCulled = false; m.receiveShadow = true; return m;
}
function owCobbleTex() {
  const t = new THREE.Texture(), im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = TEX_COBBLE;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function owBuildRoads() {
  const g = new THREE.Group(), mk = () => ({ p: [], u: [], c: [] }), CB = mk(), RD = mk(), PL = mk(), Y = 0.085;
  OW.roads.forEach((r) => {
    const pts = r.p, hw = r.w / 2;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      owQuad(RD, a[0], a[1], b[0], b[1], -hw, hw, Y, 2.4, null, 0.5);
      owQuad(CB, a[0], a[1], b[0], b[1], hw, hw + 0.28, Y + 0.012, 0, [0.72, 0.7, 0.66], 0.2); owQuad(CB, a[0], a[1], b[0], b[1], -hw - 0.28, -hw, Y + 0.012, 0, [0.72, 0.7, 0.66], 0.2);
    }
  });
  OW.rects.forEach((r) => {
    const cx = (r[0] + r[2]) / 2, w = r[2] - r[0];
    owQuad(PL, cx, r[1], cx, r[3], -w / 2, w / 2, Y + 0.004, 2.4, null, 0);
    owQuad(CB, r[0] + 0.14, r[1], r[0] + 0.14, r[3], -0.14, 0.14, Y + 0.012, 0, [0.72, 0.7, 0.66], 0.1);
  });
  const ct = owCobbleTex();
  g.add(owMesh(RD, { order: -2, map: ct, color: 0xd2cdc6, po: -2 })); g.add(owMesh(PL, { order: -1.9, map: ct, color: 0xe0d9ce, po: -2.5 })); g.add(owMesh(CB, { order: -1.8, po: -3 }));
  return g;
}

// ---------- сосны и трава ----------
function owGrassy(x, z) { return z < -24 || x < -58 || z > 84; }
function owFree(x, z, m) {
  if (x > -195 && x < -110.5 && z > -107 && z < -55) return false;   // гора с храмом
  if (x < OW.x0 + 8 || x > -9 || z < OW.z0 + 6 || z > OW.z1 - 6) return false;
  if (arInRect(x, z, 6)) return false;
  if (!owGrassy(x, z)) return false;
  if (owRoadNear(x, z, m + 1.2)) return false;
  return true;
}
function owNearGeo() {
  const D = PINE, pi = new Int16Array(owB64(D.p)), ui = new Int16Array(owB64(D.uv)), ni = new Int8Array(owB64(D.n)), ix = new Uint16Array(owB64(D.i));
  const P = new Float32Array(pi.length), U = new Float32Array(ui.length), N = new Float32Array(ni.length);
  for (let i = 0; i < pi.length; i++) P[i] = pi[i] / D.q;
  for (let i = 0; i < ui.length; i++) U[i] = ui[i] / D.uq;
  for (let i = 0; i < ni.length; i++) N[i] = ni[i] / 127;
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  G.setIndex(new THREE.BufferAttribute(ix, 1)); G.computeBoundingSphere(); return G;
}
function owFarGeo() {   // упрощённая сосна для дали: ствол и пять «зонтиков» хвои (единицы модели, высота ≈ 97)
  const P = [], N = [], C = [], I = []; let base = 0;
  const addPart = (g, ox, oy, oz, sx, sy, sz, col) => {
    const pa = g.attributes.position, na = g.attributes.normal, ia = g.index;
    for (let i = 0; i < pa.count; i++) {
      P.push(pa.getX(i) * sx + ox, pa.getY(i) * sy + oy, pa.getZ(i) * sz + oz); N.push(na.getX(i), na.getY(i), na.getZ(i));
      const sh = 0.8 + 0.25 * (pa.getY(i) > 0 ? 1 : 0); C.push(col[0] * sh, col[1] * sh, col[2] * sh);
    }
    if (ia) for (let i = 0; i < ia.count; i++) I.push(ia.getX(i) + base); else for (let i = 0; i < pa.count; i++) I.push(i + base);
    base += pa.count;
  };
  addPart(new THREE.CylinderGeometry(2.4, 4.6, 58, 6, 1), 0, 29, 0, 1, 1, 1, [0.42, 0.29, 0.2]);
  [[56, 36, 8, 0, 0], [66, 31, 7.5, 5, -3], [75, 25, 7, -4, 4], [83, 18, 6, 3, 3], [90, 10, 5, 0, 0]].forEach((p, k) => addPart(new THREE.SphereGeometry(1, 8, 4), p[3], p[0], p[4], p[1], p[2], p[1] * 0.92, [0.2 + 0.03 * k, 0.34 + 0.03 * k, 0.12]));
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); G.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); G.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  G.setIndex(I); G.computeBoundingSphere(); return G;
}
function owGrassTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const x = 6 + owHash(i * 3 + 1) * 116, h = 50 + owHash(i * 3 + 2) * 70, w = 3 + owHash(i * 3 + 3) * 4, lean = (owHash(i * 5 + 9) - 0.5) * 34, L = 150 + owHash(i * 7 + 4) * 105 | 0;
    g.fillStyle = 'rgb(' + L + ',' + L + ',' + L + ')'; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x - w * 0.4 + lean * 0.3, 128 - h * 0.55, x + lean, 128 - h); g.quadraticCurveTo(x + w * 0.4 + lean * 0.3, 128 - h * 0.55, x + w, 128); g.closePath(); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 2; return t;
}
function owCell(cx, cz) {
  const key = cx + ',' + cz; let c = OW.cells.get(key); if (c) return c;
  const h1 = owHash(cx * 73 + cz * 1949 + 11), h2 = owHash(cx * 331 + cz * 17 + 3), h3 = owHash(cx * 19 + cz * 7919 + 5), h4 = owHash(cx * 7 + cz * 23 + 99), n = owNoise(cx * OW.cs / 80, cz * OW.cs / 80);
  c = { x: (cx + 0.15 + 0.7 * h1) * OW.cs, z: (cz + 0.15 + 0.7 * h2) * OW.cs, want: h3 < 0.2 + 0.8 * n * n, st: 0, h: 9 + 6 * h4, ry: h1 * 6.283, s: 0.88 + 0.28 * h2, d2: 0 };
  OW.cells.set(key, c); return c;
}
function owTreeAt(x, z, r) {
  const c = OW.cells.get(Math.floor(x / 10) + ',' + Math.floor(z / 10)); if (!c || c.st !== 1) return false;
  const dx = x - c.x, dz = z - c.z; return dx * dx + dz * dz < r * r;
}
// пешеход упирается в ствол
function owPushTree(p) {
  const cx = Math.floor(p.x / 10), cz = Math.floor(p.z / 10);
  for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
    const c = OW.cells.get((cx + i) + ',' + (cz + k)); if (!c || c.st !== 1) continue;
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
    if (d < 0.5 && d > 0.001) { p.x = c.x + dx / d * 0.5; p.z = c.z + dz / d * 0.5; }
  }
}
function owTreesBuild() {
  const tex = new THREE.Texture(), im = new Image(); im.onload = () => { tex.image = im; tex.needsUpdate = true; }; im.src = PINE.tex; tex.anisotropy = 4;
  OW.near = new THREE.InstancedMesh(owNearGeo(), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }), 70); OW.near.count = 0; OW.near.frustumCulled = false; OW.near.castShadow = true;
  OW.far = new THREE.InstancedMesh(owFarGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), 520); OW.far.count = 0; OW.far.frustumCulled = false;
  const q = new THREE.PlaneGeometry(0.6, 0.5); q.translate(0, 0.25, 0);
  const q2 = q.clone(); q2.rotateY(Math.PI / 2);
  const gg = new THREE.BufferGeometry(), pa = [], ua = [], na = [], ia = [];
  [q, q2].forEach((g, k) => { const p = g.attributes.position, u = g.attributes.uv, ix = g.index; for (let i = 0; i < p.count; i++) { pa.push(p.getX(i), p.getY(i), p.getZ(i)); ua.push(u.getX(i), u.getY(i)); na.push(0, 1, 0); } for (let i = 0; i < ix.count; i++) ia.push(ix.getX(i) + k * 4); });
  gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pa), 3)); gg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(ua), 2)); gg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(na), 3)); gg.setIndex(ia);
  OW.grass = new THREE.InstancedMesh(gg, new THREE.MeshLambertMaterial({ map: owGrassTex(), alphaTest: 0.5, side: THREE.DoubleSide }), 1800); OW.grass.count = 0; OW.grass.frustumCulled = false;
  OW.grass.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(1800 * 3), 3);
  OW.tmp = new THREE.Object3D(); OW.col = new THREE.Color();
  const g = new THREE.Group(); g.add(OW.near); g.add(OW.far); g.add(OW.grass); return g;
}
function owTreesTick(p, force) {
  OW.t -= 0.016; if (OW.t > 0 && !force) return; OW.t = 0.45;
  const cs = OW.cs, R = 230, c0x = Math.floor((p.x - R) / cs), c1x = Math.floor((p.x + R) / cs), c0z = Math.floor((p.z - R) / cs), c1z = Math.floor((p.z + R) / cs);
  let budget = 700; const nl = [], fl = [];
  for (let cx = c0x; cx <= c1x; cx++) for (let cz = c0z; cz <= c1z; cz++) {
    const c = owCell(cx, cz);
    if (c.st === 0) { if (!c.want) c.st = 2; else if (budget > 0) { budget--; c.st = owFree(c.x, c.z, 1.4) ? 1 : 2; } else continue; }
    if (c.st !== 1) continue;
    const d2 = (c.x - p.x) * (c.x - p.x) + (c.z - p.z) * (c.z - p.z); c.d2 = d2;
    if (d2 < 1600) nl.push(c); else if (d2 < R * R) fl.push(c);
  }
  const put = (mesh, list, max) => {
    if (list.length > max) { list.sort((a, b) => a.d2 - b.d2); list.length = max; }
    const D = OW.tmp;
    for (let i = 0; i < list.length; i++) { const c = list[i], s = c.h / PINE.H; D.position.set(c.x, 0.04, c.z); D.rotation.set(0, c.ry, 0); D.scale.set(s * c.s, s, s * c.s); D.updateMatrix(); mesh.setMatrixAt(i, D.matrix); }
    mesh.count = list.length; mesh.instanceMatrix.needsUpdate = true;
  };
  if (nl.length > 70) { nl.sort((a, b) => a.d2 - b.d2); for (let i = 70; i < nl.length; i++) fl.push(nl[i]); nl.length = 70; }
  put(OW.near, nl, 70); put(OW.far, fl, 520);
  owGrassTick(p, force);
}
function owGrassTick(p, force) {
  const mv = Math.hypot(p.x - OW.gl[0], p.z - OW.gl[1]); if (mv < 3 && !force && OW.grass.count > 0) return; OW.gl = [p.x, p.z];
  const st = 1.2, R = 26, D = OW.tmp, col = OW.col; let n = 0;
  const i0 = Math.floor((p.x - R) / st), i1 = Math.floor((p.x + R) / st), k0 = Math.floor((p.z - R) / st), k1 = Math.floor((p.z + R) / st);
  for (let i = i0; i <= i1 && n < 1800; i++) for (let k = k0; k <= k1 && n < 1800; k++) {
    const key = i + ',' + k; let c = OW.gc.get(key);
    if (c === undefined) {
      const hx = owHash(i * 31 + k * 977 + 1), hz = owHash(i * 7 + k * 1301 + 2), x = (i + hx) * st, z = (k + hz) * st;
      if (owHash(i * 101 + k * 53 + 4) > 0.3 + 0.6 * owNoise(x / 22, z / 22) || !owFree(x, z, 0.4) || (z > -14 && x > -58)) c = null;
      else c = { x, z, ry: hx * 6.283, s: 0.7 + 0.8 * hz, g: 0.55 + 0.35 * owHash(i * 5 + k * 3), sh: owHash(i + k * 13) };
      OW.gc.set(key, c);
    }
    if (!c) continue;
    if ((c.x - p.x) * (c.x - p.x) + (c.z - p.z) * (c.z - p.z) > R * R) continue;
    D.position.set(c.x, 0.04, c.z); D.rotation.set(0, c.ry, 0); D.scale.set(c.s, c.s * (0.8 + 0.5 * c.sh), c.s); D.updateMatrix(); OW.grass.setMatrixAt(n, D.matrix);
    col.setRGB(0.3 + 0.18 * c.sh, c.g, 0.2 + 0.1 * c.sh); OW.grass.setColorAt(n, col); n++;
  }
  OW.grass.count = n; OW.grass.instanceMatrix.needsUpdate = true; if (OW.grass.instanceColor) OW.grass.instanceColor.needsUpdate = true;
}

// ---------- препятствия для машины и пешеходов ----------
function owBlocked(x, z) {
  if (x > 0.6 || x < OW.x0 + 4 || z < OW.z0 + 4 || z > OW.z1 - 4) return true;
  if (arInRect(x, z, 0.5)) return true;                                                 // арена: машине туда нельзя
  if (x > -192.5 && x < -113 && z > -104.5 && z < -57.3) return true;                     // гора с храмом
  if (Math.hypot(x - STALL.x, z - STALL.z) < STALL_R + 0.5) return true;
  if (x > -15.2 && x < -6.4 && z > -0.2 && z < 11.2) return true;                       // навес с шезлонгами
  if (inDining(x, z, 1.4)) return true;
  if (Math.hypot(x + 7.8, z + 2.4) < 1.5) return true;                                  // зонтик у киоска
  for (let i = 0; i < OW.circles.length; i++) { const c = OW.circles[i]; if (Math.hypot(x - c[0], z - c[1]) < c[2]) return true; }
  if (owTreeAt(x, z, 0.75)) return true;
  return false;
}

// ---------- сборка ----------
function owInit() {
  if (OW.ready) return;
  owRoadsDef();
  OW.root = new THREE.Group(); scene.add(OW.root);
  owSafe('дороги', () => OW.root.add(owBuildRoads()));
  owSafe('сосны', () => OW.root.add(owTreesBuild()));
  owSafe('пальмы', () => palms.forEach((m) => OW.circles.push([m.position.x, m.position.z, 0.6])));
  owSafe('холмы', () => {   // кольцо холмов по краю карты скрывает обрыв
    let i = 0; const mk = (x, z) => makeHill(x, z, 28 + owHash(i * 5 + 1) * 10, 16 + owHash(i * 7 + 2) * 10, 0x2f7d3f, 0x7bbf63, 40 + (i++) * 2.3);
    for (let x = -320; x <= 20; x += 52) { mk(x, -176); mk(x, 176); }
    for (let z = -140; z <= 140; z += 52) mk(-356, z);
  });
  OW.ready = true;
  owSafe('сосны0', () => owTreesTick(heroWorld, true));
}
let owDead = false;
function owTick(dt) {
  if (!OW.ready || owDead) return;
  try { owTreesTick(heroWorld, false); } catch (e) { owDead = true; owErr('сосны-кадр', e); }
}
