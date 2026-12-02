// ============================================
// FRIENDS.JS — «Мои друзья»: бонус за приглашённых.
//  • ссылка вида https://yugiyugi.ru/?ref=КОД; код запоминается, пока человек не зарегистрировался,
//    и уходит на сервер вместе с регистрацией (social.js → authRequest);
//  • когда друг зарегистрировался и опубликовал любую карточку, у вас +1 карточка в день на каждый раздел
//    (жильё, работа, поездки, развлечения). Засчитывается до 5 друзей, максимум 5 карточек в день на раздел.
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
    return fetch(`${SERVER_URL}/api/invites/me`, { headers: { Authorization: 'Bearer ' + getToken() } })
        .then(r => r.json()).catch(() => null);
}

const FR_SECTIONS = [['housing', 'Жильё'], ['work', 'Работа'], ['trips', 'Поездки'], ['services', 'Развлечения']];

function friendsHTML(d) {
    const e = escapeHtml;
    const per = d.friendsPerBump || 5, maxB = d.maxFriendBumps || 3;
    const scale = Math.max(0, Math.min(per, d.friendScale || 0));
    const fromFriends = d.bumpsFromFriends || 0;
    const dots = Array.from({ length: per }, (_, i) => `<i class="${i < scale ? 'on' : ''}"></i>`).join('');
    const rows = d.friends.length
        ? d.friends.map(f => `<div class="fr-row"><span class="chat-avatar" data-avn="${avEsc(f.name)}" style="background:${dmColor(f.name)}">${avInner(f.name)}</span>
            <b>${e(f.name)}</b><small class="${f.done ? 'ok' : ''}">${f.done ? 'засчитан' : 'ждём первую карточку'}</small></div>`).join('')
        : '<p class="pf-empty">Пока никого. Отправьте ссылку другу.</p>';
    const fmtWait = (ms) => {
        const m = Math.ceil(ms / 60000), h = Math.floor(m / 60), mm = m % 60;
        return h ? h + ' ч' + (mm ? ' ' + mm + ' мин' : '') : m + ' мин';
    };
    const left = per - scale;
    const hint = scale >= per
        ? '🎉 Вы получили поднятие в топ!'
        : 'Пригласите ещё ' + left + ' ' + (left === 1 ? 'друга' : 'друзей') + ' — получите поднятие в топ';
    return `
        <p class="auth-note">Отправьте ссылку другу. Когда он зарегистрируется и опубликует первую карточку, шкала растёт: ${per} друзей — одно поднятие в топ.</p>
        <div class="fr-link"><input type="text" readonly id="frLink" value="${e(friendsLink(d.code))}" aria-label="Ваша ссылка"><button type="button" class="primary-btn" id="frCopy">Скопировать</button></div>
        ${navigator.share ? '<button type="button" class="ghost-btn wide-btn" id="frShare" style="margin-top:8px"><i class="fas fa-share-nodes"></i> Поделиться</button>' : ''}
        <div class="fr-prog"><span>Друзей в этом цикле: <b>${scale} из ${per}</b></span><div class="fr-dots">${dots}</div></div>
        <p class="auth-note">${hint}</p>
        <div class="fr-lims">
            <div class="fr-lim"><span>Поднятий в запасе</span><b>${fromFriends}${fromFriends >= maxB ? ' · максимум' : ''}</b></div>
            ${d.welcomeBump ? '<div class="fr-lim"><span>Приветственный бонус</span><b>1 поднятие</b></div>' : ''}
            <div class="fr-lim"><span>Объявлений</span><b>${d.cardsCount || 0} из ${d.maxCards || 20}</b></div>
            <div class="fr-lim"><span>Следующая публикация</span><b>${d.cooldownMs > 0 ? 'через ' + fmtWait(d.cooldownMs) : 'можно сейчас'}</b></div>
        </div>
        ${fromFriends >= maxB ? `<p class="auth-note">Максимум ${maxB} поднятия. Потратьте одно, чтобы получить следующее.</p>` : ''}
        <div class="form-h" style="margin:16px 2px 6px">Друзья</div>
        <div class="fr-list">${rows}</div>
        <p class="auth-note" style="margin-top:10px">Поднятие в топ ставит карточку сразу после 5 самых новых. Правка и «Вернуть в ленту» поднятие не тратят.</p>`;
}

function openFriends() {
    if (!getToken() || !getAccount()) {
        openSheet('Мои друзья', `<p class="auth-note">Войдите, чтобы получить свою ссылку для друзей.</p>
            <button type="button" class="primary-btn wide-btn" id="frLogin">Войти</button>`, (el) => {
            el.querySelector('#frLogin').onclick = () => { closeSheet(); openAuthSheet(() => openFriends(), 'login'); };
        });
        return;
    }
    openSheet('Мои друзья', '<p class="auth-note">Загружаю…</p>', async (el) => {
        const d = await friendsApi();
        if (!el.isConnected) return;
        const body = el.querySelector('.sheet-panel');
        const old = body.querySelector('.auth-note');
        if (!d || !d.ok) { if (old) old.textContent = (d && d.message) || 'Не удалось загрузить. Попробуйте позже.'; return; }
        if (old) old.remove();
        body.insertAdjacentHTML('beforeend', `<div class="fr-body">${friendsHTML(d)}</div>`);
        const link = d.code ? friendsLink(d.code) : '';
        el.querySelector('#frCopy').onclick = () => {
            const done = () => showToast('Ссылка скопирована!');
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done).catch(() => { el.querySelector('#frLink').select(); showToast('Выделите и скопируйте ссылку'); });
            else { el.querySelector('#frLink').select(); showToast('Выделите и скопируйте ссылку'); }
        };
        const sh = el.querySelector('#frShare');
        if (sh) sh.onclick = () => navigator.share({ title: 'YuGi YuGi', text: 'Жильё, работа, поездки и развлечения у моря. Заходи!', url: link }).catch(() => {});
        el.querySelector('#frLink').addEventListener('focus', (ev) => ev.target.select());
        const badge = document.getElementById('rowFriendsCount');
        if (badge) { const per = d.friendsPerBump || 5; badge.textContent = (d.friendScale || 0) + '/' + per; badge.hidden = false; }
    });
}

// счётчик «N/5» на плашке в профиле + строка про поднятия в топ и приветственный бонус
function refreshFriendsBadge() {
    const badge = document.getElementById('rowFriendsCount');
    const row = document.getElementById('rowBumps'), txt = document.getElementById('rowBumpsText');
    if ((!badge && !row) || !getToken() || !getAccount()) return;
    friendsApi().then(d => {
        if (!d || !d.ok) return;
        const per = d.friendsPerBump || 5;
        if (badge && badge.isConnected) { badge.textContent = (d.friendScale || 0) + '/' + per; badge.hidden = false; }
        if (row && row.isConnected && txt) {
            const n = d.bumpsFromFriends || 0;
            const parts = [];
            if (n > 0) parts.push('Поднятий в топ: ' + n);
            if (d.welcomeBump) parts.push('🎁 Приветственный бонус: 1 поднятие');
            if (parts.length) { txt.textContent = parts.join(' · '); row.hidden = false; }
            else row.hidden = true;
        }
    });
}
if (typeof renderProfile === 'function') {
    const _renderProfileFriends = renderProfile;
    renderProfile = function () { const r = _renderProfileFriends.apply(this, arguments); setTimeout(refreshFriendsBadge, 0); return r; };
}
