import sys,json
s=open('index.html').read()
blk=open('online_world.js').read().replace('__PINEDATA__',open('pinedata.json').read()).replace('__COBBLE__',open('cobble.b64').read().strip())
blk+='\n'+open('online_arena.js').read().replace('__ARENADATA__',open('arenadata2.json').read())
blk+='\n'+open('online_arena_hd.js').read().replace('__ARENAHD__',open('arena_hd.json').read())
blk+='\n'+open('online_stand_hd.js').read()
blk+='\n'+open('online_temple.js').read().replace('__TEMPLEASSETS__',open('temple_assets.json').read())
blk+='\n'+open('online_temple_act.js').read()
blk+='\n'+open('online_block.js').read()+open('online_sea.js').read()
blk+='\n'+open('online_car.js').read().replace('__CARDATA__',open('cardata2.json').read())
blk+='\n'+open('online_car2.js').read().replace('__CAR2DATA__',open('car2data.json').read())
_po=json.load(open('../k/poses.json')); _kp={}
for _nm,_n in (('hero2',54),('vendor',52)): _kp[_n]=[_po[_nm]['0.0'],_po[_nm]['0.9'],_po[_nm]['-0.9']]
blk+='\n'+open('online_kart.js').read().replace('__KARTDATA__',open('../k/kartdata.json').read()).replace('__HELMETDATA__',open('../k/helmetdata.json').read()).replace('__KPOSE__',json.dumps(_kp,separators=(',',':'))).replace('__HFIT__',open('../k/helmfit.json').read())
_cp=json.load(open('../k/cradle.json')); _cpk={54:[_cp['hero2']['hold'],_cp['hero2']['sniff']],52:[_cp['vendor']['hold'],_cp['vendor']['sniff']]}
blk+='\n'+open('online_podium.js').read().replace('__MRDATA__',open('mrdata.json').read()).replace('__CPOSE__',json.dumps(_cpk,separators=(',',':')))
# голос отключён (online_voice.js лежит рядом, подключается одной строкой)
shk=open('online_sharks.js').read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(a[:80],s.count(a)); s=s.replace(a,b)
rep("<title>Клубничный рейс</title>","<title>Клубничный рейс · онлайн</title>")
# CSS
rep("</style>","""body.online .steps, body.online .chips { display: none; }
.card .play.alt { background: #12395b; box-shadow: 0 6px 0 #0a2238; margin-top: 12px; }
.card .play:disabled { opacity: .55; }
.card .row { display: flex; gap: 8px; }
.card input { pointer-events: auto; flex: 1; min-width: 0; box-sizing: border-box; height: 54px; border-radius: 999px; border: 2px solid rgba(18,57,91,.25); background: #fff; text-align: center; font: 900 22px var(--body); letter-spacing: .25em; text-transform: uppercase; color: var(--ink); outline: none; }
.card input:focus { border-color: var(--berry); }
.card .row .play { width: 40%; }
.card .or { margin: 16px 0 8px; font-size: 13px; opacity: .7; }
.card .err { color: #c0213b; margin: 12px 0 0; font-size: 14px; }
.dbtn.chatb { position: absolute; left: max(10px, env(safe-area-inset-left, 0px)); bottom: 26px; font-size: 20px; }
.chatlog { position: absolute; left: 64px; bottom: 96px; width: min(330px, calc(100% - 200px)); display: flex; flex-direction: column; gap: 4px; pointer-events: none; z-index: 5; }
.cl { align-self: flex-start; max-width: 100%; padding: 6px 11px; border-radius: 14px; background: rgba(255,249,238,.93); color: var(--ink); font: 700 14px/1.25 var(--body); box-shadow: 0 2px 8px rgba(18,57,91,.18); word-break: break-word; transition: opacity 1.8s; }
.cl b { font-weight: 900; margin-right: 2px; color: #12395b; }
.cl.me b { color: #c0213b; }
.cl.old { opacity: 0; }
.chatbar { position: absolute; left: max(10px, env(safe-area-inset-left, 0px)); right: max(10px, env(safe-area-inset-right, 0px)); bottom: 12px; z-index: 12; display: flex; gap: 8px; pointer-events: auto; }
.chatbar[hidden] { display: none; }
.chatbar input { flex: 1; min-width: 0; box-sizing: border-box; height: 48px; border-radius: 999px; border: 2px solid rgba(18,57,91,.3); background: #fff; padding: 0 18px; font: 700 17px var(--body); color: var(--ink); outline: none; pointer-events: auto; -webkit-user-select: text; user-select: text; touch-action: manipulation; }
.chatbar input:focus { border-color: var(--berry); }
.chatbar .sendb { flex: none; width: 56px; height: 48px; border: 0; border-radius: 999px; background: var(--berry); color: #fff; font: 900 20px var(--body); box-shadow: 0 3px 0 var(--berry-d); pointer-events: auto; }
.pill { position: absolute; right: max(14px, env(safe-area-inset-right, 0px)); top: 74px; pointer-events: auto; border: 0; border-radius: 999px; padding: 10px 16px; background: var(--berry); color: #fff; font: 900 14px var(--body); box-shadow: 0 3px 0 var(--berry-d); }
</style>""")
# HTML
rep('    <div class="stick" id="stick" hidden aria-label="Джойстик">','    <button class="dbtn chatb" id="chatBtn" type="button" aria-label="Фразы">💬</button>\n    <div class="chatlog" id="chatLog"></div>\n    <form class="chatbar" id="chatBar" hidden autocomplete="off"><input id="chatIn" maxlength="80" placeholder="Напиши сообщение…" autocomplete="off" enterkeyhint="send"><button class="sendb" type="submit" aria-label="Отправить">➤</button></form>\n    <button class="pill" id="share" type="button" hidden>Пригласить</button>\n    <div class="stick" id="stick" hidden aria-label="Джойстик">')
rep('  <div class="sheet" id="end" hidden>','''  <div class="sheet" id="lobby" hidden>
    <div class="card">
      <h1>Клубничный рейс онлайн</h1>
      <p id="lobbyP">Играйте вдвоём: один продавец клубники, другой покупатель.</p>
      <button class="play" type="button" data-role="seller">Я продавец</button>
      <button class="play alt" type="button" data-role="buyer">Я покупатель</button>
      <p class="or">или войдите по коду от друга</p>
      <div class="row"><input id="codeIn" maxlength="4" placeholder="КОД" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="play" id="joinBtn" type="button">Войти</button></div>
      <p class="err" id="lobbyErr" hidden></p>
      <p class="or" style="font-size:10px;opacity:.55;margin-top:14px">Красная машина: «Car Concept» — Eric Chadwick, Darmstadt Graphics Group, CC BY 4.0. Небо, деревья, шины: Poly Haven (CC0).</p>
    </div>
  </div>
  <div class="sheet" id="end" hidden>''')
