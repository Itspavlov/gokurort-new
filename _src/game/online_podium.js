// ================= ОНЛАЙН: ПОДИУМ, МЫШОНОК, БУКЕТ РОЗ (церемония после заезда) =================
const MRD = __MRDATA__;
const MRQ = 5000;
// Подиум стоит на траве справа от трибуны (координаты арены). Смотрит на трассу (в сторону −X).
const POD = { cx: 24.6, cz: 13.0, d: 1.5, st: [
  { dz: 0, w: 1.45, h: 0.74, n: '1', c: 0xf2c230 },
  { dz: -1.4, w: 1.35, h: 0.5, n: '2', c: 0xc9d1d9 },
  { dz: 1.4, w: 1.35, h: 0.32, n: '3', c: 0xc98a4b }] };
const CER = { ready: false, dead: false, on: false, lock: false, brake: false, t: 0, win: -1, arr: -1, me: null, okG: null, mouse: null, bq: null, grp: null,
  m: { ph: 0, t: 0, wi: 0, x: 0, z: 0, yaw: 0, back: false }, given: false, givenT: 0, lastT: 0, py: [0, 0], danced: false, burstDone: false };
const CAMC = { w: 0, init: false, p: null, l: null, tp: null, tl: null, pn: null, ln: null, dir: null };
// W: путь мышонка от калитки к подиуму (локальные координаты арены)
const CER_W = [[32.0, 7.5], [22.4, 8.6], [POD.cx - 1.4, POD.cz]];
const MSC = 2.0, BSC = 1.0;   // зверёк крупнее вдвое
// позы: букет в сгибе левой руки, правая поддерживает стебли («hold») и «нюхает» («sniff»); кости героя и напарника подобраны отдельно
const CPOSE = __CPOSE__;
const CPB = { hB: [-0.05, 0.17, 0.17], sB: [0.0, 0.15, 0.48], hA: [0.75, 0.62, 0.12], sA: [0.0, 0.93, -0.37] };
(function () { ['hA', 'sA'].forEach((k) => { const a = CPB[k], l = Math.hypot(a[0], a[1], a[2]); a[0] /= l; a[1] /= l; a[2] /= l; }); })();

function cerPodH(lx, lz) {
  for (let i = 0; i < POD.st.length; i++) { const s = POD.st[i]; if (Math.abs(lx - POD.cx) < POD.d / 2 + 0.12 && Math.abs(lz - (POD.cz + s.dz)) < s.w / 2 + 0.05) return s.h; }
  return 0;
}
function mrMesh(d, mat) {
  const p16 = new Int16Array(owB64(d.p)), pos = new Float32Array(p16.length);
  for (let i = 0; i < p16.length; i++) pos[i] = p16[i] / MRQ;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(owB64(d.n)), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(owB64(d.uv)), 2, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(owB64(d.i)), 1));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = true; return m;
}
function cerPlaque(n, col) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fbf3ea'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#' + ('000000' + col.toString(16)).slice(-6); g.fillRect(0, 0, 128, 14); g.fillRect(0, 114, 128, 14);
  g.fillStyle = '#c0213b'; g.font = 'bold 92px Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 64, 66);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function cerInit() {
  if (CER.ready) return;
  const grp = new THREE.Group(); grp.position.set(AR.ax + POD.cx, AR.plateY, AR.az + POD.cz);
  POD.st.forEach((s) => {
    const side = new THREE.MeshLambertMaterial({ color: 0xfbf3ea }), top = new THREE.MeshLambertMaterial({ color: s.c }), pl = new THREE.MeshLambertMaterial({ map: cerPlaque(s.n, s.c) });
    const m = new THREE.Mesh(new THREE.BoxGeometry(POD.d, s.h, s.w), [side, pl, top, side, side, side]);
    m.position.set(0, s.h / 2, s.dz); m.castShadow = true; m.receiveShadow = true; grp.add(m);
  });
  // красная дорожка перед подиумом
  const rg = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 5.0), new THREE.MeshLambertMaterial({ color: 0xc0213b }));
  rg.rotation.x = -Math.PI / 2; rg.position.set(-POD.d / 2 - 1.15, 0.012, 0); rg.receiveShadow = true; grp.add(rg);
  scene.add(grp); CER.grp = grp;
  const mt = new THREE.MeshLambertMaterial({ map: arTex(MRD.mouse.tex, 4) }), bt = new THREE.MeshLambertMaterial({ map: arTex(MRD.rose.tex, 4), side: THREE.DoubleSide });
  const mg = new THREE.Group(), mm = mrMesh(MRD.mouse.mesh, mt); mg.add(mm); mg.scale.setScalar(MSC); mg.visible = false; scene.add(mg); CER.mouse = { g: mg, m: mm };
  const bg = new THREE.Group(), bm = mrMesh(MRD.rose.mesh, bt); bg.add(bm); bg.scale.setScalar(BSC); bg.visible = false; scene.add(bg); CER.bq = { g: bg, m: bm };
    CAMC.p = new THREE.Vector3(); CAMC.l = new THREE.Vector3(); CAMC.tp = new THREE.Vector3(); CAMC.tl = new THREE.Vector3(); CAMC.pn = new THREE.Vector3(); CAMC.ln = new THREE.Vector3(); CAMC.dir = new THREE.Vector3();
  CER.ready = true;
}

