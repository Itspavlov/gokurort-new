// ============================================
// HELP.JS — «Поддержка» рядом с колокольчиком.
//  • чат с помощником (DeepSeek): отвечает сразу, ключ живёт на сервере;
//  • почта поддержки: отвечаем в течение 24 часов.
// ============================================
(function () {
    const SUP_EMAIL = 'support@yugiyugi.ru';
    let messages = [];          // { role: 'user'|'assistant', text }
    let busy = false;
    let el = null;
    const esc = (s) => escapeHtml(String(s == null ? '' : s));

    function ensure() {
        if (el) return el;
        el = document.createElement('section');
        el.id = 'helpScreen';
        el.className = 'hsup';
        el.innerHTML = `
            <div class="hsup-top">
                <button type="button" class="chat-back-btn" id="helpBack" aria-label="Назад"><i class="fas fa-arrow-left"></i></button>
                <div class="hsup-title">Поддержка</div>
            </div>
            <div class="hsup-mail">
                <div class="hsup-mail-h"><i class="fas fa-envelope"></i><b>Почта поддержки</b></div>
                <p>Ответим в течение <b>24 часов</b>. Приложите скриншот — так быстрее.</p>
                <a class="hsup-mail-btn" href="mailto:${SUP_EMAIL}?subject=${encodeURIComponent('Поддержка YuGi YuGi')}"><i class="fas fa-paper-plane"></i> Написать на ${SUP_EMAIL}</a>
            </div>
            <div class="hsup-chat-h"><i class="fas fa-comment-dots"></i><b>Чат-помощник</b><small>отвечает сразу</small></div>
            <div class="hsup-list" id="helpList"></div>
            <div class="hsup-input">
                <input type="text" id="helpText" maxlength="1000" placeholder="Напишите вопрос…" autocomplete="off">
                <button type="button" id="helpSend" aria-label="Отправить"><i class="fas fa-paper-plane"></i></button>
            </div>`;
        document.body.appendChild(el);
        el.querySelector('#helpBack').onclick = closeHelp;
        el.querySelector('#helpSend').onclick = sendHelp;
        el.querySelector('#helpText').addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); sendHelp(); }
        });
        return el;
    }

    function paint() {
        const box = el && el.querySelector('#helpList');
        if (!box) return;
        const avatar = '<i class="fas fa-robot hsup-ava" aria-hidden="true"></i>';
        box.innerHTML = messages.map((m) => `
            <div class="hsup-msg ${m.role === 'user' ? 'mine' : 'bot'}${m.error ? ' err' : ''}">
                ${m.role === 'user' ? '' : avatar}
                <div class="hsup-bubble">${esc(m.text)}</div>
            </div>`).join('') + (busy ? `<div class="hsup-msg bot">${avatar}<div class="hsup-bubble hsup-typing"><i></i><i></i><i></i></div></div>` : '');
        box.scrollTop = box.scrollHeight;
    }

    function openHelp() {
        ensure();
        el.style.display = 'flex';
        document.body.style.overflow = 'hidden';
        if (!messages.length) {
            messages.push({ role: 'assistant', text: 'Здравствуйте! Я помощник YuGi YuGi. Спросите про жильё, работу, поездки, развлечения или как что-то сделать в приложении. Если вопрос про аккаунт, оплату или ошибку — напишите на ' + SUP_EMAIL + ' (ответ в течение 24 часов).' });
        }
        paint();
        setTimeout(() => { const i = el.querySelector('#helpText'); if (i) i.focus(); }, 150);
    }

    function closeHelp() {
        if (!el) return;
        el.style.display = 'none';
        document.body.style.overflow = '';
    }

    async function sendHelp() {
        if (busy || !el) return;
        const input = el.querySelector('#helpText');
        const text = (input.value || '').trim();
        if (!text) return;
        input.value = '';
        messages.push({ role: 'user', text });
        busy = true; paint();
        try {
            const res = await fetch(`${SERVER_URL}/api/support/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: messages.filter((m) => !m.error).slice(-10).map((m) => ({ role: m.role, content: m.text })) })
            });
            const d = await res.json().catch(() => null);
            busy = false;
            if (d && d.ok && d.text) messages.push({ role: 'assistant', text: d.text });
            else if (res.status === 429) messages.push({ role: 'assistant', error: true, text: 'Слишком много вопросов подряд. Подождите минуту или напишите на ' + SUP_EMAIL });
            else messages.push({ role: 'assistant', error: true, text: (d && d.message) || ('Не получилось ответить. Напишите на ' + SUP_EMAIL) });
        } catch (e) {
            busy = false;
            messages.push({ role: 'assistant', error: true, text: 'Нет связи. Проверьте интернет или напишите на ' + SUP_EMAIL });
        }
        paint();
    }

    window.openHelp = openHelp;
    window.closeHelp = closeHelp;
    document.addEventListener('DOMContentLoaded', () => {
        const b = document.getElementById('supportBtn');
        if (b) b.addEventListener('click', openHelp);
    });
})();