rep('<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>','<script src="../vendor/socket.io.min.js"></script>\n<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>')
# JS
rep("function showBub(who, html) {\n  hideBub(who);\n  const el = document.createElement('div'); el.className = 'bub ' + who;","const bubClass = (who) => (NAMES[who] === 'Лера' ? 'h' : NAMES[who] === 'Тарас' ? 'v' : who);\nfunction showBub(who, html) {\n  hideBub(who);\n  const el = document.createElement('div'); el.className = 'bub ' + bubClass(who);")
rep("S.yaw = Math.atan2(dx, dz); S.mode = 'walk'; if (!S.clip) S.clipRate = Math.max(0.6, sp * 0.53);","S.yaw = Math.atan2(dx, dz); S.mode = 'walk'; if (!S.clip) S.clipRate = walkRateOf(sp);")
rep("let boatV = 0, ctx = null;","let boatV = 0, ctx = null;\nlet seller = false;\nconst walkRateOf = (sp) => (seller ? clamp(0.5 + sp * 0.36, 0.7, 1.9) : Math.max(0.6, sp * 0.53));")
rep("    const sx = p.x - STALL.x, sz = p.z - STALL.z, sd = Math.hypot(sx, sz);\n    if (sd < STALL_R && sd > 0.001) { p.x = STALL.x + sx / sd * STALL_R; p.z = STALL.z + sz / sd * STALL_R; }",
"""    if (seller) {   // продавец ходит за прилавком, но сквозь него не проходит
      const q = dL(p.x, p.z), X = 1.75, Z0 = -0.6, Z1 = 1.15;
      if (q.x > -X && q.x < X && q.z > Z0 && q.z < Z1) {
        const dx = Math.min(q.x + X, X - q.x), dz = Math.min(q.z - Z0, Z1 - q.z);
        if (dx < dz) q.x = q.x < 0 ? -X : X; else q.z = q.z - Z0 < Z1 - q.z ? Z0 : Z1;
        const w = dW(q.x, q.z); p.x = w.x; p.z = w.z;
      }
    } else {
      const sx = p.x - STALL.x, sz = p.z - STALL.z, sd = Math.hypot(sx, sz);
      if (sd < STALL_R && sd > 0.001) { p.x = STALL.x + sx / sd * STALL_R; p.z = STALL.z + sz / sd * STALL_R; }
    }""")
