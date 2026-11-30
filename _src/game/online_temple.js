// ================= ХРАМ НА ГОРЕ: гора, лестница, площадка, храм (фасады, крыша, резьба), интерьер (статуя, коврики, фонари) =================
// Квартал между дорогами x -192..-113.5, z -104..-57.6. Лестница от дороги z=-54 на север, храм смотрит на юг (+z).
const TPA = __TEMPLEASSETS__;
const TP = { x: -153, hw: 2.4, zs0: -57.4, zs1: -66.3, HP: 6.0, px0: -171, px1: -135, pz0: -94, pz1: -66.3, cz: -83.5, W: 26, D: 15, WH: 5.4, PH: 0.9, ready: false, last: null };
TP.FY = TP.HP + TP.PH;
TP.ZONE = [-192, -113.5, -104, -57.6];
const tpIn = (x, z, a, b, c, d) => x > a && x < b && z > c && z < d;
const tpFbm = (x, z, o) => { let a = 0, f = 1, w = 0.5, t = 0; for (let i = 0; i < o; i++) { a += w * vnoise(x * f, z * f); t += w; f *= 2.03; w *= 0.5; } return a / t; };
const tpStairY = (z) => 0.05 + clamp((TP.zs0 - z) / (TP.zs0 - TP.zs1), 0, 1) * (TP.HP - 0.05);
// высота горы (меш и камера)
function tpMountH(x, z) {
  const Z = TP.ZONE, u = Math.min(x - Z[0], Z[1] - x, z - Z[2], Z[3] - z); if (u <= 0) return 0;
  const env = clamp(u / 9, 0, 1), e2 = env * env * (3 - 2 * env);
  const back = clamp((-z - 64) / 28, 0, 1), side = clamp((Math.abs(x - TP.x) - 14) / 20, 0, 1);
  const ridge = 1 - Math.abs(tpFbm(x * 0.035 + 4, z * 0.035, 4) * 2 - 1);
  let H = (3 + 9 * back + 5 * side + 6 * ridge * (0.4 + back) + 2.5 * tpFbm(x * 0.12, z * 0.12, 3)) * e2;
  const dx = Math.max(TP.px0 - x, 0, x - TP.px1), dz = Math.max(TP.pz0 - z, 0, z - TP.pz1), dp = Math.hypot(dx, dz);
  if (dp <= 0) return TP.HP - 0.05;
  const mound = TP.HP - dp * 0.72;                                                 // склон от площадки вниз
  H = Math.max(mound, TP.HP + Math.max(0, H - TP.HP) * Math.pow(clamp(dp / 14, 0, 1), 1.4) * (z < TP.pz1 ? 1 : 0.35), H * (z < TP.pz1 ? 1 : 0.6));
  if (z > TP.pz1) H = Math.min(H, Math.max(mound, H * 0.6));
  if (Math.abs(x - TP.x) < TP.hw + 0.7 && z > TP.zs1 - 0.2 && z < TP.zs0 + 0.3) H = Math.min(H, tpStairY(z) - 0.3);
  return Math.max(-0.2, H * Math.min(1, u / 2));
}
// земля под ногами на горе (null — обычная земля)
function tpGround(x, z) {
  if (!TP.ready || !tpIn(x, z, TP.ZONE[0], TP.ZONE[1], TP.ZONE[2], TP.ZONE[3] + 0.2)) return null;
  if (Math.abs(x - TP.x) < TP.hw + 0.3 && z <= TP.zs0 + 0.2 && z >= TP.zs1) return tpStairY(z);
  if (tpIn(x, z, TP.px0, TP.px1, TP.pz0, TP.pz1 + 0.01)) {
    const fz = TP.cz + TP.D / 2;                                                    // фасад
    if (Math.abs(x - TP.x) < 4 && z > fz + 2.4 && z < fz + 4.2) return TP.FY - (z - (fz + 2.4)) / 1.8 * TP.PH;   // ступени к порталу
    if (tpIn(x, z, TP.x - TP.W / 2 - 0.4, TP.x + TP.W / 2 + 0.4, TP.cz - TP.D / 2 - 0.4, fz + 2.4)) return TP.FY;
    return TP.HP;
  }
  return null;
}
const groundY = (x, z) => { const g = tpGround(x, z); return g === null ? sandY(x) : g; };
// можно ли стоять
function tpAllowed(x, z) {
  const Z = TP.ZONE; if (!tpIn(x, z, Z[0], Z[1], Z[2], Z[3])) return true;
  if (Math.abs(x - TP.x) < TP.hw - 0.2 && z > TP.zs1 - 0.3) return true;            // лестница
  if (!tpIn(x, z, TP.px0 + 0.6, TP.px1 - 0.6, TP.pz0 + 0.6, TP.pz1 + 0.5)) return false;
  const lx = x - TP.x, lz = z - TP.cz, hW = TP.W / 2, hD = TP.D / 2;
  if (Math.abs(lx) < hW + 0.45 && lz > -hD - 0.45 && lz < hD + 2.4) {             // подиум + портал
    if (Math.abs(lx) < hW - 0.55 && lz > -hD + 0.55 && lz < hD - 0.55) {          // внутри
      if (Math.abs(lx) < 2.9 && lz < -hD + 2.9) return false;                       // алтарь со статуей
      if (Math.abs(Math.abs(lx) - 5.2) < 0.55 && Math.abs(lz + hD - 1.0) < 0.6) return false;   // кадки у алтаря
      return true;
    }
    if (Math.abs(lx) < 1.45 && lz >= hD - 0.55) return true;                         // дверь и проход через портал
    return false;
  }
  if (Math.abs(lx) < 3.8 && lz >= hD + 2.4 && lz < hD + 4.3) return true;          // ступени
  for (let i = 0; i < TP.posts.length; i++) { const p = TP.posts[i]; if (Math.hypot(x - p[0], z - p[1]) < p[2]) return false; }
  return true;
}
function templeWalk(p) {
  if (!TP.ready) return;
  const L = TP.last;
  if (tpAllowed(p.x, p.z)) { TP.last = { x: p.x, z: p.z }; return; }
  if (!L) return;
  if (tpAllowed(p.x, L.z)) { p.z = L.z; } else if (tpAllowed(L.x, p.z)) { p.x = L.x; } else { p.x = L.x; p.z = L.z; }
  TP.last = { x: p.x, z: p.z };
}
const tpCarBlocked = (x, z) => tpIn(x, z, TP.ZONE[0] - 0.5, TP.ZONE[1] + 0.5, TP.ZONE[2] - 0.5, TP.ZONE[3] + 0.3);
// камера: внутри храма не выходит за стены, на горе не уходит в склон
function templeCam(cp, f) {
  if (!TP.ready) return;
  const lx = f.x - TP.x, lz = f.z - TP.cz, hW = TP.W / 2 - 0.35, hD = TP.D / 2 - 0.35;
  if (Math.abs(lx) < hW && Math.abs(lz) < hD && f.y > TP.FY - 0.5) {
    cp.x = clamp(cp.x, TP.x - hW, TP.x + hW); cp.z = clamp(cp.z, TP.cz - hD, TP.cz + hD); cp.y = clamp(cp.y, TP.FY + 0.6, TP.FY + TP.WH - 0.35);
    return;
  }
  if (tpIn(cp.x, cp.z, TP.ZONE[0], TP.ZONE[1], TP.ZONE[2], TP.ZONE[3])) { const g = tpGround(cp.x, cp.z), h = Math.max(tpMountH(cp.x, cp.z), g === null ? 0 : g); if (cp.y < h + 0.8) cp.y = h + 0.8; }
}