// ---------- путь героя по сетке арены (BFS, обходит стены) ----------
function cerOkGrid() {
  if (CER.okG) return CER.okG;
  const MW = arM.MW, MH = arM.MH, ok = new Uint8Array(MW * MH), R = 2, c = AR.cls;
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    let g = 1;
    for (let b = -R; b <= R && g; b++) for (let a = -R; a <= R; a++) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= MW || jj >= MH || c[jj * MW + ii] === 0) { g = 0; break; } }
    ok[j * MW + i] = g;
  }
  CER.okG = ok; return ok;
}
function cerCell(lx, lz) { const MW = arM.MW, MH = arM.MH; return [Math.floor((lx - arM.bx0) / (arM.bx1 - arM.bx0) * MW), Math.floor((arM.bz1 - lz) / (arM.bz1 - arM.bz0) * MH)]; }
function cerWorld(i, j) { const MW = arM.MW, MH = arM.MH; return [arM.bx0 + (i + 0.5) * (arM.bx1 - arM.bx0) / MW, arM.bz1 - (j + 0.5) * (arM.bz1 - arM.bz0) / MH]; }
function cerNearOk(ok, i, j) {
  const MW = arM.MW, MH = arM.MH;
  for (let r = 0; r < 40; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
    if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
    const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < MW && jj < MH && ok[jj * MW + ii]) return [ii, jj];
  }
  return null;
}
function cerPath(x0, z0, x1, z1) {
  try {
    const ok = cerOkGrid(), MW = arM.MW, MH = arM.MH, n = MW * MH;
    const a = cerNearOk(ok, ...cerCell(x0, z0)), b = cerNearOk(ok, ...cerCell(x1, z1)); if (!a || !b) return [[x1, z1]];
    const nx = new Int32Array(n).fill(-2), q = new Int32Array(n); let qh = 0, qt = 0;
    const g = b[1] * MW + b[0]; nx[g] = -1; q[qt++] = g;
    const st = a[1] * MW + a[0];
    while (qh < qt && nx[st] === -2) {
      const k = q[qh++], i = k % MW, j = (k / MW) | 0;
      for (let s = 0; s < 8; s++) {
        const di = [1, -1, 0, 0, 1, 1, -1, -1][s], dj = [0, 0, 1, -1, 1, -1, 1, -1][s], ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= MW || nj >= MH) continue; const nk = nj * MW + ni; if (!ok[nk] || nx[nk] !== -2) continue;
        if (di && dj && (!ok[j * MW + ni] || !ok[nj * MW + i])) continue;
        nx[nk] = k; q[qt++] = nk;
      }
    }
    if (nx[st] === -2) return [[x1, z1]];
    const cells = []; for (let k = st; k >= 0; k = nx[k]) cells.push(k);
    // упрощение: прямая видимость по сетке
    const los = (k0, k1) => {
      const i0 = k0 % MW, j0 = (k0 / MW) | 0, i1 = k1 % MW, j1 = (k1 / MW) | 0, m = Math.max(Math.abs(i1 - i0), Math.abs(j1 - j0));
      for (let t = 0; t <= m; t++) { const ii = Math.round(i0 + (i1 - i0) * t / (m || 1)), jj = Math.round(j0 + (j1 - j0) * t / (m || 1)); if (!ok[jj * MW + ii]) return false; }
      return true;
    };
    const out = []; let cur = 0;
    while (cur < cells.length - 1) {
      let far = cur + 1; for (let k = Math.min(cells.length - 1, cur + 60); k > cur + 1; k--) { if (los(cells[cur], cells[k])) { far = k; break; } }
      const w = cerWorld(cells[far] % MW, (cells[far] / MW) | 0); out.push(w); cur = far;
    }
    out.push([x1, z1]); return out;
  } catch (e) { owErr('подиум-путь', e); return [[x1, z1]]; }
}

