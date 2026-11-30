// ================= ХРАМ: МЕДИТАЦИЯ ВДВОЁМ — коврики, лотос, гвозди, чай, свечи, благовония, приглушённый свет, музыка =================
// Позы (в осях модели: x вперёд, y вверх, z вправо; углы в радианах, поверх позы покоя)
var TPOSE = {
  legs: { RightUpLeg: [-1.0, 0.25, 1.55], LeftUpLeg: [1.0, -0.25, 1.55], RightLeg: [0.0, 0, -2.5], LeftLeg: [0.0, 0, -2.5], RightFoot: [0, 0, 0.6], LeftFoot: [0, 0, 0.6] },
  rest: { RightArm: [-0.28, 0, 0.5], LeftArm: [0.28, 0, 0.5], RightForeArm: [0, 0, 0.7], LeftForeArm: [0, 0, 0.7] },
  body: { Spine: [0, 0, 0.07], Spine1: [0, 0, -0.02], Head: [0, 0, 0.06] },   // спина прямая, подбородок чуть вниз
  nails: { RightArm: [0.85, 0.5, 0.55], LeftArm: [-0.85, -0.5, 0.55], RightForeArm: [0, 0, 1.85], LeftForeArm: [0, 0, 1.85] },   // анджали-мудра: ладони у груди
  cup: { RightArm: [0.55, 0.3, 0.4], RightForeArm: [0, 0, 1.9] },          // чашка у груди
  sip: { RightArm: [0.55, 0.3, 0.8], RightForeArm: [0, 0, 2.35], Head: [0, 0, -0.15] },   // глоток
  pour: { Arm: [-0.45, 0, 0.95], ForeArm: [0, 0, 0.35] },
};
const TM = { st: 'free', mat: -1, t: 0, p0: null, p1: null, dur: 1, next: null, filled: false, ui: null, k: 0, base: null, glow: [], ready: false, cups: [], pot: null, potHome: null, cupHome: [], v: new THREE.Vector3(), q: new THREE.Quaternion() };
const TM_TRAY = () => [TP.x + 2.175, TP.cz - 1.05];
const tmMatW = (i) => [TP.x + 1.6 + i * 1.15, TP.cz - 1.3];
const tmNailW = (i) => [TP.x + 1.6 + i * 1.15, TP.cz - 2.95];
const tmIn = (x, z, m) => typeof TP !== 'undefined' && TP.ready && Math.abs(x - TP.x) < TP.W / 2 - (m || 0.3) && Math.abs(z - TP.cz) < TP.D / 2 - (m || 0.3);
const TM_SEAT = { lotus: 1, pour: 1, drink: 1 };
const tmSip = (t) => { const p = (t % 6.5) / 6.5; return p < 0.55 ? 0 : p < 0.68 ? (p - 0.55) / 0.13 : p < 0.86 ? 1 : p < 0.96 ? 1 - (p - 0.86) / 0.1 : 0; };
const tmPour = (t) => { const p = (t % 2.3) / 2.3; const reach = p < 0.25 ? p / 0.25 : p < 0.78 ? 1 : Math.max(0, 1 - (p - 0.78) / 0.22); const tilt = p < 0.32 ? 0 : p < 0.45 ? (p - 0.32) / 0.13 : p < 0.65 ? 1 : p < 0.75 ? 1 - (p - 0.65) / 0.1 : 0; return { reach, tilt, cup: t % 4.6 < 2.3 ? 0 : 1 }; };
// поза: вызывается из rigTargets для героя и для партнёра
function tpPose(A, st, T, m) {
  const P = TPOSE, ch = st === S ? hero : vendor, put = (o, k) => { for (const n in o) { const v = o[n]; A(n, v[0] * (k || 1), v[1] * (k || 1), v[2] * (k || 1)); } };
  const br = Math.sin(T * 1.1) * 0.025;   // медленное глубокое дыхание
  if (m === 'nails') {
    put(P.nails); A('Spine', 0, 0, -0.02); A('Head', 0, 0, 0.12); A('Hips', Math.sin(T * 0.7) * 0.02, 0, 0);   // лёгкое покачивание: держим равновесие
    return;
  }
  put(P.legs); put(P.body); A('Spine1', 0, 0, -br); A('Head', 0, 0, br * 0.5);
  if (m === 'lotus') { put(P.rest); return; }
  const left = ch && ch.root && ch.root.position.x > TM_TRAY()[0];   // поднос слева — работаем левой рукой
  if (m === 'pour') {
    const t = st === S ? (S.tpT || 0) : T, pr = tmPour(t), a = P.pour;
    const sd = left ? 'Left' : 'Right', sg = left ? -1 : 1, other = left ? 'Right' : 'Left';
    A(sd + 'Arm', sg * (a.Arm[0] - 0.3 * pr.reach), 0, a.Arm[2] * (0.45 + 0.55 * pr.reach)); A(sd + 'ForeArm', 0, 0, 0.9 - 0.55 * pr.reach); A(sd + 'Hand', sg * 0.6 * pr.tilt, 0, 0);
    A(other + 'Arm', -sg * 0.28, 0, 0.5); A(other + 'ForeArm', 0, 0, 0.7); A('Spine', 0, sg * 0.12 * pr.reach, 0.05 * pr.reach);
    return;
  }
  if (m === 'drink') {
    const t = st === S ? T : T + 2.2, s = tmSip(t), c = P.cup, q = P.sip;
    for (const n in c) { const a = c[n], b = q[n] || a; A(n, a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s); }
    A('Head', 0, 0, q.Head[2] * s); A('LeftArm', 0.28, 0, 0.5); A('LeftForeArm', 0, 0, 0.7);
  }
}
function templeCtlMode() { return TM.st === 'free' ? null : 'none'; }
function templeGuide() {
  if (TM.st === 'free') return null;
  const h = { lotus: 'Медитация. Можно выпить чаю или встать на гвозди.', drink: 'Пьём чай…', pour: 'Наливаем чай в обе чашки', nails: 'Стоим на гвоздях. Дыши ровно.' }[TM.st] || '';
  return { h, m: null };
}
function templeOnAct(d) { if (d && d[0] === 1) TM.filled = true; if (d && d[0] === 0) TM.filled = false; }
// ---------- кнопки ----------
function tmUI() {
  const app = document.getElementById('app') || document.body, box = document.createElement('div');
  box.id = 'tpUI'; box.style.cssText = 'position:absolute;right:max(30px,calc(env(safe-area-inset-right,0px) + 24px));bottom:222px;display:flex;flex-direction:column-reverse;gap:10px;z-index:7;pointer-events:none';
  const st = document.createElement('style'); st.textContent = '#tpUI button{pointer-events:auto;min-width:150px;height:52px;padding:0 22px;border-radius:999px;font-size:18px}#tpUI button[hidden]{display:none}@media (max-height:430px){#tpUI{bottom:110px!important;right:190px!important}#tpUI button{height:44px;min-width:130px}}';
  document.head.appendChild(st); app.appendChild(box);
  const B = {};
  [['med', 'Медитировать'], ['tea', '🍵 Чай'], ['nails', 'Гвозди'], ['off', 'Сойти'], ['up', 'Встать']].forEach(([k, t]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'glass'; b.textContent = t; b.hidden = true; box.appendChild(b); B[k] = b;
    b.addEventListener('click', (e) => { e.preventDefault(); try { audio.unlock(); } catch (x) {} b.blur(); tmPress(k); });
  });
  TM.ui = B;
}
const tmGo = (to, dur, next) => { const p = hero.root.position; TM.p0 = [p.x, p.z]; TM.p1 = to; TM.dur = dur; TM.t = 0; TM.next = next; TM.st = 'move'; };
function tmPress(k) {
  if (k === 'med' && TM.st === 'free') {
    if (S.udance) stopDance();
    const i = tmFreeMat(); if (i < 0) return; TM.mat = i; const w = tmMatW(i), p = hero.root.position;
    tmGo(w, Math.max(0.4, Math.hypot(w[0] - p.x, w[1] - p.z) / 1.7), 'lotus'); input.x = input.y = 0;
  } else if (k === 'tea' && (TM.st === 'lotus')) { if (TM.filled) TM.st = 'drink'; else { TM.st = 'pour'; TM.t = 0; } }
  else if (k === 'nails' && (TM.st === 'lotus' || TM.st === 'drink')) tmGo(tmNailW(TM.mat), 1.1, 'nails');
  else if (k === 'off' && TM.st === 'nails') tmGo(tmMatW(TM.mat), 1.1, 'lotus');
  else if (k === 'up' && TM.st !== 'free' && TM.st !== 'move') { TM.st = 'free'; S.mode = 'idle'; S.clip = null; S.clipRate = 0; if (!ONLINE.joined) ctl.mode = 'walk'; }
}
// свободный коврик рядом с героем (партнёр может сидеть на одном из двух)
function tmFreeMat() {
  const p = hero.root.position; let best = -1, bd = 1.4;
  for (let i = 0; i < 2; i++) {
    const w = tmMatW(i), d = Math.hypot(p.x - w[0], p.z - w[1]);
    const busy = ONLINE.peer && vendor.root.visible && vendor.root.parent === scene && Math.hypot(vendor.root.position.x - w[0], vendor.root.position.z - w[1]) < 0.7 && (TM_SEAT[vState.mode] || vState.mode === 'nails');
    if (!busy && d < bd) { bd = d; best = i; }
  }
  return best;
}
// ---------- предметы ----------
function tmBuild() {
  const hd = GFX.hd, lin = (c) => { const k = new THREE.Color(c); if (hd) k.convertSRGBToLinear(); return k; };
  const root = new THREE.Group(); scene.add(root); TM.root = root; const FY = TP.FY;
  const Mt = (o) => { if (hd) { const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.7, metalness: 0 }, o)); if (o.color !== undefined) m.color = lin(o.color); return m; } return new THREE.MeshLambertMaterial({ color: o.color !== undefined ? o.color : 0xffffff, map: o.map || null, side: o.side || THREE.FrontSide }); };
  // доски с гвоздями: по паре перед каждым из двух ковриков
  {
    const topT = tpTex(TPA.nailTop), sideT = tpTex(TPA.nailSide);
    const bm = [Mt({ map: sideT, roughness: 0.45 }), Mt({ map: sideT, roughness: 0.45 }), Mt({ map: topT, roughness: 0.4 }), Mt({ map: topT, roughness: 0.4 }), Mt({ map: sideT, roughness: 0.45 }), Mt({ map: sideT, roughness: 0.45 })];
    const bg = new THREE.BoxGeometry(0.2, 0.045, 0.42), spike = new THREE.ConeGeometry(0.0042, 0.034, 5); spike.translate(0, 0.017, 0);
    const list = [];
    for (let i = 0; i < 2; i++) { const w = tmNailW(i); [-0.13, 0.13].forEach((dx) => { const b = new THREE.Mesh(bg, bm); b.position.set(w[0] + dx, FY + 0.0225, w[1]); b.castShadow = true; b.receiveShadow = true; root.add(b); list.push([w[0] + dx, w[1]]); }); }
    const nx = 8, nz = 18, im = new THREE.InstancedMesh(spike, Mt({ color: 0xc8ccd2, metalness: 1, roughness: 0.28 }), list.length * nx * nz), D = new THREE.Object3D(); let n = 0;
    list.forEach(([x, z]) => { for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) { D.position.set(x - 0.075 + a * 0.15 / (nx - 1), FY + 0.045, z - 0.18 + c * 0.36 / (nz - 1)); D.updateMatrix(); im.setMatrixAt(n++, D.matrix); } });
    im.instanceMatrix.needsUpdate = true; root.add(im);
  }
  // поднос, чайник, две чашки
  {
    const tr = TM_TRAY(), tray = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.62), Mt({ map: tpTex(TPA.woodD), roughness: 0.4 })); tray.position.set(tr[0], FY + 0.015, tr[1]); tray.castShadow = true; tray.receiveShadow = true; root.add(tray);
    const cupT = tpTex(TPA.cupD); cupT.wrapS = THREE.RepeatWrapping;
    const cp = []; for (let i = 0; i <= 10; i++) { const t = i / 10; cp.push(new THREE.Vector2(t < 0.12 ? 0.022 + t * 0.1 : 0.03 + 0.012 * Math.sin(Math.PI * (t - 0.12) / 0.95) + t * 0.006, t * 0.072)); }
    const cupG = new THREE.LatheGeometry(cp, 22); { const u = cupG.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), 1 - u.getY(i)); }
    const cupM = hd ? new THREE.MeshPhysicalMaterial({ map: cupT, roughness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.4, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ map: cupT, side: THREE.DoubleSide });
    const teaM = hd ? new THREE.MeshPhysicalMaterial({ color: lin(0x6b4a14), roughness: 0.05, clearcoat: 1 }) : new THREE.MeshLambertMaterial({ color: 0x6b4a14 });
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group(), c = new THREE.Mesh(cupG, cupM); c.castShadow = true; g.add(c);
      const tea = new THREE.Mesh(new THREE.CircleGeometry(0.036, 18), teaM); tea.rotation.x = -Math.PI / 2; tea.position.y = 0.058; tea.visible = false; g.add(tea); g.userData.tea = tea;
      const hx = tr[0] + (i ? 0.08 : -0.08), hz = tr[1] - 0.18; g.position.set(hx, FY + 0.03, hz); root.add(g); TM.cups.push(g); TM.cupHome.push([hx, FY + 0.03, hz]);
    }
    // чайник: тело, крышка, носик, бамбуковая ручка с обмоткой
    const potT = tpTex(TPA.potD); potT.wrapS = THREE.RepeatWrapping;
    const pm = hd ? new THREE.MeshPhysicalMaterial({ map: potT, roughness: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.5 }) : new THREE.MeshLambertMaterial({ map: potT });
    const dark = Mt({ color: 0x4a3626, roughness: 0.6 }), bamboo = Mt({ color: 0xc8954a, roughness: 0.45 }), wrap = Mt({ color: 0xdcb878, roughness: 0.6 });
    const pot = new THREE.Group(), bp = []; for (let i = 0; i <= 14; i++) { const t = i / 14; bp.push(new THREE.Vector2(0.045 + 0.06 * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.08)) * (t < 0.9 ? 1 : 0.8), t * 0.11)); }
    const body = new THREE.Mesh(new THREE.LatheGeometry(bp, 26), pm); { const u = body.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), 1 - u.getY(i)); } body.castShadow = true; pot.add(body);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.015, 22), dark); lid.position.y = 0.115; pot.add(lid);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 8), dark); knob.scale.y = 0.7; knob.position.y = 0.132; pot.add(knob);
    const sc = new THREE.CatmullRomCurve3([new THREE.Vector3(0.09, 0.035, 0), new THREE.Vector3(0.13, 0.06, 0), new THREE.Vector3(0.155, 0.1, 0)]);
    const spout = new THREE.Mesh(new THREE.TubeGeometry(sc, 10, 0.013, 8, false), pm); pot.add(spout);
    const hc = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.1, -0.075), new THREE.Vector3(0, 0.2, -0.06), new THREE.Vector3(0, 0.225, 0), new THREE.Vector3(0, 0.2, 0.06), new THREE.Vector3(0, 0.1, 0.075)]);
    pot.add(new THREE.Mesh(new THREE.TubeGeometry(hc, 20, 0.007, 6, false), bamboo));
    [0.2, 0.5, 0.8].forEach((u) => { const p = hc.getPointAt(u), r = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.025, 8), wrap); r.position.copy(p); r.lookAt(p.clone().add(hc.getTangentAt(u))); r.rotateX(Math.PI / 2); pot.add(r); });
    pot.position.set(tr[0], FY + 0.03, tr[1] + 0.12); pot.rotation.y = Math.PI / 2; root.add(pot); TM.pot = pot; TM.potHome = [tr[0], FY + 0.03, tr[1] + 0.12];
  }
  // подсветка двух ковриков (мягкий пульсирующий контур)
  {
    const c = document.createElement('canvas'); c.width = 64; c.height = 160; const g = c.getContext('2d');
    g.shadowColor = 'rgba(255,200,120,1)'; g.shadowBlur = 14; g.strokeStyle = 'rgba(255,220,160,1)'; g.lineWidth = 5; g.beginPath(); if (g.roundRect) g.roundRect(10, 10, 44, 140, 10); else g.rect(10, 10, 44, 140); g.stroke();
    const t = new THREE.CanvasTexture(c), m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.toneMapped = false;
    for (let i = 0; i < 2; i++) { const w = tmMatW(i), q = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.3), m.clone()); q.rotation.x = -Math.PI / 2; q.position.set(w[0], FY + 0.02, w[1]); q.renderOrder = 4; root.add(q); TM.glow.push(q); }
  }
  // свечи повсюду: керамические подсвечники с лотосом и ОМ, живое пламя (один меш на все)
  {
    const L = [], hW = TP.W / 2 - 0.45 - 0.3, hD = TP.D / 2 - 0.45 - 0.3, X = TP.x, Z = TP.cz;
    for (let x = -hW + 0.4; x <= hW - 0.4; x += 1.45) { if (Math.abs(x) > 2.2) L.push([X + x, Z + hD]); if (Math.abs(x) > 3.2) L.push([X + x, Z - hD]); }
    for (let z = -hD + 1.2; z <= hD - 0.4; z += 1.45) { L.push([X + hW, Z + z]); L.push([X - hW, Z + z]); }
    [[1.6, -1.3], [2.75, -1.3]].forEach(([mx, mz]) => { [[-0.55, -0.75], [0.55, -0.75], [-0.55, 0.75], [0.55, 0.75]].forEach(([a, b]) => L.push([X + mx + a, Z + mz + b])); });
    for (let i = -3; i <= 3; i++) L.push([X + i * 0.75, Z - TP.D / 2 + 2.85]);
    for (let z = -2.5; z <= 4.5; z += 1.75) { L.push([X - 1.0, Z + z]); L.push([X + 1.0, Z + z]); }   // вдоль прохода
    const ys = L.map(([x, z]) => FY + ((Math.abs(x - X) < 2.8 && z < Z - TP.D / 2 + 2.6) ? 0.36 : 0));
    const hold = new THREE.CylinderGeometry(0.05, 0.047, 0.075, 18, 1, true); hold.translate(0, 0.0375, 0);
    const wax = new THREE.CircleGeometry(0.045, 16); wax.rotateX(-Math.PI / 2); wax.translate(0, 0.06, 0);
    const ct = tpTex(TPA.candleD); ct.wrapS = THREE.RepeatWrapping;
    const hm = new THREE.InstancedMesh(hold, Mt({ map: ct, roughness: 0.75, side: THREE.DoubleSide }), L.length), wm = new THREE.InstancedMesh(wax, new THREE.MeshBasicMaterial({ color: 0xffe0a8 }), L.length), D = new THREE.Object3D();
    L.forEach(([x, z], i) => { D.position.set(x, ys[i], z); D.rotation.y = owHash(i * 7) * 6.28; D.updateMatrix(); hm.setMatrixAt(i, D.matrix); wm.setMatrixAt(i, D.matrix); });
    hm.instanceMatrix.needsUpdate = true; wm.instanceMatrix.needsUpdate = true; root.add(hm); root.add(wm);
    TM.flames = tmBillboards(L.map(([x, z], i) => [x, ys[i] + 0.1, z]), 'flame', 0.05, 0.11); root.add(TM.flames);
    TM.halos = tmBillboards(L.map(([x, z], i) => [x, ys[i] + 0.12, z]), 'halo', 0.55, 0.55); root.add(TM.halos);
  }
  // благовония: латунная чаша с песком, три палочки, тлеющие кончики, дым
  {
    const brass = Mt({ color: 0xb58a3a, metalness: 0.9, roughness: 0.35 }), stick = Mt({ color: 0x6a3a1c, roughness: 0.8 }), tipM = new THREE.MeshBasicMaterial({ color: 0xff6a20 });
    TM.smokeE = [];
    [[TP.x - 1.7, TP.cz - TP.D / 2 + 2.75, FY + 0.36], [TP.x + 1.7, TP.cz - TP.D / 2 + 2.75, FY + 0.36], [TM_TRAY()[0], TP.cz - 2.05, FY]].forEach(([x, z, y]) => {
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), brass); bowl.position.set(x, y + 0.07, z); bowl.rotation.x = Math.PI; root.add(bowl);
      for (let k = 0; k < 3; k++) {
        const a = (k - 1) * 0.22, s = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.26, 4), stick); s.position.set(x + Math.sin(a) * 0.06, y + 0.2, z); s.rotation.z = -a; root.add(s);
        const tp = new THREE.Vector3(x + Math.sin(a) * 0.13, y + 0.2 + Math.cos(a) * 0.13, z), tip = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 4), tipM); tip.position.copy(tp); root.add(tip);
        TM.smokeE.push({ p: tp, steam: false });
      }
    });
    TM.cups.forEach((c) => TM.smokeE.push({ p: new THREE.Vector3(), steam: true, cup: c }));
    TM.smoke = tmParticles(TM.smokeE.length * 9); root.add(TM.smoke.mesh);
  }
  tmUI(); TM.ready = true;
}
// мерцающие огоньки: одна сетка-«плакаты к камере» на все свечи
function tmBillboards(list, kind, w, h) {
  const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d');
  if (kind === 'flame') { const gr = g.createRadialGradient(16, 44, 1, 16, 40, 22); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.35, 'rgba(255,200,90,0.95)'); gr.addColorStop(0.7, 'rgba(255,120,30,0.5)'); gr.addColorStop(1, 'rgba(255,90,0,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(16, 2); g.bezierCurveTo(30, 30, 28, 60, 16, 62); g.bezierCurveTo(4, 60, 2, 30, 16, 2); g.fill(); }
  else { const gr = g.createRadialGradient(16, 32, 0, 16, 32, 16); gr.addColorStop(0, 'rgba(255,180,90,0.55)'); gr.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 64); }
  const tex = new THREE.CanvasTexture(c), q = new THREE.PlaneGeometry(1, 1), G = new THREE.InstancedBufferGeometry();
  G.index = q.index; G.setAttribute('position', q.attributes.position); G.setAttribute('uv', q.attributes.uv);
  const P = new Float32Array(list.length * 3), K = new Float32Array(list.length); list.forEach((p, i) => { P[i * 3] = p[0]; P[i * 3 + 1] = p[1]; P[i * 3 + 2] = p[2]; K[i] = owHash(i * 13 + 3) * 50; });
  G.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 3)); G.setAttribute('iK', new THREE.InstancedBufferAttribute(K, 1)); G.instanceCount = list.length;
  const m = new THREE.ShaderMaterial({ uniforms: { tMap: { value: tex }, uT: { value: 0 }, uS: { value: new THREE.Vector2(w, h) }, uA: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 iP; attribute float iK; uniform float uT; uniform vec2 uS; varying vec2 vU; varying float vA;
      void main() { float f = 0.85 + 0.15 * sin(uT * 11.0 + iK) * sin(uT * 7.3 + iK * 1.7); vA = f;
        vec4 mv = viewMatrix * vec4(iP, 1.0); mv.xy += position.xy * uS * vec2(1.0, f) + vec2(sin(uT * 5.0 + iK) * 0.004, uS.y * 0.4 * (f - 1.0)); vU = uv; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D tMap; uniform float uA; varying vec2 vU; varying float vA; void main() { vec4 c = texture2D(tMap, vU); gl_FragColor = vec4(c.rgb * c.a * vA * uA, 1.0); }` });
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor;
  const mesh = new THREE.Mesh(G, m); mesh.frustumCulled = false; mesh.renderOrder = 5; return mesh;
}
// дым благовоний и пар над чашками: частицы на одной сетке
function tmParticles(n) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const q = new THREE.PlaneGeometry(1, 1), G = new THREE.InstancedBufferGeometry(); G.index = q.index; G.setAttribute('position', q.attributes.position); G.setAttribute('uv', q.attributes.uv);
  const P = new Float32Array(n * 3), A = new Float32Array(n * 2); G.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 3)); G.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 2)); G.instanceCount = n;
  const m = new THREE.ShaderMaterial({ uniforms: { tMap: { value: new THREE.CanvasTexture(c) } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 iP; attribute vec2 iA; varying vec2 vU; varying float vA; void main() { vec4 mv = viewMatrix * vec4(iP, 1.0); mv.xy += position.xy * iA.y; vU = uv; vA = iA.x; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D tMap; varying vec2 vU; varying float vA; void main() { vec4 c = texture2D(tMap, vU); gl_FragColor = vec4(vec3(0.86, 0.84, 0.8), c.a * vA); }` });
  const mesh = new THREE.Mesh(G, m); mesh.frustumCulled = false; mesh.renderOrder = 6;
  const parts = []; for (let i = 0; i < n; i++) parts.push({ e: Math.floor(i / 9), t: (i % 9) / 9 * 4 });
  return { mesh, P, A, parts, G };
}
// ---------- кадр ----------
function tmHand(ch, side, out) {
  const b = ch && ch.B && ch.B[side + 'Hand']; if (!b) { ch.root.getWorldPosition(out); out.y += 0.8; return out; }
  return b.node.getWorldPosition(out);
}
function templeFrame(dt) {
  if (!TP.ready) return;
  if (!TM.ready) { owSafe('храм-медитация', tmBuild); if (!TM.ready) { TP.ready && (TM.ready = 'dead'); return; } }
  if (TM.ready === 'dead') return;
  const p = hero.root.position, inside = hero.root.parent === scene && tmIn(p.x, p.z, 0.3) && p.y > TP.FY - 0.3;
  // свет: внутри — приглушённо, от свечей
  const cp = camera.position, camIn = tmIn(cp.x, cp.z, 0.1) && cp.y > TP.FY && cp.y < TP.FY + TP.WH;
  TM.k += ((camIn ? 1 : 0) - TM.k) * (1 - Math.exp(-2.5 * dt));
  if (!TM.base) { let hm = null; scene.children.forEach((o) => { if (o.isHemisphereLight) hm = o; }); TM.base = { sun: sun.intensity, hemi: hm, hi: hm ? hm.intensity : 0, exp: renderer.toneMappingExposure }; }
  if (TM.k > 0.002 || TM.dimmed) {
    const k = TM.k, B = TM.base; sun.intensity = B.sun * (1 - 0.82 * k); if (B.hemi) B.hemi.intensity = B.hi * (1 - 0.7 * k); renderer.toneMappingExposure = B.exp * (1 - (GFX.hd ? 0.52 : 0.18) * k);
    TM.dimmed = TM.k > 0.002;
  }
  if (audio.temple) audio.temple(Math.max(TM.k, inside ? 1 : 0));
  // огоньки и дым
  const tt = T; TM.flames.material.uniforms.uT.value = tt; TM.halos.material.uniforms.uT.value = tt; TM.halos.material.uniforms.uA.value = 0.5 + 0.5 * TM.k;
  // состояние героя
  if (TM.st !== 'free') {
    if (!inside && TM.st !== 'move') { TM.st = 'free'; S.mode = 'idle'; }
    if (!ONLINE.joined) ctl.mode = 'none';
    if (TM.st === 'move') {
      TM.t += dt; const u = Math.min(1, TM.t / TM.dur), a = TM.p0, b = TM.p1;
      p.x = a[0] + (b[0] - a[0]) * u; p.z = a[1] + (b[1] - a[1]) * u; S.mode = 'walk'; S.clip = null; S.clipRate = walkRateOf(1.7); S.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
      if (u >= 1) { TM.st = TM.next; S.yaw = Math.PI; S.clipRate = 0; }
    } else {
      const w = TM.st === 'nails' ? tmNailW(TM.mat) : tmMatW(TM.mat); p.x = w[0]; p.z = w[1]; S.yaw = Math.PI;
      if (TM.st === 'pour') { TM.t += dt; S.tpT = TM.t; if (TM.t > 4.6) { TM.filled = true; if (ONLINE.joined) sendAct('tea', [1]); TM.st = 'drink'; } }
      S.mode = TM.st; S.clip = null; S.clipRate = 0;
    }
    hero.root.rotation.y = lerpAngle(hero.root.rotation.y, S.yaw, 1 - Math.exp(-10 * dt));
  }
  // кнопки
  const U = TM.ui, show = (k, v) => { if (U[k].hidden === v) U[k].hidden = !v; };
  const free = TM.st === 'free', canMed = free && inside && ctl.mode === 'walk' && tmFreeMat() >= 0 && !S.busy;
  show('med', canMed); show('tea', TM.st === 'lotus'); show('nails', TM.st === 'lotus' || TM.st === 'drink'); show('off', TM.st === 'nails'); show('up', TM.st === 'lotus' || TM.st === 'drink' || TM.st === 'nails');
  if (!free || canMed) { if (typeof CAR_UI !== 'undefined' && CAR_UI.btn) CAR_UI.btn.hidden = true; if (typeof RC_UI !== 'undefined' && RC_UI.btn) RC_UI.btn.hidden = true; }
  // подсветка ковриков
  TM.glow.forEach((g, i) => { const on = inside && free; g.visible = on; if (on) g.material.opacity = 0.55 + 0.35 * Math.sin(T * 2.4 + i); });
  // предметы в руках: чашка при питье, чайник при разливе
  const chars = [[hero, S, hero.root.parent === scene], [vendor, vState, ONLINE.peer && vendor.root.visible && vendor.root.parent === scene]];
  const held = [null, null], potBy = { ch: null };
  chars.forEach(([ch, st, ok]) => {
    if (!ok || !ch.root || !tmIn(ch.root.position.x, ch.root.position.z, 0.3)) return;
    const x = ch.root.position.x, mi = Math.abs(x - tmMatW(0)[0]) < Math.abs(x - tmMatW(1)[0]) ? 0 : 1;
    if (st.mode === 'drink') held[mi] = { ch, st };
    if (st.mode === 'pour') potBy.ch = ch, potBy.st = st;
  });
  TM.cups.forEach((c, i) => {
    const h = held[i];
    if (h) {
      tmHand(h.ch, 'Right', c.position); const yaw = h.ch.root.rotation.y, s = tmSip(h.st === S ? T : T + 2.2);
      c.position.x += Math.sin(yaw) * 0.04; c.position.z += Math.cos(yaw) * 0.04; c.position.y -= 0.03;
      c.rotation.set(0, 0, 0); c.rotateY(yaw); c.rotateX(-0.9 * s);
    } else { const hm = TM.cupHome[i]; c.position.set(hm[0], hm[1], hm[2]); c.rotation.set(0, 0, 0); }
    c.userData.tea.visible = TM.filled;
  });
  if (potBy.ch) {
    const ch = potBy.ch, left = ch.root.position.x > TM_TRAY()[0], t = potBy.st === S ? (S.tpT || 0) : T, pr = tmPour(t), yaw = ch.root.rotation.y;
    tmHand(ch, left ? 'Left' : 'Right', TM.pot.position); TM.pot.position.y -= 0.12;
    TM.pot.rotation.set(0, 0, 0); TM.pot.rotateY(yaw + (left ? Math.PI : 0)); TM.pot.rotateZ(-0.75 * pr.tilt);
  } else { const hm = TM.potHome; TM.pot.position.set(hm[0], hm[1], hm[2]); TM.pot.rotation.set(0, Math.PI / 2, 0); }
  // частицы дыма и пара
  const SM = TM.smoke, n = SM.parts.length;
  for (let i = 0; i < n; i++) {
    const q = SM.parts[i], e = TM.smokeE[q.e]; q.t += dt; const life = e.steam ? 2.2 : 4.5; if (q.t > life) q.t -= life;
    const u = q.t / life; let src = e.p;
    if (e.steam) { if (!TM.filled) { SM.A[i * 2] = 0; continue; } src = TM.v.copy(e.cup.position); src.y += 0.07; }
    const rise = e.steam ? 0.22 : 0.55, sw = Math.sin(T * 0.9 + q.e * 1.7 + u * 6) * (e.steam ? 0.02 : 0.06) * u;
    SM.P[i * 3] = src.x + sw; SM.P[i * 3 + 1] = src.y + u * rise * (e.steam ? 1 : 1.6); SM.P[i * 3 + 2] = src.z + sw * 0.6;
    SM.A[i * 2] = (e.steam ? 0.35 : 0.45) * Math.sin(Math.PI * u) * (1 - u * 0.5); SM.A[i * 2 + 1] = (e.steam ? 0.04 : 0.05) + u * (e.steam ? 0.09 : 0.26);
  }
  SM.G.attributes.iP.needsUpdate = true; SM.G.attributes.iA.needsUpdate = true;
}
