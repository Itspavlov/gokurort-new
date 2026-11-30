// ================= КАРТИНГ HD: трибуна (процедурно): бетонные ярусы, кресла, лестница, перила, навес на балках =================
// Стоит на платформе (struct) — прямоугольник arM.deck: x0,x1,z0,z1, высота пола. Зрители смотрят на трассу (в сторону -x).
function ahdStand() {
  const D = arM.deck, X0 = D[0] + 0.15, X1 = D[1] - 0.25, Z0 = D[2] + 1.6, Z1 = D[3] - 1.6, Y0 = D[4] + 0.02;
  const grp = new THREE.Group();
  const merge = (list) => {   // [geometry, matrix] -> одна геометрия
    let n = 0; list.forEach(([g]) => { n += (g.index ? g.index.count : g.attributes.position.count); });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0; const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    list.forEach(([g0, m]) => {
      const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv; nm.getNormalMatrix(m);
      for (let i = 0; i < p.count; i++, o++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m); P[o * 3] = v.x; P[o * 3 + 1] = v.y; P[o * 3 + 2] = v.z;
        v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); N[o * 3] = v.x; N[o * 3 + 1] = v.y; N[o * 3 + 2] = v.z;
        if (u) { U[o * 2] = u.getX(i); U[o * 2 + 1] = u.getY(i); }
      }
    });
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.BufferAttribute(U, 2)); G.computeBoundingSphere(); return G;
  };
  const M4 = (x, y, z, ry, sx, sy, sz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), new THREE.Vector3(sx || 1, sy || 1, sz || 1));
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 10, 1);
  // текстуры: бетон (шум + швы), профлист (полосы в карте нормалей)
  const tx = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g, w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const conc = tx(256, 256, (g, w, h) => { g.fillStyle = '#9a9894'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const l = 120 + Math.random() * 60 | 0; g.fillStyle = `rgba(${l},${l},${l - 4},0.18)`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } for (let i = 0; i < 14; i++) { const l = 110 + Math.random() * 40 | 0; g.fillStyle = `rgba(${l},${l},${l},0.12)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 0, 7); g.fill(); } g.fillStyle = 'rgba(60,60,60,.35)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); });
  const corr = tx(64, 64, (g, w, h) => { for (let x = 0; x < w; x++) { const s = Math.sin(x / w * Math.PI * 2 * 4); const nx = 128 + s * 90 | 0; g.fillStyle = `rgb(${nx},128,255)`; g.fillRect(x, 0, 1, h); } });
  const hd = GFX.hd, S = (o) => hd ? new THREE.MeshStandardMaterial(Object.assign({ metalness: 0, roughness: 0.8 }, o)) : new THREE.MeshLambertMaterial({ color: o.color, map: o.map || null });
  const mConc = S({ color: 0xffffff, map: conc, roughness: 0.92 }), mSteel = S({ color: 0xc9ccd0, metalness: 0.85, roughness: 0.35 }), mDark = S({ color: 0x2a2d31, metalness: 0.6, roughness: 0.45 });
  const mRoof = S({ color: 0x8d9298, metalness: 0.75, roughness: 0.42, normalMap: hd ? corr : null }), mLamp = hd ? new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 1.2, roughness: 0.3 }) : new THREE.MeshBasicMaterial({ color: 0xfff4e0 });
  const mSeat = hd ? new THREE.MeshPhysicalMaterial({ color: 0xc8141e, roughness: 0.38, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.2, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ color: 0xc8141e, side: THREE.DoubleSide });
  if (hd) [mSeat, mSteel, mDark, mRoof].forEach((m) => m.color.convertSRGBToLinear());
  const mGlass = hd ? new THREE.MeshPhysicalMaterial({ color: 0x9fb7c4, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28, envMapIntensity: 1.4, side: THREE.DoubleSide, depthWrite: false }) : new THREE.MeshLambertMaterial({ color: 0x9fb7c4, transparent: true, opacity: 0.3 });
  // --- ярусы ---
  const ROWS = 6, RD = (X1 - X0 - 1.6) / ROWS, RH = 0.42, AIS = 1.3, ZM = (Z0 + Z1) / 2;
  const cL = [], sL = [], dL = [], lampL = [], glL = [], roofL = [];
  cL.push([box, M4((X0 + X1) / 2, Y0 + 0.1, (Z0 + Z1) / 2, 0, X1 - X0, 0.2, Z1 - Z0 + 0.4)]);   // пол
  for (let r = 0; r < ROWS; r++) {
    const xa = X0 + 1.2 + r * RD, h = (r + 1) * RH;
    cL.push([box, M4(xa + (X1 - xa) / 2, Y0 + h / 2, ZM, 0, X1 - xa, h, Z1 - Z0)]);
  }
  // кресла: сиденье + спинка (скруглённые), на ножке; по рядам, проход по центру
  const seatG = (() => {   // сиденье, спинка с наклоном назад (к +x), ножка; смотрит в -x
    const pan = new THREE.BoxGeometry(0.42, 0.05, 0.44), back = new THREE.BoxGeometry(0.05, 0.46, 0.44), lip = new THREE.BoxGeometry(0.05, 0.05, 0.44), leg = new THREE.BoxGeometry(0.06, 0.4, 0.08);
    const bm = new THREE.Matrix4().compose(new THREE.Vector3(0.22, 0.67, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.18)), new THREE.Vector3(1, 1, 1));
    return merge([[pan, M4(0, 0.42, 0)], [back, bm], [lip, M4(-0.2, 0.44, 0)], [leg, M4(0.08, 0.2, 0)]]);
  })();
  const seats = [];
  for (let r = 0; r < ROWS; r++) {
    const xa = X0 + 1.2 + r * RD + RD * 0.42, ya = Y0 + (r + 1) * RH;
    for (let z = Z0 + 0.45; z < Z1 - 0.3; z += 0.56) { if (Math.abs(z - ZM) < AIS / 2 + 0.2) continue; seats.push([xa, ya, z]); }
  }
  const seatIM = new THREE.InstancedMesh(seatG, mSeat, seats.length), Dm = new THREE.Object3D();
  seats.forEach((s, i) => { Dm.position.set(s[0], s[1], s[2]); Dm.rotation.set(0, 0, 0); Dm.updateMatrix(); seatIM.setMatrixAt(i, Dm.matrix); });
  seatIM.instanceMatrix.needsUpdate = true; seatIM.castShadow = true; seatIM.receiveShadow = true; seatIM.frustumCulled = false; grp.add(seatIM);
  // лестница по центру: ступени по 2 на ярус
  for (let r = 0; r < ROWS * 2; r++) { const xa = X0 + 1.2 + r * RD / 2, h = (r + 1) * RH / 2; cL.push([box, M4(xa + RD / 4, Y0 + h / 2 + 0.01, ZM, 0, RD / 2, h, AIS)]); }
  // перила: трубы (поручень, стойки) спереди, у прохода, по бокам; спереди — стеклянный бортик
  const tube = (x0, y0, z0, x1, y1, z1, r) => { const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), d = b.clone().sub(a), L = d.length(); const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(r, L, r)); sL.push([cyl, m]); };
  const xf = X0 + 0.25, yt = Y0 + 1.05;
  tube(xf, yt, Z0, xf, yt, Z1, 0.03); tube(xf, Y0 + 0.2, Z0, xf, Y0 + 0.2, Z1, 0.02);
  for (let z = Z0; z <= Z1 + 0.01; z += 1.6) tube(xf, Y0 + 0.2, z, xf, yt, z, 0.025);
  glL.push([box, M4(xf + 0.03, Y0 + 0.62, ZM, 0, 0.02, 0.8, Z1 - Z0)]);
  [Z0, Z1].forEach((z) => { tube(X0 + 0.25, yt, z, X1, Y0 + ROWS * RH + 1.05, z, 0.03); for (let x = X0 + 1.2; x < X1; x += 1.5) { const yb = Y0 + Math.max(0.2, Math.ceil((x - X0 - 1.2) / RD) * RH); tube(x, yb, z, x, yb + 1.0, z, 0.022); } });
  [-1, 1].forEach((sd) => { const z = ZM + sd * (AIS / 2 + 0.05); tube(X0 + 1.2, Y0 + RH + 0.95, z, X1 - 0.3, Y0 + ROWS * RH + 0.95, z, 0.028); for (let r = 0; r <= ROWS; r += 2) { const x = X0 + 1.2 + r * RD, yb = Y0 + r * RH; tube(x, yb, z, x, yb + 0.95, z, 0.022); } });
  // задняя стена: бетон до навеса, по верху — стекло
  const YT = Y0 + ROWS * RH, YR1 = YT + 3.1, YR0 = YT + 2.4;   // навес: сзади выше, спереди ниже
  cL.push([box, M4(X1 - 0.12, YT + 1.0, ZM, 0, 0.24, 2.0, Z1 - Z0 + 0.4)]);
  glL.push([box, M4(X1 - 0.12, YT + 2.55, ZM, 0, 0.04, 1.1, Z1 - Z0)]);
  // навес: колонны сзади (двутавр), консольные балки, кровля из профлиста, светильники снизу
  const XR0 = X0 - 0.6, nC = Math.max(3, Math.round((Z1 - Z0) / 5)), roofLen = Math.hypot(X1 - XR0, YR1 - YR0), ang = Math.atan2(YR1 - YR0, X1 - XR0);
  for (let i = 0; i <= nC; i++) {
    const z = Z0 - 0.2 + (Z1 - Z0 + 0.4) * i / nC;
    dL.push([box, M4(X1 + 0.15, (Y0 + YR1) / 2, z, 0, 0.26, YR1 - Y0, 0.18)]);            // колонна
    const mb = new THREE.Matrix4().compose(new THREE.Vector3((XR0 + X1) / 2, (YR0 + YR1) / 2 - 0.22, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, ang)), new THREE.Vector3(roofLen + 0.4, 0.34, 0.16));
    dL.push([box, mb]);                                                                    // балка
    const st = new THREE.Matrix4().compose(new THREE.Vector3(X1 - 1.6, YR1 - 1.15, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.95)), new THREE.Vector3(2.6, 0.12, 0.1));
    dL.push([box, st]);                                                                    // подкос
  }
  const rm = new THREE.Matrix4().compose(new THREE.Vector3((XR0 + X1) / 2 + 0.1, (YR0 + YR1) / 2, ZM), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, ang)), new THREE.Vector3(roofLen + 0.6, 0.06, Z1 - Z0 + 1.2));
  roofL.push([box, rm]);
  for (let i = 0; i < nC; i++) { const z = Z0 + (Z1 - Z0) * (i + 0.5) / nC; [0.3, 0.65].forEach((f) => { const x = XR0 + (X1 - XR0) * f, y = YR0 + (YR1 - YR0) * f - 0.1; lampL.push([box, M4(x, y, z, 0, 0.16, 0.05, 2.6)]); }); }
  const add = (L, m, cast) => { if (!L.length) return; const ms = new THREE.Mesh(merge(L), m); ms.castShadow = !!cast; ms.receiveShadow = true; ms.frustumCulled = false; grp.add(ms); return ms; };
  const cm = add(cL, mConc, true); if (cm && hd) { const u = cm.geometry.attributes.uv, p = cm.geometry.attributes.position, n = cm.geometry.attributes.normal; for (let i = 0; i < u.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); u.setXY(i, (ax > 0.5 ? p.getZ(i) : p.getX(i)) / 2.2, (ay > 0.5 ? p.getZ(i) : p.getY(i)) / 2.2); } }
  add(sL, mSteel, true); add(dL, mDark, true); add(lampL, mLamp, false); add(glL, mGlass, false);
  const rf = add(roofL, mRoof, true); if (rf && hd) { const u = rf.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 6, u.getY(i) * 20); }
  return grp;
}
