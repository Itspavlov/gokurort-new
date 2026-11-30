// ================= ОНЛАЙН: МАШИНА (Toyota Supra из архива). Кто сел первым — за рулём, второй садится рядом =================
const CARDATA = __CARDATA__;
// +x модели — левый борт (место водителя), +z — вперёд. h — курс (вперёд = (sin h, cos h))
const CAR = { g: null, bodyG: null, x: OW_PARK.x, z: OW_PARK.z, h: OW_PARK.h, v: 0, vPrev: 0, steer: 0, spin: 0, mode: 'out', seq: null, d: [0, 0], dT: [0, 0], doors: [], steerG: [], spinG: [], blob: null,
  vmax: 24, vrev: 7, L: 2.7, seated: false, drv: false, declined: false, tx: 0, tz: 0, th: 0, tv: 0, pitch: 0, roll: 0, ready: false, dead: false, sx: 0, sh: 0 };
const CAR_SEAT = [[0.4, 0.5, -0.42], [-0.4, 0.5, -0.42]];   // [водитель, пассажир]
const CAR_DOORX = [1.0, -1.0], CAR_DOORZ = [-0.1, -0.1], CAR_SC = 0.78, CAR_VK = 0.92;   // продавец выше героини: чуть меньше, чтобы голова не торчала из крыши
const CAR_UI = {};
const carLocal = (wx, wz) => { const dx = wx - CAR.x, dz = wz - CAR.z, c = Math.cos(CAR.h), s = Math.sin(CAR.h); return [dx * c - dz * s, dx * s + dz * c]; };
const carWorld = (lx, lz) => { const c = Math.cos(CAR.h), s = Math.sin(CAR.h); return [CAR.x + lx * c + lz * s, CAR.z - lx * s + lz * c]; };

