'use strict';
// ============================================
// LIVEVOICE.JS — «онлайн-диалог текстом» в личном чате (только друзьям).
//  • вы нажимаете 🎤 — собеседнику приходит плашка «хочет начать онлайн-диалог», он подтверждает;
//  • у обоих открывается окно на весь экран: речь распознаётся на устройстве и сразу видна обоим;
//  • ничего не отправляется в переписку и не сохраняется — это разговор «здесь и сейчас»;
//  • когда человек молчит, под его облачком видно «…думает».
// ============================================
(function () {
    const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
    const TAIL = 480;          // сколько последних символов речи показываем и отправляем
    const IDLE = 1600;         // через сколько молчания показываем «думает»
    const INVITE_TTL = 60000;  // сколько ждём подтверждения, прежде чем считаем, что не ответили

    let live = null;       // открытый онлайн-диалог { convId, peerName, peerText, peerAt, myText, myAt, mic, rec, ... }
    let pending = null;    // приглашение отправлено, ждём подтверждения { convId, name, timer }
    let invite = null;     // пришло приглашение, показываем плашку { convId, name, timer }
    let ticker = null;     // общий таймер «…думает» и досылки текста

    const supported = () => !!SR;
    const byId = (id) => document.getElementById(id);
    const tail = (s) => String(s || '').slice(-TAIL);

    // ---------- окно онлайн-диалога ----------
    function overlay() {
        let s = byId('ltScreen');
        if (s) return s;
        s = document.createElement('div');
        s.id = 'ltScreen';
        s.className = 'lt-screen';
        s.innerHTML = `
            <div class="lt-head">
                <button type="button" class="lt-x" id="ltClose" aria-label="Выйти"><i class="fas fa-xmark"></i></button>
                <div class="lt-head-mid"><b id="ltPeerName">Собеседник</b><small>онлайн-диалог · в переписку не пишется</small></div>
                <span class="lt-live"><i class="fas fa-circle"></i>в эфире</span>
            </div>
            <div class="lt-body" id="ltBody">
                <div class="lt-row peer">
                    <span class="lt-av" id="ltPeerAv">?</span>
                    <div class="lt-side">
                        <div class="lt-bubble" id="ltPeerBubble"></div>
                        <div class="lt-think" id="ltPeerThink" hidden><span class="lt-dots"><i></i><i></i><i></i></span>думает</div>
                    </div>
                </div>
                <div class="lt-row me">
                    <div class="lt-side">
                        <div class="lt-bubble mine" id="ltMeBubble"></div>
                        <div class="lt-think" id="ltMeThink" hidden><span class="lt-dots"><i></i><i></i><i></i></span>говорите…</div>
                    </div>
                </div>
            </div>
            <div class="lt-foot">
                <button type="button" class="lt-mic" id="ltMic" aria-label="Говорить"><i class="fas fa-microphone"></i></button>
                <div class="lt-foot-tip" id="ltTip">Нажмите и говорите — текст появится у собеседника</div>
            </div>`;
        document.body.appendChild(s);
        s.querySelector('#ltClose').onclick = () => { leave(true); showToast('Онлайн-диалог завершён'); };
        s.querySelector('#ltMic').onclick = () => { if (live) { if (live.mic) stopMic(); else startMic(); } };
        return s;
    }


    function paintPeer() {
        const b = byId('ltPeerBubble'), t = byId('ltPeerThink');
        if (!b) return;
        const text = live && live.peerText ? live.peerText : '';
        b.textContent = text || 'ждём, когда заговорит…';
        b.classList.toggle('empty', !text);
        if (t) t.hidden = !(live && text && Date.now() - (live.peerAt || 0) > IDLE);
    }

    function paintMine() {
        const b = byId('ltMeBubble'), t = byId('ltMeThink');
        if (!b) return;
        const text = live ? (live.shown || live.myText || '') : '';
        b.textContent = text || (live && live.mic ? '…' : 'нажмите 🎤 и говорите');
        b.classList.toggle('empty', !text);
        if (t) t.hidden = !(live && live.mic && !text);
    }

    function paintMic() {
        const btn = byId('ltMic');
        if (!btn || !live) return;
        btn.classList.toggle('on', !!live.mic);
        btn.innerHTML = live.mic ? '<i class="fas fa-stop"></i>' : '<i class="fas fa-microphone"></i>';
        const tip = byId('ltTip');
        if (tip) tip.textContent = live.mic ? 'Говорите — собеседник видит текст' : 'Нажмите и говорите — текст появится у собеседника';
    }

    function paintBtn() {
        const btn = byId('dmVoiceBtn');
        if (!btn) return;
        btn.classList.toggle('on', !!live || !!pending);
        btn.title = live ? 'Онлайн-диалог открыт' : (pending ? 'Ждём подтверждения' : 'Онлайн-диалог (только друзьям)');
    }

    // «…думает» и досылка последней части фразы
    function onTick() {
        if (!live) return;
        paintPeer();
        paintMine();
        if (live.pendingSend && Date.now() - (live.lastSend || 0) > 200) {
            const t = live.pendingSend;
            live.pendingSend = '';
            sendPart(t);
        }
    }
    function startTicker() { if (!ticker) ticker = setInterval(onTick, 400); }
    function stopTicker() { if (ticker) { clearInterval(ticker); ticker = null; } }

    function openLive(convId, peerName) {
        cancelPending();
        hideInvite();
        overlay();
        live = { convId, peerName: peerName || 'Собеседник', peerText: '', peerAt: 0, myText: '', shown: '', myAt: 0, mic: false, rec: null, restarts: 0, lastSend: 0, pendingSend: '' };
        const n = byId('ltPeerName'), av = byId('ltPeerAv'), s = byId('ltScreen');
        if (n) n.textContent = live.peerName;
        if (av) {
            av.textContent = (live.peerName || '?').trim().charAt(0).toUpperCase();
            if (typeof dmColor === 'function') av.style.background = dmColor(live.peerName);
        }
        if (s) s.classList.add('open');
        document.body.classList.add('lt-open');
        paintPeer(); paintMine(); paintMic(); paintBtn();
        startTicker();
    }

    function leave(tell) {
        const cur = live;
        live = null;
        stopMic(true);
        if (cur && tell && typeof socket !== 'undefined' && socket && socket.connected) socket.emit('lt-stop', { convId: cur.convId });
        const s = byId('ltScreen');
        if (s) s.classList.remove('open');
        document.body.classList.remove('lt-open');
        stopTicker();
        paintBtn();
    }


    // ---------- микрофон и распознавание ----------
    function sendPart(text) {
        if (!live) return;
        const now = Date.now();
        if (now - (live.lastSend || 0) < 130) { live.pendingSend = tail(text); return; }
        live.lastSend = now;
        if (typeof socket !== 'undefined' && socket && socket.connected) socket.emit('lt-part', { convId: live.convId, text: tail(text) });
    }

    function startMic() {
        if (!live) return;
        if (!supported()) { showToast('На этом устройстве распознавание речи недоступно'); return; }
        live.mic = true;
        live.myText = '';
        live.shown = '';
        live.myAt = Date.now();
        live.restarts = 0;
        paintMic(); paintMine();
        listen();
    }

    function stopMic(silent) {
        const cur = live;
        if (cur) {
            cur.mic = false;
            try { cur.rec && cur.rec.stop(); } catch (e) {}
            cur.rec = null;
            cur.myText = '';
            cur.shown = '';
            cur.pendingSend = '';
        }
        const t = byId('ltMeThink');
        if (t) t.hidden = true;
        paintMic();
        if (cur && !silent) paintMine();
    }

    function listen() {
        const cur = live;
        if (!cur || !cur.mic) return;
        let rec;
        try { rec = new SR(); } catch (e) { showToast('Микрофон недоступен'); stopMic(); return; }
        cur.rec = rec;
        rec.lang = 'ru-RU';
        rec.interimResults = true;
        rec.continuous = true;
        const startedAt = Date.now();

        rec.onresult = (ev) => {
            if (live !== cur || !cur.mic) return;
            let add = '', interim = '';
            for (let i = ev.resultIndex; i < ev.results.length; i++) {
                const r = ev.results[i];
                const t = String((r[0] && r[0].transcript) || '').trim();
                if (!t) continue;
                if (r.isFinal) add += (add ? ' ' : '') + t;
                else interim += (interim ? ' ' : '') + t;
            }
            if (add) cur.myText = tail((cur.myText ? cur.myText + ' ' : '') + add);
            const shown = tail(cur.myText + (interim ? (cur.myText ? ' ' : '') + interim : ''));
            if (shown) {
                cur.shown = shown;
                cur.myAt = Date.now();
                paintMine();
                sendPart(shown);
            }
        };
        rec.onerror = (e) => {
            const code = e && e.error;
            if (code === 'not-allowed' || code === 'service-not-allowed') { showToast('Разрешите доступ к микрофону'); stopMic(); return; }
            if (code === 'network') { showToast('Распознавание недоступно: проверьте интернет'); stopMic(); return; }
        };
        // Android и iPhone обрывают распознавание сами — продолжаем, пока человек не нажал «стоп»
        rec.onend = () => {
            if (live !== cur || !cur.mic) return;
            if (Date.now() - startedAt > 2000) cur.restarts = 0;   // нормальный цикл, а не сбой
            cur.restarts = (cur.restarts || 0) + 1;
            if (cur.restarts > 30) { showToast('Распознавание прервано — включите микрофон ещё раз'); stopMic(); return; }
            setTimeout(() => { if (live === cur && cur.mic) { try { rec.start(); } catch (e) {} } }, 260);
        };
        try { rec.start(); } catch (e) { showToast('Не удалось включить микрофон'); stopMic(); }
    }


    // ---------- приглашение ----------
    function plate(on, text) {
        const box = byId('group-screen');
        const old = byId('ltPlate');
        if (!on || !box) { if (old) old.remove(); return; }
        let el = old;
        if (!el) {
            el = document.createElement('div');
            el.id = 'ltPlate';
            el.className = 'lt-plate';
            box.insertBefore(el, byId('chatMessages'));
        }
        el.innerHTML = '<i class="fas fa-microphone-lines"></i><span>' + escapeHtml(text) + '</span>';
    }

    function cancelPending() {
        if (!pending) return;
        if (pending.timer) clearTimeout(pending.timer);
        pending = null;
        plate(false);
        paintBtn();
    }

    function invitePeer(conv) {
        if (!conv || !conv.friend) { showToast('Онлайн-диалог доступен только друзьям'); return; }
        if (!getToken()) { showToast('Войдите, чтобы начать онлайн-диалог'); return; }
        if (live) { showToast('Онлайн-диалог уже открыт'); return; }
        if (pending) {                                     // повторный тап — отмена
            if (typeof socket !== 'undefined' && socket && socket.connected) socket.emit('lt-cancel', { convId: pending.convId });
            cancelPending();
            showToast('Приглашение отменено');
            return;
        }
        socketAsk('lt-invite', { convId: conv.id }, (res) => {
            if (!res || !res.ok) { showToast((res && res.message) || 'Не удалось пригласить'); return; }
            pending = {
                convId: conv.id, name: conv.with || 'Собеседник',
                timer: setTimeout(() => { if (pending) { cancelPending(); showToast('Собеседник не ответил'); } }, INVITE_TTL)
            };
            plate(true, 'Ждём, когда ' + (conv.with || 'собеседник') + ' подтвердит онлайн-диалог');
            paintBtn();
        });
    }

    function showInvite(d) {
        hideInvite();
        invite = { convId: d.convId, name: d.name || 'Собеседник' };
        let box = byId('ltInvite');
        if (!box) {
            box = document.createElement('div');
            box.id = 'ltInvite';
            box.className = 'lt-invite';
            box.innerHTML = `
                <div class="lt-invite-txt"><b id="ltInviteName"></b> хочет начать онлайн-диалог
                    <small>текст не сохраняется, видите только вы двое</small></div>
                <div class="lt-invite-btns">
                    <button type="button" class="lt-yes" id="ltYes">Принять</button>
                    <button type="button" class="lt-no" id="ltNo">Отклонить</button>
                </div>`;
            document.body.appendChild(box);
            box.querySelector('#ltYes').onclick = acceptInvite;
            box.querySelector('#ltNo').onclick = declineInvite;
        }
        const n = box.querySelector('#ltInviteName');
        if (n) n.textContent = invite.name;
        box.classList.add('open');
        invite.timer = setTimeout(hideInvite, 45000);
    }

    function hideInvite() {
        if (invite && invite.timer) clearTimeout(invite.timer);
        invite = null;
        const box = byId('ltInvite');
        if (box) box.classList.remove('open');
    }

    function acceptInvite() {
        const inv = invite;
        hideInvite();
        if (!inv) return;
        socketAsk('lt-accept', { convId: inv.convId }, (res) => {
            if (!res || !res.ok) { showToast((res && res.message) || 'Не удалось подключиться'); return; }
            openLive(inv.convId, inv.name);
        });
    }

    function declineInvite() {
        const inv = invite;
        hideInvite();
        if (inv && typeof socket !== 'undefined' && socket && socket.connected) socket.emit('lt-decline', { convId: inv.convId });
        showToast('Приглашение отклонено');
    }


    // события от собеседника и сервера
    function onPeer(ev, d) {
        if (!d) return;
        const convId = d.convId;
        if (ev === 'lt-invite') {
            if (live) { if (typeof socket !== 'undefined' && socket && socket.connected) socket.emit('lt-decline', { convId }); return; }
            showInvite(d);
            return;
        }
        if (ev === 'lt-accept') {
            if (pending && String(pending.convId) === String(convId)) { const name = pending.name; cancelPending(); openLive(convId, name); }
            return;
        }
        if (ev === 'lt-decline') {
            if (invite && String(invite.convId) === String(convId)) { hideInvite(); return; }
            if (pending && String(pending.convId) === String(convId)) { cancelPending(); showToast('Собеседник отклонил онлайн-диалог'); }
            return;
        }
        if (ev === 'lt-part') {
            if (live && String(live.convId) === String(convId)) { live.peerText = tail(d.text); live.peerAt = Date.now(); paintPeer(); }
            return;
        }
        if (ev === 'lt-stop') {
            if (live && String(live.convId) === String(convId)) { leave(false); showToast('Собеседник вышел из онлайн-диалога'); }
        }
    }

    // кнопка 🎤 в поле ввода (вызывается при открытии диалога)
    window.liveVoiceInit = function (conv) {
        const btn = byId('dmVoiceBtn');
        if (!btn) return;
        paintBtn();
        if (!supported()) { btn.classList.add('off'); btn.title = 'На этом устройстве распознавание речи недоступно'; return; }
        btn.classList.remove('off');
        let busy = false;
        btn.onclick = () => {
            if (busy) return;                 // защита от двойного тапа
            busy = true; setTimeout(() => { busy = false; }, 400);
            invitePeer(conv);
        };
    };
    window.liveVoiceOnPeer = onPeer;

    // обычное сообщение пришло — живой текст уже не нужен
    window.liveVoiceClear = function () {};

    try { if (typeof socket !== 'undefined' && socket && socket.on) socket.on('disconnect', () => { if (live) { leave(false); showToast('Связь потеряна — онлайн-диалог закрыт'); } }); } catch (e) {}

    // вышли из диалога — отправленное приглашение гаснет (окно онлайн-диалога закрывает сам пользователь)
    if (typeof closeDmChat === 'function') {
        const _closeDm = closeDmChat;
        closeDmChat = function () {
            if (pending) { if (typeof socket !== 'undefined' && socket && socket.connected) socket.emit('lt-cancel', { convId: pending.convId }); cancelPending(); }
            plate(false);
            return _closeDm.apply(this, arguments);
        };
    }
})();