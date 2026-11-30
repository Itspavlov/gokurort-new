// ================= ГОЛОС: живой разговор как по телефону (WebRTC) =================
// Звук идёт напрямую между игроками. Сервер умеет пересылать только короткие реплики, поэтому
// «рукопожатие» (SDP) сжимается и уходит кусками по 72 знака в невидимых репликах «~…»; в чате они не показываются.
const VOICE = {
  on: false, stream: null, pc: null, el: null, talk: false, denied: false, ready: null, st: 'off', offer: null, asm: {}, q: [], qT: 0, sess: 0, lost: 0, gen: 0,
  ice: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }],
};
const V_CH = 72;
const vB36 = (n, w) => { let s = n.toString(36); while (s.length < w) s = '0' + s; return s; };
async function vPack(str) {
  let u = new TextEncoder().encode(str), tag = 'r';
  try { if (window.CompressionStream) { const cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter(); w.write(u); w.close(); u = new Uint8Array(await new Response(cs.readable).arrayBuffer()); tag = 'z'; } } catch (e) { u = new TextEncoder().encode(str); tag = 'r'; }
  let bin = ''; for (let i = 0; i < u.length; i += 0x2000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x2000));
  return tag + btoa(bin);
}
async function vUnpack(s) {
  const tag = s[0], bin = atob(s.slice(1)), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  if (tag === 'z') { const ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(u); w.close(); return new TextDecoder().decode(await new Response(ds.readable).arrayBuffer()); }
  return new TextDecoder().decode(u);
}
function vSend(type, data) {   // кусками: ~ T ид(2) номер(2) всего(2) данные
  const id = vB36(Math.floor(Math.random() * 1296), 2), n = Math.ceil(data.length / V_CH);
  for (let i = 0; i < n; i++) VOICE.q.push('~' + type + id + vB36(i, 2) + vB36(n, 2) + data.slice(i * V_CH, (i + 1) * V_CH));
  if (!VOICE.qT) VOICE.qT = setInterval(() => { const t = VOICE.q.shift(); if (!t) { clearInterval(VOICE.qT); VOICE.qT = 0; return; } sendSay(t); }, 125);
}
function voiceSig(text) {   // принят кусок
  const m = /^~([OAR])([0-9a-z]{2})([0-9a-z]{2})([0-9a-z]{2})(.*)$/.exec(text); if (!m) return false;
  if (m[1] === 'R') { if (ONLINE.role === 'seller' && VOICE.on) setTimeout(vOffer, 200); return true; }
  const key = m[1], id = m[2], i = parseInt(m[3], 36), n = parseInt(m[4], 36);
  let a = VOICE.asm[key]; if (!a || a.id !== id) a = VOICE.asm[key] = { id, n, parts: [], got: 0, t: performance.now() };
  if (!a.parts[i]) { a.parts[i] = m[5]; a.got++; }
  if (a.got === a.n) {
    delete VOICE.asm[key]; const joined = a.parts.join('');
    vUnpack(joined).then((sdp) => (key === 'O' ? vGotOffer(id, sdp) : vGotAnswer(sdp))).catch((e) => { owErr('голос-sdp', e); });
  }
  return true;
}
function vSet(st, msg, ms = 2500) {
  VOICE.st = st; const b = document.getElementById('micBtn'), c = document.getElementById('micCap');
  if (b) { b.classList.toggle('vo-wait', st === 'wait' || st === 'conn'); b.classList.toggle('vo-live', st === 'live' && !VOICE.talk); b.classList.toggle('vo-talk', VOICE.talk); b.classList.toggle('vo-deny', VOICE.denied); }
  if (c && msg) { c.textContent = msg; c.classList.add('on'); clearTimeout(VOICE.capT); if (ms) VOICE.capT = setTimeout(() => { if (VOICE.denied) { c.textContent = 'Микрофон не разрешён — нажми 🎤'; c.classList.add('on'); } else c.classList.remove('on'); }, ms); }
}
function vClosePc() {
  const pc = VOICE.pc; VOICE.pc = null; VOICE.gen++;
  if (pc) { try { pc.ontrack = pc.onconnectionstatechange = pc.oniceconnectionstatechange = null; pc.close(); } catch (e) {} }
  if (VOICE.el) { try { VOICE.el.srcObject = null; } catch (e) {} }
}
function vNewPc() {
  vClosePc(); const gen = VOICE.gen;
  const pc = new RTCPeerConnection({ iceServers: VOICE.ice, bundlePolicy: 'max-bundle' }); VOICE.pc = pc;
  if (VOICE.stream) VOICE.stream.getAudioTracks().forEach((t) => pc.addTrack(t, VOICE.stream)); else pc.addTransceiver('audio', { direction: 'recvonly' });
  pc.ontrack = (e) => {
    if (!VOICE.el) { const a = document.createElement('audio'); a.autoplay = true; a.setAttribute('playsinline', ''); a.style.display = 'none'; document.body.appendChild(a); VOICE.el = a; }
    VOICE.el.srcObject = e.streams[0] || new MediaStream([e.track]); const p = VOICE.el.play(); if (p && p.catch) p.catch(() => {});
  };
  pc.onconnectionstatechange = () => {
    if (gen !== VOICE.gen) return; const s = pc.connectionState;
    if (s === 'connected') { VOICE.lost = 0; vSet('live', 'На связи', 2200); }
    else if (s === 'connecting') vSet('conn', 'Соединяю…');
    else if (s === 'failed' || s === 'disconnected') {
      vSet('wait', 'Связь прервалась, переподключаю…', 2500);
      if (s === 'failed' || ++VOICE.lost > 0) setTimeout(() => { if (gen === VOICE.gen && VOICE.on && ONLINE.peer && pc.connectionState !== 'connected') vRetry(); }, 3000);
    }
  };
  return pc;
}
const vGather = (pc) => new Promise((res) => {
  if (pc.iceGatheringState === 'complete') return res();
  const done = () => { pc.removeEventListener('icegatheringstatechange', ch); clearTimeout(tm); res(); };
  const ch = () => { if (pc.iceGatheringState === 'complete') done(); }, tm = setTimeout(done, 3500);
  pc.addEventListener('icegatheringstatechange', ch);
});
async function vOffer() {
  if (!VOICE.on || !ONLINE.peer || ONLINE.role !== 'seller') return;
  try {
    await VOICE.ready; if (!VOICE.on || !ONLINE.peer) return;
    const pc = vNewPc(), gen = VOICE.gen; vSet('conn', 'Звоню…');
    await pc.setLocalDescription(await pc.createOffer({ offerToReceiveAudio: true })); await vGather(pc);
    if (gen !== VOICE.gen) return; vSend('O', await vPack(pc.localDescription.sdp));
  } catch (e) { owErr('голос-оффер', e); vSet('wait', 'Не получилось позвонить', 3000); }
}
async function vGotOffer(id, sdp) {
  VOICE.offer = { id, sdp };
  if (!VOICE.on) { voiceEnable(); return; }
  await vAnswer();
}
async function vAnswer() {
  if (!VOICE.on) return; await VOICE.ready; const o = VOICE.offer; if (!o || !VOICE.on) return; VOICE.offer = null;
  try {
    const pc = vNewPc(), gen = VOICE.gen; vSet('conn', 'Соединяю…');
    await pc.setRemoteDescription({ type: 'offer', sdp: o.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await vGather(pc);
    if (gen !== VOICE.gen) return; vSend('A', await vPack(pc.localDescription.sdp));
  } catch (e) { owErr('голос-ответ', e); vSet('wait', 'Не получилось соединиться', 3000); }
}
async function vGotAnswer(sdp) {
  const pc = VOICE.pc; if (!pc || pc.signalingState !== 'have-local-offer') return;
  try { await pc.setRemoteDescription({ type: 'answer', sdp }); } catch (e) { owErr('голос-ответ2', e); }
}
function vRetry() { if (ONLINE.role === 'seller') vOffer(); else { vClosePc(); vSet('wait', 'Подключаю…'); vSend('R', ''); } }
async function voiceEnable() {   // при входе в игру: сразу просим микрофон и держим связь открытой
  if (VOICE.on) return;
  if (!window.RTCPeerConnection) { toast('Голосовая связь не поддерживается этим браузером', 3200); return; }
  VOICE.on = true; VOICE.ready = vMic();
  vSet('wait', ONLINE.peer ? 'Подключаю…' : 'Ждём собеседника…', 2600);
  await VOICE.ready;
  if (VOICE.offer) await vAnswer(); else if (ONLINE.peer && ONLINE.role === 'seller') await vOffer();
}
async function vMic() {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nomedia');
    VOICE.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false });
    VOICE.stream.getAudioTracks().forEach((t) => { t.enabled = VOICE.talk; }); VOICE.denied = false; vSet(VOICE.st);
  } catch (e) { VOICE.stream = null; VOICE.denied = true; vSet(VOICE.st, 'Нет доступа к микрофону: ты слышишь собеседника, а он тебя нет. Нажми 🎤 и разреши доступ', 6000); }
}
async function voiceRetryMic() {   // нажали 🎤 после отказа
  await vMic(); if (!VOICE.stream) return;
  if (ONLINE.peer) { if (ONLINE.role === 'seller') vOffer(); else vSend('R', ''); }
}
function voiceTalk(on) {   // зажал — говоришь, отпустил — тишина (собеседнику ничего нажимать не надо)
  if (on) { VOICE.talk = true; if (VOICE.stream) VOICE.stream.getAudioTracks().forEach((t) => { t.enabled = true; }); vSet(VOICE.st); return; }
  VOICE.talk = false; vSet(VOICE.st);
  setTimeout(() => { if (!VOICE.talk && VOICE.stream) VOICE.stream.getAudioTracks().forEach((t) => { t.enabled = false; }); }, 220);   // хвост слова не обрезаем
}
function voicePeer(present) {   // собеседник пришёл или ушёл
  if (!present) { vClosePc(); VOICE.offer = null; VOICE.asm = {}; VOICE.q.length = 0; if (VOICE.on) vSet('wait', 'Собеседник вышел', 2400); return; }
  if (VOICE.on) { if (ONLINE.role === 'seller') setTimeout(vOffer, 900); else vSet('wait', 'Подключаю…'); }
}
function voiceInit() {
  const st = document.createElement('style');
  st.textContent = `body.online .dbtn.micb{position:absolute;left:max(56px,calc(env(safe-area-inset-left,0px) + 54px));top:8px;bottom:auto;font-size:19px;z-index:6;-webkit-user-select:none;user-select:none;touch-action:none}
body.online .dbtn.micb.vo-wait{opacity:.75;animation:micw 1.2s ease-in-out infinite}
body.online .dbtn.micb.vo-live{background:rgba(60,170,90,.85);border-color:#fff;animation:micp 1.6s ease-in-out infinite}
body.online .dbtn.micb.vo-talk{background:rgba(229,48,76,.92);border-color:#fff;transform:scale(1.18);animation:micr .7s ease-in-out infinite}
body.online .dbtn.micb.vo-deny{border-style:dashed;border-color:#ffb3bd;opacity:.85}
@keyframes micr{50%{box-shadow:0 0 0 10px rgba(229,48,76,.3)}}
@keyframes micp{50%{box-shadow:0 0 0 8px rgba(60,170,90,.25)}}
@keyframes micw{50%{opacity:.4}}
#micCap{position:absolute;left:max(104px,calc(env(safe-area-inset-left,0px) + 98px));top:8px;z-index:13;max-width:min(300px,calc(50vw - 112px));padding:7px 12px;border-radius:14px;background:rgba(18,57,91,.88);color:#fff;font:800 13px/1.25 var(--body);pointer-events:none;display:none}
#micCap.on{display:block}`;
  document.head.appendChild(st);
  const app = document.getElementById('app') || document.body;
  const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'micBtn'; btn.className = 'dbtn micb'; btn.textContent = '🎤'; btn.setAttribute('aria-label', 'Голосовая связь'); app.appendChild(btn);
  const cap = document.createElement('div'); cap.id = 'micCap'; app.appendChild(cap);
  const down = (ev) => {
    ev.preventDefault(); audio.unlock();
    if (!VOICE.on) { voiceEnable(); return; }
    if (!VOICE.stream) { voiceRetryMic(); return; }
    try { btn.setPointerCapture(ev.pointerId); } catch (e) {} voiceTalk(true);
  };
  const up = () => voiceTalk(false);
  btn.addEventListener('pointerdown', down); btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up); btn.addEventListener('lostpointercapture', up);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyV' && !e.repeat && !(e.target && e.target.tagName === 'INPUT') && VOICE.on && VOICE.stream) voiceTalk(true); });
  window.addEventListener('keyup', (e) => { if (e.code === 'KeyV') voiceTalk(false); });
  setInterval(() => { const now = performance.now(); Object.keys(VOICE.asm).forEach((k) => { if (now - VOICE.asm[k].t > 20000) delete VOICE.asm[k]; }); }, 5000);
}
owSafe('голос', voiceInit);
