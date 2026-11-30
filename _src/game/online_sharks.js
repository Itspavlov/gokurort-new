// Акулы в онлайне: продавец считает движение (simShark), покупатель только рисует присланное (puppetShark).
function sharkO(sh) { return sh.o || (sh.o = { x: 0, y: -1.4, z: 0, ry: 0, pt: 0, mo: 0, hr: false }); }
// кого сейчас можно кусать: плывущие в воде (только считает продавец)
function sharkTargets() {
  const L = [];
  if (ONLINE.where === 'swim' && !ONLINE.falling) L.push({ me: true, p: hero.root.position });
  if (ONLINE.pw === 'swim' && !ONLINE.rHop) L.push({ me: false, p: vendor.root.position });
  return L;
}
function simShark(sh, dt, tg) {
  const o = sharkO(sh);
  let vic = null, bd = 1e9;
  for (let k = 0; k < tg.length; k++) {
    const t = tg[k], d = Math.hypot(t.p.x - (sh.chase ? sh.fx : o.x), t.p.z - (sh.chase ? sh.fz : o.z));
    if (d < bd) { bd = d; vic = t; }
  }
  if (vic && bd < 70) {
    if (!sh.chase) { sh.chase = true; sh.fx = o.x; sh.fz = o.z; sh.leaving = false; sh.hd = -o.ry; }
  } else if (sh.chase) {
    sh.chase = false; sh.ang = Math.atan2(sh.fz - center.z, sh.fx - center.x); sh.R = Math.hypot(sh.fx - center.x, sh.fz - center.z);
    if (ONLINE.fedAll) sh.leaving = true;
  }
  let px, pz;
  if (sh.chase) {
    const ph = sh.i * 2.1 + T * 0.8, tx = vic.p.x + Math.cos(ph) * 1.5, tz = vic.p.z + Math.sin(ph) * 1.5;
    const dx = tx - sh.fx, dz = tz - sh.fz, d = Math.hypot(dx, dz) || 1;
    const sp = (3.6 + sh.i * 0.35) * (sh.leap >= 0 ? 0.35 : 1), st = Math.min(d, sp * dt);
    sh.fx += dx / d * st; sh.fz += dz / d * st; if (sh.fx < 6.4) sh.fx = 6.4;
    const vx = vic.p.x - sh.fx, vz = vic.p.z - sh.fz;
    sh.hd = lerpAngle(sh.hd, d > 1.2 ? Math.atan2(dz, dx) : Math.atan2(vz, vx), 1 - Math.exp(-6 * dt));
    px = sh.fx; pz = sh.fz;
    const key = vic.me ? 'me' : 'rem';
    if (sh.leap < 0 && vic.p.x > 6.0 && Math.hypot(vx, vz) < 1.9 && ONLINE.cd[key] <= 0) {
      sh.leap = 0; sh.chomped = true; sh.bite = true; ONLINE.cd[key] = 1.5; hostBite(sh, vic);
    }
    sh.y += (-0.1 - sh.y) * (1 - Math.exp(-2.2 * dt));
  } else {
    sh.ang += sh.w * dt;
    const targetR = sh.leaving ? 26 : sh.R1;
    sh.R += (targetR - sh.R) * (1 - Math.exp(-(sh.leaving ? 0.8 : 1.1) * dt));
    const wantY = sh.leaving && sh.R > 20 ? -1.6 : -0.1;
    sh.y += (wantY - sh.y) * (1 - Math.exp(-2.2 * dt));
    px = center.x + Math.cos(sh.ang) * sh.R; pz = center.z + Math.sin(sh.ang) * sh.R;
    const sg = Math.sign(sh.w); sh.hd = Math.atan2(Math.cos(sh.ang) * sg, -Math.sin(sh.ang) * sg);
  }
  let lift = 0, pitch = 0;
  if (sh.leap >= 0) {
    if (!sh._lp) { sh._lp = true; audio.splash(0.55); }
    sh.leap += dt / (sh.bite ? 0.6 : 0.95);
    const q = Math.min(1, sh.leap), H = sh.bite ? 0.5 : 1.5, Pt = sh.bite ? 0.35 : 0.7;
    lift = Math.sin(Math.PI * q) * H; pitch = Math.sin(Math.PI * q) * Pt;
    sh.mouthOpen = q < 0.2 ? q / 0.2 : q < 0.6 ? 1 : Math.max(0, 1 - (q - 0.6) / 0.15);
    if (!sh.chomped && sh.leap > 0.45) {
      sh.chomped = true; sh.fed++; sh.incoming = Math.max(0, sh.incoming - 1); audio.chomp();
      burst(new V3(px, 1.2, pz), [0xffd166, 0xffffff, 0xe5304c], 14, 3);
      onFed();
    }
    if (sh.leap >= 1) { sh.leap = -1; sh.mouthOpen = 0; sh.bite = false; }
  } else { sh._lp = false; sh.mouthOpen = Math.max(0, sh.mouthOpen - dt * 3); }
  o.x = px; o.z = pz; o.y = waveY(px, pz, T) * 0.6 + sh.y + lift; o.ry = -sh.hd; o.pt = pitch; o.mo = sh.mouthOpen; o.hr = sh.fed >= SH_NEED;
}
// у покупателя акулы только следуют за присланными положениями
function puppetShark(sh, dt) {
  const o = sharkO(sh), t = sh.t;
  if (!t) return;
  if (!sh.snap) { o.x = t.x; o.y = t.y; o.z = t.z; o.ry = t.ry; o.pt = t.pt; o.mo = t.mo; o.hr = t.hr; sh.snap = true; sh.root.visible = true; return; }
  const k = 1 - Math.exp(-14 * dt);
  o.x += (t.x - o.x) * k; o.y += (t.y - o.y) * k; o.z += (t.z - o.z) * k;
  o.ry = lerpAngle(o.ry, t.ry, k); o.pt += (t.pt - o.pt) * k; o.mo += (t.mo - o.mo) * k; o.hr = t.hr;
}
function drawShark(sh) {
  const o = sharkO(sh);
  sh.root.position.set(o.x, o.y, o.z); sh.root.rotation.y = o.ry;
  sh.body.rotation.z = o.pt; sh.body.rotation.x = Math.sin(T * 2 + sh.i) * 0.05; sh.body.rotation.y = Math.sin(T * 3 + sh.i * 2) * 0.12;
  { const a = sh.geo.attributes.position, b = sh.base, ph = T * 4.6 + sh.i * 1.7, amp = 0.14;
    for (let q = 0; q < a.count; q++) { const x = b[q * 3], w = Math.max(0, Math.min(1, (0.2 - x) / 1.9)); a.setXYZ(q, x, b[q * 3 + 1], b[q * 3 + 2] + Math.sin(ph - x * 2.1) * amp * w * w); }
    a.needsUpdate = true; }
  sh.mouth.visible = o.mo > 0.05; sh.mouth.scale.setScalar(0.4 + o.mo * 0.8);
  sh.heart.visible = !!o.hr; sh.heart.position.y = 1.6 + Math.sin(T * 3 + sh.i) * 0.12;
}
function updateSharks(dt) {
  const host = seller;
  if (host && ONLINE.feeding && ONLINE.phase === 'sea') { const k = 1 - Math.exp(-2 * dt); center.x += (boat.position.x - center.x) * k; center.z += (boat.position.z - center.z) * k; }
  ONLINE.cd.me = Math.max(0, ONLINE.cd.me - dt); ONLINE.cd.rem = Math.max(0, ONLINE.cd.rem - dt);
  const tg = host ? sharkTargets() : null;
  sharks.forEach((sh) => {
    if (!sh.active) return;
    if (host) simShark(sh, dt, tg); else puppetShark(sh, dt);
    if (host || sh.snap) drawShark(sh);
  });
}