rep("function updateVendor(dt) {\n  const r = vendor.root;","function updateVendorSolo(dt) {\n  const r = vendor.root;")
rep("P.music(S.clip && String(S.clip).indexOf('dance') === 0 ? S.clip : (S.mode === 'dance' ? 'dance01' : null));","P.music(musicFor());")
# кнопки танцев: можно пересобрать под роль
a=s.index("const DANCES = ['dance01'"); b=s.index("const danceOK = ")
s=s[:a]+"""let DANCES = ['dance01', 'dance02', 'dance03', 'dance04', 'dance05', 'dance06'], dBtns = [];
const dancesEl = $('#dances');
function buildDances(list, labels) {
  dancesEl.innerHTML = ''; DANCES = list; dBtns = [];
  const mb = document.createElement('button'); mb.type = 'button'; mb.className = 'dbtn mute'; mb.textContent = '🔊'; mb.setAttribute('aria-label', 'Звук');
  mb.addEventListener('click', () => { audio.unlock(); mb.textContent = audio.toggle() ? '🔇' : '🔊'; }); dancesEl.appendChild(mb);
  DANCES.forEach((nm, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'dbtn dis'; b.textContent = labels ? labels[i] : '♪' + (i + 1); b.setAttribute('aria-label', 'Танец ' + (i + 1));
    b.addEventListener('click', () => { audio.unlock(); userDance(nm); }); dancesEl.appendChild(b); dBtns.push(b);
  });
}
buildDances(DANCES);
"""+s[b:]
rep("  if (S.udance && !danceOK()) stopDance();","  if (S.udance && !danceOK()) stopDance();\n  { const cl = S.udance && hero.clips && hero.clips[S.udance]; if (cl && !cl.loop && hero.clipT >= cl.n / 30) stopDance(); }")
rep("runTasks(dt); updateControl(dt); danceTick(dt); audio.update(dt);","runTasks(dt); updateControl(dt); danceTick(dt); audio.update(dt); netTick(dt);")
rep("Promise.all([loadRigged(", blk+"\nPromise.all([loadRigged(")
rep("  } catch (e) { console.warn('model failed', base, e); return null; }","  } catch (e) {\n    console.warn('model failed', base, e);\n    loadRigged.tries = loadRigged.tries || {};\n    if ((loadRigged.tries[base] = (loadRigged.tries[base] || 0) + 1) <= 2) { await new Promise((r) => setTimeout(r, 1500)); return loadRigged(base, animFile, height, walkRate); }   // мобильная сеть: ещё попытка\n    return null;\n  }")
rep("  adoptHero(ch || makeCartoonHero()); shade(hero.root);","  console.info('DBG heroes: rigged hero=' + !!ch + ' vendor=' + !!vend2 + ' stall=' + !!stallModel + ' boat=' + !!boatModel + ' lounge=' + !!loungeModel);\n  adoptHero(ch || makeCartoonHero()); shade(hero.root);\n  setTimeout(() => { MODELS_READY = true; if (PENDING_ENTER) { const a = PENDING_ENTER; PENDING_ENTER = null; enter(a[0], a[1], a[2]); } }, 0);")
rep("  requestAnimationFrame((n) => { last = n; frame(n); });\n  game();\n});","  requestAnimationFrame((n) => { last = n; frame(n); });\n  lobbyStart();\n});")

# ввод кода в поле: клавиши игры не должны перехватывать буквы
rep("window.addEventListener('keydown', (e) => { if (KEYS[e.code]) {","window.addEventListener('keydown', (e) => { if (e.target && e.target.tagName === 'INPUT') return; if (KEYS[e.code]) {")
rep("window.addEventListener('keydown', (e) => { if (e.code === 'KeyQ') camYaw","window.addEventListener('keydown', (e) => { if (e.target && e.target.tagName === 'INPUT') return; if (e.code === 'KeyQ') camYaw")
rep("document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });","document.addEventListener('touchmove', (e) => { if (e.target && e.target.closest && e.target.closest('.chatbar')) return; e.preventDefault(); }, { passive: false });")
rep("</style>","""@media (max-height: 520px) { .chatlog { left: 104px; bottom: 74px; width: min(300px, calc(100% - 320px)); } .dances { top: 8px; bottom: 62px; justify-content: flex-start; flex-wrap: wrap; align-content: flex-start; width: 90px; } .dbtn.chatb { bottom: 12px; width: 38px; height: 38px; font-size: 17px; } .dbtn.mute { margin-bottom: 0; } }
.toast { width: max-content; max-width: min(92%, 340px); text-align: center; white-space: normal; }
#lobby.sheet { top: 5%; bottom: auto; align-items: flex-start; }
.card input { -webkit-user-select: text; user-select: text; touch-action: manipulation; }
</style>""")


# ---------- камера как в PUBG: правый палец вращает во все стороны ----------
rep("let camYaw = 0, camYawS = 0, camSwing = 0, camZoom = 1, camZoomS = 1;","let camYaw = 0, camYawS = 0, camSwing = 0, camZoom = 1, camZoomS = 1, camPitch = 0, camPitchS = 0;")
rep("  camZoomS += (camZoom - camZoomS) * (snap ? 1 : 1 - Math.exp(-9 * dt));\n  const cs = Math.cos(camYawS), sn = Math.sin(camYawS), zm = camZoomS;\n  const hx = camOff.x * cs + camOff.z * sn, hz = -camOff.x * sn + camOff.z * cs;\n  camera.position.set(camFocus.x + hx * zm, camFocus.y + camOff.y * zm, camFocus.z + hz * zm);",
"  camZoomS += (camZoom - camZoomS) * (snap ? 1 : 1 - Math.exp(-9 * dt));\n  camPitchS += (camPitch - camPitchS) * (snap ? 1 : 1 - Math.exp(-14 * dt));\n  const cs = Math.cos(camYawS), sn = Math.sin(camYawS), zm = camZoomS;\n  let hx = camOff.x * cs + camOff.z * sn, hz = -camOff.x * sn + camOff.z * cs, oy = camOff.y;\n  { const h0 = Math.hypot(hx, hz) || 1, r0 = Math.hypot(h0, oy), el = clamp(Math.atan2(oy, h0) + camPitchS, 0.05, 1.38), nh = r0 * Math.cos(el); hx *= nh / h0; hz *= nh / h0; oy = r0 * Math.sin(el); }\n  camera.position.set(camFocus.x + hx * zm, camFocus.y + oy * zm, camFocus.z + hz * zm);")
rep("    camYaw -= dx * 0.008;\n  });","    const dy = ev.clientY - (drag.py == null ? ev.clientY : drag.py); drag.py = ev.clientY;\n    camYaw -= dx * 0.008; camPitch = clamp(camPitch + dy * 0.0055, -0.5, 0.85); window.__camDragT = performance.now();\n  });")

