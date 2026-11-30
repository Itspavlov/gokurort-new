// ================= ОНЛАЙН: КАРТИНГ — два карта, шлем, руль, старт, круги, клубника =================
const KD = __KARTDATA__, HD = __HELMETDATA__, KPOSE = __KPOSE__, HFIT = __HFIT__;
const KSC = 0.85;                                   // масштаб героя в карте
const KHIP = [0, 0.305, -0.12];                     // где у сидящего таз (локаль карта)
const KROOT = [0, 0.2, -0.14];                      // грубо: куда прыгает герой (потом точно по тазу)
const KNR = (() => { const l = Math.hypot(0.2, 0.98); return [0, 0.2 / l, 0.98 / l]; })();
const KV = { max: 13, rev: 3.5, acc: 8, brk: 15, grass: 4.5, L: 1.15, laps: 3 };
const K_NAMES = ['Тарас', 'Лера'];
const KART = { ready: false, dead: false, mode: 'out', mine: 0, ks: [], seq: null, ui: {}, berryCd: 0, shots: [], peerK: null, ribT: 0, rib: null, field: [null, null], paint: null, ghost: 0 };
const RACE = { ph: 'idle', t: 0, t0: 0, laps: [0, 0], fin: [0, 0], winner: -1, doneT: 0, finT: 0, waitT: 0, said: 0, big: '', bigT: 0, solo: false, goAt: 0, msg: '' };

const kLocal = (K, wx, wz) => { const dx = wx - K.x, dz = wz - K.z, c = Math.cos(K.h), s = Math.sin(K.h); return [dx * c - dz * s, dx * s + dz * c]; };
const kWorld = (K, lx, lz) => { const c = Math.cos(K.h), s = Math.sin(K.h); return [K.x + lx * c + lz * s, K.z - lx * s + lz * c]; };
const kAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const kartMineIdx = () => (ONLINE.role === 'seller' ? 0 : 1);
const kartPark = (i) => { const p = arM.park[i], g = arM.gapIn; return { x: AR.ax + p[0], z: AR.az + p[1], h: Math.atan2(g[0] - p[0], g[1] - p[1]) }; };
const kartBoxC = (i) => [AR.ax + arM.boxes[i][0], AR.az + arM.boxes[i][1]];
const kartHT = () => Math.atan2(arM.tdir[0], arM.tdir[1]);

// ---------- модель ----------
function kPartMesh(d, mat) {
  const q = KD.q, p16 = new Int16Array(owB64(d.p)), pos = new Float32Array(p16.length);
  for (let i = 0; i < p16.length; i++) pos[i] = p16[i] / q;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(owB64(d.n)), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(owB64(d.uv)), 2, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(owB64(d.i)), 1));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = true; return m;
}
function kLabel(name) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = 'rgba(18,57,91,.78)'; g.beginPath(); g.moveTo(14, 4); g.lineTo(242, 4); g.quadraticCurveTo(252, 4, 252, 14); g.lineTo(252, 50); g.quadraticCurveTo(252, 60, 242, 60); g.lineTo(14, 60); g.quadraticCurveTo(4, 60, 4, 50); g.lineTo(4, 14); g.quadraticCurveTo(4, 4, 14, 4); g.fill();
  g.fillStyle = '#fff'; g.font = '900 38px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 128, 34);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  sp.scale.set(1.5, 0.375, 1); sp.position.set(0, 2.15, 0); sp.visible = false; return sp;
}
function kBuild(i) {
  const P = KD.parts, g = new THREE.Group(), bodyG = new THREE.Group(); g.add(bodyG);
  if (!KART.paint) {
    const tex = new THREE.Texture(), im = new Image(); im.onload = () => { tex.image = im; tex.needsUpdate = true; }; im.src = KD.tex; tex.anisotropy = 4;
    KART.paint = new THREE.MeshPhongMaterial({ map: tex, color: 0xffffff, specular: 0x4a4e56, shininess: 40, side: THREE.DoubleSide });
  }
  const paint = KART.paint;
  bodyG.add(kPartMesh(P.body, paint));
  const wh = {};
  ['FL', 'FR', 'RL', 'RR'].forEach((k) => {
    const sg = new THREE.Group(), pg = new THREE.Group(); sg.position.set(P[k].pv[0], P[k].pv[1], P[k].pv[2]); pg.add(kPartMesh(P[k], paint)); sg.add(pg); bodyG.add(sg); wh[k] = { sg, pg };
  });
  const sw = new THREE.Group(); sw.position.set(P.SW.pv[0], P.SW.pv[1], P.SW.pv[2]); sw.add(kPartMesh(P.SW, paint)); bodyG.add(sw);
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const cx = cv.getContext('2d');
  const gr = cx.createRadialGradient(32, 64, 6, 32, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(0.7, 'rgba(0,0,0,.24)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 128);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.0), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.03; blob.renderOrder = 1; g.add(blob);
  const lb = kLabel(K_NAMES[i]); g.add(lb);
  const pk = kartPark(i);
  const K = { i, g, bodyG, wh, sw, blob, lb, x: pk.x, z: pk.z, h: pk.h, v: 0, sn: 0, st: 0, spin: 0, pitch: 0, roll: 0, vPrev: 0, mode: 'park', ready: false, boxT: 0, cross: 0, maxCross: 0, pLast: -1, crash: 0, cyaw: 0, tx: pk.x, tz: pk.z, th: pk.h, tv: 0, ret: null, gx: pk.x, gz: pk.z, gh: pk.h, bt: 0, hop: 0, seated: false, hl: [0, 0] };
  return K;
}
function kUpdateView(K, dt) {
  const g = K.g; g.position.x = K.x; g.position.z = K.z;
  const crashU = K.crash > 0 ? 1 - K.crash / 1.6 : 0;
  K.cyaw = K.crash > 0 ? crashU * Math.PI * 4 * (1 - crashU * 0.3) : 0;
  g.position.y = AR.plateY + 0.02 + (K.crash > 0 ? Math.sin(Math.PI * Math.min(1, crashU * 2)) * 0.35 : 0);
  g.rotation.y = K.h + K.cyaw;
  K.spin += K.v * dt / 0.18;
  const fs = -K.st * 0.5;
  ['FL', 'FR', 'RL', 'RR'].forEach((k, i) => { K.wh[k].pg.rotation.x = K.spin; if (i < 2) K.wh[k].sg.rotation.y = fs; });
  const acc = (K.v - K.vPrev) / Math.max(dt, 0.001); K.vPrev = K.v;
  K.pitch += (clamp(-acc * 0.0018, -0.03, 0.03) - K.pitch) * (1 - Math.exp(-6 * dt));
  K.roll += (clamp(-K.st * K.v * 0.004, -0.05, 0.05) - K.roll) * (1 - Math.exp(-6 * dt));
  K.bodyG.rotation.x = K.pitch; K.bodyG.rotation.z = K.roll;
  K.sw.quaternion.setFromAxisAngle(KV_AXIS, K.st * 0.9);
  K.blob.visible = !sun.castShadow;
  K.lb.visible = K.mode === 'drive' || K.mode === 'remote';
}
const KV_AXIS = new THREE.Vector3(KNR[0], KNR[1], KNR[2]);

// ---------- шлем ----------
let KH = null;
function kartHelmet(ch, on) {
  if (!ch || !ch.rigged || !ch.all || !ch.head) return;
  if (!ch._hm) {
    const f = HFIT[ch.all.length]; if (!f) return;
    if (!KH) {
      const d = HD.mesh, p16 = new Int16Array(owB64(d.p)), pos = new Float32Array(p16.length);
      for (let i = 0; i < p16.length; i++) pos[i] = p16[i] / HD.q;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(owB64(d.n)), 3, true));
      g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(owB64(d.uv)), 2, true));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(owB64(d.i)), 1));
      g.computeBoundingSphere();
      const tex = new THREE.Texture(), im = new Image(); im.onload = () => { tex.image = im; tex.needsUpdate = true; }; im.src = HD.tex; tex.anisotropy = 4;
      KH = { g, m: new THREE.MeshPhongMaterial({ map: tex, color: 0xffffff, specular: 0x666666, shininess: 70, side: THREE.DoubleSide }) };
    }
    const m = new THREE.Mesh(KH.g, KH.m); m.position.set(f.p[0], f.p[1], f.p[2]); m.quaternion.set(f.q[0], f.q[1], f.q[2], f.q[3]); m.frustumCulled = false; m.castShadow = true;
    ch.head.add(m); ch._hm = m;
  }
  ch._hm.visible = !!on;
}
const kartPoseOf = (ch) => (ch && ch.rigged && ch.all ? KPOSE[ch.all.length] || null : null);
// сидит ли герой в карте: поза с руками на руле + посадка по тазу
function kartSeatFit(ch, K) {
  if (!ch.rigged || !ch.B || !ch.B.Hips) { ch.root.position.set(KROOT[0], KROOT[1], KROOT[2]); return; }
  K.g.updateMatrixWorld(true);
  const v = kartTmp; v.setFromMatrixPosition(ch.B.Hips.node.matrixWorld); K.g.worldToLocal(v);
  const p = ch.root.position; p.x += KHIP[0] - v.x; p.y += KHIP[1] - v.y; p.z += KHIP[2] - v.z;
}
const kartTmp = new THREE.Vector3();
// вызывается каждый кадр после анимации героев
function kartPost() {
  if (!KART.ready || KART.dead) return;
  try {
    const M = KART.ks[KART.mine];
    if (M && M.seated && hero.root.parent === M.g && !M.hopping) kartSeatFit(hero, M);
    if (KART.peerK && ONLINE.pw === 'kart' && vendor.root.parent === KART.peerK.g) kartSeatFit(vendor, KART.peerK);
    cerPost();
  } catch (e) { KART.dead = true; owErr('карт-посадка', e); }
}

