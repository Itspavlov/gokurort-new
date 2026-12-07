/* Предпросмотр карточки перед публикацией.
   Показывает карточку так, как её увидят другие, и две кнопки: «Опубликовать» и «Вернуться к правке».
   Подключён ко всем формам создания: услуги, «Создать поиск», запрос на жильё, карточки «Ищу / Предлагаю», объявление о жилье. */
(function () {
    'use strict';
    const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    let box = null, onKey = null;

    function close() {
        if (onKey) { document.removeEventListener('keydown', onKey); onKey = null; }
        if (box) { const b = box; box = null; b.classList.remove('open'); setTimeout(() => b.remove(), 200); }
    }

    // html — готовая карточка; cls — обёртка, которая нужна её стилям
    function open(opts) {
        close();
        const el = document.createElement('div');
        el.className = 'cp-overlay';
        el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Предпросмотр карточки');
        el.innerHTML = `<div class="cp-panel">
            <div class="cp-grab"></div>
            <h3 class="cp-title">Так увидят вашу карточку</h3>
            <p class="cp-sub">${esc(opts.note || 'Проверьте перед публикацией: фото, название, цену и место.')}</p>
            <div class="cp-stage ${esc(opts.cls || '')}" aria-hidden="true">${opts.html}</div>
            ${opts.verify ? `<div class="cp-verify">
                <i class="fas fa-shield-halved" aria-hidden="true"></i>
                <div class="cp-verify-body">
                    <b>Пройдите верификацию</b>
                    <p>На карточке появится отметка проверенного ${esc(opts.verify.who)}. Проверенным людям доверяют больше и охотнее договариваются.</p>
                    <button type="button" class="primary-btn cp-verify-btn"><i class="fas fa-circle-check"></i> Пройти верификацию</button>
                </div>
            </div>` : ''}
            <button type="button" class="primary-btn wide-btn cp-go"><i class="fas fa-paper-plane"></i> ${esc(opts.publishLabel || 'Опубликовать')}</button>
            <button type="button" class="ghost-btn wide-btn cp-back"><i class="fas fa-pen"></i> Вернуться к правке</button>
        </div>`;
        el.addEventListener('click', (ev) => { if (ev.target === el) close(); });
        el.querySelector('.cp-back').addEventListener('click', close);
        el.querySelector('.cp-go').addEventListener('click', () => { close(); try { opts.onPublish && opts.onPublish(); } catch (e) { console.error(e); } });
        const vb = el.querySelector('.cp-verify-btn');
        if (vb) vb.addEventListener('click', () => {
            close();
            if (typeof openVerify === 'function') openVerify();
            else showToast('Откройте профиль → «Верификация»');
        });
        onKey = (ev) => { if (ev.key === 'Escape') close(); };
        document.addEventListener('keydown', onKey);
        // картинки в предпросмотре не должны ждать ленивой загрузки и не трогаются пальцем
        el.querySelectorAll('img[loading]').forEach((i) => i.setAttribute('loading', 'eager'));
        document.body.appendChild(el);
        box = el;
        requestAnimationFrame(() => el.classList.add('open'));
        return el;
    }

    const me = () => {
        const acc = typeof getAccount === 'function' ? getAccount() : null;
        return { id: '__preview', name: (acc && acc.name) || 'Вы', verified: !!(acc && acc.verified) };
    };
    const now = () => Date.now();

    // ---- готовые услуги ----
    function service(d) {
        const u = me();
        const s = Object.assign({ id: '__preview', ownerId: u.id, ownerName: u.name, verified: u.verified, created: now(), updated: now() }, d);
        if (typeof svPhotoCache === 'object') svPhotoCache['__preview'] = (d.photos || []).slice();
        s.photoCount = (d.photos || []).length;
        s.thumb = (d.photos || [])[0] || '';
        return { html: serviceFeedHTML(s), cls: 'sv-grid cp-sv' };
    }
    // ---- запросы и карточки «Ищу / Предлагаю» ----
    function request(d) {
        const u = me();
        const prof = typeof getProfile === 'function' ? getProfile() : {};
        const avatar = prof && /^avatars\//.test(prof.avatar || '') ? prof.avatar : '';
        const r = Object.assign({ id: '__preview', status: 'active', mine: false, ownerId: u.id, ownerName: u.name, ownerVerified: u.verified, ownerAvatar: avatar, created: now() }, d);
        return { html: reqCardHTML(r), cls: 'cp-req' };
    }
    // ---- объявление о жилье ----
    function ad(a) {
        const town = typeof adTownOnly === 'function' ? adTownOnly(a.location) : (a.location || '');
        const html = `<div class="ad-card"><div class="ad-card-img">${typeof adImg === 'function' ? adImg(a) : ''}${typeof adBadgesHTML === 'function' ? adBadgesHTML(a) : ''}</div>
            <div class="ad-card-body"><div class="ad-card-price">${esc(a.price)}</div><div class="ad-card-title">${esc(a.title)}</div>
            <div class="ad-card-loc"><i class="fas fa-map-marker-alt"></i><span>${esc(town)}</span></div></div></div>`;
        return { html, cls: 'cp-ad', note: 'Это карточка в ленте. Внутри объявления будут все фото, условия и карта.' };
    }

    // подсказка о верификации: для непроверенных в жилье, развлечениях и поездках
    function verifyFor(kind, data) {
        const sec = kind === 'ad' ? 'housing' : kind === 'service' ? 'services' : ((data && data.section) || 'housing');
        const who = { housing: 'собственника', services: 'организатора', trips: 'водителя' }[sec];
        if (!who) return null;                                   // у «работы» проверки нет
        const acc = typeof getAccount === 'function' ? getAccount() : null;
        const ok = !!(acc && (acc.verifs ? acc.verifs[sec] : (sec === 'housing' ? acc.verified : false)));
        return ok ? null : { section: sec, who };
    }

    window.cardPreview = function (kind, data, onPublish) {
        const build = { service, request, ad }[kind];
        let r;
        try { r = build(data); } catch (err) { console.error('preview', err); onPublish && onPublish(); return; }   // не получилось нарисовать — не мешаем публикации
        open({ html: r.html, cls: r.cls, note: r.note, onPublish, verify: verifyFor(kind, data) });
    };
    window.cardPreviewClose = close;
})();