rep("const P = {}, ok = (f) => (...a) => { try { return f(...a); } catch (e) { return undefined; } };","const P = {}; let audioErrN = 0; const ok = (f) => (...a) => { try { return f(...a); } catch (e) { if (audioErrN++ < 3) console.warn('audio err ' + (e && e.message)); return undefined; } };")
rep("ambB = ac.createGain(); ambB.gain.value = 1;","ambB = ac.createGain(); ambB.gain.value = 0;")
rep("    gullT -= dt; if (gullT < 0) { gull(); gullT = 3.5 + Math.random() * 6.5; }\n","")
# ---------- лодка, акулы, толчок ----------
rep("</style>","""body.online.sea .chips { display: flex; }
.pushb { position: absolute; right: max(26px, calc(env(safe-area-inset-right, 0px) + 8px)); bottom: 240px; width: 76px; height: 76px; border-radius: 50%; border: 3px solid #fff; background: #12395b; color: #fff; font: 900 13px var(--body); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; pointer-events: auto; box-shadow: 0 5px 0 #0a2238; padding: 0; }
.pushb[hidden] { display: none; }
.pushb .em { font-size: 26px; line-height: 1; }
.pushb:active { transform: translateY(3px); box-shadow: 0 2px 0 #0a2238; }
.pushb.dis { opacity: .5; }
@media (max-height: 520px) { .pushb { bottom: 100px; right: 170px; width: 68px; height: 68px; font-size: 12px; } .pushb .em { font-size: 22px; } }
</style>""")
rep('    <div class="stick" id="stick" hidden aria-label="Джойстик">','    <button class="pushb" id="pushBtn" type="button" hidden aria-label="Толкнуть"><span class="em">🦶</span><span>Толчок</span></button>\n    <div class="stick" id="stick" hidden aria-label="Джойстик">')
# кнопка действия: в онлайне она ещё просит клубнику, даёт её и отплывает
rep("goBtn.addEventListener('click', () => { if (pressRes) pressRes(); else if (feedHandler) feedHandler(); });","goBtn.addEventListener('click', () => { if (pressRes) pressRes(); else if (feedHandler) feedHandler(); else if (ONLINE.go) ONLINE.go(); });")
# тряска камеры
rep("  const hl = Math.hypot(hx, hz) || 1; camFwd.set(-hx / hl, 0, -hz / hl);","  applyShake(dt);\n  cerCam(dt);\n  const hl = Math.hypot(hx, hz) || 1; camFwd.set(-hx / hl, 0, -hz / hl);")
# акулы: считает продавец, у покупателя только рисуются
a=s.index("function updateSharks(dt) {"); b=s.index("// ---------- состояние ----------")
s=s[:a]+shk+"\n"+s[b:]
rep("  if (feedDone && sharks.every((s) => s.fed >= SH_NEED)) { const r = feedDone; feedDone = null; r(); }","  if (full === 3) fedAllHost();")
rep("sh.incoming++; S.thrown++;","sh.incoming++; S.thrown++; netThrow(sh);")
rep("  const tgt = predict(sh, 0.95, new V3());\n  hero.root.updateMatrixWorld(true);","  const tgt = aimAt(sh, 0.95);\n  hero.root.updateMatrixWorld(true);")
rep("audio.plop(); sh.leap = 0; sh.chomped = false; if (!S.sharkSaid)","audio.plop(); landBerry(sh); if (!S.sharkSaid)")
rep("async function doThrow(sh) {\n  if (!sh || S.busy || !arrived) return;\n  await throwAt(sh);\n  if (S.thrown >= 3 && !S.asked && feedHandler) { S.asked = true; await decide(); }\n}\n","")
# голос «Эй!»
rep("  // музыка танцев: у каждого танца свой ритм","""  // «Эй!»: гласные синтезируются двумя формантами, f0 задаёт высоту голоса
  P.hey = ok((f0 = 200) => {
    if (!ac) return; const t = now(), d = 0.42;
    const o = ac.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 1.2, t + 0.18); o.frequency.linearRampToValueAtTime(f0 * 0.95, t + d);
    const g = ac.createGain(); env(g, t, 0.03, d, 1.3);
    [[560, 290, 1.0], [1850, 2300, 0.7], [2800, 3000, 0.35]].forEach(([a, b, gain]) => {
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 6; bp.frequency.setValueAtTime(a, t); bp.frequency.linearRampToValueAtTime(a, t + 0.16); bp.frequency.linearRampToValueAtTime(b, t + d);
      const gg = ac.createGain(); gg.gain.value = gain; o.connect(bp); bp.connect(gg); gg.connect(g);
    });
    g.connect(sfxB); o.start(t); o.stop(t + d + 0.06);
  });
  // мотор машины: ровный гул, тон растёт со скоростью, с «переключением передач»
  let cG = null, cO1 = null, cO2 = null;
  P.car = ok((v, on) => {
    if (!ac) return; const t = ac.currentTime;
    if (!cG) {
      cG = ac.createGain(); cG.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 1.1; lp.connect(cG); cG.connect(sfxB);
      cO1 = ac.createOscillator(); cO2 = ac.createOscillator(); cO1.type = 'sawtooth'; cO2.type = 'triangle'; cO1.frequency.value = 40; cO2.frequency.value = 80; cO1.connect(lp); cO2.connect(lp); cO1.start(); cO2.start();
    }
    const gear = Math.min(3, Math.floor(v * 4)), part = v * 4 - gear, f = 38 + 34 * (gear === 3 ? 1 : part) + gear * 7;
    cG.gain.setTargetAtTime(on ? 0.02 + 0.05 * v : 0, t, 0.15);
    cO1.frequency.setTargetAtTime(f, t, 0.08); cO2.frequency.setTargetAtTime(f * 2.01, t, 0.08);
  });
  // музыка танцев: у каждого танца свой ритм""")
