// ================= ОНЛАЙН: продавец и покупатель в одной комнате =================
document.body.classList.add('online');
const ONLINE = { role: null, code: null, sock: null, peer: false, joined: false, started: false, rx: null, sendT: 0, idle: 0, lastSent: '', char0: null, vend0: null };
const SERVER_URL = window.TELL_SERVER_URL || new URLSearchParams(location.search).get('server') || location.origin;
const ERR_TEXT = { 'no-room': 'Такой комнаты нет. Проверьте код.', 'full-room': 'В комнате уже двое.', full: 'Сервер занят, попробуйте позже.', rate: 'Слишком часто, подождите минуту.', 'in-room': 'Вы уже в комнате.' };
const otherName = () => (ONLINE.role === 'seller' ? 'Лера' : 'Тарас');

function lobbyErr(t) { const e = $('#lobbyErr'); e.textContent = t || ''; e.hidden = !t; lobbyBusy(false); }
function lobbyBusy(b) { document.querySelectorAll('#lobby button').forEach((x) => { x.disabled = b; }); }

function openSocket() {
  return new Promise((res, rej) => {
    if (ONLINE.sock) return res(ONLINE.sock);
    if (typeof io === 'undefined') return rej(new Error('Не загрузилась библиотека связи. Обновите страницу.'));
    const s = io(SERVER_URL + '/game', { transports: ['websocket', 'polling'], reconnection: true, reconnectionAttempts: 30, reconnectionDelay: 1500 });
    ONLINE.sock = s; let done = false;
    s.on('connect', () => { if (!done) { done = true; res(s); } else rejoin(); });
    s.on('connect_error', () => { if (!done) { done = true; ONLINE.sock = null; try { s.close(); } catch (e) {} rej(new Error('Нет связи с сервером. Попробуйте ещё раз.')); } });
    s.on('disconnect', () => { ONLINE.peer = false; if (typeof voicePeer === 'function') { try { voicePeer(false); } catch (e) {} } if (ONLINE.joined) { carPeerGone(); car2PeerGone(); kartPeerGone(); hardReset(); ONLINE.lastHint = null; setHint('Связь потеряна, пробуем вернуться…'); } });
    s.on('g-peer', (d) => onPeer(d && d.present));
    s.on('g-s', (d) => onPeerState(d));
    s.on('g-ev', (d) => onPeerEvent(d));
    s.on('g-w', (d) => onWorld(d && d.w));
  });
}
function rejoin() {
  if (!ONLINE.code) return;
  ONLINE.sock.emit('g-join', { code: ONLINE.code, want: ONLINE.role }, (r) => {
    if (!r || !r.ok) { setHint('Комната закрыта. Обновите страницу, чтобы начать заново.'); return; }
    onPeer(!!r.peer);
  });
}
async function createRoom(role) {
  lobbyErr(''); lobbyBusy(true);
  try { const s = await openSocket(); s.emit('g-create', { role }, (r) => { if (!r || !r.ok) return lobbyErr(ERR_TEXT[r && r.code] || 'Не получилось создать комнату.'); enter(r.role, r.code, false); }); }
  catch (e) { lobbyErr(e.message); }
}
async function joinRoom(code) {
  lobbyErr(''); lobbyBusy(true);
  try { const s = await openSocket(); s.emit('g-join', { code }, (r) => { if (!r || !r.ok) return lobbyErr(ERR_TEXT[r && r.code] || 'Не получилось войти.'); enter(r.role, r.code, !!r.peer); }); }
  catch (e) { lobbyErr(e.message); }
}