function carPartMesh(d, mat) {
  const q = CARDATA.q, p16 = new Int16Array(owB64(d.p)), pos = new Float32Array(p16.length);
  for (let i = 0; i < p16.length; i++) pos[i] = p16[i] / q;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(owB64(d.n)), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(owB64(d.uv)), 2, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(owB64(d.i)), 1));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = true; return m;
}
// ---- HD: лак (мягкий розовый, прозрачный лак сверху), хром, резина, пластик — по цвету исходной текстуры ----
const CAR_PINK = 0xe896b4;
function carPaintHD(tex) {
  const m = new THREE.MeshPhysicalMaterial({ map: tex, color: 0xffffff, roughness: 0.5, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.5, side: THREE.DoubleSide });
  const pk = new THREE.Color(CAR_PINK).convertSRGBToLinear();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPink = { value: pk };
    sh.fragmentShader = 'uniform vec3 uPink;\nfloat cPk, cCr, cDk;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
  {
    vec3 tc = diffuseColor.rgb; float mx = max(tc.r, max(tc.g, tc.b)), mn = min(tc.r, min(tc.g, tc.b)), sat = (mx - mn) / max(mx, 1e-4);
    float lum = dot(tc, vec3(0.2126, 0.7152, 0.0722));
    cPk = smoothstep(0.05, 0.16, tc.r - tc.g) * smoothstep(0.02, 0.07, tc.b - tc.g);
    cCr = smoothstep(0.30, 0.55, lum) * (1.0 - smoothstep(0.10, 0.25, sat)) * (1.0 - cPk);
    cDk = (1.0 - smoothstep(0.03, 0.12, lum)) * (1.0 - cPk);
    diffuseColor.rgb = mix(tc, uPink * clamp(lum / 0.42, 0.55, 1.2), cPk);
  }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(0.55, 0.42, cDk), 0.24, cPk); roughnessFactor = mix(roughnessFactor, 0.16, cCr);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = cCr * 0.92;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= max(cPk, cCr * 0.5);');
  };
  m.customProgramCacheKey = () => 'carpaint';
  return m;
}
function carDoorHD() {
  const m = new THREE.MeshPhysicalMaterial({ color: CAR_PINK, roughness: 0.24, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.5, side: THREE.FrontSide });
  m.color.convertSRGBToLinear(); return m;
}
function buildCar() {
  const P = CARDATA.parts, g = new THREE.Group(), bodyG = new THREE.Group(); g.add(bodyG);
  const tex = new THREE.Texture(), im = new Image(); im.onload = () => { tex.image = im; tex.needsUpdate = true; }; im.src = CARDATA.tex; tex.anisotropy = 4;
  const hd = typeof GFX !== 'undefined' && GFX.hd;
  const paint = hd ? carPaintHD(tex) : new THREE.MeshPhongMaterial({ map: tex, color: 0xffffff, specular: 0x5a5e66, shininess: 60, side: THREE.DoubleSide });
  const glass = hd ? new THREE.MeshPhysicalMaterial({ color: 0x050608, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.7, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
    : new THREE.MeshPhongMaterial({ color: 0x0b0d10, specular: 0x8a9099, shininess: 110, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  bodyG.add(carPartMesh(P.body, paint));
  if (P.BP) {   // проёмы дверей и стыки — в цвет кузова
    const bpm = hd ? new THREE.MeshPhysicalMaterial({ color: CAR_PINK, roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5, side: THREE.DoubleSide }) : new THREE.MeshPhongMaterial({ color: 0xe794b0, specular: 0x5a5e66, shininess: 60, side: THREE.DoubleSide });
    if (hd) bpm.color.convertSRGBToLinear(); bodyG.add(carPartMesh(P.BP, bpm));
  }
  ['GB', 'QL', 'QR'].forEach((k) => { if (P[k]) { const m = carPartMesh(P[k], glass); m.renderOrder = 2; m.castShadow = false; bodyG.add(m); } });
  const trim = hd ? new THREE.MeshStandardMaterial({ color: 0x141215, roughness: 0.78, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.6 }) : new THREE.MeshLambertMaterial({ color: 0x1a181b, side: THREE.DoubleSide });
  const trimBack = hd ? new THREE.MeshStandardMaterial({ color: 0x141215, roughness: 0.78, metalness: 0, side: THREE.BackSide, envMapIntensity: 0.6 }) : null;
  const doorPh = new THREE.MeshPhongMaterial({ color: 0xe794b0, specular: 0x5a5e66, shininess: 60, side: THREE.DoubleSide });   // дверь: гладкая розовая краска, внутри — обшивка
  [['DL', 'KL', 'WL'], ['DR', 'KR', 'WR']].forEach(([k, kf, kw]) => {   // двери: шарнир у передней кромки; с дверью двигаются рамка окна и стекло
    const dm = carPartMesh(P[k], hd ? carDoorHD() : doorPh);
    if (hd) { const back = new THREE.Mesh(dm.geometry, trimBack); back.frustumCulled = false; dm.add(back); }   // изнанка двери — обшивка try { const gg = dm.geometry; gg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(gg.attributes.position.count * 3), 3)); gg.computeVertexNormals(); } catch (e) {}
    const pv = new THREE.Group(); pv.position.set(P[k].pv[0], P[k].pv[1], P[k].pv[2]); pv.add(dm);
    if (P[kf]) pv.add(carPartMesh(P[kf], paint));
    const kn = k === 'DL' ? 'NL' : 'NR'; if (P[kn]) pv.add(carPartMesh(P[kn], trim));   // внутренняя обшивка двери
    if (P[kw]) { const w = carPartMesh(P[kw], glass); w.renderOrder = 2; w.castShadow = false; pv.add(w); }
    bodyG.add(pv); CAR.doors.push(pv);
  });
  ['FL', 'FR', 'RL', 'RR'].forEach((k) => {   // колёса: поворот руля (steerG) + вращение (spinG)
    const sg = new THREE.Group(), pg = new THREE.Group(); sg.position.set(P[k].pv[0], P[k].pv[1], P[k].pv[2]);
    pg.add(carPartMesh(P[k], paint)); sg.add(pg); g.add(sg); CAR.steerG.push(sg); CAR.spinG.push(pg);
  });
  // мягкая тень под машиной, пока не работают настоящие тени
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const cx = cv.getContext('2d');
  const gr = cx.createRadialGradient(32, 64, 6, 32, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(0.7, 'rgba(0,0,0,.26)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  cx.fillStyle = gr; cx.fillRect(0, 0, 64, 128);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; sh.renderOrder = 1; g.add(sh); CAR.blob = sh;
  CAR.bodyG = bodyG; CAR.g = g; return g;
}

// ---- интерфейс ----
function carUI() {
  const st = document.createElement('style');
  st.textContent = `.glass{pointer-events:auto;border:2px solid rgba(255,255,255,.78);background:rgba(18,57,91,.42);-webkit-backdrop-filter:blur(7px) saturate(1.4);backdrop-filter:blur(7px) saturate(1.4);color:#fff;font:900 17px var(--body);letter-spacing:.02em;text-shadow:0 1px 3px rgba(10,40,70,.7)}
.glass:active{transform:scale(.93)}
#carBtn{position:absolute;right:max(30px,calc(env(safe-area-inset-right,0px) + 24px));bottom:222px;min-width:140px;height:54px;padding:0 26px;border-radius:999px;z-index:7;font-size:19px}
#carBtn[hidden]{display:none}
@media (max-height:430px){#carBtn{bottom:110px;right:190px;height:46px}}`;
  document.head.appendChild(st);
  const app = document.getElementById('app') || document.body;
  const b = document.createElement('button'); b.id = 'carBtn'; b.type = 'button'; b.className = 'glass'; b.hidden = true; app.appendChild(b);
  CAR_UI.btn = b;
  b.addEventListener('click', (e) => { e.preventDefault(); audio.unlock(); b.blur(); carPress(); });
  window.addEventListener('keydown', (e) => { if (e.repeat || (e.target && e.target.tagName === 'INPUT')) return; if (e.code === 'KeyF' && !b.hidden) b.click(); });
}
function carPress() {
  if (CAR.mode === 'out') { if (ONLINE.pcar === 'car') { CAR.declined = false; carPassengerBoard(); } else carBoard(); }
  else if (CAR.mode === 'in') { if (CAR.drv) carExit(); else carPassengerLeave(true); }
}

// ---- что считать препятствием ----
function carBlocked(x, z, h) {
  const s = Math.sin(h), c = Math.cos(h);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const dz = a * 1.85, dx = b * 0.85, px = x + s * dz + c * dx, pz = z + c * dz - s * dx; if (owBlocked(px, pz)) return true; if (typeof RC !== 'undefined' && RC.ready && obbHit(px, pz, RC.x, RC.z, RC.h, 1.05, 2.25)) return true; }
  return false;
}
// пешеход упирается в стоящую машину и в стволы
function carWalkPush(p) {
  owPushTree(p); arenaPush(p); if (typeof rcWalkPush === 'function') rcWalkPush(p); if (typeof templeWalk === 'function') templeWalk(p);
  if (!CAR.ready || CAR.mode !== 'out' || hero.root.parent !== scene) return;
  const l = carLocal(p.x, p.z), hx = 1.45, hz = 2.8;
  if (Math.abs(l[0]) >= hx || Math.abs(l[1]) >= hz) return;
  const px = hx - Math.abs(l[0]), pz = hz - Math.abs(l[1]);
  if (px < pz) l[0] = (l[0] < 0 ? -1 : 1) * hx; else l[1] = (l[1] < 0 ? -1 : 1) * hz;
  const w = carWorld(l[0], l[1]); p.x = w[0]; p.z = w[1];
}

// ---- условия ----
const carCanSit = () => CAR.ready && !CAR.dead && CAR.mode === 'out' && hero.root.parent === scene && ctl.mode === 'walk' && !S.busy && !S.kick && !S.seated && !ONLINE.myHop && !ONLINE.falling &&
  ONLINE.where === 'beach' && ONLINE.phase === 'beach' && (ONLINE.pw === 'beach' || !ONLINE.peer || RC.peer) && RC.mode === 'out' && ONLINE.pcar !== 'car';
const carSeatPos = (i) => ({ x: CAR_SEAT[i][0], y: CAR_SEAT[i][1], z: CAR_SEAT[i][2] });
const carHop = (from, to, u, arc) => ({ x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u + Math.sin(Math.PI * u) * arc, z: from.z + (to.z - from.z) * u });
const carSetPos = (o, p) => { o.position.x = p.x; o.position.y = p.y; o.position.z = p.z; };
const carSmooth = (u) => u * u * (3 - 2 * u);
function carExitSpot(side) {
  const c = side > 0 ? [[1.9, -0.1], [2.6, -0.1], [1.9, -1.4], [-1.9, -0.1], [-2.6, -0.1]] : [[-1.9, -0.1], [-2.6, -0.1], [-1.9, -1.4], [1.9, -0.1], [2.6, -0.1]];
  for (let i = 0; i < c.length; i++) { const w = carWorld(c[i][0], c[i][1]); if (!owBlocked(w[0], w[1])) return w; }
  return carWorld(c[0][0], c[0][1]);
}
const carScale = (o, s) => { o.scale.x = o.scale.y = o.scale.z = s; };

// ---- водитель: посадка и высадка ----
function carBoard() {
  if (!carCanSit()) return;
  if (S.udance) stopDance();
  CAR.mode = 'board'; CAR.drv = true; CAR.declined = false; input.x = input.y = 0;
  CAR.seq = { ph: 0, t: 0, p0: null }; CAR.dT[0] = 1; CAR_UI.btn.hidden = true;
}
function carExit() {
  if (CAR.mode !== 'in' || !CAR.drv || Math.abs(CAR.v) > 0.8) return;
  CAR.mode = 'exit'; input.x = input.y = 0; CAR_UI.btn.hidden = true;
  CAR.seq = { ph: 0, t: 0, p0: null, p1: null }; CAR.dT[0] = 1;
}
function carWalkTo(tg, q, dt) {
  const hp = hero.root.position, dx = tg[0] - hp.x, dz = tg[1] - hp.z, d = Math.hypot(dx, dz);
  if (d > 0.14 && q.t < 4.2) { const st = Math.min(d, 3.6 * dt); hp.x += dx / d * st; hp.z += dz / d * st; S.yaw = Math.atan2(dx, dz); S.mode = 'walk'; if (!S.clip) S.clipRate = walkRateOf(3.6); return false; }
  hp.x = tg[0]; hp.z = tg[1]; return true;
}
function carSitDown(q, seat) {
  reparent(hero.root, CAR.g); q.p0 = { x: hero.root.position.x, y: hero.root.position.y, z: hero.root.position.z };
  S.mode = 'sit'; S.ground = false; S.clipRate = 0; S.yaw = 0; S.push = 0; carScale(hero.root, CAR_SC); q.seat = seat; q.t = 0; q.ph = 1;
}
function carSeqTick(dt) {
  const C = CAR, q = C.seq; if (!q) return;
  q.t += dt;
  if (C.mode === 'board' || C.mode === 'pboard') {
    const me = C.mode === 'board' ? 0 : 1;
    if (q.ph === 0) {                                   // идём к двери (или телепорт, если далеко)
      const tg = carWorld(me === 0 ? 1.75 : -1.75, -0.1), hp = hero.root.position;
      if (me === 1 && Math.hypot(tg[0] - hp.x, tg[1] - hp.z) > 14) { hp.x = tg[0] + (me ? -1.5 : 1.5); hp.z = tg[1]; }
      if (carWalkTo(tg, q, dt)) carSitDown(q, me);
    } else if (q.ph === 1) {                            // прыжок на сиденье
      const u = Math.min(1, q.t / 0.55);
      carSetPos(hero.root, carHop(q.p0, carSeatPos(q.seat), carSmooth(u), 0.35));
      if (u >= 1) { C.seated = true; q.ph = 2; q.t = 0; C.dT[me] = 0; }
    } else if (q.ph === 2) {                            // водитель ждёт соседа, пассажир ждёт закрытия двери
      if (me === 0) {
        const here = ONLINE.peer && ONLINE.pw === 'beach' && vendor.root.visible && ONLINE.where === 'beach' && ONLINE.phase === 'beach';
        if (here && q.t < 5.5) { const w = carLocal(vendor.root.position.x, vendor.root.position.z), nearDoor = Math.hypot(w[0] - CAR_DOORX[1], w[1] - CAR_DOORZ[1]) < 3.2; C.dT[1] = nearDoor ? 1 : 0; if (nearDoor || ONLINE.pcar === 'carp') return; }
      }
      C.dT[0] = C.dT[1] = 0; q.ph = 3; q.t = 0;
    } else if (q.ph === 3) {
      if (q.t > 0.3 && C.d[0] < 0.2 && C.d[1] < 0.2 || q.t > 1.4) {
        C.mode = 'in'; C.seq = null;
        if (me === 0) { setHint('Едем! Стик — газ и руль. Остановишься — появится «Выйти».'); setTimeout(() => setHint(''), 6500); if (ONLINE.pw === 'car') toast(otherName() + ' сел' + (ONLINE.role === 'seller' ? 'а' : '') + ' рядом', 1800); }
        else toast('Едем с ' + (seller ? 'Лерой' : 'Тарасом'), 1800);
      }
    }
  } else if (C.mode === 'exit' || C.mode === 'pexit') {
    const me = C.mode === 'exit' ? 0 : 1;
    if (me === 0) C.v *= Math.exp(-8 * dt);
    if (q.ph === 0) {
      if (q.t > 0.45) {
        q.ph = 1; q.t = 0; C.seated = false; reparent(hero.root, scene); carScale(hero.root, 1);
        q.p0 = { x: hero.root.position.x, y: hero.root.position.y, z: hero.root.position.z };
        const w = carExitSpot(me === 0 ? 1 : -1); q.p1 = { x: w[0], y: sandY(w[0]), z: w[1] };
        S.yaw = Math.atan2(q.p1.x - q.p0.x, q.p1.z - q.p0.z); S.mode = 'idle'; S.clipRate = 0;
      }
    } else if (q.ph === 1) {
      const u = Math.min(1, q.t / 0.55); carSetPos(hero.root, carHop(q.p0, q.p1, carSmooth(u), 0.35));
      if (u >= 1) { q.ph = 2; q.t = 0; C.dT[me] = 0; }
    } else if (q.ph === 2) {
      if (q.t > 0.4 || C.d[me] < 0.15) carFin(me === 0);
    }
  }
}
function carFin(driver) {
  const C = CAR; C.mode = 'out'; C.seq = null; C.seated = false; C.drv = false; C.v = 0;
  S.ground = true; S.mode = 'idle'; S.clipRate = 0; S.push = 0; hero.root.position.y = sandY(hero.root.position.x); hero.root.rotation.x = hero.root.rotation.z = 0;
  if (driver && ONLINE.joined) sendAct('sync', [C.x, C.z, Math.atan2(Math.sin(C.h), Math.cos(C.h))]);
}

// ---- пассажир (партнёр сел за руль) ----
function carPassengerBoard() {
  if (CAR.mode !== 'out' || CAR.declined || !CAR.ready || CAR.dead) return;
  if (hero.root.parent !== scene || S.busy || ONLINE.where !== 'beach' || ONLINE.phase !== 'beach' || ONLINE.myHop || ONLINE.falling) return;
  if (S.udance) stopDance();
  CAR.mode = 'pboard'; CAR.drv = false; input.x = input.y = 0; CAR.seq = { ph: 0, t: 0, p0: null }; CAR.dT[1] = 1; CAR_UI.btn.hidden = true;
}
function carPassengerLeave(manual) {
  if (CAR.mode !== 'in' || CAR.drv) { return; }
  if (manual && Math.abs(CAR.v) > 0.8) return;
  if (manual) CAR.declined = true;
  CAR.mode = 'pexit'; CAR.seq = { ph: 0, t: 0, p0: null, p1: null }; CAR.dT[1] = 1; CAR_UI.btn.hidden = true;
}
// удалённая модель садится на своё место или выходит
function carPeerSeat(tag) {
  const i = tag === 'car' ? 0 : 1;
  if (ONLINE.pw === 'car' && ONLINE.pseat === i) return;
  reparent(vendor.root, CAR.g); carScale(vendor.root, CAR_SC * CAR_VK); ONLINE.pw = 'car'; ONLINE.pseat = i; vendor.root.visible = true;
  carSetPos(vendor.root, carSeatPos(i)); vendor.root.rotation.set(0, 0, 0); vState.mode = 'sit'; vState.clip = null; vState.clipRate = 0;
  if (i === 1) CAR.dT[1] = 0;
}
function carPeerLeave() {
  if (ONLINE.pw !== 'car') return;
  const i = ONLINE.pseat; reparent(vendor.root, scene); carScale(vendor.root, 1);
  const w = carExitSpot(i === 0 ? 1 : -1); vendor.root.position.set(w[0], sandY(w[0]), w[1]); vendor.root.rotation.set(0, Math.atan2(w[0] - CAR.x, w[1] - CAR.z), 0);
  ONLINE.pw = 'beach'; ONLINE.pseat = -1; vState.mode = 'idle'; vState.clip = null;
}
// состояние партнёра: сидит ли он в машине
function carOnPeer(d) {
  if (!CAR.ready || CAR.dead || !d) return;
  const tag = d.c === 'car' || d.c === 'carp' ? d.c : null;
  if (tag) {
    const i = tag === 'car' ? 0 : 1, was = ONLINE.pcar;
    ONLINE.pcar = tag;
    if (tag === 'car') { CAR.tx = d.x; CAR.tz = d.z; CAR.th = d.yaw; CAR.tv = d.r; }
    if (tag === 'car' && !was && CAR.mode === 'out') {   // сосед сел за руль: сначала ставим машину как у него, потом садимся
      if (Math.hypot(CAR.x - d.x, CAR.z - d.z) > 0.3 || Math.abs(Math.atan2(Math.sin(CAR.h - d.yaw), Math.cos(CAR.h - d.yaw))) > 0.1) { CAR.x = d.x; CAR.z = d.z; CAR.h = d.yaw; }
      // сам не садимся: пассажир — только по кнопке «Сесть рядом»
    }
    if (tag === 'car' && !CAR.drv && (CAR.mode === 'out' || CAR.seated)) carPeerSeat('car');   // партнёр за рулём — сидит на месте водителя
    else if (tag === 'carp' && CAR.drv && CAR.seated) carPeerSeat('carp');
  } else if (ONLINE.pcar) {
    const was = ONLINE.pcar; ONLINE.pcar = null; CAR.declined = false;
    carPeerLeave();
    if (was === 'car' && !CAR.drv && (CAR.mode === 'in' || CAR.mode === 'pboard')) { if (CAR.mode === 'in') carPassengerLeave(false); else { CAR.mode = 'out'; CAR.seq = null; CAR.dT[1] = 0; } }
  }
}
function carOnSync(d) {   // партнёр припарковал машину
  if (!CAR.ready || CAR.mode !== 'out' || !Array.isArray(d) || d.length < 3) return;
  CAR.x = +d[0]; CAR.z = +d[1]; CAR.h = +d[2]; CAR.v = 0;
}
function carSyncPark() {   // после появления партнёра: показать, где стоит машина
  if (!CAR.ready || CAR.mode !== 'out' || !ONLINE.joined) return;
  sendAct('sync', [CAR.x, CAR.z, Math.atan2(Math.sin(CAR.h), Math.cos(CAR.h))]);
}
// партнёр вышел или связь оборвалась: его модель пропадает, пассажира высаживаем, водитель едет дальше один
function carPeerGone() {
  if (!CAR.ready) return;
  if (typeof RC !== 'undefined' && RC.peer) car2PeerGone();
  if (ONLINE.pw === 'car') carPeerLeave();
  ONLINE.pcar = null; CAR.declined = false;
  if (CAR.mode !== 'out' && !CAR.drv) {
    if (hero.root.parent !== scene) { reparent(hero.root, scene); const w = carExitSpot(-1); hero.root.position.set(w[0], sandY(w[0]), w[1]); }
    carScale(hero.root, 1); CAR.dT[0] = CAR.dT[1] = 0; carFin(false); S.yaw = CAR.h;
  }
}
// управление и камера для общей части (seaTick спрашивает)
function carCtlMode() {
  if (!CAR.ready || CAR.mode === 'out') return null;
  return CAR.mode === 'in' && CAR.drv ? 'drive' : 'none';
}
function carGuide() {
  if (!CAR.ready || CAR.mode === 'out') return null;
  if (CAR.mode === 'in') return { h: CAR.drv ? (ONLINE.pw === 'car' ? otherName() + ' едет с тобой. Пиши в чат 💬' : 'Стик — газ и руль.') : 'Едем! Можно писать в чат 💬, ' + otherName() + ' за рулём.', m: null };
  return { h: '', m: null };
}
// состояние для отправки партнёру: положение машины, тег водителя или пассажира
function carNetState() {
  if (!CAR.ready || !CAR.seated) return null;
  return { x: +CAR.x.toFixed(2), z: +CAR.z.toFixed(2), yaw: +Math.atan2(Math.sin(CAR.h), Math.cos(CAR.h)).toFixed(2), m: 'sit', c: CAR.drv ? 'car' : 'carp', r: +CAR.v.toFixed(2) };
}

// ---- каждый кадр ----
function carTick(dt) {
  const C = CAR; if (!C.ready || C.dead || !hero || !hero.root || !vendor || !vendor.root) return;
  // двери открываются, когда кто-то подходит
  if (C.mode === 'out') {
    C.dT[0] = C.dT[1] = 0;
    const near = (px, pz, i) => { const l = carLocal(px, pz); return Math.hypot(l[0] - CAR_DOORX[i], l[1] - CAR_DOORZ[i]) < 2.6; };
    if (hero.root.parent === scene && ctl.mode === 'walk') for (let i = 0; i < 2; i++) if (near(hero.root.position.x, hero.root.position.z, i)) C.dT[i] = 1;
    if (ONLINE.peer && vendor.root.visible && vendor.root.parent === scene && ONLINE.pw === 'beach') for (let i = 0; i < 2; i++) if (near(vendor.root.position.x, vendor.root.position.z, i)) C.dT[i] = 1;
  }
  carSeqTick(dt);
  const remote = !C.drv && ONLINE.pcar === 'car';
  if (C.mode === 'in' && C.drv) {
    const thr = input.y, vt = thr > 0.08 ? thr * C.vmax : thr < -0.08 ? thr * C.vrev : 0;
    const rate = Math.abs(thr) <= 0.08 ? 2.6 : (vt * C.v < 0 || Math.abs(vt) < Math.abs(C.v) ? 12 : 6.5);
    C.v += clamp(vt - C.v, -rate * dt, rate * dt);
    const sMax = 0.62 / (1 + Math.abs(C.v) / 9);
    C.steer += (input.x * sMax - C.steer) * (1 - Math.exp(-8 * dt));
    const nh = C.h - C.steer * C.v / C.L * dt, s = Math.sin(C.h), c = Math.cos(C.h), nx = C.x + s * C.v * dt, nz = C.z + c * C.v * dt;
    if (!carBlocked(nx, nz, nh)) { C.x = nx; C.z = nz; C.h = nh; }
    else if (!carBlocked(nx, nz, C.h)) { C.x = nx; C.z = nz; }
    else if (!carBlocked(C.x + s * C.v * dt * 0.4, C.z + c * C.v * dt * 0.4, C.h)) { C.x += s * C.v * dt * 0.4; C.z += c * C.v * dt * 0.4; C.v *= 0.6; }
    else { if (Math.abs(C.v) > 3 && audio.thump) audio.thump(); C.v = -C.v * 0.25; }
    if (Math.abs(C.v) > 2) camYaw = lerpAngle(camYaw, C.h + Math.PI, 1 - Math.exp(-1.6 * dt));
  } else if (remote) {   // машину ведёт партнёр: догоняем присланное положение
    const k = 1 - Math.exp(-12 * dt), oh = C.h;
    C.x += (C.tx - C.x) * k; C.z += (C.tz - C.z) * k; C.h = lerpAngle(C.h, C.th, k);
    C.v += (C.tv - C.v) * (1 - Math.exp(-8 * dt));
    const dh = Math.atan2(Math.sin(C.h - oh), Math.cos(C.h - oh));
    const st = Math.abs(C.v) > 1 && dt > 0 ? clamp(-dh / dt * C.L / C.v, -0.6, 0.6) : 0;
    C.steer += (st - C.steer) * (1 - Math.exp(-8 * dt));
    if (Math.abs(C.v) > 2) camYaw = lerpAngle(camYaw, C.h + Math.PI, 1 - Math.exp(-1.6 * dt));
  } else { C.v *= Math.exp(-6 * dt); if (Math.abs(C.v) < 0.02) C.v = 0; C.steer += (0 - C.steer) * (1 - Math.exp(-5 * dt)); }
  // кнопка
  if (C.mode === 'in') {
    const still = Math.abs(C.v) < 0.8; CAR_UI.btn.hidden = !still; if (still) CAR_UI.btn.textContent = 'Выйти';
  } else if (C.mode === 'out') {
    const nearHero = hero.root.parent === scene && ctl.mode === 'walk' && !S.busy && (() => { const l = carLocal(hero.root.position.x, hero.root.position.z); return Math.abs(l[0]) < 3.6 && Math.abs(l[1]) < 4.0; })();
    const peerDrives = ONLINE.pcar === 'car' && Math.abs(CAR.v) < 0.8 && hero.root.parent === scene && ctl.mode === 'walk' && !S.busy && RC.mode === 'out' && (typeof KART === 'undefined' || KART.mode === 'out');
    const ok = nearHero && (carCanSit() || peerDrives); CAR_UI.btn.hidden = !ok; if (ok) CAR_UI.btn.textContent = peerDrives ? 'Сесть рядом' : 'Сесть';
  } else CAR_UI.btn.hidden = true;
  // положение и вид
  const g = C.g; g.position.x = C.x; g.position.z = C.z; g.position.y = sandY(C.x) + 0.02; g.rotation.y = C.h;
  for (let i = 0; i < 2; i++) { C.d[i] += (C.dT[i] - C.d[i]) * (1 - Math.exp(-6.5 * dt)); C.doors[i].rotation.y = (i === 0 ? -1 : 1) * 1.15 * C.d[i]; }
  C.spin += C.v * dt / 0.378;
  for (let i = 0; i < 4; i++) { C.spinG[i].rotation.x = C.spin; if (i < 2) C.steerG[i].rotation.y = -C.steer; }
  const acc = (C.v - C.vPrev) / Math.max(dt, 0.001); C.vPrev = C.v;
  C.pitch += (clamp(-acc * 0.0022, -0.035, 0.035) - C.pitch) * (1 - Math.exp(-6 * dt));
  C.roll += (clamp(-C.steer * C.v * 0.0032, -0.045, 0.045) - C.roll) * (1 - Math.exp(-6 * dt));
  C.bodyG.rotation.x = C.pitch; C.bodyG.rotation.z = C.roll;
  C.blob.visible = !sun.castShadow;
  // сидящие остаются на местах
  const hop = C.seq && ((C.mode === 'board' || C.mode === 'pboard') && C.seq.ph < 2 || (C.mode === 'exit' || C.mode === 'pexit') && C.seq.ph >= 1);
  if (C.seated && !hop) { carSetPos(hero.root, carSeatPos(C.drv ? 0 : 1)); hero.root.rotation.x = hero.root.rotation.z = 0; }
  if (C.seated && !hop) { if (!C.drv && ONLINE.pcar === 'car' && ONLINE.pw !== 'car') carPeerSeat('car'); else if (C.drv && ONLINE.pcar === 'carp' && ONLINE.pw !== 'car') carPeerSeat('carp'); }
  if (ONLINE.pw === 'car' && vendor.root.parent === C.g) carSetPos(vendor.root, carSeatPos(ONLINE.pseat));
}
function carFrame(dt) {
  try { carTick(dt); if (audio.car) { const ride = CAR.mode === 'in' || CAR.mode === 'pboard' || CAR.mode === 'pexit'; audio.car(Math.min(1, Math.abs(CAR.v) / CAR.vmax), ride && CAR.seated !== undefined); } } catch (e) {
    CAR.dead = true; owErr('машина-кадр', e);
    try { if (hero.root.parent !== scene) reparent(hero.root, scene); carScale(hero.root, 1); S.ground = true; S.mode = 'idle'; CAR.mode = 'out'; CAR.seated = false; CAR_UI.btn.hidden = true; } catch (x) {}
  }
}
function carInit() {
  if (CAR.ready) return;
  carUI(); const g = buildCar(); g.position.set(CAR.x, sandY(CAR.x) + 0.02, CAR.z); g.rotation.y = CAR.h; scene.add(g);
  CAMS.drive = { o: [0, 5.0, 9.6], l: [0, 1.0, 0], f: 'hero' };
  CAR.ready = true;
}
owSafe('мир', owInit);
owSafe('машина', carInit);