# танцы и на лодке у пассажира
rep("(ctl.mode === 'boat' && hero.root.parent === boat)","hero.root.parent === boat")

# ---------- большая карта ----------
rep("const sandGeo = new THREE.PlaneGeometry(110, 170, 110, 85);","const sandGeo = new THREE.PlaneGeometry(335, 284, 167, 142);")
rep("sandGeo.rotateX(-Math.PI / 2); sandGeo.translate(-40, 0, 0);","sandGeo.rotateX(-Math.PI / 2); sandGeo.translate(-152.5, 0, 0);")
rep("p.setY(i, sandY(x) + (z < -9 ? (vnoise(x * 0.18, z * 0.18) - 0.4) * 0.9 * clamp((-z - 9) / 8, 0, 1) : 0));","p.setY(i, sandY(x));")
rep("c.lerp(c2.copy(grass).lerp(grassD, n), clamp((-z - 6.5 - n * 4) / 6, 0, 1));","c.lerp(c2.copy(grass).lerp(grassD, n), Math.max(clamp((-z - 6.5 - n * 4) / 6, 0, 1), clamp((-x - 52 - n * 12) / 14, 0, 1), clamp((z - 78 - n * 8) / 14, 0, 1)));")
rep("t.repeat.set(55, 85); return t;","t.repeat.set(167, 142); return t;")
rep("const waterGeo = new THREE.PlaneGeometry(280, 200, 120, 60);","const waterGeo = new THREE.PlaneGeometry(280, 290, 120, 72);")
rep("  const material = new THREE.MeshLambertMaterial({ map: tex, color: 0xd2d2d2, skinning: true, side: THREE.DoubleSide });","  const material = GFX.charHD(new THREE.MeshLambertMaterial({ map: tex, color: 0xd2d2d2, skinning: true, side: THREE.DoubleSide }));")
rep("water.position.y = -0.05; scene.add(water);","water.position.y = -0.05; scene.add(water); GFX.waterHD(water, waterGeo);")
rep("  waterGeo.attributes.position.needsUpdate = true;\n  if (waterTex)","  waterGeo.attributes.position.needsUpdate = true; if (GFX.water) GFX.waterTick(t);\n  if (waterTex)")
rep("new THREE.PlaneGeometry(2.6, 150)","new THREE.PlaneGeometry(2.6, 284)")
rep("ft.repeat.set(1, 45);","ft.repeat.set(1, 85);")
rep(".forEach(([x, z, r, h], i) => makeHill(x, z, r, h,",".forEach(([x, z, r, h], i) => makeHill(x, z - 112, r, h,")
rep("  if (S.ground && hero.root.parent === scene) hero.root.position.y = sandY(hero.root.position.x);","  if (S.ground && hero.root.parent === scene) hero.root.position.y = groundY(hero.root.position.x, hero.root.position.z);")
rep("  camera.position.set(camFocus.x + hx * zm, camFocus.y + oy * zm, camFocus.z + hz * zm);","  camera.position.set(camFocus.x + hx * zm, camFocus.y + oy * zm, camFocus.z + hz * zm);\n  if (typeof templeCam === 'function') templeCam(camera.position, camFocus);")
rep("makeHill(x, z - 112, r, h, 0x2f7d3f, 0x7bbf63, i * 3.7));","makeHill(x, z - 112, r, h, 0x2f7d3f, 0x7bbf63, i * 3.7));\nGFX.hillsHD(hills);")
rep("  owSafe('холмы', () => {   // кольцо холмов по краю карты скрывает обрыв","  owSafe('холмы', () => { if (GFX.hillsOn) return;   // кольцо холмов по краю карты скрывает обрыв (в HD — хребет)")

