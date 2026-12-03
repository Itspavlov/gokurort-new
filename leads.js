// ============================================
// LEADS.JS — «Поделиться клиентом».
//  • передать клиента можно только другу: раздел, что нужно, даты, гости, бюджет, контакт;
//  • у друга сутки, чтобы «взять» (тогда создаётся его карточка) или отказаться;
//  • входящие и исходящие со статусами видны в разделе «Клиенты».
// ============================================
const LEAD_SECTIONS = [
    ['housing', 'Жильё'], ['trips', 'Поездки'], ['services', 'Развлечения'],
    ['work', 'Работа']
];
const LEAD_STATUS = {
    offered: 'Ждёт ответа', accepted: 'Взял в работу', declined: 'Отказался', expired: 'Срок истёк'
};

function leadAuth() { return { 'Content-Type': 'application/json', Authorization: 'Bearer ' + getToken() }; }
function leadsApi(url, method, body) {
    return fetch(`${SERVER_URL}${url}`, { method: method || 'GET', headers: leadAuth(), body: body ? JSON.stringify(body) : undefined })
        .then(r => r.json()).catch(() => null);
}
function leadSecName(k) { const s = LEAD_SECTIONS.find(x => x[0] === k); return s ? s[1] : k; }
function leadDay(ts) {
    const d = new Date(ts || 0), p = (n) => String(n).padStart(2, '0');
    return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

// Карточка клиента: что нужно, даты, бюджет, контакт, статус
function leadCardHTML(l, kind) {
    const e = escapeHtml;
    const peer = kind === 'in' ? l.from : l.to;
    const who = peer ? `${e(peer.name)} · № ${e(peer.code)}` : '';
    const facts = [
        l.dates ? `<span><i class="fas fa-calendar"></i>${e(l.dates)}</span>` : '',
        l.guests ? `<span><i class="fas fa-user-group"></i>${e(String(l.guests))} чел.</span>` : '',
        l.budget ? `<span><i class="fas fa-ruble-sign"></i>${e(String(l.budget))}</span>` : '',
        l.contact ? `<span><i class="fas fa-phone"></i>${e(l.contact)}</span>` : ''
    ].filter(Boolean).join('');
    const btns = (kind === 'in' && l.status === 'offered')
        ? `<button type="button" class="primary-btn" data-lead="take" data-id="${e(l.id)}">Взять</button>
           <button type="button" class="ghost-btn" data-lead="no" data-id="${e(l.id)}">Не возьму</button>` : '';
    return `<div class="lead-card" data-lid="${e(l.id)}">
        <div class="lead-top"><b>${e(l.title)}</b><span class="lead-st ${e(l.status)}">${e(LEAD_STATUS[l.status] || l.status)}</span></div>
        <small class="lead-sec">${e(leadSecName(l.section))} · ${who} · ${e(leadDay(l.createdAt))}</small>
        ${l.text ? `<p class="lead-text">${e(l.text)}</p>` : ''}
        ${facts ? `<div class="lead-facts">${facts}</div>` : ''}
        ${btns ? `<div class="lead-btns">${btns}</div>` : ''}
    </div>`;
}

function leadsHTML(d) {
    const inc = (d.incoming || []).map(l => leadCardHTML(l, 'in')).join('');
    const out = (d.outgoing || []).map(l => leadCardHTML(l, 'out')).join('');
    return `<p class="auth-note">Клиента можно передать другу: он получит карточку с деталями и сутки на ответ. Телефон видит только тот, кому вы его передали.</p>
        <div class="form-h" style="margin:12px 2px 6px">Мне предложили</div>
        ${inc || '<p class="pf-empty">Пока никто не передавал клиентов.</p>'}
        <div class="form-h" style="margin:14px 2px 6px">Я передал</div>
        ${out || '<p class="pf-empty">Здесь появятся клиенты, которых вы передали друзьям.</p>'}`;
}


// Экран «Клиенты»: входящие и исходящие предложения
function openLeads() {
    if (!getToken() || !getAccount()) { openSheet('Клиенты', '<p class="auth-note">Войдите, чтобы передавать клиентов друзьям.</p>'); return; }
    openSheet('Клиенты', '<p class="auth-note">Загружаю…</p>', async (el) => {
        const body = el.querySelector('.sheet-panel');
        const paint = (d) => {
            const old = body.querySelector('.ld-body'); if (old) old.remove();
            const loading = body.querySelector('.auth-note'); if (loading && !loading.closest('.ld-body')) loading.remove();
            body.insertAdjacentHTML('beforeend', `<div class="ld-body">${leadsHTML(d)}</div>`);
        };
        let d = await leadsApi('/api/leads');
        if (!el.isConnected) return;
        if (!d || !d.ok) { const n = body.querySelector('.auth-note'); if (n) n.textContent = (d && d.message) || 'Не удалось загрузить'; return; }
        paint(d);
        el.addEventListener('click', async (ev) => {
            const b = ev.target.closest('[data-lead]');
            if (!b) return;
            const id = b.dataset.id, act = b.dataset.lead;
            b.disabled = true;
            const r = await leadsApi(`/api/leads/${encodeURIComponent(id)}/${act === 'take' ? 'accept' : 'decline'}`, 'POST', {});
            b.disabled = false;
            if (!r || !r.ok) { showToast((r && r.message) || 'Не удалось'); return; }
            showToast(act === 'take' ? 'Взяли клиента — карточка создана' : 'Отказались от клиента');
            d = await leadsApi('/api/leads'); if (d && d.ok) paint(d);
        });
    });
}

// Форма «Поделиться клиентом». friendId — кому передаём (по умолчанию выбираем из друзей)
function openLeadForm(friendId) {
    if (!getToken() || !getAccount()) { openSheet('Поделиться клиентом', '<p class="auth-note">Войдите, чтобы передавать клиентов.</p>'); return; }
    friendsApi().then((fr) => {
        const friends = fr && fr.ok ? (fr.friends || []) : [];
        if (!friends.length) { openSheet('Поделиться клиентом', '<p class="auth-note">Сначала добавьте друга — передать клиента можно только другу.</p>'); return; }
        const e = escapeHtml;
        const opts = friends.map(f => `<option value="${e(f.id)}"${String(f.id) === String(friendId) ? ' selected' : ''}>${e(f.name)} · № ${e(f.code)}</option>`).join('');
        openSheet('Поделиться клиентом', `
            <label class="field"><span>Кому</span><select id="ldTo">${opts}</select></label>
            <label class="field"><span>Раздел</span><select id="ldSec">${LEAD_SECTIONS.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
            <label class="field"><span>Что нужно клиенту</span><textarea id="ldTitle" rows="1" maxlength="120" placeholder="Например: джипинг на 4 человека"></textarea></label>
            <label class="field"><span>Подробности</span><textarea id="ldText" rows="3" maxlength="600" placeholder="Дети, пожелания, где живут"></textarea></label>
            <div class="two-cols">
                <label class="field"><span>Даты</span><input type="text" id="ldDates" maxlength="40" placeholder="12–19 июля"></label>
                <label class="field"><span>Гостей</span><input type="number" id="ldGuests" min="1" max="30" placeholder="4"></label>
            </div>
            <div class="two-cols">
                <label class="field"><span>Бюджет, ₽</span><input type="number" id="ldBudget" min="1" placeholder="6000"></label>
                <label class="field"><span>Контакт (если клиент разрешил)</span><input type="text" id="ldContact" maxlength="80" placeholder="+7…"></label>
            </div>
            <p class="auth-note" style="margin:0 4px 10px">Телефон увидит только друг, которому вы передаёте клиента.</p>
            <button type="button" class="primary-btn wide-btn" id="ldSend">Передать клиента</button>`, (el) => {
            const v = (id) => (el.querySelector(id) || {}).value || '';
            el.querySelector('#ldSend').onclick = async () => {
                const title = v('#ldTitle').trim();
                if (title.length < 2) { showToast('Напишите, что нужно клиенту'); return; }
                const btn = el.querySelector('#ldSend'); btn.disabled = true;
                const r = await leadsApi('/api/leads', 'POST', {
                    toId: v('#ldTo'), section: v('#ldSec'), title,
                    text: v('#ldText'), dates: v('#ldDates'),
                    guests: v('#ldGuests') || undefined, budget: v('#ldBudget') || undefined,
                    contact: v('#ldContact')
                });
                btn.disabled = false;
                if (!r || !r.ok) { showToast((r && r.message) || 'Не удалось передать'); return; }
                closeSheet(); showToast('Клиент передан другу');
            };
        });
    });
}
