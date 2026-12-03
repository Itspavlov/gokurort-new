// ============================================
// FRIENDS.JS — друзья без бонусов и поднятий.
//  • заявка в друзья по 5-значному номеру аккаунта (он в профиле) или по id;
//  • друг принимает или отклоняет; связь взаимная, удаление убирает её у обоих;
//  • с другом можно писать (личные сообщения), приглашать его в группу и передавать клиентов.
// Ссылка ?ref=КОД по-прежнему открывает сайт, но бонусов за друзей больше нет.
// ============================================
const REF_KEY = 'yy-ref';

(function captureRef() {
    try {
        const m = location.search.match(/[?&]ref=([A-Za-z0-9]{6,10})/);
        if (m && !(typeof getToken === 'function' && getToken())) localStorage.setItem(REF_KEY, m[1].toUpperCase());
    } catch (_) {}
})();
function pendingRef() { try { return localStorage.getItem(REF_KEY) || ''; } catch (_) { return ''; } }
function clearRef() { try { localStorage.removeItem(REF_KEY); } catch (_) {} }

function friendsLink(code) {
    return shareLink('/?ref=' + encodeURIComponent(code));
}

function friendsApi() {
    return fetch(`${SERVER_URL}/api/friends`, { headers: { Authorization: 'Bearer ' + getToken() } })
        .then(r => r.json()).catch(() => null);
}

function frAuth() { return { 'Content-Type': 'application/json', Authorization: 'Bearer ' + getToken() }; }

// Действие с другом: заявка, принятие, отказ, удаление
function friendsAction(method, url, body) {
    return fetch(`${SERVER_URL}${url}`, { method, headers: frAuth(), body: body ? JSON.stringify(body) : (method === 'POST' ? '{}' : undefined) })
        .then(r => r.json()).catch(() => null);
}

function frAvatar(p) {
    const name = (p && p.name) || 'Друг';
    return `<span class="chat-avatar" data-avn="${avEsc(name)}" style="background:${dmColor(name)}">${avInner(name)}</span>`;
}

// Кнопки у друга: написать, в группу, поделиться клиентом, удалить
function frActions(p) {
    const id = escapeHtml(String(p.id));
    return `<div class="fr-acts">
        <button type="button" data-fr="write" data-id="${id}" title="Написать"><i class="fas fa-comment-dots"></i></button>
        <button type="button" data-fr="group" data-id="${id}" title="Пригласить в группу"><i class="fas fa-users"></i></button>
        <button type="button" data-fr="lead" data-id="${id}" title="Поделиться клиентом"><i class="fas fa-share-nodes"></i></button>
        <button type="button" data-fr="remove" data-id="${id}" title="Удалить из друзей"><i class="fas fa-user-minus"></i></button>
    </div>`;
}

function frWait(ms) {
    const m = Math.ceil(ms / 60000), h = Math.floor(m / 60), mm = m % 60;
    return h ? h + ' ч' + (mm ? ' ' + mm + ' мин' : '') : m + ' мин';
}