_ga=open('online_gfx_a.js').read(); _gb=open('online_gfx_b.js').read()+'\n'+open('online_gfx_c.js').read().replace('__GFXASSETS__',open('gfx_assets.json').read())
rep("{ const sm = new THREE.Mesh(sandGeo, new THREE.MeshLambertMaterial({ vertexColors: true, map: sandTex }));","{ const sm = new THREE.Mesh(sandGeo, GFX.ground(new THREE.MeshLambertMaterial({ vertexColors: true, map: sandTex }), 'terrain'));")
rep("new THREE.MeshLambertMaterial({ map: arTex(ARD.ground, 6), color: 0xf2f2f2, polygonOffset: true","(ahdOn() ? ahdGround() : GFX.ground(new THREE.MeshLambertMaterial({ map: arTex(ARD.ground, 6), color: 0xf2f2f2, polygonOffset: true")
rep("polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));\n  m.receiveShadow = true; m.renderOrder = -1;","polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'arena')));\n  m.receiveShadow = true; m.renderOrder = -1;")
rep("    scene.add(g); clouds.push(g);","    if (!GFX.sky) scene.add(g); clouds.push(g);")
rep("  ARD.meshes.stand.forEach((d) => root.add(arMesh(d, mS)));","  if (!ahdOn()) ARD.meshes.stand.forEach((d) => root.add(arMesh(d, mS)));")
rep("  ARD.meshes.ring.forEach((d) => root.add(arMesh(d, mT)));","  if (!ahdOn()) ARD.meshes.ring.forEach((d) => root.add(arMesh(d, mT)));")
rep("ARD.meshes.bush.forEach((d) => root.add(arMesh(d, mP)));\n  scene.add(root);","if (!ahdOn()) ARD.meshes.bush.forEach((d) => root.add(arMesh(d, mP)));\n  if (ahdOn()) ahdBuild(root);\n  scene.add(root);")
rep("owSafe('деревья-арена', () => { const t = arTreesBuild(); if (t) scene.add(t); });","owSafe('деревья-арена', () => { const t = arTreesBuild(); if (t && !ahdOn()) scene.add(t); });")
rep("const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.position.set(x, -1.2, z); hills.add(m);","const m = new THREE.Mesh(g, GFX.ground(new THREE.MeshLambertMaterial({ vertexColors: true }), 'hill')); m.position.set(x, -1.2, z); hills.add(m);")

rep("renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));","renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));\n"+_ga)
rep("scene.add(sun.target);","scene.add(sun.target);\n"+_gb)
rep("if (perf.t / 150 > 0.034) { sun.castShadow = false;","if (perf.t / 150 > 0.034) { try { if (GFX.hd) localStorage.setItem('gfx', 'low:17'); } catch (e) {} sun.castShadow = false;")
rep("scene.fog = new THREE.Fog(0xd8f0f2, 55, 190);","scene.fog = new THREE.Fog(0xd8f0f2, 70, 270);")
rep("new THREE.PerspectiveCamera(55, 1, 0.1, 500)","new THREE.PerspectiveCamera(55, 1, 0.2, 650)")
rep("    p.x = clamp(p.x, -17, 3.5); p.z = clamp(p.z, -9.5, 11);","    p.x = clamp(p.x, -283, 3.5); p.z = clamp(p.z, -138, 138); carWalkPush(p);")
rep("audio.update(dt); netTick(dt);","audio.update(dt); netTick(dt); carFrame(dt);")
rep("  updateCamera(dt, false); updateBubbles();","  owTick(dt); try { GFX.charTick(); } catch (e) {}\n  updateCamera(dt, false); updateBubbles();")

# ---------- картинг: поза «руки на руле», посадка, звук, горизонтальный экран ----------
rep("  const br = Math.sin(T * 2.2), m = st.mode;","  const br = Math.sin(T * 2.2), m = st.mode;\n  let kp = false;")
rep("  } else if (m === 'sit') {\n    A('RightUpLeg', -0.1, 0, 1.45);","""  } else if (m === 'kart' && st.kpose) {
    // руки на руле: три готовых позы (руль прямо / вправо / влево), между ними плавно по повороту
    const P3 = st.kpose, sv = cl(st.ksteer || 0, -1, 1), a0 = P3[0], b0 = sv >= 0 ? P3[1] : P3[2], uu = Math.abs(sv), V = (i) => a0[i] + (b0[i] - a0[i]) * uu;
    A('RightArm', V(0), V(1), V(2)); A('RightForeArm', V(3), 0, V(4)); A('LeftArm', V(5), V(6), V(7)); A('LeftForeArm', V(8), 0, V(9));
    A('RightUpLeg', a0[10], 0, a0[11]); A('RightLeg', 0, 0, a0[12]); A('RightFoot', 0, 0, a0[13]); A('LeftUpLeg', a0[14], 0, a0[15]); A('LeftLeg', 0, 0, a0[16]); A('LeftFoot', 0, 0, a0[17]);
    A('Spine', 0, 0, a0[18]); A('Spine1', 0, 0, a0[19]); A('Head', 0, 0, a0[20]); kp = true;
  } else if (m === 'sit') {
    A('RightUpLeg', -0.1, 0, 1.45);""")