// ---------- условия ----------
const kartCanSit = () => KART.ready && !KART.dead && KART.mode === 'out' && CAR.mode === 'out' && RC.mode === 'out' && hero.root.parent === scene && ctl.mode === 'walk' && !S.busy && !S.kick && !S.seated && !S.udance &&
  !ONLINE.myHop && !ONLINE.falling && ONLINE.where === 'beach' && ONLINE.phase === 'beach' && ONLINE.pw !== 'car' && !(ONLINE.peer && ONLINE.pw === 'kart' && KART.peerK === KART.ks[KART.mine]);
function kartNear() {
  if (!KART.ready) return false;
  const K = KART.ks[KART.mine]; if (K.mode !== 'park') return false;
  const p = hero.root.position; return Math.hypot(p.x - K.x, p.z - K.z) < 3.3;
}
const kartSetPos = (o, p) => { o.position.x = p.x; o.position.y = p.y; o.position.z = p.z; };
const kartHop = (a, b, u, arc) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u + Math.sin(Math.PI * u) * arc, z: a.z + (b.z - a.z) * u });

// ---------- посадка и высадка ----------
function kartBoard() {
  if (!kartCanSit() || !kartNear()) return;
  const K = KART.ks[KART.mine]; if (S.udance) stopDance();
  KART.mode = 'board'; K.mode = 'drive'; K.seated = false; K.hopping = true; input.x = input.y = 0; KART.seq = { ph: 0, t: 0, p0: null }; KART.ui.btn.hidden = true;
}
function kartExit() {
  const K = KART.ks[KART.mine];
  if (KART.mode !== 'in' || Math.abs(K.v) > 0.9 || RACE.ph === 'go' || RACE.ph === 'count') return;
  KART.mode = 'exit'; input.x = input.y = 0; K.ready = false; K.hopping = true; KART.seq = { ph: 0, t: 0, p0: null, p1: null }; KART.ui.btn.hidden = true;
}
function kartSpot(K) {
  const c = [[1.7, -0.1], [-1.7, -0.1], [2.4, -0.1], [-2.4, -0.1], [1.7, 1.0]];
  for (let i = 0; i < c.length; i++) { const w = kWorld(K, c[i][0], c[i][1]); if (arCls(w[0], w[1]) !== 0) return w; }
  return kWorld(K, c[0][0], c[0][1]);
}
function kartSeq(dt) {
  const q = KART.seq; if (!q) return;
  const K = KART.ks[KART.mine]; q.t += dt;
  if (KART.mode === 'board') {
    if (q.ph === 0) {
      const tg = kWorld(K, 1.55, -0.1), hp = hero.root.position, dx = tg[0] - hp.x, dz = tg[1] - hp.z, d = Math.hypot(dx, dz);
      if (d > 0.16 && q.t < 4.2) { const st = Math.min(d, 3.8 * dt); hp.x += dx / d * st; hp.z += dz / d * st; S.yaw = Math.atan2(dx, dz); S.mode = 'walk'; if (!S.clip) S.clipRate = walkRateOf(3.8); return; }
      hp.x = tg[0]; hp.z = tg[1];
      reparent(hero.root, K.g); q.p0 = { x: hero.root.position.x, y: hero.root.position.y, z: hero.root.position.z };
      S.mode = hero.rigged ? 'kart' : 'sit'; S.kpose = kartPoseOf(hero); S.ksteer = 0; S.ground = false; S.clipRate = 0; S.yaw = 0; S.push = 0; carScale(hero.root, KSC);
      kartHelmet(hero, true); q.t = 0; q.ph = 1;
    } else if (q.ph === 1) {
      const u = Math.min(1, q.t / 0.55);
      kartSetPos(hero.root, kartHop(q.p0, { x: KROOT[0], y: KROOT[1], z: KROOT[2] }, u * u * (3 - 2 * u), 0.4));
      if (u >= 1) {
        K.seated = true; K.hopping = false; KART.mode = 'in'; KART.seq = null; camYaw = camYawS = K.h + Math.PI;
        setHint(''); toast('Шлем надет! Стрелки: газ, тормоз и руль', 2200);
      }
    }
  } else if (KART.mode === 'exit') {
    if (q.ph === 0) {
      if (q.t > 0.25) {
        q.ph = 1; q.t = 0; K.seated = false; kartHelmet(hero, false); reparent(hero.root, scene); carScale(hero.root, 1);
        q.p0 = { x: hero.root.position.x, y: hero.root.position.y, z: hero.root.position.z };
        const w = kartSpot(K); q.p1 = { x: w[0], y: AR.plateY, z: w[1] };
        S.yaw = Math.atan2(q.p1.x - q.p0.x, q.p1.z - q.p0.z); S.mode = 'idle'; S.clipRate = 0; S.kpose = null;
      }
    } else if (q.ph === 1) {
      const u = Math.min(1, q.t / 0.5); kartSetPos(hero.root, kartHop(q.p0, q.p1, u * u * (3 - 2 * u), 0.4));
      if (u >= 1) kartFinExit();
    }
  }
}
function kartFinExit() {
  const K = KART.ks[KART.mine];
  KART.mode = 'out'; KART.seq = null; K.hopping = false; K.seated = false; K.v = 0; K.sn = 0; K.st = 0; K.ready = false; K.cross = 0; K.maxCross = 0; K.pLast = -1;
  S.ground = true; S.mode = 'idle'; S.clipRate = 0; S.push = 0; S.kpose = null; hero.root.position.y = AR.plateY; hero.root.rotation.x = hero.root.rotation.z = 0;
  kartReturn(K);
  if (RACE.ph === 'idle') RACE.msg = '';
  kartNetKick();
}
// карт сам возвращается на стоянку
function kartReturn(K) {
  const pk = kartPark(K.i); K.mode = 'ret'; K.ret = { t: 0, d: Math.min(3, 1 + Math.hypot(K.x - pk.x, K.z - pk.z) / 14), x0: K.x, z0: K.z, h0: K.h, pk }; K.v = 0; K.ready = false;
}
function kartNetKick() { ONLINE.lastSent = ''; ONLINE.idle = 9; }