function friendsHTML(d) {
    const e = escapeHtml;
    const friends = Array.isArray(d.friends) ? d.friends : [];
    const incoming = Array.isArray(d.incoming) ? d.incoming : [];
    const outgoing = Array.isArray(d.outgoing) ? d.outgoing : [];

    const reqs = incoming.length ? `<div class="form-h" style="margin:14px 2px 6px">Заявки в друзья</div>
        <div class="fr-list">${incoming.map(r => `<div class="fr-row">
            ${frAvatar(r.from)}<b>${e(r.from.name)}</b><small>№ ${e(r.from.code)}</small>
            <span class="fr-req-btns">
                <button type="button" class="fr-ok" data-fr="accept" data-id="${e(r.requestId)}">Принять</button>
                <button type="button" class="fr-no" data-fr="decline" data-id="${e(r.requestId)}">Отклонить</button>
            </span></div>`).join('')}</div>` : '';

    const rows = friends.length ? friends.map(f => `<div class="fr-row">
            ${frAvatar(f)}<b>${e(f.name)}</b><small>№ ${e(f.code)}</small>${frActions(f)}</div>`).join('')
        : '<p class="pf-empty">Пока никого. Добавьте друга по номеру аккаунта — он виден в профиле.</p>';

    const out = outgoing.length ? `<div class="form-h" style="margin:14px 2px 6px">Отправленные заявки</div>
        <div class="fr-list">${outgoing.map(r => `<div class="fr-row">${frAvatar(r.to)}<b>${e(r.to.name)}</b>
            <small>ждём ответа · № ${e(r.to.code)}</small></div>`).join('')}</div>` : '';

    const nm = d.cardsCount != null ? `<div class="fr-lims">
        <div class="fr-lim"><span>Объявлений</span><b>${d.cardsCount} из ${d.maxCards || 20}</b></div>
        <div class="fr-lim"><span>Следующая публикация</span><b>${d.cooldownMs > 0 ? 'через ' + frWait(d.cooldownMs) : 'можно сейчас'}</b></div>
    </div>` : '';

    return `
        <p class="auth-note">Друзья — это люди, с которыми можно переписываться, создавать общие группы и передавать клиентов, если у вас нет свободных мест.</p>
        <button type="button" class="primary-btn wide-btn" data-fr="add"><i class="fas fa-user-plus"></i> Добавить друга по номеру</button>
        <div class="fr-add" hidden>
            <label class="field"><span>Номер аккаунта (5 цифр)</span><input type="text" id="frCode" inputmode="numeric" maxlength="5" placeholder="12345"></label>
            <button type="button" class="primary-btn wide-btn" data-fr="send">Отправить заявку</button>
        </div>
        ${reqs}
        <div class="form-h" style="margin:14px 2px 6px">Мои друзья (${friends.length})</div>
        <div class="fr-list">${rows}</div>
        ${out}
        ${nm}
        <p class="auth-note" style="margin-top:10px">Ваш номер аккаунта: <b>${e(d.code || '—')}</b>. Покажите его тому, кто хочет добавить вас в друзья.</p>`;
}


// Экран «Друзья»: список, заявки, добавление по номеру
function openFriends() {
    if (!getToken() || !getAccount()) {
        openSheet('Друзья', `<p class="auth-note">Войдите, чтобы добавлять друзей и переписываться.</p>
            <button type="button" class="primary-btn wide-btn" id="frLogin">Войти</button>`, (el) => {
            el.querySelector('#frLogin').onclick = () => { closeSheet(); openAuthSheet(() => openFriends(), 'login'); };
        });
        return;
    }
    openSheet('Друзья', '<p class="auth-note">Загружаю…</p>', async (el) => {
        const body = el.querySelector('.sheet-panel');
        const paint = (d) => {
            const old = body.querySelector('.fr-body');
            if (old) old.remove();
            const loading = body.querySelector('.auth-note');
            if (loading && !loading.closest('.fr-body')) loading.remove();
            body.insertAdjacentHTML('beforeend', `<div class="fr-body">${friendsHTML(d)}</div>`);
            const badge = document.getElementById('rowFriendsCount');
            if (badge) { badge.textContent = (d.friends || []).length || ''; badge.hidden = !(d.friends || []).length; }
        };
        let data = await friendsApi();
        if (!el.isConnected) return;
        if (!data || !data.ok) {
            const old = body.querySelector('.auth-note');
            if (old) old.textContent = (data && data.message) || 'Не удалось загрузить. Попробуйте позже.';
            return;
        }
        paint(data);

        el.addEventListener('click', async (ev) => {
            const b = ev.target.closest('[data-fr]');
            if (!b) return;
            const act = b.dataset.fr, id = b.dataset.id || '';
            if (act === 'add') { const box = el.querySelector('.fr-add'); if (box) { box.hidden = !box.hidden; const i = box.querySelector('#frCode'); if (i && !box.hidden) i.focus(); } return; }
            if (act === 'send') {
                const code = (el.querySelector('#frCode').value || '').trim();
                if (!/^\d{5}$/.test(code)) { showToast('Номер аккаунта — 5 цифр'); return; }
                b.disabled = true;
                const r = await friendsAction('POST', '/api/friends/request', { code });
                b.disabled = false;
                if (!r || !r.ok) { showToast((r && r.message) || 'Не удалось отправить заявку'); return; }
                showToast(r.status === 'accepted' ? 'Теперь вы друзья' : 'Заявка отправлена');
                data = await friendsApi(); if (data && data.ok) paint(data);
                return;
            }
            if (act === 'accept' || act === 'decline') {
                b.disabled = true;
                const r = await friendsAction('POST', `/api/friends/${encodeURIComponent(id)}/${act}`);
                b.disabled = false;
                if (!r || !r.ok) { showToast((r && r.message) || 'Не удалось'); return; }
                showToast(act === 'accept' ? 'Теперь вы друзья' : 'Заявка отклонена');
                data = await friendsApi(); if (data && data.ok) paint(data);
                return;
            }
            if (act === 'remove') {
                if (!confirm('Удалить из друзей? Переписка и группы останутся.')) return;
                const r = await friendsAction('DELETE', `/api/friends/${encodeURIComponent(id)}`);
                if (!r || !r.ok) { showToast((r && r.message) || 'Не удалось удалить'); return; }
                showToast('Удалён из друзей');
                data = await friendsApi(); if (data && data.ok) paint(data);
                return;
            }
            if (act === 'write') { closeSheet(); frWrite(id); return; }
            if (act === 'group') { frInviteToGroup(id, b); return; }
            if (act === 'lead') { closeSheet(); if (typeof openLeadForm === 'function') openLeadForm(id); else showToast('Не удалось открыть форму'); return; }
        });
    });
}