// ---------------- построение ----------------
function tpTex(uri, rep, o) {
  const t = new THREE.Texture(), im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = uri;
  t.anisotropy = (o && o.an) || 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep !== true) t.repeat.set(rep[0], rep[1]); }
  return t;
}
function tpMerge(list) {   // [geometry, matrix] -> одна геометрия (позиции, нормали, uv)
  let n = 0; list.forEach(([g]) => { n += g.index ? g.index.count : g.attributes.position.count; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0; const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  list.forEach(([g0, m]) => {
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv; nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++, o++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); P[o * 3] = v.x; P[o * 3 + 1] = v.y; P[o * 3 + 2] = v.z;
      v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); N[o * 3] = v.x; N[o * 3 + 1] = v.y; N[o * 3 + 2] = v.z;
      if (u) { U[o * 2] = u.getX(i); U[o * 2 + 1] = u.getY(i); }
    }
  });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  G.computeBoundingSphere(); return G;
}
const tpM4 = (x, y, z, ry, sx, sy, sz, rx, rz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(sx || 1, sy || 1, sz || 1));
// арка-проём: прямоугольник + полукруг (для THREE.Shape / Path)
function tpArch(path, cx, y0, w, spring) {
  const r = w / 2; path.moveTo(cx - r, y0); path.lineTo(cx + r, y0); path.lineTo(cx + r, y0 + spring); path.absarc(cx, y0 + spring, r, 0, Math.PI, false); path.lineTo(cx - r, y0); return path;
}
function tpWallGeo(len, h, holes, depth) {   // стена вдоль x (центр 0), толщина depth по z, проёмы [cx, y0, w, spring]
  const s = new THREE.Shape(); s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2, h); s.lineTo(-len / 2, h); s.lineTo(-len / 2, 0);
  holes.forEach((a) => s.holes.push(tpArch(new THREE.Path(), a[0], a[1], a[2], a[3])));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 }); g.translate(0, 0, -depth / 2);
  return g;
}
function tpRingGeo(cx, y0, w, spring, t, depth) {   // рамка арки шириной t
  const s = tpArch(new THREE.Shape(), cx, y0, w + t * 2, spring); s.holes.push(tpArch(new THREE.Path(), cx, y0, w, spring));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 16 }); g.translate(0, 0, -depth / 2); return g;
}
function tpHalfDisc(r) { const s = new THREE.Shape(); s.moveTo(r, 0); s.absarc(0, 0, r, 0, Math.PI, false); s.lineTo(r, 0); const g = new THREE.ShapeGeometry(s, 16); const u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / (2 * r) + 0.5, p.getY(i) / r); return g; }
function tpHip(bx, bz, tx, tz, y0, y1, uvS) {   // скатная крыша: основание ±bx,±bz на y0, верх ±tx,±tz на y1 (4 ската)
  const P = [], U = [], q = (a, b, c, d) => {
    [a, b, c, a, c, d].forEach((p) => P.push(p[0], p[1], p[2]));
    const L0 = Math.hypot(b[0] - a[0], b[2] - a[2]), sl = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), dw = Math.hypot(c[0] - d[0], c[2] - d[2]), off = (L0 - dw) / 2;
    [[0, 0], [L0, 0], [off + dw, sl], [0, 0], [off + dw, sl], [off, sl]].forEach((t) => U.push(t[0] / uvS, t[1] / uvS));
  };
  const A = [-bx, y0, bz], B = [bx, y0, bz], C = [bx, y0, -bz], Dd = [-bx, y0, -bz], a = [-tx, y1, tz], b = [tx, y1, tz], c = [tx, y1, -tz], d = [-tx, y1, -tz];
  q(A, B, b, a); q(B, C, c, b); q(C, Dd, d, c); q(Dd, A, a, d);
  if (tx > 0.01 && tz > 0.01) { q(a, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}
function tpGlowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(0.25, 'rgba(255,180,100,0.45)'); gr.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
function tpWashTex() {   // световое пятно на стене от подсветки снизу
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 128, 0, 32, 128, 128);
  gr.addColorStop(0, 'rgba(255,200,130,0.9)'); gr.addColorStop(0.4, 'rgba(255,180,110,0.35)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 128); return new THREE.CanvasTexture(c);
}

function tpUVWorld(ms, s) {   // проекция uv по нормали (метры * s)
  if (!ms) return ms; const u = ms.geometry.attributes.uv, p = ms.geometry.attributes.position, n = ms.geometry.attributes.normal;
  for (let i = 0; i < u.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); if (ay > 0.6) u.setXY(i, p.getX(i) * s, p.getZ(i) * s); else if (ax > 0.6) u.setXY(i, p.getZ(i) * s, p.getY(i) * s); else u.setXY(i, p.getX(i) * s, p.getY(i) * s); }
  u.needsUpdate = true; return ms;
}
function templeBuild() {
  const hd = GFX.hd, root = new THREE.Group(); scene.add(root);
  const lin = (c) => { const k = new THREE.Color(c); if (hd) k.convertSRGBToLinear(); return k; };
  const S = (o) => {   // материал: HD — физический, low — Lambert
    if (hd) { const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.8, metalness: 0 }, o)); if (o.color !== undefined) m.color = lin(o.color); if (o.emissive !== undefined) m.emissive = lin(o.emissive); return m; }
    const q = { color: o.color !== undefined ? o.color : 0xffffff, map: o.map || null, side: o.side || THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity === undefined ? 1 : o.opacity, alphaTest: o.alphaTest || 0 };
    if (o.emissive !== undefined) { q.emissive = o.emissive; q.emissiveIntensity = o.emissiveIntensity || 1; } if (o.emissiveMap) q.emissiveMap = o.emissiveMap;
    return new THREE.MeshLambertMaterial(q);
  };
  const add = (list, m, o) => { if (!list.length) return null; const ms = new THREE.Mesh(tpMerge(list), m); ms.castShadow = !(o && o.noCast); ms.receiveShadow = true; if (o && o.order) ms.renderOrder = o.order; root.add(ms); return ms; };
  const glowT = tpGlowTex(), washT = tpWashTex();
  const glowM = new THREE.SpriteMaterial({ map: glowT, color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }); glowM.toneMapped = false;
  const glow = (x, y, z, s, k) => { const sp = new THREE.Sprite(k ? glowM.clone() : glowM); sp.position.set(x, y, z); sp.scale.set(s, s, 1); if (k) sp.material.opacity = k; root.add(sp); return sp; };
  TP.posts = [];

  // ---------- гора ----------
  {
    const Z = TP.ZONE, st = 0.6, nx = Math.round((Z[1] - Z[0]) / st), nz = Math.round((Z[3] - Z[2]) / st);
    const g = new THREE.PlaneGeometry(Z[1] - Z[0], Z[3] - Z[2], nx, nz); g.rotateX(-Math.PI / 2); g.translate((Z[0] + Z[1]) / 2, 0, (Z[2] + Z[3]) / 2);
    const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, tpMountH(P.getX(i), P.getZ(i)));
    g.computeVertexNormals();
    const N = g.attributes.normal, cols = [], c = new THREE.Color(), gr = new THREE.Color(0x6f8743), gr2 = new THREE.Color(0x4e6a33), rk = new THREE.Color(0x8b8173);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), ny = N.getY(i); c.copy(gr).lerp(gr2, tpFbm(x * 0.06, z * 0.06, 3)); c.lerp(rk, clamp((0.8 - ny) / 0.22, 0, 1)); if (!hd) cols.push(c.r, c.g, c.b); else cols.push(1, 1, 1); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    let m;
    if (hd) {
      m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, map: tpTex(TPA.grassD, true, { an: 8 }) });
      const rD = tpTex(TPA.rockD, true, { an: 8 }), rN = tpTex(TPA.rockN, true);
      m.onBeforeCompile = (s) => {
        s.uniforms.tRk = { value: rD }; s.uniforms.tRkN = { value: rN };
        s.vertexShader = 'varying vec3 vMw; varying vec3 vMn;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vMw = (modelMatrix * vec4(transformed, 1.0)).xyz; vMn = normalize(mat3(modelMatrix) * objectNormal);');
        s.fragmentShader = 'uniform sampler2D tRk, tRkN; varying vec3 vMw; varying vec3 vMn; float mRk;\n' + s.fragmentShader
          .replace('#include <map_fragment>', `
  vec3 g1 = texture2D(map, vMw.xz / 7.0).rgb, g2 = texture2D(map, vMw.xz / 31.0 + 0.37).rgb;
  vec3 grass = g1 * mix(0.62, 1.0, g2.g) * vec3(0.85, 0.92, 0.8);
  vec3 an = abs(vMn); vec2 ruv = an.x > an.z ? vMw.zy : vMw.xy;
  vec3 rock = texture2D(tRk, ruv / 9.0).rgb * vec3(0.62, 0.6, 0.56);
  float sl = 1.0 - vMn.y; mRk = smoothstep(0.42, 0.62, sl + (g2.r - 0.5) * 0.3);
  diffuseColor.rgb *= mix(grass, rock, mRk);`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 an2 = abs(vMn); vec2 ruv2 = an2.x > an2.z ? vMw.zy : vMw.xy; vec3 rn = texture2D(tRkN, ruv2 / 9.0).xyz * 2.0 - 1.0; normal = normalize(normal + (viewMatrix * vec4(rn.x, rn.y, 0.0, 0.0)).xyz * 0.6 * mRk); }`);
      };
      m.customProgramCacheKey = () => 'tpMount';
    } else m = new THREE.MeshLambertMaterial({ vertexColors: true });
    const ms = new THREE.Mesh(g, m); ms.receiveShadow = true; root.add(ms); TP.mount = ms;
    // деревья и кусты на склонах (фото-импостеры, как у картинга)
    if (typeof AHD !== 'undefined' && typeof ahdImpostors === 'function') {
      const tl = [], bl = []; let k = 0;
      for (let i = 0; i < 2500 && (tl.length < 90 || bl.length < 60); i++) {
        const x = Z[0] + 3 + owHash(i * 13 + 1) * (Z[1] - Z[0] - 6), z = Z[2] + 3 + owHash(i * 29 + 7) * (Z[3] - Z[2] - 6);
        if (tpIn(x, z, TP.px0 - 2, TP.px1 + 2, TP.pz0 - 2, TP.ZONE[3])) continue;
        const h = tpMountH(x, z), e = 0.7, sl = Math.hypot(tpMountH(x + e, z) - tpMountH(x - e, z), tpMountH(x, z + e) - tpMountH(x, z - e)) / (2 * e);
        if (sl > 0.9 || h < 0.3) continue;
        if (tl.length < 90 && owHash(i * 3 + 5) < 0.6) { const big = owHash(i * 7) > 0.45; tl.push({ x, y: h - 0.2, z, k: big ? 1 : 0, s: (big ? 7 + owHash(i) * 4 : 4 + owHash(i) * 2) / AHD.treeM[big ? 1 : 0].H }); }
        else if (bl.length < 60) bl.push({ x, y: h - 0.1, z, k: (k++) % 3, s: 0.9 + owHash(i * 11) * 0.6 });
      }
      owSafe('храм-деревья', () => { root.add(ahdImpostors(AHD.treeAt, AHD.treeM, 512, 2, tl)); root.add(ahdImpostors(AHD.bushAt, AHD.bushM, 256, 4, bl)); });
    }
  }

  // ---------- материалы ----------
  const wallMap = tpTex(TPA.wallD, [0.34, 0.34]), wallN = tpTex(TPA.wallN, [0.34, 0.34]);
  const mWall = S({ color: 0xfff6ea, map: wallMap, normalMap: hd ? wallN : null, roughness: 0.82 });
  const marbMap = tpTex(TPA.marbD, [0.5, 0.5]);
  const mMarb = S({ color: 0xffffff, map: marbMap, roughness: 0.4 });
  const mStep = S({ color: 0xfff4e6, map: tpTex(TPA.marbD, [0.5, 0.5]), roughness: 0.45 });
  const mPave = S({ color: 0xffffff, map: tpTex(TPA.pathD, [0.25, 0.25]), roughness: 0.85 });
  const mWood = S({ color: 0xffffff, map: tpTex(TPA.woodD, [0.6, 0.6]), roughness: 0.45 });
  const mDark = S({ color: 0x3a2516, roughness: 0.5 });
  const mRoof = S({ color: 0xffffff, map: tpTex(TPA.roofD, true), normalMap: hd ? tpTex(TPA.roofN, true) : null, roughness: 0.62, side: THREE.DoubleSide });
  const mGold = S({ color: 0xd8a640, metalness: 0.95, roughness: 0.28 });
  const mLed = S({ color: 0xffd9a0, emissive: 0xffc070, emissiveIntensity: hd ? 1.6 : 1 });
  const mJali = S({ color: 0xffffff, map: tpTex(TPA.jali, [1, 1]), alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0xffa040, emissiveIntensity: hd ? 0.35 : 0.25 });
  if (mJali.emissiveMap === undefined || mJali.emissiveMap === null) mJali.emissiveMap = mJali.map;
  const mGlass = hd ? new THREE.MeshPhysicalMaterial({ color: lin(0xb9c6c8), roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false })
    : new THREE.MeshLambertMaterial({ color: 0xb9c6c8, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
  const lotusM = S({ color: 0xffffff, map: tpTex(TPA.lotusD), normalMap: hd ? tpTex(TPA.lotusN) : null, roughness: 0.8 });
  const panelM = S({ color: 0xffffff, map: tpTex(TPA.panelD, [1, 1]), normalMap: hd ? tpTex(TPA.panelN, [1, 1]) : null, roughness: 0.8 });
  const doorM = S({ color: 0xffffff, map: tpTex(TPA.doorD), normalMap: hd ? tpTex(TPA.doorN) : null, roughness: 0.45, side: THREE.DoubleSide });
  // тёплый свет фонарей внутри: стены, пол и потолок внутри храма чуть светятся (вместо дорогих точечных ламп)
  const warmInside = (m, k) => {
    const old = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      if (old) old(s, r);
      s.uniforms.tpBox = { value: new THREE.Vector4(TP.x, TP.cz, TP.W / 2 - 0.2, TP.D / 2 - 0.2) }; s.uniforms.tpY = { value: new THREE.Vector2(TP.FY, TP.FY + TP.WH) };
      s.vertexShader = 'varying vec3 vTw;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vTw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = 'uniform vec4 tpBox; uniform vec2 tpY; varying vec3 vTw;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec2 d = abs(vTw.xz - tpBox.xy) - tpBox.zw; float ins = step(max(d.x, d.y), 0.02) * step(vTw.y, tpY.y + 1.6) * step(tpY.x - 0.05, vTw.y);
    float up = clamp((vTw.y - tpY.x) / (tpY.y - tpY.x), 0.0, 1.0);
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.66, 0.36) * ${k.toFixed(3)} * ins * (0.55 + 0.6 * up); }`);
    };
    m.customProgramCacheKey = () => 'tpWarm' + k + (m.map ? 'm' : '') + (m.normalMap ? 'n' : '');
  };
  [[mWall, 0.55], [mWood, 0.5], [mMarb, 0.45], [doorM, 0.4], [panelM, 0.5]].forEach(([m, k]) => warmInside(m, k));

  // ---------- лестница ----------
  {
    const N = 35, run = (TP.zs0 - TP.zs1) / N, rise = (TP.HP - 0.05) / N, L = [], led = [], box = new THREE.BoxGeometry(1, 1, 1), w = TP.hw * 2;
    for (let k = 0; k < N; k++) {
      const yt = 0.05 + (k + 1) * rise, z0 = TP.zs0 - k * run;
      L.push([box, tpM4(TP.x, yt - 0.35, z0 - run / 2 + 0.02, 0, w, 0.7, run + 0.04)]);
      led.push([box, tpM4(TP.x, yt - rise + 0.035, z0 + 0.012, 0, w - 0.1, 0.025, 0.02)]);
    }
    const sm = add(L, mStep); if (sm) { const u = sm.geometry.attributes.uv, p = sm.geometry.attributes.position, n = sm.geometry.attributes.normal; for (let i = 0; i < u.count; i++) { const ay = Math.abs(n.getY(i)); u.setXY(i, p.getX(i) / 2, (ay > 0.5 ? p.getZ(i) : p.getY(i)) / 2); } }
    add(led, mLed, { noCast: true });
    // боковые парапеты по склону + фонари
    const sh = new THREE.Shape(), Lz = TP.zs0 - TP.zs1;
    sh.moveTo(-0.6, -0.6); sh.lineTo(-0.6, 1.0); sh.lineTo(Lz, TP.HP + 0.95); sh.lineTo(Lz + 0.6, TP.HP + 0.95); sh.lineTo(Lz + 0.6, TP.HP - 0.6); sh.lineTo(-0.6, -0.6);
    const cg = new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: false });
    const cl = [], cap = [], lan = [], lanG = new THREE.BoxGeometry(0.34, 0.42, 0.34), capG = new THREE.ConeGeometry(0.3, 0.22, 4), postG = new THREE.BoxGeometry(0.26, 0.5, 0.26);
    [-1, 1].forEach((sd) => {
      const x0 = TP.x + sd * (TP.hw + 0.3) - 0.3;
      cl.push([cg, new THREE.Matrix4().compose(new THREE.Vector3(x0, 0, TP.zs0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)), new THREE.Vector3(1, 1, 1))]);
      for (let k = 0; k <= 4; k++) {
        const z = TP.zs0 - 0.3 - k * (Lz - 0.6) / 4, y = tpStairY(z) + 0.95 + (k === 0 ? 0.0 : 0), xx = TP.x + sd * (TP.hw + 0.3);
        cap.push([postG, tpM4(xx, y + 0.25, z)]); lan.push([lanG, tpM4(xx, y + 0.71, z)]); cap.push([capG, tpM4(xx, y + 1.03, z, Math.PI / 4)]);
        glow(xx, y + 0.71, z, 1.6, 0.85);
      }
    });
    tpUVWorld(add(cl, mWall), 1);
    add(cap, mDark); add(lan, S({ color: 0xffe2b0, emissive: 0xffb050, emissiveIntensity: hd ? 1.4 : 1, map: tpTex(TPA.lantern, [1, 1]) }), { noCast: true });
  }

  // ---------- площадка: мощение, парапет, фонари, клумбы ----------
  const fz = TP.cz + TP.D / 2;   // фасад (мир)
  {
    const pv = new THREE.PlaneGeometry(TP.px1 - TP.px0, TP.pz1 - TP.pz0); pv.rotateX(-Math.PI / 2);
    const pm = new THREE.Mesh(pv, mPave); pm.position.set((TP.px0 + TP.px1) / 2, TP.HP + 0.005, (TP.pz0 + TP.pz1) / 2); pm.receiveShadow = true; root.add(pm);
    const u = pv.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (TP.px1 - TP.px0) / 4, u.getY(i) * (TP.pz1 - TP.pz0) / 4);
    // светлая дорожка от лестницы к храму
    const path = new THREE.Mesh(new THREE.PlaneGeometry(3.6, TP.pz1 - fz - 4.2), mMarb); path.rotation.x = -Math.PI / 2; path.position.set(TP.x, TP.HP + 0.012, (TP.pz1 + fz + 4.2) / 2); path.receiveShadow = true; root.add(path);
    { const uu = path.geometry.attributes.uv; for (let i = 0; i < uu.count; i++) uu.setXY(i, uu.getX(i) * 1.8, uu.getY(i) * 3); }
    // парапет по краю площадки (кроме прохода к лестнице)
    const B = [], box = new THREE.BoxGeometry(1, 1, 1), y = TP.HP;
    const wallSeg = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0); B.push([box, tpM4((x0 + x1) / 2, y + 0.35, (z0 + z1) / 2, a, 0.35, 0.7, L)]); B.push([box, tpM4((x0 + x1) / 2, y + 0.74, (z0 + z1) / 2, a, 0.5, 0.08, L + 0.1)]); };
    wallSeg(TP.px0 + 0.2, TP.pz1 - 0.2, TP.x - TP.hw - 0.6, TP.pz1 - 0.2); wallSeg(TP.x + TP.hw + 0.6, TP.pz1 - 0.2, TP.px1 - 0.2, TP.pz1 - 0.2);
    wallSeg(TP.px0 + 0.2, TP.pz1 - 0.2, TP.px0 + 0.2, TP.pz0 + 0.2); wallSeg(TP.px1 - 0.2, TP.pz1 - 0.2, TP.px1 - 0.2, TP.pz0 + 0.2);
    tpUVWorld(add(B, mWall), 1);
    // фонари вдоль дорожки и вокруг площадки
    const lanG = new THREE.BoxGeometry(0.3, 0.42, 0.3), capG = new THREE.ConeGeometry(0.28, 0.24, 4), postG = new THREE.BoxGeometry(0.22, 0.6, 0.22), baseG = new THREE.BoxGeometry(0.4, 0.15, 0.4);
    const lp = [], ll = [];
    const lantern = (x, z) => { lp.push([baseG, tpM4(x, y + 0.08, z)]); lp.push([postG, tpM4(x, y + 0.45, z)]); ll.push([lanG, tpM4(x, y + 0.96, z)]); lp.push([capG, tpM4(x, y + 1.3, z, Math.PI / 4)]); glow(x, y + 0.96, z, 1.5, 0.9); TP.posts.push([x, z, 0.4]); };
    for (let z = TP.pz1 - 1.2; z > fz + 4.6; z -= 2.2) { lantern(TP.x - 2.3, z); lantern(TP.x + 2.3, z); }
    [[TP.px0 + 1.2, TP.pz1 - 1.2], [TP.px1 - 1.2, TP.pz1 - 1.2], [TP.px0 + 1.2, TP.pz0 + 1.2], [TP.px1 - 1.2, TP.pz0 + 1.2]].forEach((p) => lantern(p[0], p[1]));
    add(lp, mDark); add(ll, S({ color: 0xffe2b0, emissive: 0xffb050, emissiveIntensity: hd ? 1.4 : 1, map: tpTex(TPA.lantern, [1, 1]) }), { noCast: true });
    // большие вазоны у ступеней храма и клумбы с розовыми цветами
    const urnPts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; urnPts.push(new THREE.Vector2(0.18 + 0.42 * Math.sin(Math.PI * (0.15 + 0.75 * t)) + (t > 0.92 ? 0.06 : 0), t * 0.95)); }
    const urnG = new THREE.LatheGeometry(urnPts, 20), urns = [], flw = [], fl = new THREE.IcosahedronGeometry(0.11, 0);
    const urnAt = (x, z, s) => { urns.push([urnG, tpM4(x, y, z, 0, s, s, s)]); TP.posts.push([x, z, 0.7 * s]); return y + 0.95 * s; };
    const bushes = [];
    [[TP.x - 4.6, fz + 3.4], [TP.x + 4.6, fz + 3.4], [TP.x - 7.6, fz + 3.0], [TP.x + 7.6, fz + 3.0]].forEach((p, i) => { const top = urnAt(p[0], p[1], 1.25); bushes.push({ x: p[0], y: top - 0.15, z: p[1], k: i % 3, s: 0.75 }); });
    for (let i = 0; i < 520; i++) {   // бугенвиллея вдоль подиума
      const sd = i % 2 ? 1 : -1, t = owHash(i * 3 + 1), x = TP.x + sd * (4.6 + t * 8.4), z = fz + 2.75 + (owHash(i * 7 + 2) - 0.5) * 0.9, yy = y + 0.25 + owHash(i * 5) * 0.55;
      if (Math.abs(x - TP.x) < 5.6 && z > fz + 2.9) continue;
      flw.push([fl, tpM4(x, yy, z, owHash(i) * 6, 0.8 + owHash(i * 9) * 0.6, 0.8, 0.8 + owHash(i * 9) * 0.6)]);
    }
    for (let i = 0; i < 26; i++) { const sd = i % 2 ? 1 : -1; bushes.push({ x: TP.x + sd * (5.4 + (i >> 1) * 0.68), y: y, z: fz + 2.8, k: i % 3, s: 0.5 + owHash(i) * 0.25 }); }
    add(urns, S({ color: 0xe9dcc6, map: tpTex(TPA.panelD, [3, 1]), roughness: 0.7 }));
    add(flw, S({ color: 0xd8418f, roughness: 0.75, emissive: 0x3a0820, emissiveIntensity: 0.25 }), { noCast: true });
    if (typeof ahdImpostors === 'function') owSafe('храм-кусты', () => root.add(ahdImpostors(AHD.bushAt, AHD.bushM, 256, 4, bushes)));
  }

  // ---------- храм ----------
  const T = new THREE.Group(); T.position.set(TP.x, TP.FY, TP.cz); root.add(T);
  const hW = TP.W / 2, hD = TP.D / 2, WH = TP.WH, th = 0.45;
  const tl = []; const addT = (list, m, o) => { if (!list.length) return null; const ms = new THREE.Mesh(tpMerge(list), m); ms.castShadow = !(o && o.noCast); ms.receiveShadow = true; if (o && o.order) ms.renderOrder = o.order; T.add(ms); return ms; };
  const box = new THREE.BoxGeometry(1, 1, 1);
  const WIN = { w: 1.7, y0: 0.75, sp: 3.0 }, DOOR = { w: 3.0, y0: 0, sp: 3.1 };
  const frontX = [-10.5, -7.6, -4.7, 4.7, 7.6, 10.5], sideZ = [-5.0, -2.2, 0.6, 3.6], backX = [-10.5, -7.6, -4.7, 4.7, 7.6, 10.5];
  {
    const W = [], R = [], J = [], G = [], D = [], fr = [], led = [], wash = [];
    const winHoles = (xs) => xs.map((x) => [x, WIN.y0, WIN.w, WIN.sp]);
    // стены: перед (с дверью), зад, бока
    const front = tpWallGeo(TP.W, WH, winHoles(frontX).concat([[0, DOOR.y0, DOOR.w, DOOR.sp]]), th);
    W.push([front, tpM4(0, 0, hD)]); W.push([tpWallGeo(TP.W, WH, winHoles(backX), th), tpM4(0, 0, -hD, Math.PI)]);
    W.push([tpWallGeo(TP.D - th, WH, sideZ.map((z) => [-z, WIN.y0, WIN.w, WIN.sp]), th), tpM4(hW, 0, 0, Math.PI / 2)]);
    W.push([tpWallGeo(TP.D - th, WH, sideZ.map((z) => [z, WIN.y0, WIN.w, WIN.sp]), th), tpM4(-hW, 0, 0, -Math.PI / 2)]);
    // окна: рамы, переплёт, решётка в арке, стекло
    const ring = tpRingGeo(0, WIN.y0, WIN.w, WIN.sp, 0.09, 0.14), mull = new THREE.BoxGeometry(0.06, WIN.sp, 0.06), tr = new THREE.BoxGeometry(WIN.w, 0.06, 0.06), half = tpHalfDisc(WIN.w / 2), pane = new THREE.PlaneGeometry(WIN.w, WIN.sp);
    const addWin = (mat) => {   // mat — положение рамы окна (центр низа, наружу +z)
      fr.push([ring, mat.clone()]);
      [-0.28, 0.28].forEach((dx) => fr.push([mull, mat.clone().multiply(tpM4(dx * WIN.w, WIN.y0 + WIN.sp / 2, 0))]));
      fr.push([tr, mat.clone().multiply(tpM4(0, WIN.y0 + WIN.sp, 0))]); fr.push([tr, mat.clone().multiply(tpM4(0, WIN.y0 + WIN.sp * 0.5, 0))]);
      J.push([half, mat.clone().multiply(tpM4(0, WIN.y0 + WIN.sp, 0))]);
      G.push([pane, mat.clone().multiply(tpM4(0, WIN.y0 + WIN.sp / 2, -0.02))]);
    };
    frontX.forEach((x) => addWin(tpM4(x, 0, hD))); backX.forEach((x) => addWin(tpM4(-x, 0, -hD, Math.PI)));
    sideZ.forEach((z) => { addWin(tpM4(hW, 0, z, Math.PI / 2)); addWin(tpM4(-hW, 0, z, -Math.PI / 2)); });
    // пилястры с капителями, цоколь, карниз с подсветкой
    const pil = (x, z, ry) => {
      const m = tpM4(x, 0, z, ry);
      R.push([box, m.clone().multiply(tpM4(0, WH / 2, 0.15, 0, 0.62, WH, 0.32))]);
      R.push([box, m.clone().multiply(tpM4(0, WH - 0.25, 0.2, 0, 0.82, 0.22, 0.42))]); R.push([box, m.clone().multiply(tpM4(0, 0.22, 0.2, 0, 0.82, 0.44, 0.42))]);
      led.push([box, m.clone().multiply(tpM4(0, 0.45, 0.38, 0, 0.3, 0.04, 0.05))]);
      wash.push([new THREE.PlaneGeometry(1.6, 3.6), m.clone().multiply(tpM4(0, 2.2, 0.33))]);
    };
    [-13, -9.05, -6.15, -3.25, 3.25, 6.15, 9.05, 13].forEach((x) => { pil(x, hD, 0); pil(-x, -hD, Math.PI); });
    [-7.5, -3.6, -0.8, 2.1, 5.1, 7.5].forEach((z) => { pil(hW, z, Math.PI / 2); pil(-hW, z, -Math.PI / 2); });
    const band = (y, h, out) => { R.push([box, tpM4(0, y, hD + out / 2, 0, TP.W + out * 2, h, out + th)]); R.push([box, tpM4(0, y, -hD - out / 2, 0, TP.W + out * 2, h, out + th)]); R.push([box, tpM4(hW + out / 2, y, 0, 0, out + th, h, TP.D)]); R.push([box, tpM4(-hW - out / 2, y, 0, 0, out + th, h, TP.D)]); };
    { const out = 0.14, h = 0.4, y = 0.2, seg = (TP.W - DOOR.w) / 2;   // цоколь: спереди без порога в двери
      [-1, 1].forEach((sd) => R.push([box, tpM4(sd * (DOOR.w / 2 + seg / 2 + out / 2), y, hD + out / 2, 0, seg + out, h, out + th)]));
      R.push([box, tpM4(0, y, -hD - out / 2, 0, TP.W + out * 2, h, out + th)]); R.push([box, tpM4(hW + out / 2, y, 0, 0, out + th, h, TP.D)]); R.push([box, tpM4(-hW - out / 2, y, 0, 0, out + th, h, TP.D)]); }
    band(WH + 0.2, 0.42, 0.24); band(WH - 0.06, 0.1, 0.32);
    led.push([box, tpM4(0, WH - 0.14, hD + 0.36, 0, TP.W + 0.5, 0.04, 0.04)]); led.push([box, tpM4(0, WH - 0.14, -hD - 0.36, 0, TP.W + 0.5, 0.04, 0.04)]);
    led.push([box, tpM4(hW + 0.36, WH - 0.14, 0, 0, 0.04, 0.04, TP.D + 0.5)]); led.push([box, tpM4(-hW - 0.36, WH - 0.14, 0, 0, 0.04, 0.04, TP.D + 0.5)]);
    // подиум и ступени
    const podium = [];
    podium.push([box, tpM4(0, -TP.PH / 2, -0.0, 0, TP.W + 0.9, TP.PH, TP.D + 0.9)]); podium.push([box, tpM4(0, -TP.PH / 2, hD + 1.2, 0, 7.6, TP.PH, 2.4)]);
    for (let k = 0; k < 5; k++) { const h = TP.PH - k * 0.18; podium.push([box, tpM4(0, -TP.PH + h / 2, hD + 2.4 + k * 0.36 + 0.18, 0, 8 - 0, h, 0.36)]); led.push([box, tpM4(0, -TP.PH + h - 0.17, hD + 2.4 + k * 0.36 + 0.37, 0, 7.8, 0.025, 0.02)]); }
    tpUVWorld(addT(podium, mMarb), 1);
    // портал: глубокая арка перед дверью, фронтон с лотосом
    const PW = 7.2, PD = 2.4, PA = { w: 3.8, sp: 3.3 };
    const ps = new THREE.Shape(); ps.moveTo(-PW / 2, 0); ps.lineTo(PW / 2, 0); ps.lineTo(PW / 2, WH + 0.42); ps.lineTo(-PW / 2, WH + 0.42); ps.lineTo(-PW / 2, 0); ps.holes.push(tpArch(new THREE.Path(), 0, 0, PA.w, PA.sp));
    const pg = new THREE.ExtrudeGeometry(ps, { depth: PD, bevelEnabled: false, curveSegments: 20 }); W.push([pg, tpM4(0, 0, hD)]);
    fr.push([tpRingGeo(0, 0, PA.w, PA.sp, 0.28, 0.2), tpM4(0, 0, hD + PD + 0.08)]);
    // светящийся контур арки портала
    { const pts = []; for (let i = 0; i <= 40; i++) { const a = Math.PI * i / 40; pts.push(new THREE.Vector3(Math.cos(a) * (PA.w / 2 + 0.36), PA.sp + Math.sin(a) * (PA.w / 2 + 0.36), 0)); }
      const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(PA.w / 2 + 0.36, 0.1, 0)].concat(pts).concat([new THREE.Vector3(-PA.w / 2 - 0.36, 0.1, 0)]));
      led.push([new THREE.TubeGeometry(cv, 80, 0.035, 6, false), tpM4(0, 0, hD + PD + 0.2)]); }
    // фронтон
    const gs = new THREE.Shape(); gs.moveTo(-PW / 2 - 0.3, 0); gs.lineTo(PW / 2 + 0.3, 0); gs.lineTo(0, 2.5); gs.lineTo(-PW / 2 - 0.3, 0);
    W.push([new THREE.ExtrudeGeometry(gs, { depth: 0.3, bevelEnabled: false }), tpM4(0, WH + 0.42, hD + PD - 0.3)]);
    const lotus = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40), lotusM); lotus.position.set(0, WH + 1.25, hD + PD + 0.01); T.add(lotus);
    // лотос-барельеф над дверью (в тимпане портала) — большой, как на референсе
    // барельеф лотоса на задней стене снаружи
    const lotus3 = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), lotusM); lotus3.position.set(0, 2.6, -hD - 0.24); lotus3.rotation.y = Math.PI; T.add(lotus3);
    R.push([tpRingGeo(0, 0.4, 4.6, 2.3, 0.22, 0.2), tpM4(0, 0, -hD - 0.3, Math.PI)]);
    // двери: две резные створки, открыты внутрь; решётка в арке над ними
    const leaf = new THREE.BoxGeometry(DOOR.w / 2, DOOR.sp, 0.1);
    [-1, 1].forEach((sd) => { const piv = new THREE.Group(); piv.position.set(sd * DOOR.w / 2, 0, hD - 0.1); piv.rotation.y = -sd * 1.25; const lm = new THREE.Mesh(leaf, doorM); lm.position.set(-sd * DOOR.w / 4, DOOR.sp / 2, 0); lm.castShadow = true; piv.add(lm); T.add(piv); });
    J.push([tpHalfDisc(DOOR.w / 2), tpM4(0, DOOR.sp, hD)]);
    // крыша: нижний ярус (вальмовая), световой барабан с решётками, верхний ярус, шпили
    const y0 = WH + 0.41, ov = 1.35;
    R.push([box, tpM4(0, y0 + 0.08, 0, 0, TP.W + ov * 2 + 0.1, 0.16, TP.D + ov * 2 + 0.1)]);   // карнизная доска
    const roof = [], soff = [];
    roof.push([tpHip(hW + ov, hD + ov, 5.2, 3.6, y0 + 0.16, y0 + 2.9, 2.4), new THREE.Matrix4()]);
    soff.push([box, tpM4(0, y0 + 0.01, 0, 0, TP.W + ov * 2, 0.04, TP.D + ov * 2)]);
    for (let x = -hW - ov + 0.3; x < hW + ov; x += 0.62) { soff.push([box, tpM4(x, y0 - 0.06, hD + ov / 2 + 0.25, 0, 0.09, 0.12, ov - 0.4)]); soff.push([box, tpM4(x, y0 - 0.06, -hD - ov / 2 - 0.25, 0, 0.09, 0.12, ov - 0.4)]); }
    for (let z = -hD - ov + 0.3; z < hD + ov; z += 0.62) { soff.push([box, tpM4(hW + ov / 2 + 0.25, y0 - 0.06, z, 0, ov - 0.4, 0.12, 0.09)]); soff.push([box, tpM4(-hW - ov / 2 - 0.25, y0 - 0.06, z, 0, ov - 0.4, 0.12, 0.09)]); }
    const cy0 = y0 + 2.9, ch = 1.25;   // световой барабан
    R.push([box, tpM4(0, cy0 + 0.08, 0, 0, 10.6, 0.16, 7.4)]);
    [[0, 3.6, 0], [0, -3.6, Math.PI]].forEach(([x, z, ry]) => {
      for (let i = -4; i <= 4; i++) { R.push([box, tpM4(i * 1.15, cy0 + ch / 2, z, ry, 0.18, ch, 0.24)]); if (i < 4) { J.push([new THREE.PlaneGeometry(0.95, ch - 0.2), tpM4(i * 1.15 + 0.575, cy0 + ch / 2, z, ry)]); } }
    });
    [[5.2, 0, Math.PI / 2], [-5.2, 0, -Math.PI / 2]].forEach(([x, z, ry]) => { for (let i = -3; i <= 3; i++) { R.push([box, tpM4(x, cy0 + ch / 2, i * 1.15, ry, 0.18, ch, 0.24)]); if (i < 3) J.push([new THREE.PlaneGeometry(0.95, ch - 0.2), tpM4(x, cy0 + ch / 2, i * 1.15 + 0.575, ry)]); } });
    R.push([box, tpM4(0, cy0 + ch, 0, 0, 10.8, 0.14, 7.6)]);
    roof.push([tpHip(6.5, 4.6, 1.8, 0.01, cy0 + ch + 0.07, cy0 + ch + 2.3, 2.4), new THREE.Matrix4()]);
    soff.push([box, tpM4(0, cy0 + ch + 0.05, 0, 0, 13, 0.04, 9.2)]);
    // крыша портала (щипец)
    { const P = [], ry0 = y0 + 0.16, rz0 = hD - 0.5, rz1 = hD + PD + 0.9, xw = PW / 2 + 0.9, ry1 = y0 + 3.0;
      const q = (a, b, c, d) => { [a, b, c, a, c, d].forEach((p) => P.push(p[0], p[1], p[2])); };
      q([-xw, ry0, rz1], [0, ry1, rz1], [0, ry1, rz0], [-xw, ry0, rz0]); q([0, ry1, rz1], [xw, ry0, rz1], [xw, ry0, rz0], [0, ry1, rz0]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      const U = []; for (let i = 0; i < P.length; i += 3) U.push(P[i + 2] / 2.4, Math.hypot(P[i], P[i + 1] - ry0) / 2.4); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals();
      roof.push([g, new THREE.Matrix4()]);
      const bg = new THREE.BoxGeometry(Math.hypot(xw, ry1 - ry0) + 0.2, 0.22, 0.12), ang = Math.atan2(ry1 - ry0, xw);
      soff.push([bg, tpM4(-xw / 2, (ry0 + ry1) / 2, rz1 + 0.03, 0, 1, 1, 1, 0, ang)]); soff.push([bg, tpM4(xw / 2, (ry0 + ry1) / 2, rz1 + 0.03, 0, 1, 1, 1, 0, -ang)]);
      led.push([new THREE.BoxGeometry(Math.hypot(xw, ry1 - ry0), 0.03, 0.03), tpM4(-xw / 2, (ry0 + ry1) / 2 - 0.13, rz1 + 0.05, 0, 1, 1, 1, 0, ang)]); led.push([new THREE.BoxGeometry(Math.hypot(xw, ry1 - ry0), 0.03, 0.03), tpM4(xw / 2, (ry0 + ry1) / 2 - 0.13, rz1 + 0.05, 0, 1, 1, 1, 0, -ang)]);
      const fin = [];
      const finial = (x, y, z, s) => { fin.push([new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 0.3 * s, 10), tpM4(x, y + 0.15 * s, z)]); fin.push([new THREE.SphereGeometry(0.2 * s, 12, 8), tpM4(x, y + 0.42 * s, z)]); fin.push([new THREE.ConeGeometry(0.14 * s, 0.9 * s, 10), tpM4(x, y + 0.98 * s, z)]); fin.push([new THREE.SphereGeometry(0.06 * s, 8, 6), tpM4(x, y + 1.46 * s, z)]); };
      finial(0, cy0 + ch + 2.3, 0, 1.6); finial(0, ry1, rz1, 0.8); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => finial(a * (hW + ov - 0.1), y0 + 0.2, b * (hD + ov - 0.1), 0.75));
      addT(fin, mGold);
    }
    const wm = addT(W, mWall); tpUVWorld(addT(R, mWall), 1); addT(roof, mRoof); tpUVWorld(addT(soff, mWood), 1); tpUVWorld(addT(fr, mWood), 1);
    addT(J, mJali, { noCast: false }); addT(G, mGlass, { noCast: true, order: 2 }); addT(led, mLed, { noCast: true });
    // подсветка стен снизу: тёплые пятна света
    const wm2 = new THREE.MeshBasicMaterial({ map: washT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: hd ? 0.55 : 0.4 }); wm2.toneMapped = false;
    addT(wash, wm2, { noCast: true, order: 3 });
    // бра на пилястрах снаружи
    const sc = [], scG = new THREE.BoxGeometry(0.26, 0.4, 0.22);
    [-9.05, -6.15, 6.15, 9.05].forEach((x) => { sc.push([scG, tpM4(x, 2.9, hD + 0.45)]); const p = T.localToWorld(new THREE.Vector3(x, 2.9, hD + 0.62)); glow(p.x, p.y, p.z, 1.3, 0.9); });
    [-3.6, 2.1].forEach((z) => { [hW + 0.45, -hW - 0.45].forEach((x) => { sc.push([scG, tpM4(x, 2.9, z, Math.PI / 2)]); }); });
    [-2.9, 2.9].forEach((x) => { sc.push([scG, tpM4(x, 2.6, hD + PD + 0.15)]); const p = T.localToWorld(new THREE.Vector3(x, 2.6, hD + PD + 0.35)); glow(p.x, p.y, p.z, 1.4, 1); });
    addT(sc, S({ color: 0xffe2b0, emissive: 0xffb050, emissiveIntensity: hd ? 1.4 : 1, map: tpTex(TPA.lantern, [1, 1]) }), { noCast: true });
  }

  // ---------- интерьер ----------
  {
    const iW = TP.W - th * 2, iD = TP.D - th * 2;
    // пол: полированный мрамор, инкрустация лотоса, бордюр
    const floorM = hd ? new THREE.MeshPhysicalMaterial({ color: lin(0xe8d9c2), map: tpTex(TPA.marbD, [iW / 2.2, iD / 2.2]), roughness: 0.16, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 0.9 }) : S({ color: 0xfff3e2, map: tpTex(TPA.marbD, [iW / 2.2, iD / 2.2]) });
    warmInside(floorM, 0.18);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(iW, iD), floorM); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.004; fl.receiveShadow = true; T.add(fl);
    const inl = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), S({ color: 0xffffff, map: tpTex(TPA.inlay), transparent: true, alphaTest: 0.08, roughness: 0.3, emissive: 0x402810, emissiveIntensity: 0.4 }));
    inl.rotation.x = -Math.PI / 2; inl.position.set(0, 0.008, 1.2); T.add(inl);
    // нижние резные панели вдоль стен
    const pnl = [];
    const panelRun = (x0, z0, x1, z1, ry) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.1)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; pnl.push([new THREE.PlaneGeometry(L / n - 0.06, 0.6), tpM4(x0 + (x1 - x0) * t, 0.36, z0 + (z1 - z0) * t, ry)]); } };
    panelRun(-iW / 2, -iD / 2 + 0.01, iW / 2, -iD / 2 + 0.01, 0); panelRun(iW / 2 - 0.01, -iD / 2, iW / 2 - 0.01, iD / 2, -Math.PI / 2); panelRun(-iW / 2 + 0.01, iD / 2, -iW / 2 + 0.01, -iD / 2, Math.PI / 2);
    panelRun(-iW / 2, iD / 2 - 0.01, -DOOR.w / 2 - 0.2, iD / 2 - 0.01, Math.PI); panelRun(DOOR.w / 2 + 0.2, iD / 2 - 0.01, iW / 2, iD / 2 - 0.01, Math.PI);
    addT(pnl, panelM, { noCast: true });
    // потолок: деревянные кессоны, балки, световая ниша с мандалой
    const ceilM = S({ color: 0xffffff, map: tpTex(TPA.woodD, [6, 3]), roughness: 0.5, side: THREE.DoubleSide }); warmInside(ceilM, 0.75);
    const cl = new THREE.Mesh(new THREE.PlaneGeometry(iW, iD), ceilM); cl.rotation.x = Math.PI / 2; cl.position.y = WH - 0.02; T.add(cl);
    const beams = [], cove = [];
    for (let i = -5; i <= 5; i++) beams.push([box, tpM4(i * 2.2, WH - 0.2, 0, 0, 0.26, 0.36, iD)]);
    for (let j = -2; j <= 2; j++) beams.push([box, tpM4(0, WH - 0.32, j * 2.6, 0, iW, 0.22, 0.2)]);
    beams.push([box, tpM4(0, WH - 0.5, -iD / 2 + 0.2, 0, iW, 0.3, 0.3)]); beams.push([box, tpM4(0, WH - 0.5, iD / 2 - 0.2, 0, iW, 0.3, 0.3)]);
    beams.push([box, tpM4(iW / 2 - 0.2, WH - 0.5, 0, 0, 0.3, 0.3, iD)]); beams.push([box, tpM4(-iW / 2 + 0.2, WH - 0.5, 0, 0, 0.3, 0.3, iD)]);
    cove.push([box, tpM4(0, WH - 0.67, -iD / 2 + 0.36, 0, iW - 0.5, 0.03, 0.03)]); cove.push([box, tpM4(0, WH - 0.67, iD / 2 - 0.36, 0, iW - 0.5, 0.03, 0.03)]);
    cove.push([box, tpM4(iW / 2 - 0.36, WH - 0.67, 0, 0, 0.03, 0.03, iD - 0.5)]); cove.push([box, tpM4(-iW / 2 + 0.36, WH - 0.67, 0, 0, 0.03, 0.03, iD - 0.5)]);
    tpUVWorld(addT(beams, mWood), 1); addT(cove, mLed, { noCast: true });
    const md = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), S({ color: 0xffffff, map: tpTex(TPA.mandD), normalMap: hd ? tpTex(TPA.mandN) : null, roughness: 0.45, emissive: 0x6a3a10, emissiveIntensity: hd ? 0.55 : 0.4, emissiveMap: tpTex(TPA.mandD) }));
    md.rotation.x = Math.PI / 2; md.position.set(0, WH - 0.04, 0.4); T.add(md);
    const mr = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.05, 6, 64), mLed); mr.rotation.x = Math.PI / 2; mr.position.set(0, WH - 0.08, 0.4); T.add(mr);
    // алтарь: помост, ниша-арка, шторы, ОМ, статуя, свечи, цветы
    const az = -iD / 2, alt = [];
    alt.push([box, tpM4(0, 0.18, az + 1.25, 0, 5.4, 0.36, 2.5)]); alt.push([box, tpM4(0, 0.42, az + 0.85, 0, 3.6, 0.12, 1.6)]);
    tpUVWorld(addT(alt, mMarb), 1);
    const niche = new THREE.Mesh(tpHalfDisc(1.0), S({ color: 0xffdcae, emissive: 0xffb060, emissiveIntensity: hd ? 0.9 : 0.6 })); niche.scale.set(2.3, 2.3, 1); niche.position.set(0, 3.0, az + 0.02); T.add(niche);
    const nb = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.0), S({ color: 0xffdcae, emissive: 0xffb060, emissiveIntensity: hd ? 0.75 : 0.5 })); nb.position.set(0, 1.5, az + 0.015); T.add(nb);
    addT([[tpRingGeo(0, 0, 4.6, 3.0, 0.3, 0.25), tpM4(0, 0, az + 0.12)]], mWall);
    { const halo = new THREE.Mesh(new THREE.CircleGeometry(1.75, 48), new THREE.MeshBasicMaterial({ map: tpTex(TPA.inlay), color: 0xffc070, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
      halo.material.toneMapped = false; halo.position.set(0, 2.05, az + 0.05); T.add(halo); }
    const om = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: tpTex(TPA.om), color: 0xffc860, transparent: true, depthWrite: false }));
    om.material.toneMapped = false; om.position.set(0, 4.15, az + 0.06); T.add(om);
    { const p = T.localToWorld(new THREE.Vector3(0, 4.15, az + 0.3)); glow(p.x, p.y, p.z, 2.6, 0.7); }
    // статуя: рельеф по картинке, на постаменте
    {
      const B = TPA.bud, p16 = new Int16Array(owB64(B.p)), pos = new Float32Array(p16.length); for (let i = 0; i < p16.length; i++) pos[i] = p16[i] / 10000;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(owB64(B.uv)), 2, true));
      g.setIndex(new THREE.BufferAttribute(B.big ? new Uint32Array(owB64(B.i)) : new Uint16Array(owB64(B.i)), 1)); g.computeVertexNormals();
      const tex = tpTex(TPA.buddha); tex.flipY = true;
      const sm = hd ? new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.18, envMapIntensity: 1.1, emissive: lin(0x5a3412), emissiveMap: tex, emissiveIntensity: 0.35 })
        : new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x3a2008, emissiveMap: tex });
      const st = new THREE.Mesh(g, sm); const H = 2.5; st.scale.set(H, H, H); st.position.set(0, 0.48, az + 1.0); st.castShadow = true; T.add(st); TP.statue = st;
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.1, 32), mGold); pl.position.set(0, 0.5, az + 1.0); T.add(pl);
    }
    // свечи
    const cdl = [], fla = [], cg = new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8), fg = new THREE.SphereGeometry(0.025, 6, 4);
    for (let i = 0; i < 14; i++) { const x = -2.4 + (i % 7) * 0.8 + (i > 6 ? 0.4 : 0), z = az + 2.2 + (i > 6 ? 0.25 : 0); cdl.push([cg, tpM4(x, 0.44, z)]); fla.push([fg, tpM4(x, 0.56, z, 0, 1, 1.8, 1)]); const p = T.localToWorld(new THREE.Vector3(x, 0.58, z)); glow(p.x, p.y, p.z, 0.45, 0.9); }
    addT(cdl, S({ color: 0xf6efe4, roughness: 0.6, emissive: 0x402010, emissiveIntensity: 0.3 })); addT(fla, mLed, { noCast: true });
    // шторы: у окон и у ниши
    {
      const L = [], mk = (w, h, folds) => { const g = new THREE.PlaneGeometry(w, h, folds * 4, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x / w * folds * Math.PI * 2) * 0.06 * (0.6 + 0.4 * (0.5 - y / h))); } g.computeVertexNormals(); return g; };
      const cw = mk(0.55, 3.6, 3);
      const winIn = (mat) => { [-1, 1].forEach((sd) => L.push([cw, mat.clone().multiply(tpM4(sd * (WIN.w / 2 + 0.12), 2.35, -0.32))])); };
      frontX.forEach((x) => winIn(tpM4(x, 0, hD))); backX.forEach((x) => winIn(tpM4(-x, 0, -hD, Math.PI)));
      sideZ.forEach((z) => { winIn(tpM4(hW, 0, z, Math.PI / 2)); winIn(tpM4(-hW, 0, z, -Math.PI / 2)); });
      const big = mk(1.1, 4.6, 5); [-1, 1].forEach((sd) => L.push([big, tpM4(sd * 2.75, 2.75, az + 0.35, sd * 0.25)]));
      const cm = hd ? new THREE.MeshStandardMaterial({ color: lin(0xfff6ea), roughness: 0.95, transparent: true, opacity: 0.55, side: THREE.DoubleSide, emissive: lin(0x5a3a20), emissiveIntensity: 0.35, depthWrite: false })
        : new THREE.MeshLambertMaterial({ color: 0xfff6ea, transparent: true, opacity: 0.55, side: THREE.DoubleSide, emissive: 0x3a2410, depthWrite: false });
      addT(L, cm, { noCast: true, order: 1 });
    }
    // коврики с валиками и полотенцами
    {
      const mats = [], bol = [], tow = [], mg = new THREE.PlaneGeometry(0.62, 1.83); mg.rotateX(-Math.PI / 2);
      const bg = new THREE.CylinderGeometry(0.13, 0.13, 0.62, 14); bg.rotateZ(Math.PI / 2); const tg = new THREE.BoxGeometry(0.34, 0.05, 0.24);
      for (let sd = -1; sd <= 1; sd += 2) for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        const x = sd * (1.6 + c * 1.15), z = -1.3 + r * 2.15;
        if (Math.abs(x) > iW / 2 - 0.8) continue;
        mats.push([mg, tpM4(x, 0.01, z)]); bol.push([bg, tpM4(x, 0.14, z + 1.0)]); tow.push([tg, tpM4(x, 0.035, z + 0.62)]);
      }
      addT(mats, S({ color: 0xffffff, map: tpTex(TPA.matD), roughness: 0.9, side: THREE.DoubleSide }), { noCast: true });
      addT(bol, S({ color: 0xefe4d2, roughness: 0.9 })); addT(tow, S({ color: 0xfaf6ef, roughness: 0.95 }));
    }
    // подвесные фонари: металлический ажур поверх светящейся колбы
    {
      const shell = [], core = [], chain = [], caps = [];
      const lanternAt = (x, y, z, s) => {
        const sg = new THREE.CylinderGeometry(0.32 * s, 0.26 * s, 0.75 * s, 8, 1, true), cg2 = new THREE.CylinderGeometry(0.27 * s, 0.22 * s, 0.68 * s, 8);
        shell.push([sg, tpM4(x, y, z)]); core.push([cg2, tpM4(x, y, z)]);
        caps.push([new THREE.ConeGeometry(0.36 * s, 0.3 * s, 8), tpM4(x, y + 0.52 * s, z)]); caps.push([new THREE.ConeGeometry(0.28 * s, 0.24 * s, 8), tpM4(x, y - 0.5 * s, z, 0, 1, 1, 1, Math.PI)]);
        chain.push([new THREE.CylinderGeometry(0.012, 0.012, WH - (y + 0.6 * s), 4), tpM4(x, (WH + y + 0.6 * s) / 2, z)]);
        const p = T.localToWorld(new THREE.Vector3(x, y, z)); glow(p.x, p.y, p.z, 2.2 * s, 0.75);
      };
      lanternAt(0, 3.9, 0.4, 1.3); lanternAt(0, 3.3, 3.8, 1.1); lanternAt(0, 3.3, -3.2, 1.1);
      [-1, 1].forEach((sd) => [-3.6, 0, 3.6].forEach((z) => lanternAt(sd * 7.2, 3.6, z, 0.9)));
      const shM = S({ color: 0xc8963c, metalness: 0.9, roughness: 0.35, map: tpTex(TPA.lantern, [3, 2]), alphaTest: 0.5, side: THREE.DoubleSide });
      if (hd) { shM.alphaMap = null; }
      addT(shell, shM, { noCast: true }); addT(core, new THREE.MeshBasicMaterial({ color: 0xffc070 }), { noCast: true }); addT(caps, mGold, { noCast: true }); addT(chain, mGold, { noCast: true });
    }
    // кадки с растениями у алтаря и у входа, чаши с лотосами
    {
      const pots = [], urnPts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; urnPts.push(new THREE.Vector2(0.16 + 0.3 * Math.sin(Math.PI * (0.2 + 0.7 * t)), t * 0.7)); }
      const urnG = new THREE.LatheGeometry(urnPts, 18), bl = [];
      [[-5.2, az + 1.0], [5.2, az + 1.0], [-3.4, az + 1.0], [3.4, az + 1.0], [-10.8, iD / 2 - 1.0], [10.8, iD / 2 - 1.0], [-10.8, az + 1.0], [10.8, az + 1.0]].forEach((p, i) => {
        pots.push([urnG, tpM4(p[0], 0, p[1], 0, 1.2, 1.2, 1.2)]);
        const w = T.localToWorld(new THREE.Vector3(p[0], 0.75, p[1])); bl.push({ x: w.x, y: w.y, z: w.z, k: i % 3, s: 0.62 });
      });
      const bowlPts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; bowlPts.push(new THREE.Vector2(0.15 + 0.55 * Math.sin(Math.PI / 2 * t), t * 0.45)); }
      const bowlG = new THREE.LatheGeometry(bowlPts, 22), lotusP = [], pads = [], water = [];
      [[-2.6, iD / 2 - 1.3], [2.6, iD / 2 - 1.3]].forEach((p) => {
        pots.push([bowlG, tpM4(p[0], 0, p[1])]); water.push([new THREE.CircleGeometry(0.66, 24), tpM4(p[0], 0.4, p[1], 0, 1, 1, 1, -Math.PI / 2)]);
        for (let k = 0; k < 3; k++) {
          const lx = p[0] + Math.cos(k * 2.1) * 0.3, lz = p[1] + Math.sin(k * 2.1) * 0.3;
          pads.push([new THREE.CircleGeometry(0.16, 12), tpM4(lx, 0.41, lz, 0, 1, 1, 1, -Math.PI / 2)]);
          for (let j = 0; j < 8; j++) lotusP.push([new THREE.SphereGeometry(0.09, 6, 4), tpM4(lx + Math.cos(j * 0.785) * 0.05, 0.47, lz + Math.sin(j * 0.785) * 0.05, j * 0.785, 0.5, 1.2, 0.9, 0.5)]);
        }
      });
      addT(pots, S({ color: 0xece0cc, map: tpTex(TPA.panelD, [3, 1]), roughness: 0.6 }));
      addT(water, S({ color: 0x2e5b56, roughness: 0.1, metalness: 0.2 }), { noCast: true }); addT(pads, S({ color: 0x3f7a35, roughness: 0.6, side: THREE.DoubleSide }), { noCast: true });
      addT(lotusP, S({ color: 0xf4a6c8, roughness: 0.6, emissive: 0x401020, emissiveIntensity: 0.3 }), { noCast: true });
      if (typeof ahdImpostors === 'function') owSafe('храм-растения', () => root.add(ahdImpostors(AHD.bushAt, AHD.bushM, 256, 4, bl)));
    }
  }
  root.traverse((o) => { if (o.isMesh && o.geometry && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); });
  TP.root = root; TP.ready = true;
}
function templeInit() { if (TP.ready) return; templeBuild(); }
owSafe('храм', templeInit);