function onPeer(present) {
  const was = ONLINE.peer; ONLINE.peer = !!present;
  if (was !== !!present && typeof voicePeer === 'function') { try { voicePeer(!!present); } catch (e) { owErr('голос-пир', e); } }
  if (ONLINE.started && was !== !!present) { if (!present) { carPeerGone(); car2PeerGone(); kartPeerGone(); } hardReset(); if (present) { carSyncPark(); car2SyncPark(); } }
  $('#share').hidden = !!present;
  if (present) { setHint(''); if (!was) toast(otherName() + ' в игре!', 2600); return; }
  vendor.root.visible = false; ONLINE.rx = null;
  if (ONLINE.joined) setHint(otherName() + (ONLINE.role === 'seller' ? ' вышла' : ' вышел') + ' из игры. Код комнаты ' + ONLINE.code + ', можно позвать снова.');
}
function onPeerState(d) {
  if (!d || typeof d.x !== 'number') return;
  ONLINE.rx = d;
  if (!vendor.root.visible) { const p = vendor.root.position; p.x = d.x; p.z = d.z; p.y = sandY(d.x); vendor.root.rotation.y = d.yaw; vendor.root.visible = true; }
  try { carOnPeer(d); car2OnPeer(d); kartOnPeer(d); } catch (e) { owErr('машина-сеть', e); }
}
function onPeerEvent(d) {
  if (!d) return;
  if (d.t === 'say' && typeof d.text === 'string' && d.text.charCodeAt(0) === 126 && /^~[OA][0-9a-z]{6}/.test(d.text)) { if (typeof voiceSig === 'function') { try { voiceSig(d.text); } catch (e) { owErr('голос-сеть', e); } return; } }
  if (d.t === 'say' && typeof d.text === 'string') { say('v', d.text, Math.max(2.6, 1.2 + d.text.length * 0.07)); chatLogAdd(NAMES.v, d.text, false); if (d.text === 'Эй!') audio.hey(peerPitch()); }
  else if (d.t === 'act' && typeof d.a === 'string') onPeerAct(d.a, Array.isArray(d.d) ? d.d : []);
}
// удалённый игрок: плавно догоняем присланное положение и повторяем его позу и клип
function updateVendor(dt) {
  const r = vendor.root, d = ONLINE.rx;
  if (d && ONLINE.peer && r.visible) {
    const k = 1 - Math.exp(-14 * dt), p = r.position;
    let yaw = d.yaw;
    if (ONLINE.pw === 'boat') {
      // на лодке партнёр сидит на своём месте, а позу и танец берём из присланного
      if (!ONLINE.rHop) { const rs = seller ? SEAT : SEAT2; p.x = rs.x; p.y = rs.y; p.z = rs.z; }
      yaw = Math.PI / 2; r.rotation.x = r.rotation.z = 0;
      vState.mode = d.m; vState.clip = d.c; vState.clipRate = d.r; vState.push = (!seller && d.m === 'sit') ? 0.55 : 0;
    } else if (ONLINE.pw === 'swim') {
      if (!ONLINE.rHop) { p.x += (d.x - p.x) * k; p.z += (d.z - p.z) * k; p.y = Math.max(waveY(p.x, p.z, T) - 1.05 + Math.sin(T * 2.1) * 0.05, sandY(p.x)); }
      r.rotation.z = Math.sin(T * 3.3) * 0.2; r.rotation.x = Math.sin(T * 2.6 + 1) * 0.12;
      vState.mode = 'flail'; vState.clip = null; vState.clipRate = 0; vState.push = 0;
    } else if (ONLINE.pw === 'kart') {
      // партнёр сидит в карте: место и поворот задаёт карт
      r.rotation.x = r.rotation.z = 0; yaw = 0; vState.mode = vendor.rigged ? 'kart' : 'sit'; vState.clip = null; vState.clipRate = 0; vState.push = 0;
    } else if (ONLINE.pw === 'car') {
      // партнёр сидит в машине: место и поворот задаёт машина
      r.rotation.x = r.rotation.z = 0; yaw = 0; vState.mode = 'sit'; vState.clip = null; vState.clipRate = 0; vState.push = 0;
    } else {
      p.x += (d.x - p.x) * k; p.z += (d.z - p.z) * k; p.y = groundY(p.x, p.z); r.rotation.x = r.rotation.z = 0;
      vState.mode = d.m; vState.clip = d.c; vState.clipRate = d.r; vState.push = 0;
    }
    const vyx = vendor.rigged ? vState.twist - clamp(vState.twist, -0.9, 0.9) : 0;
    r.rotation.y = lerpAngle(r.rotation.y, yaw + vyx, 1 - Math.exp(-10 * dt));
  }
  if (vendor.rigged) animateRigged(vendor, dt, vState); else animateChar(vendor, dt, vState);
}
// свои позы уходят партнёру: часто при движении, редко когда стоим
function netTick(dt) {
  if (ONLINE.joined) seaTick(dt);
  if (!ONLINE.joined || !ONLINE.sock || !ONLINE.sock.connected) return;
  ONLINE.sendT -= dt; if (ONLINE.sendT > 0) return; ONLINE.sendT = 0.08; ONLINE.idle += 0.08;
  const p = hero.root.position, yaw = Math.atan2(Math.sin(S.yaw), Math.cos(S.yaw));
  const st = (typeof carNetState === 'function' && carNetState()) || (typeof car2NetState === 'function' && car2NetState()) || (typeof kartNetState === 'function' && kartNetState()) || { x: +p.x.toFixed(2), z: +p.z.toFixed(2), yaw: +yaw.toFixed(2), m: S.mode, c: S.clip || null, r: +(S.clipRate || 0).toFixed(2) };
  const key = st.x + '|' + st.z + '|' + st.yaw + '|' + st.m + '|' + st.c + '|' + st.r;
  if (key === ONLINE.lastSent && ONLINE.idle < 1.5) return;
  ONLINE.lastSent = key; ONLINE.idle = 0; ONLINE.sock.volatile.emit('g-s', st);
}
// ---------- чат: пишем что угодно, видно облачком над головой и в журнале ----------
function chatLogAdd(name, text, mine) {
  const box = $('#chatLog'); if (!box) return;
  const row = document.createElement('div'); row.className = 'cl ' + (mine ? 'me' : 'pe');
  const b = document.createElement('b'); b.textContent = name + ': '; const sp = document.createElement('span'); sp.textContent = text; row.appendChild(b); row.appendChild(sp); box.appendChild(row);
  while (box.children.length > 6) box.removeChild(box.firstChild);
  setTimeout(() => row.classList.add('old'), 15000); setTimeout(() => { if (row.parentNode) row.parentNode.removeChild(row); }, 17000);
}
function chatSend(raw) {
  const t = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!t || !ONLINE.joined) return false;
  say('h', t, Math.max(2.6, 1.2 + t.length * 0.07)); chatLogAdd(NAMES.h, t, true); sendSay(t);
  return true;
}
function chatOpen(v) {
  const bar = $('#chatBar'), inp = $('#chatIn'); if (!bar) return;
  bar.hidden = v === undefined ? !bar.hidden : !v;
  if (!bar.hidden) { setTimeout(() => { try { inp.focus(); } catch (e) {} }, 30); } else { try { inp.blur(); } catch (e) {} }
}
// музыка: играет, когда танцует любой из двоих
function musicFor() {
  const pick = (n) => { if (!n || !/^dance/.test(n)) return null; return n === 'dance' ? 'dance04' : n; };
  return pick(S.clip) || (ONLINE.peer && vendor.root.visible ? pick(vState.clip) : null) || (S.mode === 'dance' ? 'dance01' : null);
}