// Написать другу: личный диалог по id аккаунта (без объявления)
function frWrite(peerId) {
    ensureLogin(() => whenSocketReady(() => {
        socketAsk('dm-open', { peerId: String(peerId) }, (res) => {
            if (!res || !res.ok) { showToast((res && res.message) || 'Не удалось открыть диалог'); return; }
            openDmChat(res.conv, '');
        });
    }));
}

// Пригласить друга в группу: выбираем из своих групп
function frInviteToGroup(peerId, btn) {
    if (btn) btn.disabled = true;
    whenSocketReady(() => {
        socketAsk('group-list', undefined, (res) => {
            if (btn) btn.disabled = false;
            const groups = res && res.ok ? (res.groups || []) : [];
            if (!groups.length) { showToast('Сначала создайте группу в разделе «Сообщения»'); return; }
            openSheet('Пригласить в группу', `<div class="rp-list">${groups.map(g => `
                <button type="button" class="rp-row" data-gid="${escapeHtml(g.id)}">
                    <span class="rp-info"><b>${escapeHtml(g.name)}</b><small>${g.members || 1} участн.</small></span>
                    <i class="fas fa-chevron-right"></i></button>`).join('')}</div>`, (el2) => {
                el2.addEventListener('click', (e2) => {
                    const row = e2.target.closest('[data-gid]');
                    if (!row) return;
                    socketAsk('group-invite', { groupId: row.dataset.gid, friendId: String(peerId) }, (r2) => {
                        if (!r2 || !r2.ok) { showToast((r2 && r2.message) || 'Не удалось пригласить'); return; }
                        closeSheet(); showToast('Друг добавлен в группу');
                    });
                });
            });
        });
    });
}

// Счётчик друзей и заявок на плашке в профиле
function refreshFriendsBadge() {
    const badge = document.getElementById('rowFriendsCount');
    if (!badge || !getToken() || !getAccount()) return;
    friendsApi().then(d => {
        if (!d || !d.ok || !badge.isConnected) return;
        const n = (d.friends || []).length, req = (d.incoming || []).length;
        badge.textContent = n ? String(n) : (req ? 'заявки' : '');
        badge.hidden = !n && !req;
    });
}
if (typeof renderProfile === 'function') {
    const _renderProfileFriends = renderProfile;
    renderProfile = function () { const r = _renderProfileFriends.apply(this, arguments); setTimeout(refreshFriendsBadge, 0); return r; };
}