// ---------- запуск и завершение ----------
function cerStart(w) {
  if (!CER.ready || CER.dead || w < 0) return;
  CER.on = true; CER.t = 0; CER.win = w; CER.arr = -1; CER.given = false; CER.danced = false; CER.burstDone = false; CER.lock = false; CER.brake = false;
  CER.me = { ph: 'wait', t: 0, path: null, wi: 0, yaw: 0 }; CER.m = { ph: 0, t: 0, wi: 0, x: 0, z: 0, yaw: 0, back: false };
  CER.mouse.g.visible = false; CER.bq.g.visible = false; CER.py = [0, 0];
  RACE.doneT = 90;
}
function cerEnd() {
  if (!CER.on) return;
  CER.on = false; CER.lock = false; CER.brake = false; CER.mouse.g.visible = false; CER.bq.g.visible = false;
  try { if (S.udance && CER.win === KART.mine) stopDance(); } catch (e) {}
  try { S.cpose = null; S.cg = 0; vState.cpose = null; vState.cg = 0; } catch (e) {}
  if (S.mode === 'idle' || S.mode === 'walk') { S.clipRate = 0; }
  if (RACE.ph === 'done') RACE.doneT = Math.min(RACE.doneT, 0.3);
}
function cerHands(ch, out) {
  try {
    if (ch.rigged && ch.B && ch.B.RightHand && ch.B.LeftHand) {
      ch.root.updateMatrixWorld(true);
      const a = new THREE.Vector3().setFromMatrixPosition(ch.B.RightHand.node.matrixWorld), b = new THREE.Vector3().setFromMatrixPosition(ch.B.LeftHand.node.matrixWorld);
      out.copy(a).add(b).multiplyScalar(0.5); return out;
    }
  } catch (e) {}
  ch.root.getWorldPosition(out); out.y += 1.0; return out;
}
const cerTmpA = new THREE.Vector3(), cerTmpB = new THREE.Vector3(), cerQa = new THREE.Quaternion(), cerQb = new THREE.Quaternion(), cerUp = new THREE.Vector3(0, 1, 0), cerAx = new THREE.Vector3();
// где у победителя должен лежать букет: основание стеблей и ось (cs: 0 — в сгибе руки, 1 — у лица)
function cerBqTarget(ch, cs, pos, quat) {
  const hp = cerTmpB; let ok = false;
  try { const n = ch.rigged && ch.B && ch.B.Hips && ch.B.Hips.node; if (n) { ch.root.updateMatrixWorld(true); hp.setFromMatrixPosition(n.matrixWorld); ok = true; } } catch (e) {}
  if (!ok) { ch.root.getWorldPosition(hp); hp.y += 0.97; }
  const sc = ch.root.scale.y || 1, yw = ch.root.rotation.y, c = Math.cos(yw), s = Math.sin(yw), L = (a, b) => a + (b - a) * cs;
  const lx = L(CPB.hB[0], CPB.sB[0]), ly = L(CPB.hB[1], CPB.sB[1]), lz = L(CPB.hB[2], CPB.sB[2]);
  pos.set(hp.x + (lx * c + lz * s) * sc, hp.y + ly * sc, hp.z + (-lx * s + lz * c) * sc);
  cerAx.set(L(CPB.hA[0], CPB.sA[0]), L(CPB.hA[1], CPB.sA[1]), L(CPB.hA[2], CPB.sA[2])).normalize();
  quat.setFromUnitVectors(cerUp, cerAx); cerQa.setFromAxisAngle(cerUp, yw); quat.premultiply(cerQa);
  return pos;
}
// вес «нюханья»: поднимает букет к лицу, пара вдохов, возвращает в сгиб руки
function cerSniffW(t) {
  t -= 0.35; if (t < 0) return 0;
  const sm = (u) => u * u * (3 - 2 * u), bob = (x) => 1 - 0.12 * (0.5 - 0.5 * Math.cos((x - 0.7) * 9));
  if (t < 0.7) return sm(t / 0.7);
  if (t < 1.9) return bob(t);
  if (t < 2.8) return bob(1.9) * (1 - sm((t - 1.9) / 0.9));
  return 0;
}
function cerWalk(dt, tx, tz, sp) {
  const p = hero.root.position, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
  if (d < 0.12) return true;
  const st = Math.min(d, sp * dt); p.x += dx / d * st; p.z += dz / d * st; S.yaw = Math.atan2(dx, dz); S.mode = 'walk'; if (!S.clip) S.clipRate = walkRateOf(sp);
  return false;
}
function cerMe(dt) {
  const me = CER.me, M = KART.ks[KART.mine], isWin = CER.win === KART.mine; me.t += dt;
  if (me.ph === 'wait') {
    CER.brake = KART.mode === 'in';
    if (me.t > 2.6) {
      if (KART.mode === 'in' && Math.abs(M.v) < 0.9) kartExit();
      if (KART.mode === 'out' && hero.root.parent === scene) {
        CER.brake = false; CER.lock = true; input.x = input.y = 0; if (S.udance) stopDance();
        const zs = POD.cz + (isWin ? 0 : POD.st[1].dz), lx = hero.root.position.x - AR.ax, lz = hero.root.position.z - AR.az;
        me.path = cerPath(lx, lz, POD.cx - 1.75, zs); me.wi = 0; me.zs = zs; me.ph = 'walk'; me.t = 0;
      } else if (me.t > 14) { CER.brake = false; me.ph = 'free'; }
    }
  } else if (me.ph === 'walk') {
    const w = me.path[me.wi]; if (!w) { me.ph = 'step'; me.t = 0; return; }
    if (cerWalk(dt, AR.ax + w[0], AR.az + w[1], 3.4)) me.wi++;
    if (me.t > 30) me.ph = 'step';
  } else if (me.ph === 'step') {
    if (cerWalk(dt, AR.ax + POD.cx + 0.1, AR.az + me.zs, 2.4) || me.t > 6) { me.ph = 'turn'; me.t = 0; S.mode = 'idle'; if (!S.clip) S.clipRate = 0; }
  } else if (me.ph === 'turn') {
    S.yaw = lerpAngle(S.yaw, -Math.PI / 2, 1 - Math.exp(-7 * dt)); S.mode = 'idle'; if (!S.clip) S.clipRate = 0;
    if (me.t > 0.6) { me.ph = 'stand'; me.t = 0; if (isWin && CER.arr < 0) { CER.arr = CER.t; } }
  } else if (me.ph === 'stand') {
    if (!S.udance) { S.yaw = lerpAngle(S.yaw, -Math.PI / 2, 1 - Math.exp(-7 * dt)); S.mode = 'idle'; if (!S.clip) S.clipRate = 0; }
    // камера смотрит на подиум спереди
    if (performance.now() - (window.__camDragT || 0) > 1800) { camYaw = lerpAngle(camYaw, -Math.PI / 2, 1 - Math.exp(-1.8 * dt)); }
  }
}
function cerMouse(dt) {
  if (CER.arr < 0) return;
  const mt = CER.t - CER.arr, m = CER.m, mo = CER.mouse, bq = CER.bq, wy = AR.plateY, ch = CER.win === KART.mine ? hero : vendor, wst = ch === hero ? S : vState;
  if (m.ph === 0 && mt > 0.2) { m.ph = 1; m.t = 0; m.wi = 1; m.x = CER_W[0][0]; m.z = CER_W[0][1]; m.yaw = Math.atan2(CER_W[1][0] - m.x, CER_W[1][1] - m.z); mo.g.visible = true; bq.g.visible = true; }
  if (m.ph === 0) return;
  m.t += dt;
  let hop = 0, run = 0;
  const go = (path, wi, sp) => {
    const w = path[wi]; if (!w) return true;
    const dx = w[0] - m.x, dz = w[1] - m.z, d = Math.hypot(dx, dz);
    if (d < 0.1) { m.wi++; return false; }
    const st = Math.min(d, sp * dt); m.x += dx / d * st; m.z += dz / d * st; m.yaw = lerpAngle(m.yaw, Math.atan2(dx, dz), 1 - Math.exp(-12 * dt)); run = 1; return false;
  };
  const sm = (u) => u * u * (3 - 2 * u);
  let cg = 0, cs = 0;
  if (m.ph === 1) { if (go(CER_W, m.wi, 5.4)) { m.ph = 2; m.t = 0; } }
  else if (m.ph === 2) { m.yaw = lerpAngle(m.yaw, Math.PI / 2, 1 - Math.exp(-10 * dt)); if (m.t > 0.7) { m.ph = 3; m.t = 0; m.p0 = new THREE.Vector3(); bq.g.getWorldPosition(m.p0); m.q0 = bq.g.quaternion.clone(); } }
  else if (m.ph === 3) {   // передача букета: зверёк подбрасывает его по дуге, победитель принимает
    m.yaw = lerpAngle(m.yaw, Math.PI / 2, 1 - Math.exp(-10 * dt)); hop = Math.max(0, Math.sin(m.t * 9)) * 0.14;
    const u = Math.min(1, m.t / 1.15), e = sm(u); cg = sm(Math.min(1, m.t / 0.8));
    cerBqTarget(ch, 0, cerTmpA, cerQb);
    bq.g.position.set(m.p0.x + (cerTmpA.x - m.p0.x) * e, m.p0.y + (cerTmpA.y - m.p0.y) * e + Math.sin(Math.PI * u) * 0.55, m.p0.z + (cerTmpA.z - m.p0.z) * e);
    bq.g.quaternion.copy(m.q0).slerp(cerQb, e);
    if (u >= 1) {
      m.ph = 4; m.t = 0; CER.given = true; CER.givenT = T; audio.pop();
      try { burst(new V3(cerTmpA.x, cerTmpA.y + 0.3, cerTmpA.z), [0xff4f8b, 0xffd23f, 0xffffff, 0xe5304c], 40, 5); } catch (e2) {}
    }
  } else if (m.ph === 4) {   // радуется
    hop = Math.abs(Math.sin(m.t * 8)) * 0.45; m.yaw += dt * 5;
    if (m.t > 1.4) { m.ph = 5; m.t = 0; m.wi = CER_W.length - 2; m.back = true; }
  } else if (m.ph === 5) {   // убегает обратно
    const w = CER_W[m.wi];
    if (!w) { mo.g.visible = false; m.ph = 6; m.t = 0; }
    else { const dx = w[0] - m.x, dz = w[1] - m.z, d = Math.hypot(dx, dz); if (d < 0.15) m.wi--; else { const st = Math.min(d, 6.2 * dt); m.x += dx / d * st; m.z += dz / d * st; m.yaw = lerpAngle(m.yaw, Math.atan2(dx, dz), 1 - Math.exp(-12 * dt)); run = 1; } }
    if (m.wi < 0) { mo.g.visible = false; m.ph = 6; m.t = 0; }
  } else if (m.ph === 6) { if (m.t > 4.2) cerEnd(); }
  if (run) hop = Math.abs(Math.sin(T * 11)) * 0.3;
  mo.g.position.set(AR.ax + m.x, wy + hop, AR.az + m.z); mo.g.rotation.y = m.yaw; mo.g.rotation.z = run ? Math.sin(T * 11) * 0.09 : 0;
  mo.m.scale.set(1 + (run ? Math.sin(T * 22) * 0.03 : 0), 1 - (run ? Math.sin(T * 22) * 0.04 : 0), 1);
  if (m.ph === 1 || m.ph === 2) {   // букет в лапках зверька
    const s = Math.sin(m.yaw), c = Math.cos(m.yaw);
    bq.g.position.set(mo.g.position.x + s * 0.52, mo.g.position.y + 0.3, mo.g.position.z + c * 0.52); bq.g.quaternion.setFromAxisAngle(cerUp, m.yaw);
  }
  if (CER.given) {   // букет у победителя: лежит в согнутой руке, на время поднимается к лицу
    cg = 1; cs = cerSniffW(T - CER.givenT);
    cerBqTarget(ch, cs, bq.g.position, bq.g.quaternion);
  }
  if (!CER.on) return;
  // поза победителя считается у каждого игрока сама (по общему ходу церемонии) — по сети она не передаётся
  try {
    const P = ch.rigged && ch.all ? CPOSE[ch.all.length] : null;
    wst.cpose = P || null; wst.cg = P ? cg : 0; wst.cs = cs;
  } catch (e) {}
}
// ---------- съёмка: крупные планы ----------
function cerCam(dt) {
  if (!CER.ready || CER.dead) return;
  try {
    const C = CAMC, m = CER.m; let act = false;
    if (CER.on && CER.arr >= 0 && m.ph >= 1 && m.ph <= 5 && !(CER.given && T - CER.givenT > 6.5)) {
      const ch = CER.win === KART.mine ? hero : vendor, wy = AR.plateY, asp = Math.max(0.3, aspect || 1), wp = ch.root.position;
      const mx = AR.ax + m.x, mz = AR.az + m.z;
      if (m.ph === 1) {            // зверёк бежит с цветами: камера впереди него, крупно
        const dx = Math.sin(m.yaw), dz = Math.cos(m.yaw), dd = clamp(1.05 / (0.52 * asp), 3.1, 4.8);
        C.tp.set(mx + dx * dd + dz * 1.3, wy + 1.15, mz + dz * dd - dx * 1.3); C.tl.set(mx + dx * 0.2, wy + 0.95, mz + dz * 0.2); act = true;
      } else if (m.ph <= 3 && !CER.given) {   // передача: сбоку, виден и зверёк, и победитель
        const cx = (mx + wp.x) / 2, dd = clamp(1.45 / (0.52 * asp), 3.4, 7.4);
        C.tp.set(cx, wy + 1.55, AR.az + POD.cz + dd); C.tl.set(cx, wy + 1.35, AR.az + POD.cz); act = true;
      } else {                     // победитель нюхает букет: крупный план спереди-сбоку
        const dd = clamp(0.8 / (0.52 * asp), 2.1, 3.5), ph = cerPodH(wp.x - AR.ax, wp.z - AR.az);
        C.tp.set(wp.x - dd * 0.9, wy + ph + 1.75, wp.z + dd * 0.45); C.tl.set(wp.x, wy + ph + 1.4, wp.z); act = true;
      }
    }
    if (!act && C.w <= 0.001) { C.init = false; return; }
    camera.getWorldDirection(C.dir); C.pn.copy(camera.position); C.ln.copy(C.pn).addScaledVector(C.dir, 6);
    if (act && !C.init) { C.init = true; C.p.copy(C.pn); C.l.copy(C.ln); }
    if (act) { const k = 1 - Math.exp(-4.2 * dt); C.p.lerp(C.tp, k); C.l.lerp(C.tl, 1 - Math.exp(-6 * dt)); }
    C.w = clamp(C.w + (act ? 1 : -1) * dt * (act ? 1.6 : 1.1), 0, 1);
    const w = C.w * C.w * (3 - 2 * C.w);
    camera.position.lerpVectors(C.pn, C.p, w); C.dir.lerpVectors(C.ln, C.l, w); camera.lookAt(C.dir);
  } catch (e) { CER.dead = true; CAMC.w = 0; owErr('подиум-камера', e); }
}
function cerTick(dt) {
  if (!CER.ready || CER.dead) return;
  try {
    if (!CER.on) return;
    CER.t += dt;
    if (RACE.ph !== 'done') { cerEnd(); return; }
    if (CER.win !== KART.mine && CER.arr < 0 && vendor.root.parent === scene) {   // победитель — напарник: ждём, когда он встанет на подиум
      const lx = vendor.root.position.x - AR.ax, lz = vendor.root.position.z - AR.az;
      if (Math.abs(lx - POD.cx) < 0.9 && Math.abs(lz - POD.cz) < 0.7) CER.arr = CER.t + 0.6;
    }
    cerMe(dt); cerMouse(dt);
    if (CER.t > 70 || (CER.arr < 0 && CER.t > 28)) cerEnd();
  } catch (e) { CER.dead = true; CER.on = false; CER.lock = false; CER.brake = false; owErr('подиум', e); }
}
// после анимации героев: подъём на ступени
function cerPost() {
  if (!CER.ready || CER.dead) return;
  try {
    const dt = Math.min(0.1, Math.max(0, T - (CER.lastT || T))); CER.lastT = T; const k = 1 - Math.exp(-16 * dt);
    const av = [[hero, KART.mode === 'out' && hero.root.parent === scene], [vendor, vendor.root.parent === scene && ONLINE.pw !== 'kart' && ONLINE.pw !== 'car']];
    for (let i = 0; i < 2; i++) {
      const ch = av[i][0], p = ch.root.position;
      const on = av[i][1] && arInRect(p.x, p.z, 0) && Math.abs(p.x - AR.ax - POD.cx) < 4;
      const tg = on ? cerPodH(p.x - AR.ax, p.z - AR.az) : 0;
      CER.py[i] += (tg - CER.py[i]) * k;
      if (on || CER.py[i] > 0.01) { if (CER.py[i] < 0.004 && !tg) CER.py[i] = 0; p.y = AR.plateY + CER.py[i]; }
    }
  } catch (e) { CER.dead = true; owErr('подиум-пост', e); }
}
owSafe('подиум', cerInit);