// вход в комнату: роль решает, чьей моделью играем. Ждём загрузку персонажей, иначе запомнится временная фигура
let MODELS_READY = false, PENDING_ENTER = null;
setTimeout(() => { if (!MODELS_READY) { MODELS_READY = true; if (PENDING_ENTER) { const a = PENDING_ENTER; PENDING_ENTER = null; enter(a[0], a[1], a[2]); } } }, 30000);
function enter(role, code, peer) {
  if (!MODELS_READY) { PENDING_ENTER = [role, code, peer]; try { $('#lobbyP').textContent = 'Загружаем персонажей…'; } catch (e) {} return; }
  ONLINE.role = role; ONLINE.code = code; ONLINE.joined = true; ONLINE.peer = !!peer; seller = role === 'seller';
  NAMES.h = seller ? 'Тарас' : 'Лера'; NAMES.v = seller ? 'Лера' : 'Тарас';
  if (!ONLINE.started) {
    ONLINE.started = true; ONLINE.char0 = hero; ONLINE.vend0 = vendor;
    if (seller) { adoptHero(ONLINE.vend0); vendor = ONLINE.char0; }
    resetWorld();
    scene.add(hero.root); scene.add(vendor.root); vendor.root.visible = false; vendor.root.rotation.set(0, 0, 0);
    const sp = seller ? dW(0, -1.05) : dW(-4.55, -3.4), p = hero.root.position;
    p.x = sp.x; p.z = sp.z; p.y = sandY(sp.x);
    S.seated = false; S.standing = false; S.ground = true; S.mode = 'idle'; S.clip = null; S.clipRate = 0; S.hold = false;
    S.yaw = seller ? Math.atan2(ST_S, ST_C) : Math.atan2(STALL.x - sp.x, STALL.z - sp.z); hero.root.rotation.set(0, S.yaw, 0);
    basket.visible = false; ctl.mode = 'walk'; camMode = 'walk'; camYaw = camYawS = CAM_TABLE_YAW; camSwing = 0;
    buildDances(seller ? ['dance', 'laugh'] : ['dance01', 'dance02', 'dance03', 'dance04', 'dance05', 'dance06'], seller ? ['♪', '😄'] : null);
  }
  $('#lobby').hidden = true; $('#hud').hidden = false; if (typeof voiceEnable === 'function') { try { voiceEnable(); } catch (e) { owErr('голос-вход', e); } }
  const link = location.origin + location.pathname + '?r=' + code;
  ONLINE.link = link;
  if (!peer) { setHint('Ждём ' + (seller ? 'покупателя' : 'продавца') + '. Код комнаты ' + code + '. Нажмите «Пригласить».'); }
  $('#share').hidden = false;
  toast('Левый палец — идти, правый — крутить камеру. Кружки справа — танцы, 💬 — чат', 4800);
}
$('#chatBtn').addEventListener('click', () => { audio.unlock(); chatOpen(); });
$('#chatBar').addEventListener('submit', (e) => { e.preventDefault(); const inp = $('#chatIn'); if (chatSend(inp.value)) { inp.value = ''; chatOpen(false); } });
window.addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') { if (e.key === 'Escape') chatOpen(false); return; }
  if ((e.key === 'Enter' || e.code === 'KeyT') && ONLINE.joined && !e.repeat) { e.preventDefault(); chatOpen(true); }
});
$('#share').addEventListener('click', async () => {
  const url = ONLINE.link || location.href, text = ONLINE.role === 'seller' ? 'Заходи в «Клубничный рейс»: я продавец клубники, а ты покупатель!' : 'Заходи в «Клубничный рейс»: я покупатель, а ты продавец клубники!';
  try { if (navigator.share) { await navigator.share({ title: 'Клубничный рейс', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Ссылка скопирована. Отправьте её другу', 2600); } catch (e) { toast(url, 6000); }
});
document.querySelectorAll('#lobby [data-role]').forEach((b) => b.addEventListener('click', () => { audio.unlock(); createRoom(b.dataset.role); }));
$('#joinBtn').addEventListener('click', () => { audio.unlock(); const c = $('#codeIn').value.trim().toUpperCase(); if (c.length !== 4) return lobbyErr('Код из 4 знаков, например K7QM.'); joinRoom(c); });
$('#codeIn').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); });
function lobbyStart() {
  $('#hud').hidden = true; $('#lobby').hidden = false;
  const q = (new URLSearchParams(location.search).get('r') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  if (q.length === 4) { $('#codeIn').value = q; $('#lobbyP').textContent = 'Входим в комнату ' + q + '…'; joinRoom(q); }
}