// ---------- физика ----------
const K_PTS = [[0.62, 0.95], [-0.62, 0.95], [0.62, -0.75], [-0.62, -0.75], [0.62, 0.1], [-0.62, 0.1], [0, 1.02], [0, -0.82]];
function kartBlocked(x, z, h) {
  const s = Math.sin(h), c = Math.cos(h);
  for (let i = 0; i < K_PTS.length; i++) { const lx = K_PTS[i][0], lz = K_PTS[i][1]; if (arCls(x + lx * c + lz * s, z - lx * s + lz * c) === 0) return true; }
  return false;
}
function kartDrive(K, dt) {
  const lockedBox = K.ready, countLock = RACE.ph === 'count', crash = K.crash > 0;
  const lock = lockedBox || countLock || crash || CER.brake;
  const gas = lock ? 0 : input.y, str = lock ? 0 : input.x;
  const cls = arCls(K.x, K.z), vmax = cls === 2 ? KV.grass : KV.max;
  const vt = gas > 0.08 ? Math.min(1, gas) * vmax : gas < -0.08 ? gas * KV.rev : 0;
  const rate = Math.abs(gas) <= 0.08 ? (lock ? 9 : 2.4) : (vt * K.v < 0 || Math.abs(vt) < Math.abs(K.v) ? KV.brk : KV.acc);
  K.v += clamp(vt - K.v, -rate * dt, rate * dt);
  const sMax = 0.8 / (1 + Math.abs(K.v) / 6.5);
  K.sn += (str * sMax - K.sn) * (1 - Math.exp(-9 * dt));
  K.st += (str - K.st) * (1 - Math.exp(-10 * dt));
  if (lockedBox) {   // стоим в квадрате: плавно выравниваемся
    const c = kartBoxC(K.i), k = 1 - Math.exp(-5 * dt);
    K.x += (c[0] - K.x) * k; K.z += (c[1] - K.z) * k; K.h += kAng(kartHT() - K.h) * k; K.v = 0;
    return;
  }
  const nh = K.h - K.sn * K.v / KV.L * dt, s = Math.sin(K.h), c = Math.cos(K.h), nx = K.x + s * K.v * dt, nz = K.z + c * K.v * dt;
  const cand = [[nx, nz, nh, 1], [nx, nz, K.h, 0.97], [nx, K.z, nh, 0.92], [nx, K.z, K.h, 0.9], [K.x, nz, nh, 0.92], [K.x, nz, K.h, 0.9], [K.x, K.z, nh, 0.8]];
  let mv = false;
  for (let ci = 0; ci < cand.length; ci++) { const q = cand[ci]; if (!kartBlocked(q[0], q[1], q[2])) { K.x = q[0]; K.z = q[1]; K.h = q[2]; K.v *= q[3]; mv = true; break; } }
  if (!mv) { if (Math.abs(K.v) > 3 && audio.thump) { audio.thump(); startShake(0.18, 0.06); } K.v = -K.v * 0.3; }
  // не застряли ли в стене
  if (kartBlocked(K.x, K.z, K.h)) { K.bt += dt; if (K.bt > 1.2) { K.x = K.gx; K.z = K.gz; K.h = K.gh; K.v = 0; K.bt = 0; } } else { K.bt = 0; K.gx = K.x; K.gz = K.z; K.gh = K.h; }
  // другие карты — упругие круги
  KART.ks.forEach((O) => {
    if (O === K) return;
    const dx = K.x - O.x, dz = K.z - O.z, d = Math.hypot(dx, dz);
    const rr = O.mode === 'park' ? 1.2 : 1.55;
    if (d < rr && d > 0.001) { const push = rr - d; K.x += dx / d * push * 0.6; K.z += dz / d * push * 0.6; if (O.mode === 'park') K.v *= 0.9; else K.v *= 0.93; }
  });
  if (Math.abs(K.v) > 1.5 && performance.now() - (window.__camDragT || 0) > 1800) camYaw = lerpAngle(camYaw, K.h + Math.PI, 1 - Math.exp(-2.6 * dt));
}