rep("A('RightLeg', 0, 0, -1.5); A('LeftLeg', 0, 0, -1.5);","{ const pp = (st === S ? hero : vendor).root.parent, kc = (pp === CAR.g || (typeof RC !== 'undefined' && pp === RC.g)) ? -0.4 : -1.5; A('RightLeg', 0, 0, kc); A('LeftLeg', 0, 0, kc); }")
rep("  A('RightArm', -xR, 0, zR); A('LeftArm', xL, 0, zL); A('RightForeArm', 0, 0, fR); A('LeftForeArm', 0, 0, fL);","  if (!kp) { A('RightArm', -xR, 0, zR); A('LeftArm', xL, 0, zL); A('RightForeArm', 0, 0, fR); A('LeftForeArm', 0, 0, fL); }")
rep("  A('Spine', 0, tw * 0.3, 0); A('Spine1', 0, tw * 0.35, 0); A('Spine2', 0, tw * 0.35, 0);\n}\n// </pose>","""  A('Spine', 0, tw * 0.3, 0); A('Spine1', 0, tw * 0.35, 0); A('Spine2', 0, tw * 0.35, 0);
  if (st.cpose && st.cg > 0.001) {   // церемония: букет в сгибе руки / нюхание (поза победителя считается локально)
    const P = st.cpose, g = st.cg, sw = st.cs || 0, H = P[0], Sn = P[1], V = (i) => H[i] + (Sn[i] - H[i]) * sw;
    const S3 = (n, x, y, z) => { const a = o[n]; if (!a) return; a[0] = L(a[0], x, g); a[1] = L(a[1], y, g); a[2] = L(a[2], z, g); };
    S3('RightArm', V(0), V(1), V(2)); S3('RightForeArm', V(3), 0, V(4)); S3('LeftArm', V(5), V(6), V(7)); S3('LeftForeArm', V(8), 0, V(9));
    S3('Spine', 0, 0, V(10)); S3('Spine1', 0, 0, V(11)); S3('Head', 0, 0, V(12));
  }
}
// </pose>""")
rep("const yy = (st.mode === 'sit' ? ch.sitDrop : 0) + bob;","const yy = (st.mode === 'sit' || st.mode === 'kart' ? ch.sitDrop : 0) + bob;")
rep("function updateControl(dt) {\n  const mag","function updateControl(dt) {\n  if (CER.lock) { input.x = input.y = 0; }\n  const mag")
rep("  updateVendor(dt); placeBasket();","  updateVendor(dt); kartPost(); placeBasket();")
rep("audio.update(dt); netTick(dt); carFrame(dt);","audio.update(dt); netTick(dt); carFrame(dt); car2Frame(dt); kartFrame(dt); try { templeFrame(dt); } catch (e) { if (!TM.err) { TM.err = 1; console.warn('temple', e); } }")
rep("  // музыка танцев: у каждого танца свой ритм","""  // гудок старта: два тона, длинный на «Поехали»
  P.horn = ok((long) => {
    if (!ac) return; const t = now(), d = long ? 1.2 : 0.34, g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.34, t + 0.025); g.gain.setValueAtTime(0.34, t + d); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.07);
    [392, 494].forEach((f) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + d + 0.1); });
    lp.connect(g); g.connect(sfxB);
  });
  // мотор карта: тембр и громкость идут за скоростью
  let kG = null, kO1 = null, kO2 = null;
  P.kart = ok((v, on) => {
    if (!ac) return; const t = ac.currentTime;
    if (!kG) {
      kG = ac.createGain(); kG.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 1.4; lp.connect(kG); kG.connect(sfxB);
      kO1 = ac.createOscillator(); kO2 = ac.createOscillator(); kO1.type = 'sawtooth'; kO2.type = 'square'; kO1.frequency.value = 60; kO2.frequency.value = 30; kO1.connect(lp); kO2.connect(lp); kO1.start(); kO2.start();
    }
    const vv = Math.max(0, v); kG.gain.setTargetAtTime(on && v >= 0 ? 0.018 + 0.05 * Math.min(1, vv) : 0, t, 0.14);
    kO1.frequency.setTargetAtTime(58 + 190 * Math.min(1, vv), t, 0.1); kO2.frequency.setTargetAtTime(29 + 95 * Math.min(1, vv), t, 0.1);
  });
  // музыка танцев: у каждого танца свой ритм""")
rep("    p.x = clamp(p.x, -283, 3.5); p.z = clamp(p.z, -138, 138); carWalkPush(p);","    p.x = clamp(p.x, -296, 3.5); p.z = clamp(p.z, -138, 138); carWalkPush(p);")


