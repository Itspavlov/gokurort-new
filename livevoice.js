'use strict';
// ============================================
// LIVEVOICE.JS — «голосом в текст» в личном диалоге (только друзьям).
//  • речь распознаёт само устройство (Web Speech API), аудио никуда не уходит и не хранится;
//  • частичная фраза мигает у собеседника «на глазах», готовая — сохраняется в переписку с пометкой «голосом»;
//  • ограничение: iPhone распознаёт с оговорками (обрывы) — перезапускаем сами.
// ============================================
(function () {
    const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
    let sess = null;          // { convId, rec, active, recvName }
    // (облачка живут в DOM: ltBubble-peer и ltBubble-me)

    const supported = () => !!SR;

    function plate(on, text) {
        const box = document.getElementById('group-screen');
        if (!box) return;
        let el = document.getElementById('ltPlate');
        if (!on) { if (el) el.remove(); return; }
        if (!el) { el = document.createElement('div'); el.id = 'ltPlate'; el.className = 'lt-plate'; box.insertBefore(el, box.querySelector('#chatMessages')); }
        el.innerHTML = '<i class="fas fa-microphone-lines"></i><span>' + escapeHtml(text) + '</span>';
    }

    // «живые» облачка: у собеседника (слева) и у автора речи (справа)
    function bubble(side, text) {
        const box = document.getElementById('chatMessages');
        if (!box) return;
        let el = document.getElementById('ltBubble-' + side);
        if (!el) {
            el = document.createElement('div');
            el.id = 'ltBubble-' + side;
            el.className = 'live-bubble' + (side === 'me' ? ' mine' : '');
            el.innerHTML = '<span class="live-dot"></span><span class="live-text"></span>';
            box.appendChild(el);
        }
        el.querySelector('.live-text').textContent = text || '…';
        box.scrollTop = box.scrollHeight;
    }

    function clearBubble(side) {
        const one = (s) => { const el = document.getElementById('ltBubble-' + s); if (el) el.remove(); };
        if (side) return one(side);
        one('peer'); one('me');
    }

    function paintBtn() {
        const btn = document.getElementById('dmVoiceBtn');
        if (!btn) return;
        const on = !!(sess && sess.active);
        btn.classList.toggle('on', on);
        btn.innerHTML = on ? '<i class="fas fa-stop"></i>' : '<i class="fas fa-microphone"></i>';
    }

    function stop(silentStop) {
        const cur = sess;
        sess = null;
        if (cur) {
            try { cur.active = false; } catch (e) {}
            try { cur.rec && cur.rec.stop(); } catch (e) {}
            if (!silentStop && socket && socket.connected) socket.emit('lt-stop', { convId: cur.convId });
        }
        plate(false);
        clearBubble('me');
        paintBtn();
    }

    function listen() {
        const my = sess;
        if (!my) return;
        const rec = new SR();
        rec.lang = 'ru-RU';
        rec.interimResults = true;
        rec.continuous = true;
        my.rec = rec;

        rec.onresult = (ev) => {
            if (!sess || sess !== my || !my.active) return;
            let interim = '';
            for (let i = ev.resultIndex; i < ev.results.length; i++) {
                const r = ev.results[i];
                const text = String((r[0] && r[0].transcript) || '').trim();
                if (!text) continue;
                if (r.isFinal) {
                    if (text) socketAsk('lt-final', { convId: my.convId, text }, () => {});
                    my.finalDone = true;
                }
                else interim += (interim ? ' ' : '') + text;
            }
            if (interim) {
                bubble('me', interim);                 // своё облачко видно и мне
                // частичную фразу шлём без ожидания ответа и не чаще ~6 раз в секунду
                if (socket && socket.connected && Date.now() - (my.lastPart || 0) > 160) {
                    my.lastPart = Date.now();
                    socket.emit('lt-part', { convId: my.convId, text: interim });
                }
            } else if (my.finalDone) {
                my.finalDone = false;
                clearBubble('me');                     // фраза зафиксирована — облачко убираем
            }
        };
        rec.onerror = (e) => {
            const code = e && e.error;
            if (code === 'not-allowed' || code === 'service-not-allowed') { showToast('Разрешите доступ к микрофону'); stop(); return; }
            if (code === 'network') { showToast('Распознавание недоступно: проверьте интернет'); stop(); return; }
        };
        // iPhone обрывает распознавание сам — продолжаем, пока человек не нажал «стоп» (но не бесконечно)
        rec.onend = () => {
            if (sess !== my || !my.active) return;
            my.restarts = (my.restarts || 0) + 1;
            if (my.restarts > 20) { showToast('Распознавание прервано — попробуйте ещё раз'); stop(); return; }
            setTimeout(() => { if (sess === my && my.active) { try { rec.start(); } catch (e) {} } }, 250);
        };
        try { rec.start(); } catch (e) { showToast('Не удалось включить микрофон'); stop(); }
    }

    function start(conv) {
        if (!supported()) { showToast('На этом устройстве голосовой ввод недоступен'); return; }
        if (!conv || !conv.friend) { showToast('Голосовой чат доступен только друзьям'); return; }
        if (!getToken()) { showToast('Войдите, чтобы пользоваться голосовым вводом'); return; }
        socketAsk('lt-start', { convId: conv.id }, (res) => {
            if (!res || !res.ok) { showToast((res && res.message) || 'Не удалось начать голосовой ввод'); return; }
            sess = { convId: conv.id, active: true, name: getAccount() && getAccount().name };
            paintBtn();
            plate(true, 'Говорите — собеседник видит текст');
            listen();
        });
    }

    // кнопка в поле ввода (вызывается при открытии диалога)
    window.liveVoiceInit = function (conv) {
        stop(true);                       // закрыли/сменили диалог — прежняя сессия гаснет
        clearBubble(); plate(false);
        const btn = document.getElementById('dmVoiceBtn');
        if (!btn) return;
        if (!supported()) { btn.classList.add('off'); btn.title = 'На этом устройстве голосовой ввод недоступен'; return; }
        btn.classList.remove('off');
        let busy = false;
        btn.onclick = () => {
            if (busy) return;             // защита от двойного тапа
            busy = true; setTimeout(() => { busy = false; }, 400);
            if (sess && sess.active) stop(); else start(conv);
        };
    };

    // события от собеседника
    function onPeer(ev, data) {
        if (!data || !currentDm || String(currentDm.convId) !== String(data.convId)) return;
        if (ev === 'lt-start') { plate(true, (data.name || 'Собеседник') + ' говорит…'); return; }
        if (ev === 'lt-part') { bubble('peer', data.text || ''); return; }
        if (ev === 'lt-final') { clearBubble('peer'); return; }
        if (ev === 'lt-stop') { clearBubble('peer'); if (!sess || !sess.active) plate(false); else plate(true, 'Говорите — собеседник видит текст'); }
    }
    window.liveVoiceOnPeer = onPeer;

    // собеседник прислал готовую фразу (обычное сообщение) — убираем «живое» облачко
    window.liveVoiceClear = function (convId) {
        if (!convId || (currentDm && String(currentDm.convId) === String(convId))) clearBubble('peer');
    };

    // при обрыве связи — гасим микрофон, чтобы не копить попытки
    try { if (typeof socket !== 'undefined' && socket && socket.on) socket.on('disconnect', () => stop(true)); } catch (e) {}

    // при выходе из диалога — гасим микрофон и подсказки
    const _closeDm = window.closeDmChat;
    if (typeof closeDmChat === 'function') {
        closeDmChat = function () { stop(true); clearBubble(); plate(false); return _closeDm.apply(this, arguments); };
    }
})();