// ---------- расчёт кругов и старта ----------
function kartBoxCheck(K, dt) {
  const c = kartBoxC(K.i), td = arM.tdir, ed = arM.edir, dx = K.x - c[0], dz = K.z - c[1], u = dx * td[0] + dz * td[1], w = dx * ed[0] + dz * ed[1];
  const dh = Math.abs(kAng(K.h - kartHT()));
  K.inBox = Math.abs(u) < arM.boxL / 2 - 0.15 && Math.abs(w) < arM.boxW / 2 - 0.05;
  K.alignOK = dh < 1.0;
  if (K.inBox && Math.abs(K.v) < 1.3) { K.boxT += dt; if (K.boxT > 0.35) { K.ready = true; kartNetKick(); audio.pop(); } } else K.boxT = 0;   // направление не важно: в квадрате карт сам плавно выравнивается
}
function kartBig(t, secs) { RACE.big = t; RACE.bigT = secs; }
function kSpeak(t) { try { if (!window.speechSynthesis) return; const u = new SpeechSynthesisUtterance(t); u.lang = 'ru-RU'; u.rate = 0.95; u.pitch = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }
function kartStartSeq(fromNet) {
  const M = KART.ks[KART.mine];
  if (RACE.ph !== 'idle' || KART.mode !== 'in' || !M.ready) return;
  RACE.ph = 'count'; RACE.t = 0; RACE.said = 0; RACE.laps = [0, 0]; RACE.fin = [0, 0]; RACE.winner = -1; RACE.msg = '';
  KART.ks.forEach((K) => { K.cross = 0; K.maxCross = 0; K.pLast = -1; });
  kartBig('Внимание!', 2.4);
  if (!fromNet && ONLINE.peer && ONLINE.pw === 'kart') sendAct('sync', [102, KART.mine]);
}
function raceTick(dt) {
  const M = KART.ks[KART.mine], R = RACE;
  if (R.bigT > 0) R.bigT -= dt;
  if (KART.mode !== 'in' && R.ph !== 'idle') { if (R.ph !== 'done') raceReset(); }
  if (R.ph === 'idle') {
    if (KART.mode !== 'in' || M.hopping) return;
    if (!M.ready) { kartBoxCheck(M, dt); R.waitT = 0; return; }
    const O = KART.ks[1 - KART.mine], peerThere = ONLINE.peer && ONLINE.pw === 'kart' && KART.peerK === O;
    R.waitT += dt;
    if (peerThere) {
      if (O.ready && seller && R.waitT > 0.6) kartStartSeq(false);          // продавец (Тарас) — судья
    } else if (R.waitT > (ONLINE.peer ? 25 : 1.4)) { R.solo = true; kartStartSeq(true); }
    return;
  }
  if (R.ph === 'count') {
    R.t += dt;
    if (R.said === 0 && R.t > 0.05) { R.said = 1; if (audio.horn) audio.horn(false); kSpeak('Внимание'); }
    if (R.said === 1 && R.t > 1.7) { R.said = 2; kartBig('Приготовиться…', 1.0); if (audio.horn) audio.horn(false); }
    if (R.said === 2 && R.t > 2.7) {
      R.said = 3; R.ph = 'go'; R.t0 = T; M.ready = false; KART.ks.forEach((K) => { K.ready = false; K.pLast = -1; });
      if (audio.horn) audio.horn(true); kSpeak('Поехали'); kartBig('Поехали!', 1.6); kartNetKick();
    }
    return;
  }
  if (R.ph === 'go') {
    kartLaps(M);
    if (R.fin[M.i] && R.fin[1 - M.i]) raceResolve(true);
    else if (R.fin[M.i] && T - R.finT > 1.2) raceResolve(true);
    else if (R.fin[1 - M.i] && !R.fin[M.i]) raceResolve(true);
    return;
  }
  if (R.ph === 'done') { R.doneT -= dt; if (R.doneT <= 0) raceReset(); }
}
function kartLaps(K) {
  const p = arProg(K.x, K.z); if (p < 0) return;
  const pl = K.pLast; K.pLast = p; if (pl < 0) return;
  if (pl > 0.6 && p < 0.3) K.cross++; else if (pl < 0.3 && p > 0.6) K.cross--; else return;
  if (K.cross > K.maxCross) {
    K.maxCross = K.cross; const ms = Math.round((T - RACE.t0) * 1000);
    if (K.cross >= 1 && K.cross <= KV.laps) { RACE.laps[K.i] = K.cross; sendAct('sync', [103, K.i, K.cross, ms / 1000]); if (K.cross > 1) { toast('Круг ' + K.cross + ' из ' + KV.laps, 1500); audio.pop(); } }
    else if (K.cross === KV.laps + 1) { RACE.laps[K.i] = KV.laps; RACE.fin[K.i] = Math.max(1, ms); RACE.finT = T; sendAct('sync', [104, K.i, ms / 1000]); toast('Финиш! ' + kFmt(ms), 2200); if (audio.horn) audio.horn(false); }
  }
}
const kFmt = (ms) => { const s = Math.max(0, ms) / 1000, m = Math.floor(s / 60); return m + ':' + (s - m * 60 < 10 ? '0' : '') + (s - m * 60).toFixed(1); };
function raceResolve(announce) {
  const R = RACE, me = KART.mine, o = 1 - me;
  let w = -1;
  if (R.fin[me] && R.fin[o]) w = R.fin[me] <= R.fin[o] ? me : o; else if (R.fin[me]) w = me; else if (R.fin[o]) w = o;
  R.winner = w; R.ph = 'done'; R.doneT = 8;
  if (w >= 0) cerStart(w);
  const solo = !ONLINE.peer || R.solo;
  if (solo) { kartBig('Заезд окончен! ' + kFmt(R.fin[me]), 5); R.msg = 'Время ' + kFmt(R.fin[me]); }
  else { kartBig(w === me ? 'Ты победил!' : 'Победил' + (K_NAMES[w] === 'Лера' ? 'а ' : ' ') + K_NAMES[w] + '!', 5); R.msg = (w === me ? 'Победа! ' : K_NAMES[w] + ' первый. ') + (R.fin[me] ? 'Твоё время ' + kFmt(R.fin[me]) : ''); }
  if (announce && audio.horn) audio.horn(false);
  if (w === me && !solo && audio.pop) { audio.pop(); }
}
function raceReset() {
  RACE.ph = 'idle'; RACE.t = 0; RACE.waitT = 0; RACE.solo = false; RACE.said = 0;
  KART.ks.forEach((K) => { K.ready = false; K.cross = 0; K.maxCross = 0; K.pLast = -1; K.boxT = 0; });
  kartNetKick();
}

// ---------- сеть ----------
function kartNetState() {
  if (!KART.ready || KART.mode !== 'in') return null;
  const K = KART.ks[KART.mine]; if (!K.seated) return null;
  return { x: +K.x.toFixed(2), z: +K.z.toFixed(2), yaw: +kAng(K.h).toFixed(2), m: 'sit', c: 'k' + K.i + (K.ready ? 'r' : ''), r: +K.v.toFixed(2) };
}
function kartPeerSit(K, d) {
  K.mode = 'remote'; K.x = K.tx = d.x; K.z = K.tz = d.z; K.h = K.th = d.yaw; K.v = K.tv = d.r || 0; K.ret = null; K.seated = true;
  reparent(vendor.root, K.g); carScale(vendor.root, KSC); ONLINE.pw = 'kart'; ONLINE.pseat = -1; vendor.root.visible = true;
  vendor.root.rotation.set(0, 0, 0); vendor.root.position.set(KROOT[0], KROOT[1], KROOT[2]); vState.mode = vendor.rigged ? 'kart' : 'sit'; vState.clip = null; vState.clipRate = 0; vState.kpose = kartPoseOf(vendor); vState.ksteer = 0;
  kartHelmet(vendor, true); KART.peerK = K;
}
function kartPeerOut() {
  const K = KART.peerK; if (!K) return;
  K.seated = false; K.ready = false; kartHelmet(vendor, false); vState.kpose = null;
  if (vendor.root.parent === K.g) { const w = kartSpot(K); reparent(vendor.root, scene); carScale(vendor.root, 1); vendor.root.position.set(w[0], AR.plateY, w[1]); vendor.root.rotation.set(0, Math.atan2(w[0] - K.x, w[1] - K.z), 0); }
  ONLINE.pw = 'beach'; ONLINE.pseat = -1; vState.mode = 'idle'; vState.clip = null; KART.peerK = null;
  kartReturn(K);
  if (RACE.ph === 'count' || RACE.ph === 'go') { raceReset(); toast('Соперник вышел из картинга', 2200); }
}
function kartOnPeer(d) {
  if (!KART.ready || KART.dead || !d) return;
  const m = typeof d.c === 'string' ? /^k([01])(r?)$/.exec(d.c) : null;
  if (m) {
    const i = +m[1]; if (i === KART.mine) return;
    const K = KART.ks[i];
    if (K.mode !== 'remote') kartPeerSit(K, d);
    K.tx = d.x; K.tz = d.z; K.th = d.yaw; K.tv = d.r || 0; K.ready = !!m[2];
  } else if (KART.peerK) kartPeerOut();
}
function kartPeerGone() {
  if (!KART.ready) return;
  if (KART.peerK) kartPeerOut();
  if (RACE.ph !== 'idle') raceReset();
}
function kartOnSync(d) {
  if (!KART.ready || KART.dead || !Array.isArray(d)) return;
  const code = d[0] | 0, i = d[1] | 0;
  if (code === 102) {   // старт от судьи: запускаем всегда, даже если свой заезд не закрыт или карт не отмечен готовым
    if (KART.mode === 'in') { if (RACE.ph !== 'idle') { RACE.ph = 'idle'; KART.ks.forEach((K) => { K.cross = 0; K.maxCross = 0; K.pLast = -1; }); } KART.ks[KART.mine].ready = true; RACE.solo = false; kartStartSeq(true); }
  }
  else if (code === 103) {
    if (i !== KART.mine && (i === 0 || i === 1)) {
      RACE.laps[i] = Math.min(KV.laps, d[2] | 0);
      if (KART.mode === 'in' && (RACE.ph === 'idle' || RACE.ph === 'count')) {   // у меня гонка не стартовала, а партнёр уже едет: подхватываем
        RACE.ph = 'go'; RACE.t0 = T - Math.max(0, +d[3] || 0); RACE.solo = false; RACE.fin[KART.mine] = 0; RACE.laps[KART.mine] = 0;
        const M = KART.ks[KART.mine]; M.cross = 0; M.maxCross = 0; M.pLast = -1; M.ready = false; kartBig('Поехали!', 1.4);
      }
    }
  }
  else if (code === 104) { if (i !== KART.mine && (i === 0 || i === 1)) { RACE.laps[i] = KV.laps; RACE.fin[i] = Math.max(1, Math.round((+d[2] || 0) * 1000)); RACE.finT = T; } }
  else if (code === 106) kartShotNet(d);
}

// ---------- клубника ----------
function kartThrow() {
  const K = KART.ks[KART.mine];
  if (KART.mode !== 'in' || !K.seated || T < KART.berryCd || K.crash > 0 || RACE.ph === 'count') return;
  KART.berryCd = T + 2.4; audio.pop();
  const O = KART.ks[1 - KART.mine], dx = O.x - K.x, dz = O.z - K.z, dist = Math.hypot(dx, dz), fwd = dist > 0.01 ? (dx * Math.sin(K.h) + dz * Math.cos(K.h)) / dist : 1;
  let tx, tz, fl, hit = 0;
  if (dist < 45 && (fwd > 0.3 || dist < 6)) { fl = clamp(dist / 20, 0.5, 1.5); tx = O.x + Math.sin(O.h) * O.v * fl; tz = O.z + Math.cos(O.h) * O.v * fl; hit = 1; }
  else { fl = 0.7; tx = K.x + Math.sin(K.h) * 14; tz = K.z + Math.cos(K.h) * 14; }
  const sx = K.x + Math.sin(K.h) * 0.9, sz = K.z + Math.cos(K.h) * 0.9;
  kartShotSpawn(K.i, sx, sz, tx, tz, fl, hit, true);
  sendAct('sync', [106, K.i, tx, tz, fl, hit, sx, sz]);   // сервер принимает числа не больше 300 по модулю
}
function kartShotNet(d) {
  const i = d[1] | 0; if (i === KART.mine || (i !== 0 && i !== 1)) return;
  const K = KART.ks[i];
  kartShotSpawn(i, d.length > 6 ? d[6] : K.x, d.length > 7 ? d[7] : K.z, +d[2], +d[3], clamp(+d[4] || 0.7, 0.3, 2), d[5] | 0, false);
}
function kartShotSpawn(from, sx, sz, tx, tz, fl, hit, mine) {
  if (!isFinite(tx) || !isFinite(tz) || !isFinite(sx) || !isFinite(sz)) return;
  const b = makeBerry(2.2); scene.add(b);
  KART.shots.push({ b, sx, sz, tx, tz, fl, t: 0, hit, mine, from });
}
function kartShotsTick(dt) {
  for (let i = KART.shots.length - 1; i >= 0; i--) {
    const s = KART.shots[i]; s.t += dt; const u = Math.min(1, s.t / s.fl);
    s.b.position.set(s.sx + (s.tx - s.sx) * u, AR.plateY + 0.9 + (0.25 - 0.9) * u + Math.sin(Math.PI * u) * 1.6, s.sz + (s.tz - s.sz) * u); s.b.rotation.y += dt * 9; s.b.rotation.x += dt * 5;
    if (u >= 1) {
      scene.remove(s.b); KART.shots.splice(i, 1);
      burst(new V3(s.tx, AR.plateY + 0.4, s.tz), [0xe5304c, 0xffffff, 0xffd166], 14, 3.4);
      if (s.hit) {
        const V = KART.ks[1 - s.from];
        if (V.i === KART.mine && KART.mode === 'in') { kartCrash(V); startShake(0.6, 0.28); }
        else kartCrash(V);
      }
    }
  }
}
function kartCrash(K) { K.crash = 1.6; if (audio.thump) audio.thump(); if (audio.plop) audio.plop(); burst(new V3(K.x, AR.plateY + 0.5, K.z), [0xe5304c, 0xfff1c9, 0x9aa3b2], 18, 3.8); }

// ---------- красная дорожка к старту ----------
function arBoxField(i) {
  const key = 'f' + i; if (KART.field[key]) return KART.field[key];
  const MW = arM.MW, MH = arM.MH, n = MW * MH, cls = AR.cls, INF = 1e9;
  // расстояние до стены в клетках (двухпроходное, 8-связное)
  const dt = new Float32Array(n); for (let k = 0; k < n; k++) dt[k] = cls[k] ? INF : 0;
  const S2 = 1.4142;
  for (let j = 0; j < MH; j++) for (let ii = 0; ii < MW; ii++) { const k = j * MW + ii; if (!dt[k]) continue; let v = dt[k];
    if (ii > 0) v = Math.min(v, dt[k - 1] + 1); if (j > 0) { v = Math.min(v, dt[k - MW] + 1); if (ii > 0) v = Math.min(v, dt[k - MW - 1] + S2); if (ii < MW - 1) v = Math.min(v, dt[k - MW + 1] + S2); } dt[k] = v; }
  for (let j = MH - 1; j >= 0; j--) for (let ii = MW - 1; ii >= 0; ii--) { const k = j * MW + ii; if (!dt[k]) continue; let v = dt[k];
    if (ii < MW - 1) v = Math.min(v, dt[k + 1] + 1); if (j < MH - 1) { v = Math.min(v, dt[k + MW] + 1); if (ii < MW - 1) v = Math.min(v, dt[k + MW + 1] + S2); if (ii > 0) v = Math.min(v, dt[k + MW - 1] + S2); } dt[k] = v; }
  const cw = (arM.bx1 - arM.bx0) / MW, ch = (arM.bz1 - arM.bz0) / MH;
  const avoid = KART.ks.filter((O) => O.i !== i).map((O) => { const p = kartPark(O.i); return [(p.x - AR.ax - arM.bx0) / cw, (arM.bz1 - (p.z - AR.az)) / ch]; });   // клетки соседней стоянки — обходим
  const pen = (k) => { const w = dt[k]; let v = w >= 8 ? 1 : 1 + (8 - w) * (8 - w) * 0.5; const ii = k % MW, jj = (k / MW) | 0; for (let a = 0; a < avoid.length; a++) { const q = Math.hypot(ii - avoid[a][0], jj - avoid[a][1]); if (q < 11) v += (11 - q) * (11 - q) * 0.9; } return v; };
  const d = new Float32Array(n).fill(-1);
  // бинарная куча (стоимость, клетка)
  const hc = [], hk = []; const push = (c, k) => { let x = hc.length; hc.push(c); hk.push(k); while (x > 0) { const p = (x - 1) >> 1; if (hc[p] <= c) break; hc[x] = hc[p]; hk[x] = hk[p]; x = p; } hc[x] = c; hk[x] = k; };
  const pop = () => { const rc = hc[0], rk = hk[0], lc = hc.pop(), lk = hk.pop(), m = hc.length; if (m) { let x = 0; for (;;) { let c = 2 * x + 1; if (c >= m) break; if (c + 1 < m && hc[c + 1] < hc[c]) c++; if (hc[c] >= lc) break; hc[x] = hc[c]; hk[x] = hk[c]; x = c; } hc[x] = lc; hk[x] = lk; } return [rc, rk]; };
  const c = arM.boxes[i];
  const ci = Math.floor((c[0] - arM.bx0) / cw), cj = Math.floor((arM.bz1 - c[1]) / ch);
  for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const ii = ci + a, jj = cj + b; if (ii < 0 || jj < 0 || ii >= MW || jj >= MH) continue; const k = jj * MW + ii; if (cls[k] && dt[k] > 1.5) { d[k] = 0; push(0, k); } }
  while (hc.length) {
    const [ck, k] = pop(); if (ck > d[k]) continue;
    const ii = k % MW, jj = (k / MW) | 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if (!a && !b) continue; const ni = ii + a, nj = jj + b; if (ni < 0 || nj < 0 || ni >= MW || nj >= MH) continue;
      const nk = nj * MW + ni; if (!cls[nk] || dt[nk] < 1.5) continue;
      const nc = ck + (a && b ? S2 : 1) * pen(nk); if (d[nk] < 0 || nc < d[nk] - 1e-4) { d[nk] = nc; push(nc, nk); }
    }
  }
  return (KART.field[key] = d);
}
function kartRibbonPts(K) {
  const MW = arM.MW, MH = arM.MH, cw = (arM.bx1 - arM.bx0) / MW, ch = (arM.bz1 - arM.bz0) / MH;
  const ci = Math.floor((K.x - AR.ax - arM.bx0) / cw), cj = Math.floor((arM.bz1 - (K.z - AR.az)) / ch);
  if (ci < 0 || cj < 0 || ci >= MW || cj >= MH) return null;
  const d = arBoxField(K.i); if (d[cj * MW + ci] < 0) return null;
  const pts = [[K.x, K.z]]; let i = ci, j = cj, steps = 0, acc = 0;
  while (steps++ < 700) {
    const cur = d[j * MW + i]; if (cur <= 1.2) break;
    let bi = i, bj = j, bd = cur;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const ni = i + a, nj = j + b; if (ni < 0 || nj < 0 || ni >= MW || nj >= MH) continue; const v = d[nj * MW + ni]; if (v >= 0 && v < bd) { bd = v; bi = ni; bj = nj; } }
    if (bd >= cur) break; i = bi; j = bj; acc++;
    if (acc % 5 === 0) pts.push([AR.ax + arM.bx0 + (i + 0.5) * cw, AR.az + arM.bz1 - (j + 0.5) * ch]);
  }
  const c = kartBoxC(K.i); pts.push([c[0], c[1]]);
  return pts;
}
function kartRibbonBuild() {
  const N = 140, P = new Float32Array(N * 2 * 3), U = new Float32Array(N * 2 * 2), I = [];
  for (let i = 0; i + 1 < N; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(I);
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = 'rgba(229,48,76,.78)'; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(255,255,255,.92)'; x.lineWidth = 9; x.strokeStyle = 'rgba(255,255,255,.92)'; x.lineJoin = 'miter'; x.beginPath(); x.moveTo(10, 50); x.lineTo(32, 20); x.lineTo(54, 50); x.stroke();
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
  m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m);
  KART.rib = { m, g, P, U, N, tex, n: 0 };
}
function kartRibbonUpdate(K, show, dt) {
  const R = KART.rib; if (!R) return;
  if (!show) { R.m.visible = false; return; }
  R.tex.offset.y -= dt * 1.4; KART.ribT -= dt;
  if (KART.ribT <= 0) {
    KART.ribT = 0.12;
    const pts = kartRibbonPts(K); if (!pts) { R.m.visible = false; return; }
    // сглаживание и выборка
    const sm = pts.map((p, i) => i === 0 || i === pts.length - 1 ? p : [(pts[i - 1][0] + p[0] * 2 + pts[i + 1][0]) / 4, (pts[i - 1][1] + p[1] * 2 + pts[i + 1][1]) / 4]);
    const n = Math.min(R.N, sm.length); let acc = 0; const y = AR.plateY + 0.06;
    for (let i = 0; i < n; i++) {
      const p = sm[i], a = sm[Math.max(0, i - 1)], b = sm[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      if (i > 0) acc += Math.hypot(p[0] - sm[i - 1][0], p[1] - sm[i - 1][1]);
      const w = 0.55;
      R.P[i * 6] = p[0] - tz * w; R.P[i * 6 + 1] = y; R.P[i * 6 + 2] = p[1] + tx * w; R.P[i * 6 + 3] = p[0] + tz * w; R.P[i * 6 + 4] = y; R.P[i * 6 + 5] = p[1] - tx * w;
      R.U[i * 4] = 0; R.U[i * 4 + 1] = acc / 1.3; R.U[i * 4 + 2] = 1; R.U[i * 4 + 3] = acc / 1.3;
    }
    for (let i = n; i < R.N; i++) { const o = (n - 1) * 6; R.P[i * 6] = R.P[o]; R.P[i * 6 + 1] = R.P[o + 1]; R.P[i * 6 + 2] = R.P[o + 2]; R.P[i * 6 + 3] = R.P[o + 3]; R.P[i * 6 + 4] = R.P[o + 4]; R.P[i * 6 + 5] = R.P[o + 5]; R.U[i * 4] = 0; R.U[i * 4 + 1] = R.U[(n - 1) * 4 + 1]; R.U[i * 4 + 2] = 1; R.U[i * 4 + 3] = R.U[(n - 1) * 4 + 1]; }
    R.g.attributes.position.needsUpdate = true; R.g.attributes.uv.needsUpdate = true; R.m.visible = true;
  }
}

// ---------- интерфейс ----------
function kartUI() {
  const st = document.createElement('style');
  st.textContent = `.kbtn{position:absolute;z-index:7;pointer-events:auto;border:2px solid rgba(255,255,255,.78);background:rgba(18,57,91,.5);-webkit-backdrop-filter:blur(7px);backdrop-filter:blur(7px);color:#fff;font:900 17px var(--body);cursor:pointer;touch-action:manipulation}
.kbtn:active{transform:scale(.93)}.kbtn[hidden]{display:none}
#kBtn{right:max(116px,calc(env(safe-area-inset-right,0px) + 108px));bottom:244px;min-width:130px;height:52px;padding:0 22px;border-radius:999px}
#kBerry{right:max(26px,calc(env(safe-area-inset-right,0px) + 8px));bottom:236px;width:78px;height:78px;border-radius:50%;background:#c0213b;border-color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:12px;padding:0;box-shadow:0 5px 0 #7a0f22}
#kBerry .em{font-size:28px;line-height:1}#kBerry.dis{opacity:.45}
#khud{position:absolute;left:calc(62px + env(safe-area-inset-left,0px));top:8px;z-index:6;width:150px;pointer-events:none;border-radius:14px;background:rgba(18,57,91,.72);color:#fff;font:900 14px/1.15 var(--body);padding:7px 10px;box-shadow:0 3px 10px rgba(0,0,0,.25)}
#khud[hidden]{display:none}
#khud .kt{display:flex;justify-content:space-between;align-items:baseline;gap:6px;margin-bottom:5px}
#khud .kt span:first-child{font-size:20px;letter-spacing:.02em}#khud .kt span:last-child{font-size:12px;opacity:.9}
#khud .kr{display:flex;justify-content:space-between;padding:2px 0;border-top:1px solid rgba(255,255,255,.2)}
#khud .kr.me{color:#ffd166}
#kbig{position:absolute;left:0;right:0;top:26%;z-index:8;pointer-events:none;text-align:center;font:900 clamp(34px,9vw,76px)/1 var(--body);color:#fff;text-shadow:0 3px 0 #c0213b,0 0 22px rgba(0,0,0,.45);letter-spacing:.02em}
#kbig[hidden]{display:none}
#kHome{position:absolute;right:max(14px,env(safe-area-inset-right,0px));top:118px;z-index:6;pointer-events:auto;border:0;border-radius:999px;padding:10px 16px;background:#12395b;color:#fff;font:900 14px var(--body);box-shadow:0 3px 0 #0a2238}
#kHome[hidden]{display:none}
@media (max-height:520px){#kBtn{right:176px;bottom:176px;height:46px}#kBerry{right:176px;bottom:84px;width:70px;height:70px}#kHome{top:112px}}`;
  document.head.appendChild(st);
  const app = document.getElementById('app') || document.body, mk = (tag, id, cls) => { const e = document.createElement(tag); e.id = id; if (cls) e.className = cls; app.appendChild(e); return e; };
  const b = mk('button', 'kBtn', 'kbtn'); b.type = 'button'; b.hidden = true;
  const bb = mk('button', 'kBerry', 'kbtn'); bb.type = 'button'; bb.hidden = true; bb.innerHTML = '<span class="em">🍓</span><span>Кинуть</span>'; bb.setAttribute('aria-label', 'Кинуть клубникой');
  const hud = mk('div', 'khud'); hud.hidden = true; hud.innerHTML = '<div class="kt"><span id="ktime">0:00.0</span><span id="klap">КРУГ 1/3</span></div><div class="kr" id="kr0"><b>Тарас</b><i id="kl0">0/3</i></div><div class="kr" id="kr1"><b>Лера</b><i id="kl1">0/3</i></div>';
  const big = mk('div', 'kbig'); big.hidden = true;
  const hm = mk('button', 'kHome'); hm.type = 'button'; hm.hidden = true;
  Object.assign(KART.ui, { btn: b, berry: bb, hud, big, home: hm, time: hud.querySelector('#ktime'), lap: hud.querySelector('#klap'), r0: hud.querySelector('#kr0'), r1: hud.querySelector('#kr1'), l0: hud.querySelector('#kl0'), l1: hud.querySelector('#kl1') });
  b.addEventListener('click', (e) => { e.preventDefault(); audio.unlock(); b.blur(); kartPress(); });
  bb.addEventListener('click', (e) => { e.preventDefault(); audio.unlock(); bb.blur(); kartThrow(); });
  hm.addEventListener('click', (e) => { e.preventDefault(); audio.unlock(); hm.blur(); kartTeleport(); });
  window.addEventListener('keydown', (e) => {
    if (e.repeat || (e.target && e.target.tagName === 'INPUT')) return;
    if (e.code === 'KeyF' && !b.hidden) b.click(); else if ((e.code === 'Space' || e.code === 'KeyB') && !bb.hidden) { e.preventDefault(); bb.click(); }
  });
}
function kartPress() {
  if (KART.mode === 'out') kartBoard(); else if (KART.mode === 'in') kartExit();
}
// быстрый переход: на пляж и обратно к воротам арены
function kartAtBeach() { return hero.root.position.x > -150; }
function kartTeleport() {
  if (!(hero.root.parent === scene && ctl.mode === 'walk' && KART.mode === 'out' && CAR.mode === 'out' && !S.busy && ONLINE.where === 'beach' && ONLINE.phase === 'beach' && !ONLINE.myHop)) return;
  const p = hero.root.position;
  if (kartAtBeach()) { p.x = -212.5; p.z = 0; S.yaw = -Math.PI / 2; camYaw = camYawS = Math.PI / 2; }
  else { const sp = dW(-4.55, -3.4); p.x = sp.x; p.z = sp.z; S.yaw = Math.atan2(STALL.x - sp.x, STALL.z - sp.z); camYaw = camYawS = CAM_TABLE_YAW; }
  p.y = sandY(p.x); camFocus.set(p.x, p.y, p.z); OW.gl = [1e9, 1e9]; OW.t = 0; ONLINE.lastSent = '';
}
function kartHudUpdate() {
  const U = KART.ui, M = KART.ks[KART.mine], R = RACE;
  const show = KART.mode === 'in' || KART.mode === 'board' || R.ph !== 'idle';
  U.hud.hidden = !show;
  if (show) {
    let ms = 0;
    if (R.ph === 'go') ms = (T - R.t0) * 1000; else if (R.ph === 'done') ms = R.fin[KART.mine] || (T - R.t0) * 1000;
    if (R.ph === 'go' && R.fin[KART.mine]) ms = R.fin[KART.mine];
    const tt = kFmt(ms); if (U.time.textContent !== tt) U.time.textContent = tt;
    const lap = Math.min(KV.laps, Math.max(1, R.laps[KART.mine] || (R.ph === 'go' ? 1 : 1))), lt = R.fin[KART.mine] ? 'ФИНИШ' : 'КРУГ ' + lap + '/' + KV.laps;
    if (U.lap.textContent !== lt) U.lap.textContent = lt;
    U.l0.textContent = (R.fin[0] ? '🏁 ' : '') + R.laps[0] + '/' + KV.laps; U.l1.textContent = (R.fin[1] ? '🏁 ' : '') + R.laps[1] + '/' + KV.laps;
    U.r0.classList.toggle('me', KART.mine === 0); U.r1.classList.toggle('me', KART.mine === 1);
  }
  const big = R.bigT > 0 ? R.big : ''; if (big) { if (U.big.textContent !== big) U.big.textContent = big; } U.big.hidden = !big;
  // кнопки
  let bt = null;
  if (KART.mode === 'out') { if (kartCanSit() && kartNear()) bt = '🏎 Сесть в карт'; }
  else if (KART.mode === 'in' && Math.abs(M.v) < 0.9 && R.ph !== 'go' && R.ph !== 'count') bt = 'Выйти из карта';
  U.btn.hidden = !bt; if (bt && U.btn.textContent !== bt) U.btn.textContent = bt;
  const sb = KART.mode === 'in' && M.seated; U.berry.hidden = !sb; U.berry.classList.toggle('dis', T < KART.berryCd || M.crash > 0);
  const canTp = hero.root.parent === scene && ctl.mode === 'walk' && KART.mode === 'out' && CAR.mode === 'out' && ONLINE.joined && ONLINE.where === 'beach' && ONLINE.phase === 'beach';
  U.home.hidden = true;   // кнопки телепорта нет: до картинга только доехать
}
function kartGuide() {
  if (!KART.ready) return null;
  const M = KART.ks[KART.mine], R = RACE, other = otherName();
  if (KART.mode === 'board' || KART.mode === 'exit') return { h: '', m: null };
  if (KART.mode !== 'in') return null;
  if (R.ph === 'count') return { h: 'Старт!', m: null };
  if (R.ph === 'go') return { h: R.fin[KART.mine] ? 'Финиш! Ждём результат…' : 'Гонка! Круг ' + Math.min(KV.laps, Math.max(1, R.laps[KART.mine])) + ' из ' + KV.laps + '. 🍓 — кинуть клубникой в соперника.', m: null };
  if (R.ph === 'done') return { h: (R.msg || 'Заезд окончен') + '. Поезжай к красному квадрату для нового заезда.', m: null };
  if (M.ready) { const O = KART.ks[1 - KART.mine], pt = ONLINE.peer && ONLINE.pw === 'kart' && KART.peerK === O; return { h: pt ? 'Готово! Ждём, пока ' + other + ' встанет в свой квадрат…' : (ONLINE.peer ? 'Готово! ' + other + ' ещё не в картинге. Стартуем без соперника…' : 'Готово! Сейчас дадим старт.'), m: null }; }
  if (M.inBox) return { h: 'Остановись в квадрате — отпусти газ.', m: null };
  return { h: 'Следуй за красной полоской к старту и остановись в красном квадрате.', m: null };
}
function kartCtlMode() {
  if (!KART.ready || KART.mode === 'out') return null;
  return KART.mode === 'in' ? 'drive' : 'none';
}

// ---------- кадр ----------
function kartTick(dt) {
  const KT = KART; if (!KT.ready || KT.dead || !hero || !hero.root || !vendor || !vendor.root) return;
  if (KT.mode === 'out') KT.mine = kartMineIdx();
  const M = KT.ks[KT.mine];
  kartSeq(dt);
  { const on = KT.mode === 'in'; if (on !== KART.padOn) { KART.padOn = on; document.body.classList.toggle('kartin', on); if (!on) kPadReset(); } }
  if (KT.mode === 'in' && M.seated) {
    kartDrive(M, dt); if (M.crash > 0) M.crash -= dt;
    S.ksteer = M.st; S.mode = hero.rigged ? 'kart' : 'sit';
  } else if (KT.mode === 'board' || KT.mode === 'exit') { M.v *= Math.exp(-8 * dt); }
  KT.ks.forEach((K) => {
    if (K === M && KT.mode !== 'out' && K.mode === 'drive') return;
    if (K.mode === 'remote') {
      const k = 1 - Math.exp(-12 * dt), oh = K.h;
      K.x += (K.tx - K.x) * k; K.z += (K.tz - K.z) * k; K.h = lerpAngle(K.h, K.th, k); K.v += (K.tv - K.v) * (1 - Math.exp(-8 * dt));
      const dh = kAng(K.h - oh), st = Math.abs(K.v) > 0.8 && dt > 0 ? clamp(-dh / dt * KV.L / K.v / 0.6, -1, 1) : 0;
      K.st += (st - K.st) * (1 - Math.exp(-8 * dt)); vState.ksteer = K.st;
      if (K.crash > 0) K.crash -= dt;
    } else if (K.mode === 'ret' && K.ret) {
      const r = K.ret; r.t += dt; const u = Math.min(1, r.t / r.d), e = u * u * (3 - 2 * u);
      K.x = r.x0 + (r.pk.x - r.x0) * e; K.z = r.z0 + (r.pk.z - r.z0) * e; K.h = r.h0 + kAng(r.pk.h - r.h0) * e; K.v = u < 1 ? 3 : 0;
      if (u >= 1) { K.mode = 'park'; K.ret = null; K.v = 0; K.st = 0; K.x = r.pk.x; K.z = r.pk.z; K.h = r.pk.h; }
      if (K.crash > 0) K.crash -= dt;
    } else { K.v *= Math.exp(-5 * dt); if (K.crash > 0) K.crash -= dt; K.st += (0 - K.st) * (1 - Math.exp(-6 * dt)); }
    kUpdateView(K, dt);
  });
  if (KT.mode !== 'out' && M.mode === 'drive') kUpdateView(M, dt);
  // сидящие остаются на местах (позицию уточняет kartPost по тазу)
  if (KT.mode === 'in' && M.seated && hero.root.parent === M.g) { hero.root.rotation.x = hero.root.rotation.z = 0; }
  if (KT.peerK && ONLINE.pw === 'kart' && vendor.root.parent === KT.peerK.g) { vendor.root.rotation.x = vendor.root.rotation.z = 0; }
  raceTick(dt); cerTick(dt); kartShotsTick(dt);
  kartRibbonUpdate(M, KT.mode === 'in' && M.seated && RACE.ph === 'idle' && !M.ready && !M.inBox, dt);
  if (audio.kart) audio.kart(KT.mode === 'in' ? Math.abs(M.v) / KV.max : (KT.peerK ? Math.abs(KT.peerK.v) / KV.max * 0.6 : -1), KT.mode === 'in' || !!KT.peerK);
  kartHudUpdate();
}
function kartFrame(dt) {
  try { kartTick(dt); } catch (e) {
    KART.dead = true; owErr('карт-кадр', e);
    try { if (hero.root.parent !== scene) reparent(hero.root, scene); carScale(hero.root, 1); S.ground = true; S.mode = 'idle'; KART.mode = 'out'; KART.ui.btn.hidden = true; KART.ui.berry.hidden = true; kartHelmet(hero, false); } catch (x) {}
  }
}
function kartInit() {
  if (KART.ready || !AR.ready) return;
  kartUI(); KART.mine = 0;
  for (let i = 0; i < 2; i++) { const K = kBuild(i); KART.ks.push(K); scene.add(K.g); K.g.position.set(K.x, AR.plateY + 0.02, K.z); K.g.rotation.y = K.h; }
  owSafe('дорожка', kartRibbonBuild);
  CAMS.kart = { o: [0, 3.5, 6.6], l: [0, 0.9, 0], f: 'hero' };
  KART.ready = true;
}
// ---------- игра только в горизонтальном положении ----------
function orientInit() {
  const st = document.createElement('style');
  st.textContent = `#rotwarn{position:fixed;inset:0;z-index:200;display:none;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:linear-gradient(160deg,#12395b,#0a2238);color:#fff;font:900 22px/1.25 var(--body);text-align:center;padding:24px}
#rotwarn .ph{font-size:78px;display:inline-block;animation:rotph 2.2s ease-in-out infinite}
@keyframes rotph{0%,15%{transform:rotate(0)}55%,100%{transform:rotate(-90deg)}}
body.portrait-lock #rotwarn{display:flex}`;
  document.head.appendChild(st);
  const d = document.createElement('div'); d.id = 'rotwarn'; d.innerHTML = '<div class="ph">📱</div><div>Поверните телефон горизонтально</div><div style="font-size:14px;font-weight:700;opacity:.8">Игра идёт только в горизонтальном положении</div>';
  document.body.appendChild(d);
  const touch = () => (window.matchMedia && matchMedia('(pointer: coarse)').matches) || (('ontouchstart' in window) && Math.min(screen.width, screen.height) < 900);
  const upd = () => { const portrait = window.innerHeight > window.innerWidth * 1.02; document.body.classList.toggle('portrait-lock', portrait && touch()); };
  window.addEventListener('resize', upd); window.addEventListener('orientationchange', () => setTimeout(upd, 120)); upd();
  [['mobile-web-app-capable', 'yes'], ['apple-mobile-web-app-capable', 'yes'], ['apple-mobile-web-app-status-bar-style', 'black-translucent'], ['theme-color', '#12395b']].forEach(([n, c]) => { if (!document.querySelector('meta[name="' + n + '"]')) { const m = document.createElement('meta'); m.name = n; m.content = c; document.head.appendChild(m); } });
  let tried = false;
  const lock = () => {
    if (tried || !touch()) return; tried = true;
    try { const el = document.documentElement; const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : (el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null); Promise.resolve(p).catch(() => {}).then(() => { try { return screen.orientation && screen.orientation.lock ? screen.orientation.lock('landscape') : null; } catch (e) { return null; } }).catch(() => {}); } catch (e) {}
  };
  const again = () => { if (!touch() || document.fullscreenElement || document.webkitFullscreenElement) return; try { const el = document.documentElement; const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : (el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null); Promise.resolve(p).catch(() => {}).then(() => { try { return screen.orientation && screen.orientation.lock ? screen.orientation.lock('landscape') : null; } catch (e) { return null; } }).catch(() => {}); } catch (e) {} };
  let retries = 0;
  window.addEventListener('click', () => { setTimeout(() => { if (!tried) lock(); else if (retries < 2 && !document.fullscreenElement && !document.webkitFullscreenElement && !(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName))) { retries++; again(); } }, 60); }, { passive: true });
  // кнопка «Выйти»: выходит из полного экрана и из игры на главную сайта
  const ex = document.createElement('button'); ex.id = 'kExit'; ex.type = 'button'; ex.textContent = '✕ Выйти'; ex.setAttribute('aria-label', 'Выйти из игры');
  ex.addEventListener('click', (e) => {
    e.preventDefault();
    try { if (ONLINE.sock) ONLINE.sock.close(); } catch (er) {}
    try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); else if (document.webkitFullscreenElement && document.webkitExitFullscreen) document.webkitExitFullscreen(); } catch (er) {}
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (er) {}
    setTimeout(() => { location.href = '/'; }, 120);
  });
  (document.getElementById('app') || document.body).appendChild(ex);
}
// ---------- раскладка экрана: слева ходьба/чат, справа танцы; в карте — стрелки ----------
const KPAD = { u: 0, d: 0, l: 0, r: 0, ids: {} };
function kPadApply() { input.x = KPAD.r - KPAD.l; input.y = KPAD.u - KPAD.d; }
function kPadReset() { KPAD.u = KPAD.d = KPAD.l = KPAD.r = 0; KPAD.ids = {}; document.querySelectorAll('.kpb.on').forEach((e) => e.classList.remove('on')); if (KART.padOn === false) { input.x = 0; input.y = 0; } }
function layoutUI() {
  const st = document.createElement('style');
  st.textContent = `
body.online .stick{left:max(22px,env(safe-area-inset-left,0px));right:auto;bottom:24px}
body.online .dances{left:auto;right:max(10px,env(safe-area-inset-right,0px));top:44px;bottom:8px;width:auto;flex-wrap:nowrap;justify-content:flex-start;align-content:normal;align-items:flex-end}
body.online .pill{top:8px;right:max(10px,env(safe-area-inset-right,0px));padding:6px 12px;font-size:12px}
body.online .dbtn.chatb{left:max(10px,env(safe-area-inset-left,0px));top:8px;bottom:auto;z-index:8}
body.online .dbtn.chatb::before{content:'';position:absolute;inset:-9px}
body.online .chatlog{left:max(10px,env(safe-area-inset-left,0px));top:54px;bottom:auto;width:min(270px,36vw);max-height:128px;overflow:hidden;justify-content:flex-start}
body.online .chatbar{left:max(58px,calc(env(safe-area-inset-left,0px) + 52px));right:auto;top:8px;bottom:auto;width:min(360px,calc(50vw - 66px))}
body.online #carBtn{right:76px;bottom:24px}
body.online .pushb{right:76px;bottom:84px}
body.online #kBtn{right:76px;bottom:24px;height:46px}
body.online #kHome{right:196px;top:8px;padding:6px 12px;font-size:12px}
body.online .pill{right:max(84px,calc(env(safe-area-inset-right,0px) + 78px))}
#kExit{position:absolute;right:max(10px,env(safe-area-inset-right,0px));top:8px;z-index:20;pointer-events:auto;border:0;border-radius:999px;padding:6px 12px;background:rgba(18,57,91,.82);color:#fff;font:900 12px var(--body);box-shadow:0 3px 0 #0a2238}
body.online #khud{left:50%;transform:translateX(-50%);top:8px}
@media (max-height:560px){
#lobby.sheet{top:4px;bottom:4px;align-items:center;padding:0 max(14px,env(safe-area-inset-right,0px)) 0 max(14px,env(safe-area-inset-left,0px))}
#lobby .card{width:min(100%,640px);max-height:100%;overflow-y:auto;display:grid;grid-template-columns:1fr 1fr;column-gap:18px;align-content:center;padding:12px 18px 14px;border-radius:22px}
#lobby .card h1{grid-column:1/-1;font-size:26px;margin:0 0 4px}
#lobby .card p{margin:0 0 8px;font-size:13px;line-height:1.3}
#lobby .card #lobbyP{grid-column:1/-1}
#lobby .card .play{min-height:42px;font-size:17px}
#lobby .card .play.alt{margin-top:10px}
#lobby .card .or{grid-column:2;grid-row:3;margin:0 0 6px;font-size:12px;align-self:end}
#lobby .card .row{grid-column:2;grid-row:4 / span 2}
#lobby .card input{height:42px;font-size:19px}
#lobby .card .err{grid-column:1/-1;margin:6px 0 0}
#lobby .card [data-role=seller]{grid-column:1;grid-row:3}
#lobby .card [data-role=buyer]{grid-column:1;grid-row:4}
}
#lobby.typing .card h1,#lobby.typing .card #lobbyP,#lobby.typing .card .or,#lobby.typing .card [data-role]{display:none}
#lobby.typing .card{grid-template-columns:1fr}
#lobby.typing .card .row{grid-column:1;grid-row:auto}
#lobby.typing.sheet{align-items:flex-start;top:4px}
body.kartin .stick{display:none!important}
body.kartin .dances{display:none}
body.kartin #kBtn{right:max(22px,env(safe-area-inset-right,0px));bottom:196px}
body.kartin #kBerry{right:max(22px,env(safe-area-inset-right,0px));bottom:112px;width:70px;height:70px}
.kpad{position:absolute;z-index:7;display:none;gap:12px;pointer-events:auto;touch-action:none}
body.kartin .kpad{display:flex}
#kPadL{left:max(22px,env(safe-area-inset-left,0px));bottom:22px;flex-direction:column}
#kPadR{right:max(22px,env(safe-area-inset-right,0px));bottom:22px}
.kpb{width:78px;height:78px;border-radius:22px;border:3px solid rgba(255,255,255,.8);background:rgba(18,57,91,.55);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);color:#fff;font:900 36px/1 var(--body);display:flex;align-items:center;justify-content:center;touch-action:none;-webkit-user-select:none;user-select:none;padding:0;box-shadow:0 4px 0 rgba(10,34,56,.5)}
.kpb.on{background:rgba(229,48,76,.78);transform:translateY(2px);box-shadow:0 2px 0 rgba(10,34,56,.5)}`;
  document.head.appendChild(st);
  const app = document.getElementById('app') || document.body;
  const mkPad = (id, items) => {
    const p = document.createElement('div'); p.id = id; p.className = 'kpad'; app.appendChild(p);
    items.forEach(([k, label, aria]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'kpb'; b.textContent = label; b.setAttribute('aria-label', aria); p.appendChild(b);
      const on = (ev) => { ev.preventDefault(); try { b.setPointerCapture(ev.pointerId); } catch (e) {} KPAD.ids[ev.pointerId] = k; KPAD[k] = 1; b.classList.add('on'); kPadApply(); audio.unlock(); };
      const off = (ev) => { if (KPAD.ids[ev.pointerId] !== k) return; delete KPAD.ids[ev.pointerId]; if (!Object.values(KPAD.ids).includes(k)) { KPAD[k] = 0; b.classList.remove('on'); } kPadApply(); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  };
  { const lob = document.getElementById('lobby'); let tt = 0;
    if (lob) {
      document.addEventListener('focusin', (e) => { if (e.target && e.target.id === 'codeIn') { clearTimeout(tt); lob.classList.add('typing'); setTimeout(() => { try { e.target.scrollIntoView({ block: 'center' }); } catch (er) {} }, 250); } });
      document.addEventListener('focusout', (e) => { if (e.target && e.target.id === 'codeIn') { clearTimeout(tt); tt = setTimeout(() => lob.classList.remove('typing'), 450); } });
    } }
  mkPad('kPadL', [['u', '▲', 'Газ'], ['d', '▼', 'Назад']]);
  mkPad('kPadR', [['l', '◀', 'Влево'], ['r', '▶', 'Вправо']]);
}

owSafe('раскладка', layoutUI); owSafe('ориентация', orientInit);
owSafe('арена', arenaInit);
owSafe('карты', kartInit);