rep("  } else if (m === 'sit') {\n    A('RightUpLeg', -0.1, 0, 1.45);","  } else if (m === 'lotus' || m === 'pour' || m === 'drink' || m === 'nails') {\n    tpPose(A, st, T, m); kp = true;\n  } else if (m === 'sit') {\n    A('RightUpLeg', -0.1, 0, 1.45);")
rep("const yy = (st.mode === 'sit' || st.mode === 'kart' ? ch.sitDrop : 0) + bob;","const yy = (st.mode === 'sit' || st.mode === 'kart' || st.mode === 'lotus' || st.mode === 'pour' || st.mode === 'drink' ? ch.sitDrop : 0) + (st.mode === 'lotus' || st.mode === 'pour' || st.mode === 'drink' ? -0.2 : 0) + (st.mode === 'nails' ? 0.075 : 0) + bob;")
rep("  // гудок старта: два тона, длинный на «Поехали»", """  // музыка для медитации в храме: тихий дрон, поющие чаши, колокольчики
  let tG = null, tNext = 0, tBell = 0;
  P.temple = ok((k) => {
    if (!ac) return; const t = ac.currentTime;
    if (!tG) { if (k < 0.01) return; tG = ac.createGain(); tG.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.connect(tG); tG.connect(mst);
      [[110, 0.05], [164.8, 0.034], [220.4, 0.026], [329.8, 0.01], [55, 0.03]].forEach(([f, a]) => { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = ac.createGain(); g.gain.value = a;
        const l = ac.createOscillator(); l.frequency.value = 0.05 + Math.random() * 0.08; const lg = ac.createGain(); lg.gain.value = a * 0.45; l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(lp); o.start(); l.start(); });
      tG.lp = lp; }
    tG.gain.setTargetAtTime(k * 0.85, t, 0.9);
    if (k < 0.3) return;
    if (t > tNext) {   // поющая чаша: обертоны с биениями и долгим затуханием
      tNext = t + 8 + Math.random() * 6; const f0 = [196, 220, 246.9, 293.7][Math.floor(Math.random() * 4)];
      [[1, 0.075, 10], [2.71, 0.04, 7], [5.15, 0.02, 4], [8.4, 0.008, 2.5]].forEach(([r, a, d]) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(tG);
        [1, 1.0035].forEach((dv) => { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f0 * r * dv; o.connect(g); o.start(t); o.stop(t + d + 0.1); }); });
    }
    if (t > tBell) {   // редкие колокольчики, пентатоника
      tBell = t + 3.5 + Math.random() * 5; const sc = [784, 880, 1046.5, 1174.7, 1318.5], n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) { const tt = t + i * (0.25 + Math.random() * 0.3), f = sc[Math.floor(Math.random() * sc.length)], g = ac.createGain(), o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(0.018, tt + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, tt + 2.6); o.connect(g); g.connect(tG); o.start(tt); o.stop(tt + 2.7); }
    }
  });
  // гудок старта: два тона, длинный на «Поехали»""")


rep("Promise.all([loadRigged('hero2', 'anim.json', HERO_H, 1.8),","Promise.all([loadRigged(/[?&]lera=old/.test(location.search) ? 'hero2' : 'hero4', 'anim.json', HERO_H, 1.8),")
DBG = r'''<script>
(function(){ if(!/[?&]debug/.test(location.search)) return; var L=[], el=null;
function show(){ if(!el){ el=document.createElement('pre'); el.style.cssText='position:fixed;left:0;right:0;bottom:0;max-height:45vh;overflow:auto;margin:0;padding:6px;background:rgba(0,0,0,.85);color:#9f9;font:11px/1.25 monospace;z-index:99999;white-space:pre-wrap;pointer-events:none'; (document.body||document.documentElement).appendChild(el);} el.textContent=L.slice(-40).join('\n'); }
function fmt(a){ try{ return a&&a.stack?String(a.stack).split('\n').slice(0,3).join(' | '):String(a); }catch(e){ return '?'; } }
['info','warn','error'].forEach(function(k){ var o=console[k]; console[k]=function(){ try{ L.push(k+': '+[].map.call(arguments,fmt).join(' ').slice(0,420)); show(); }catch(e){} return o.apply(console,arguments); }; });
window.addEventListener('error',function(e){ L.push('ERR '+e.message+' @'+(e.lineno||'')); show(); });
window.addEventListener('unhandledrejection',function(e){ L.push('REJ '+fmt(e.reason)); show(); });
L.push('debug on; UA '+navigator.userAgent.slice(0,90)); setTimeout(show,300);
})();
</script>
'''
# полноценный документ для размещения на сайте
assert s.count('<div id="app">')==1
s='<!doctype html>\n<html lang="ru">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">\n<meta name="robots" content="noindex, nofollow">\n'+s.replace('<div id="app">','</head>\n<body>\n<div id="app">',1).rstrip()+'\n</body>\n</html>\n'
s=s.replace('Кружки слева — танцы','Кружки справа — танцы')
open('online.html','w').write(s)
print('ok',len(s))
