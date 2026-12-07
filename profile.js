// ============================================
// TELL — мой профиль, мои объявления, диалоги
// Данные хранятся на этом устройстве (localStorage)
// ============================================

// ---------- ФОТО: уменьшаем перед сохранением ----------
function fileToDataURL(file, maxSide, quality) {
    return new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onerror = reject;
        fr.onload = () => {
            const img = new Image();
            img.onerror = reject;
            img.onload = () => {
                const k = Math.min(1, maxSide / Math.max(img.width, img.height));
                const c = document.createElement('canvas');
                c.width = Math.round(img.width * k);
                c.height = Math.round(img.height * k);
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                resolve(c.toDataURL('image/jpeg', quality));
            };
            img.src = fr.result;
        };
        fr.readAsDataURL(file);
    });
}

// ---------- НИЖНЯЯ ШТОРКА ----------
function openSheet(title, bodyHTML, onMount) {
    closeSheet();
    const el = document.createElement('div');
    el.id = 'sheet';
    el.className = 'sheet-overlay';
    el.innerHTML = `
        <div class="sheet-panel">
            <div class="sheet-grab"></div>
            <div class="sheet-head"><button type="button" class="sheet-back" data-sheet-close aria-label="Закрыть"><i class="fas fa-arrow-left"></i></button>
                <div class="sheet-title">${title}</div></div>
            ${bodyHTML}
        </div>`;
    // после щипка (два пальца) случайный «клик» по тёмному фону не должен закрывать шторку
    // Тёмный фон закрывает шторку только если и нажатие началось на нём: касания по карте, щипок и «призрачный» клик
    // сразу после открытия (палец ещё над кнопкой «Карта») шторку закрывать не должны.
    let multiAt = 0, downOnBack = false, mapAt = 0;
    const openedAt = Date.now();
    const onMap = (t) => !!(t && t.closest && t.closest('.dv-map, .listing-map, .admap-map, [data-noswipe]'));
    const touchMark = (ev) => { if (ev.touches && ev.touches.length > 1) multiAt = Date.now(); if (onMap(ev.target)) mapAt = Date.now(); downOnBack = ev.target === el; };
    el.addEventListener('touchstart', touchMark, { capture: true, passive: true });
    el.addEventListener('touchend', (ev) => { if (onMap(ev.target)) mapAt = Date.now(); }, { capture: true, passive: true });
    el.addEventListener('mousedown', (ev) => { downOnBack = ev.target === el; if (onMap(ev.target)) mapAt = Date.now(); }, true);
    el.addEventListener('click', (ev) => {
        if (ev.target === el) {
            if (Date.now() - multiAt < 900 || Date.now() - mapAt < 1500 || Date.now() - openedAt < 450 || !downOnBack) return;
        }
        // щипок по карте внутри шторки: ни фон, ни кнопка «закрыть» не должны сработать
        if (Date.now() - multiAt < 1000 || (typeof recentMapGesture === 'function' && recentMapGesture())) return;
        if (ev.target === el || ev.target.closest('[data-sheet-close]')) closeSheet();
    });
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('open'));
    attachSheetSwipe(el);
    if (onMount) onMount(el);
}

// Шторка закрывается и свайпом: тянуть можно за ручку и заголовок вверх или вниз, а за содержимое — вниз,
// когда оно прокручено до начала. Поля ввода, ползунки и календари не трогаем.
function attachSheetSwipe(el) {
    const panel = el.querySelector('.sheet-panel');
    if (!panel) return;
    let x0 = 0, y0 = 0, dy = 0, t0 = 0, state = 0, fromHead = false;      // state: 0 — не решено, 1 — тянем, -1 — не наше
    const finish = (closing) => {
        panel.style.transition = 'transform .22s ease-out';
        if (closing) {
            el.style.transition = 'opacity .2s'; el.style.opacity = '0';
            panel.style.transform = dy > 0 ? 'translateY(100%)' : 'translateY(-40px)';
            setTimeout(() => { if (document.getElementById('sheet') === el) closeSheet(); }, 200);
        } else { panel.style.transform = ''; el.style.opacity = ''; }
    };
    panel.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1 || e.target.closest('input, textarea, select, [data-noswipe], .cal, .cal-grid, .primary-btn, .ghost-btn')) { state = -1; return; }   // кнопки внутри шторки тоже не тянем: лёгкий сдвиг пальца отменял нажатие
        const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; dy = 0; t0 = Date.now(); state = 0;
        fromHead = !!e.target.closest('.sheet-grab, .sheet-head');
    }, { passive: true });
    panel.addEventListener('touchmove', (e) => {
        if (state < 0) return;
        const t = e.touches[0], dx = t.clientX - x0; dy = t.clientY - y0;
        if (e.touches.length > 1) { if (state === 1) { panel.style.transform = ''; el.style.opacity = ''; } state = -1; return; }   // второй палец: это щипок, не закрытие
        if (state === 0) {
            if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
            const vertical = Math.abs(dy) > Math.abs(dx) * 1.2;
            state = vertical && (fromHead || (dy > 0 && panel.scrollTop <= 0)) ? 1 : -1;
            if (state < 0) return;
            panel.style.transition = 'none';
        }
        const off = dy > 0 ? dy : dy * 0.35;                                   // вверх тянется туго
        panel.style.transform = 'translateY(' + off + 'px)';
        el.style.opacity = String(1 - Math.min(Math.abs(off) / 420, 0.6));
        if (e.cancelable) e.preventDefault();
    }, { passive: false });
    const end = () => {
        if (state !== 1) { state = 0; return; }
        state = 0;
        const dist = Math.abs(dy), speed = dist / Math.max(1, Date.now() - t0);
        finish(dist > 90 || (speed > 0.6 && dist > 30));
    };
    panel.addEventListener('touchend', end);
    panel.addEventListener('touchcancel', end);
}

// Кнопка в шторке при открытой клавиатуре: первое касание закрывало клавиатуру, шторка перестраивалась, и нажатие терялось
// (приходилось жать по два-три раза). Срабатываем в момент отпускания пальца, до того как клавиатура уйдёт.
(function () {
    let fastAt = 0;
    const sel = '#sheet .primary-btn, #sheet .ghost-btn.wide-btn';
    document.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'mouse') return;
        const b = e.target.closest && e.target.closest(sel);
        const ae = document.activeElement;
        if (!b || b.disabled || !ae || !/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
        fastAt = Date.now();
        b.click();
    }, true);
    document.addEventListener('click', (e) => {
        if (e.isTrusted && Date.now() - fastAt < 800 && e.target.closest && e.target.closest(sel)) { fastAt = 0; e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
})();

function closeSheet() {
    const el = document.getElementById('sheet');
    if (el) el.remove();
}

// ============================================
// ВКЛАДКА «ПРОФИЛЬ»
// ============================================
// ---------- ВЕРИФИКАЦИЯ: три вида проверки и статус каждого ----------
const VERIF_KINDS = [
    ['housing', 'fa-house', 'Жильё', 'Арендодатели', 'Листок на фоне комнаты, которую сдаёте'],
    ['trips', 'fa-car-side', 'Поездки', 'Водители', 'Листок на фоне вашего автомобиля'],
    ['services', 'fa-sailboat', 'Развлечения', 'Организаторы', 'Листок на фоне катера, джипа или места, где принимаете гостей']
];
function verifyState(acc) {
    return (acc && acc.verifs) || { housing: !!(acc && acc.verified), trips: false, services: false };
}
// строка в профиле: нажатие открывает отдельное окно с описанием и тремя видами проверки
function verifyRowHTML(acc) {
    const vs = verifyState(acc), n = VERIF_KINDS.filter(k => vs[k[0]]).length;
    return `<button type="button" class="pf-row" id="rowVerif" onclick="openVerify()"><i class="fas fa-shield-halved"></i><span>Верификация</span><em class="vf-count${n ? ' ok' : ''}">${n} из ${VERIF_KINDS.length}</em><i class="fas fa-chevron-right pf-go"></i></button>`;
}
// Проверка по фото: у аккаунта есть номер из 5 цифр. Человек пишет его на листке, фотографирует листок на фоне
// жилья, машины или того, что предлагает, и отправляет фото. Номер и статусы заявок приходят с сервера.
let verifInfo = null;      // { code, verifs, requests: { housing: '' | 'pending' | 'rejected', ... } }
let verifDraft = null;     // { kind, photo }: фото выбрано, но ещё не отправлено
// Номер аккаунта (он же — номер для проверки): нужен в профиле, чтобы люди могли сверить друг друга.
// Нет в сохранённом аккаунте — спрашиваем сервер один раз и обновляем профиль.
let _codeAsked = false;
function myAccountCode() {
    const acc = typeof getAccount === 'function' ? getAccount() : null;
    if (!acc || acc.code || _codeAsked) return acc && acc.code ? String(acc.code) : '';
    _codeAsked = true;
    fetch(SERVER_URL + '/api/auth/me', { headers: { Authorization: 'Bearer ' + getToken() } })
        .then((r) => r.json())
        .then((d) => {
            const code = d && d.ok && d.user && d.user.code;
            if (!code) return;
            const cur = getAccount() || {};
            try { localStorage.setItem('tell-account', JSON.stringify({ ...cur, code })); } catch (e) {}
            if (document.getElementById('profileRoot') && typeof renderProfile === 'function') renderProfile();
        })
        .catch(() => {});
    return '';
}

// Снимок только с камеры устройства — без выбора готового фото из галереи.
// Так нельзя подсунуть снимок, сгенерированный ИИ: кадр снимается здесь и сейчас.
function cameraShot(onShot) {
    const md = navigator.mediaDevices;
    if (!md || typeof md.getUserMedia !== 'function') {
        showToast('Камера недоступна. Откройте сайт на телефоне и разрешите доступ к камере');
        return;
    }
    const wrap = document.createElement('div');
    wrap.className = 'vf-cam';
    wrap.innerHTML = `<video playsinline autoplay muted></video>
        <div class="vf-cam-bar"><button type="button" class="ghost-btn" data-cam-cancel>Отмена</button>
            <button type="button" class="primary-btn" data-cam-shot="1"><i class="fas fa-camera"></i> Снять</button></div>`;
    document.body.appendChild(wrap);
    let stream = null;
    const close = () => { if (stream) stream.getTracks().forEach((t) => t.stop()); wrap.remove(); };
    md.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false })
        .then((s) => { stream = s; wrap.querySelector('video').srcObject = s; })
        .catch(() => { close(); showToast('Не удалось включить камеру. Разрешите доступ к камере в настройках'); });
    wrap.querySelector('[data-cam-cancel]').onclick = close;
    wrap.querySelector('[data-cam-shot]').onclick = () => {
        const v = wrap.querySelector('video');
        const w = v.videoWidth || 0, h = v.videoHeight || 0;
        if (!w || !h) { showToast('Камера ещё не готова — подождите секунду'); return; }
        const scale = Math.min(1, 1280 / Math.max(w, h));
        const c = document.createElement('canvas');
        c.width = Math.round(w * scale); c.height = Math.round(h * scale);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        // сервер принимает фото до 450 КБ: снижаем качество, пока не поместится
        let photo = c.toDataURL('image/jpeg', 0.8);
        for (const q of [0.7, 0.6, 0.5]) { if (photo.length <= 590000) break; photo = c.toDataURL('image/jpeg', q); }
        close();
        if (!photo || photo.length > 590000) { showToast('Снимок слишком большой. Попробуйте ещё раз'); return; }
        if (typeof onShot === 'function') onShot(photo);
    };
}

function openVerify() {
    const acc = typeof getAccount === 'function' ? getAccount() : null;
    if (!acc) { showToast('Войдите в аккаунт'); return; }
    verifDraft = null;
    openSheet('Верификация', '<div class="vf-body" id="vfBody"><p class="auth-note">Загружаю…</p></div>', (el) => { verifLoad(el.querySelector('#vfBody')); });
}
async function verifLoad(box) {
    if (!box) return;
    try {
        const res = await fetch(`${SERVER_URL}/api/verify`, { headers: { Authorization: 'Bearer ' + getToken() } });
        const d = await res.json().catch(() => null);
        if (!res.ok || !d || !d.ok) throw new Error('verify');
        verifInfo = d;
        // статусы на сервере свежее сохранённых на устройстве: значок в профиле обновляется сразу
        const acc = getAccount();
        if (acc && d.verifs && JSON.stringify(verifyState(acc)) !== JSON.stringify(d.verifs)) {
            try { localStorage.setItem('tell-account', JSON.stringify({ ...acc, verified: !!d.verifs.housing, verifs: d.verifs })); } catch (e) {}
            const cnt = document.querySelector('#rowVerif .vf-count'), n = VERIF_KINDS.filter(k => d.verifs[k[0]]).length;
            if (cnt) { cnt.textContent = `${n} из ${VERIF_KINDS.length}`; cnt.classList.toggle('ok', n > 0); }
        }
        verifPaint(box);
    } catch (e) {
        box.innerHTML = '<p class="auth-note">Не удалось загрузить. Проверьте интернет и откройте это окно ещё раз.</p>';
    }
}
function verifPaint(box) {
    if (!box || !verifInfo) return;
    const d = verifInfo, vs = d.verifs || {}, rq = d.requests || {}, e = escapeHtml;
    if (verifDraft) {
        const k = VERIF_KINDS.find(x => x[0] === verifDraft.kind) || VERIF_KINDS[0];
        box.innerHTML = `
            <p class="vf-text">Проверьте фото: номер <b>${e(d.code)}</b> на листке читается, и видно, где сделан снимок.</p>
            <img class="vf-shot" src="${verifDraft.photo}" alt="Фото для проверки">
            <p class="vf-hint"><i class="fas ${k[1]}"></i><span>${k[4]}</span></p>
            <div class="auth-error" id="vfErr"></div>
            <button type="button" class="primary-btn wide-btn" id="vfSend">Отправить на проверку</button>
            <button type="button" class="ghost-btn wide-btn" id="vfOther"><i class="fas fa-camera"></i> Переснять</button>`;
    } else {
        const rows = VERIF_KINDS.map(([k, ic, name, sub, bg]) => {
            const ok = !!vs[k], st = ok ? '' : rq[k];
            const right = ok ? '<span class="vf-st ok"><i class="fas fa-check"></i>Пройдена</span>'
                : st === 'pending' ? '<span class="vf-st wait"><i class="fas fa-clock"></i>На проверке</span>'
                : `<button type="button" class="vf-go" data-vf="${k}">${st === 'rejected' ? 'Новое фото' : 'Отправить фото'}</button>`;
            return `<div class="vf-row${ok ? ' ok' : ''}"><i class="fas ${ic} vf-ic"></i><span class="vf-name"><b>${name}</b>${st === 'rejected' ? '<em class="vf-no">Не подошло: пришлите новое фото</em>' : ''}<small>${ok ? sub : bg}</small></span>${right}</div>`;
        }).join('');
        box.innerHTML = `
            <p class="vf-text"><span class="vbadge ok"><i class="fas fa-check"></i>Проверен</span> Проверенным пользователям доверяют больше, а их карточки публикуются сразу, без ожидания модератора.</p>
            <div class="vf-code"><small>Номер вашего аккаунта</small><b>${e(d.code)}</b></div>
            <ol class="vf-steps">
                <li>Напишите этот номер на листке бумаги.</li>
                <li>Сфотографируйте листок на фоне того, что предлагаете: комнаты, автомобиля или катера.</li>
                <li>Отправьте фото. Модератор сверит номер, и на ваших карточках появится значок «Проверен».</li>
            </ol>
            <div class="vf-list">${rows}</div>
            <p class="vf-privacy"><i class="fas fa-lock"></i>Фото видит только модератор. После проверки оно удаляется.</p>
            <p class="vf-privacy"><i class="fas fa-camera"></i>Снимок делается камерой прямо в приложении: загрузить готовое фото из галереи нельзя — так подделки через ИИ не проходят.</p>`;
    }
    let kind = verifDraft ? verifDraft.kind : '';
    // съёмка только камерой: из галереи нельзя
    const shoot = (k) => {
        kind = k;
        cameraShot((photo) => { verifDraft = { kind: k, photo }; verifPaint(box); });
    };
    box.querySelectorAll('[data-vf]').forEach((b) => b.addEventListener('click', () => shoot(b.dataset.vf)));
    const other = box.querySelector('#vfOther');
    if (other) other.addEventListener('click', () => shoot(kind));
    const send = box.querySelector('#vfSend');
    if (send) send.addEventListener('click', async () => {
        const err = box.querySelector('#vfErr');
        send.disabled = true; send.textContent = 'Отправляю…';
        try {
            const res = await fetch(`${SERVER_URL}/api/verify`, {
                method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + getToken() },
                body: JSON.stringify({ kind: verifDraft.kind, photo: verifDraft.photo })
            });
            const r = await res.json().catch(() => null);
            if (res.ok && r && r.ok) {
                verifInfo = { ...verifInfo, requests: r.requests || verifInfo.requests };
                verifDraft = null;
                verifPaint(box);
                showToast(r.already ? 'Эта проверка уже пройдена' : 'Фото отправлено. Сообщим, когда модератор проверит');
                return;
            }
            err.textContent = (r && r.message) || (res.status === 429 ? 'Слишком часто. Попробуйте позже.' : res.status === 401 ? 'Сессия истекла. Войдите снова.' : 'Не удалось отправить. Попробуйте ещё раз.');
        } catch (e2) { err.textContent = 'Нет связи с сервером'; }
        send.disabled = false; send.textContent = 'Отправить на проверку';
    });
}
window.openVerify = openVerify;

function renderProfile() {
    const root = document.getElementById('profileRoot');
    if (!root) return;
    const e = escapeHtml;
    const p = getProfile();
    const acc = typeof getAccount === 'function' ? getAccount() : null;
    const verified = !!(acc && acc.verified);
    if (acc && !acc.code) myAccountCode();   // номер аккаунта подтянем с сервера и покажем под именем
    const theme = typeof getTheme === 'function' ? getTheme() : 'sea';

    const meta = [p.city ? `<span><i class="fas fa-location-dot"></i>${e(p.city)}</span>` : '', p.phone ? `<span><i class="fas fa-phone"></i>${e(p.phone)}</span>` : ''].join('');

    const name = p.name || (acc && acc.name) || 'Гость';
    root.innerHTML = `
        <div class="pf-top">
            <div class="avatar-circle profile-avatar pf-av">${p.avatar ? `<img src="${p.avatar}" alt="">` : '<i class="fas fa-user"></i>'}</div>
            <div class="pf-id">
                <div class="pf-name"><span class="pf-nick">${e(name)}</span>${verified ? '<i class="fas fa-circle-check pf-check" aria-label="Проверенный хозяин"></i><span class="pf-badge">Проверенный хозяин</span>' : ''}</div>
                ${acc && acc.code ? `<div class="pf-code" title="Номер аккаунта — по нему вас узнают другие">ID ${e(String(acc.code))}</div>` : ''}
                ${meta ? `<div class="pf-meta">${meta}</div>` : ''}
                ${p.about ? `<p class="pf-about">${e(p.about)}</p>` : ''}
            </div>
            <button class="pf-edit" onclick="openProfileEditor()" aria-label="Редактировать профиль"><i class="fas fa-pen"></i></button>
        </div>
        ${acc ? '' : `<div class="pf-login"><span>Войдите, чтобы писать хозяевам и занять своё имя</span><button class="primary-btn" onclick="openAuthSheet(null,'login')">Войти</button></div>`}

        <div class="pf-menu">
            ${acc ? verifyRowHTML(acc) : ''}
            <button type="button" class="pf-row" id="rowStats" onclick="openStats()" hidden><i class="fas fa-chart-simple"></i><span>Статистика</span><i class="fas fa-chevron-right pf-go"></i></button>
            <button type="button" class="pf-row" id="rowSubs" onclick="openSearchSubs()"><i class="fas fa-bell"></i><span>Подписки на поиск</span><i class="fas fa-chevron-right pf-go"></i></button>
            <button type="button" class="pf-row" id="rowFriends" onclick="openFriends()"><i class="fas fa-user-group"></i><span>Друзья</span><em id="rowFriendsCount" hidden></em><i class="fas fa-chevron-right pf-go"></i></button>
            ${typeof sfProfileRows === 'function' ? sfProfileRows() : ''}
            <div class="pf-row pf-static theme-card"><div class="tc-h"><i class="fas fa-palette"></i><span>Тема</span></div>
                <div class="theme-grid" role="group" aria-label="Тема">${Object.entries(THEMES).map(([k, t]) => `<button type="button" class="th-card ${theme === k ? 'on' : ''}" data-th="${k}" onclick="setTheme('${k}')"><span class="th-sw" style="background:${t.bg}"><b style="background:${t.accent}"></b><i style="background:${t.accent}"></i></span>${t.name}</button>`).join('')}</div>
            </div>
            <div class="pf-row pf-static lang-card"><div class="tc-h"><i class="fas fa-language"></i><span>Язык</span></div>
                <div class="lang-seg" role="group" aria-label="Язык">
                    <button type="button" data-lang="ru" data-i18n-skip class="${(typeof getLang === 'function' ? getLang() : 'ru') === 'ru' ? 'on' : ''}">Русский</button>
                    <button type="button" data-lang="en" data-i18n-skip class="${(typeof getLang === 'function' ? getLang() : 'ru') === 'en' ? 'on' : ''}">English</button>
                </div>
            </div>
        </div>

        ${acc ? '<button class="pf-logout" onclick="doLogout()"><i class="fas fa-arrow-right-from-bracket"></i> Выйти из аккаунта</button>' : ''}
        ${typeof sfProfileDanger === 'function' ? sfProfileDanger() : ''}
        <div class="pf-legal"><a href="privacy.html" target="_blank" rel="noopener">Политика конфиденциальности</a> · <a href="terms.html" target="_blank" rel="noopener">Соглашение</a></div>
    `;
}

// ---------- РЕДАКТОР ПРОФИЛЯ ----------
function openProfileEditor() {
    const p = getProfile();
    const accNow = typeof getAccount === 'function' ? getAccount() : null;
    if (accNow) p.name = accNow.name;      // у аккаунта имя одно: его видят в чатах, отзывах и объявлениях
    let avatar = p.avatar || '', avatarId = p.avatarId || '';
    const e = escapeHtml;
    const AV_GROUPS = [['Животные', 1, 21], ['Цветы', 22, 28], ['Техника', 29, 35]];
    const avGrid = AV_GROUPS.map(([name, from, to]) => `<div class="av-row"><div class="av-row-name">${name}</div><div class="av-scroll" data-noswipe>${Array.from({ length: to - from + 1 }, (_, i) => { const id = avatarIdOf(from + i); return `<button type="button" class="av-opt${avatarId === id ? ' on' : ''}" data-av="${id}" aria-label="${name}, ${i + 1}"><img src="${avatarUrl(id)}" alt="" loading="lazy"></button>`; }).join('')}</div></div>`).join('');

    openSheet('Мой профиль', `
        <div class="avatar-edit">
            <div class="avatar-circle avatar-sm" id="pfAvatar">${avatar ? `<img src="${avatar}" alt="">` : '<i class="fas fa-user"></i>'}</div>
            <div class="avatar-edit-btns">
                <button class="ghost-btn small" id="pfPick" type="button"><i class="fas fa-camera"></i> Фото</button>
                <button class="ghost-btn small" id="pfDrop" type="button">Убрать</button>
            </div>
            <input type="file" id="pfFile" accept="image/*" hidden>
        </div>
        <div class="av-pick"><div class="av-pick-h">Выберите аватарку</div><div class="av-groups" id="pfAvGrid">${avGrid}</div></div>
        <label class="field"><span>Имя</span><input id="pfName" maxlength="${accNow ? 24 : 30}" value="${e(p.name || '')}" placeholder="Как к вам обращаться">${accNow ? '<small class="field-hint">Имя видят все: в сообщениях, отзывах и объявлениях. Менять можно раз в сутки.</small>' : ''}</label>
        <label class="field"><span>Телефон</span><input id="pfPhone" type="tel" maxlength="20" value="${e(p.phone || '')}" placeholder="+7 900 000-00-00"></label>
        <label class="field"><span>Город</span><textarea id="pfCity" rows="1" maxlength="40" placeholder="Где живёте">${e(p.city || '')}</textarea></label>
        <label class="field"><span>О себе</span><textarea id="pfAbout" rows="3" maxlength="300" placeholder="Пара слов для гостей и хозяев">${e(p.about || '')}</textarea></label>
        <button class="primary-btn wide-btn" id="pfSave" type="button">Сохранить</button>
    `, (root) => {
        const file = root.querySelector('#pfFile');
        const box = root.querySelector('#pfAvatar');
        root.querySelector('#pfPick').onclick = () => file.click();
        const grid = root.querySelector('#pfAvGrid');
        const markAv = () => grid.querySelectorAll('.av-opt').forEach(b => b.classList.toggle('on', b.dataset.av === avatarId));
        grid.addEventListener('click', (ev) => {
            const b = ev.target.closest('.av-opt'); if (!b) return;
            avatarId = b.dataset.av; avatar = avatarUrl(avatarId);
            box.innerHTML = `<img src="${avatar}" alt="">`; markAv();
        });
        root.querySelector('#pfDrop').onclick = () => { avatar = ''; avatarId = ''; box.innerHTML = '<i class="fas fa-user"></i>'; markAv(); };
        file.onchange = async () => {
            if (!file.files[0]) return;
            try {
                avatar = await fileToDataURL(file.files[0], 320, 0.8); avatarId = ''; markAv();
                box.innerHTML = `<img src="${avatar}" alt="">`;
            } catch (err) { showToast('Не удалось открыть фото'); }
        };
        root.querySelector('#pfSave').onclick = async () => {
            const btn = root.querySelector('#pfSave');
            let name = root.querySelector('#pfName').value.trim();
            if (!name) { showToast('Укажите имя'); return; }
            const acc = typeof getAccount === 'function' ? getAccount() : null;
            // Имя в аккаунте — это и логин, и подпись в чатах, отзывах и объявлениях: меняем его на сервере
            if (acc && name !== acc.name) {
                btn.disabled = true;
                try {
                    const r = await fetch(`${SERVER_URL}/api/auth/rename`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + getToken() }, body: JSON.stringify({ name }) });
                    let d = null; try { d = await r.json(); } catch (_) {}
                    if (r.status === 401) { clearSession(); closeSheet(); showToast('Сессия истекла. Войдите снова'); return; }
                    if (!d || !d.ok) { showToast((d && d.message) || 'Не удалось сменить имя'); btn.disabled = false; return; }
                    name = d.user.name;
                    try { localStorage.setItem('tell-account', JSON.stringify({ ...acc, name })); localStorage.setItem('tell-username', name); } catch (_) {}
                    if (typeof reconnectSocket === 'function') reconnectSocket();   // сервер увидит новое имя
                } catch (err) { showToast('Нет связи с сервером'); btn.disabled = false; return; }
            }
            saveProfile({
                name,
                phone: root.querySelector('#pfPhone').value.trim(),
                city: root.querySelector('#pfCity').value.trim(),
                about: root.querySelector('#pfAbout').value.trim(),
                avatar, avatarId
            });
            // готовую аватарку запоминаем на сервере: её видят другие в карточках запросов
            if (getToken()) fetch(`${SERVER_URL}/api/auth/avatar`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + getToken() }, body: JSON.stringify({ avatar: avatarId }) }).catch(() => {});
            closeSheet();
            renderProfile();
            showToast('Профиль сохранён');
        };
    });
}

function deleteMyAd(id) {
    if (!confirm('Удалить объявление?')) return;
    if (isRemoteAdId(id)) { deleteRemoteAd(id); return; }
    saveMyAds(getMyAds().filter(a => String(a.id) !== String(id)));
    document.querySelectorAll('.chat-message-ad').forEach(el => { if (el.dataset.adId === String(id)) el.remove(); });
    renderProfile();
    renderFeatured();
    showToast('Объявление удалено');
}

// ============================================
// ВКЛАДКА «СООБЩЕНИЯ» — список личных чатов
// ============================================
function fmtAgo(ts) {
    const min = Math.floor((Date.now() - ts) / 60000);
    if (min < 1) return 'только что';
    if (min < 60) return min + ' мин назад';
    const h = Math.floor(min / 60);
    if (h < 24) return h + ' ч назад';
    return Math.floor(h / 24) + ' дн назад';
}

// ============================================
// ФОРМА «ДОБАВИТЬ / ИЗМЕНИТЬ ЖИЛЬЁ»
// ============================================
let formState = null;
let formCal = null;

function openAdForm(editId) {
    // Размещать может любой вошедший; проверка нужна только для значка «Проверен»
    if (!editId) {
        const acc = typeof getAccount === 'function' ? getAccount() : null;
        if (!acc) { ensureLogin(() => openAdForm(editId)); return; }
    }
    const old = editId ? myAdsAll().find(a => String(a.id) === String(editId)) : null;
    if (old && old.partial) { fetchFullAd(old.id, (ok) => { if (ok) openAdForm(editId); }); return; }
    const f = (old && old.form) || {};
    const e = escapeHtml;

    formState = {
        id: old ? old.id : null,
        since: old ? old.since : new Date().getFullYear(),
        type: 'rent',
        term: old && (old.terms || []).some(t => t && t.l === 'Срок аренды' && /длит/i.test(t.v)) ? 'long' : 'daily',
        photos: old ? [...(old.photos || [])] : [],
        amenities: new Set(old ? old.amenities : []),
        busy: new Set(old ? old.busy : []),
        coords: old && old.coords ? old.coords.slice() : MAP_DEFAULT.slice(),
        pinTouched: !!(old && old.coords),
        beach: SEA_POINT.slice(),
        pick: 'home',
        category: old ? adCategory(old) : 'apartment'
    };

    let screen = document.getElementById('form-screen');
    if (!screen) {
        screen = document.createElement('section');
        screen.id = 'form-screen';
        screen.className = 'listing-screen form-screen';
        document.body.appendChild(screen);
    }

    screen.innerHTML = `
        <div class="form-top">
            <button class="chat-back-btn" onclick="closeAdForm()" aria-label="Закрыть"><i class="fas fa-xmark"></i></button>
            <div class="form-top-title">${old ? 'Изменить объявление' : 'Новое объявление'}</div>
        </div>

        <div class="listing-scroll form-scroll" id="formScroll">
            <div class="form-block">
                <div class="form-h">Тип жилья</div>
                <div class="chip-row" id="fmCat">${AD_CATS.map(c => `<button type="button" class="chip chip-toggle ${formState.category === c.id ? 'on' : ''}" data-cat="${c.id}"><i class="fas ${c.icon}"></i>${c.one}</button>`).join('')}</div>
                <div class="form-hint" id="fmCatHint"></div>
            </div>

            <div class="seg" id="fmType">
                <button type="button" data-type="daily" class="${formState.term === 'daily' ? 'on' : ''}">Сдаю посуточно</button>
                <button type="button" data-type="long" class="${formState.term === 'long' ? 'on' : ''}">Длительный срок</button>
            </div>

            <div class="form-block">
                <div class="form-h">Фото</div>
                <div class="photo-grid" id="fmPhotos"></div>
                <input type="file" id="fmFile" accept="image/*" multiple hidden>
                <div class="form-hint">До 6 фото. Первое — обложка: перетащите фото или нажмите звёздочку, чтобы выбрать главное.</div>
            </div>

            <div class="form-block">
                <label class="field"><span>Название</span><textarea id="fmTitle" rows="1" maxlength="60" placeholder="Например: Студия у моря">${e(old ? old.title : '')}</textarea></label>
                <label class="field"><span id="fmPriceLabel">Цена за сутки, ₽</span><input id="fmPrice" type="number" inputmode="numeric" min="0" value="${old ? old.priceNum : ''}" placeholder="2500"></label>
                <label class="field addr-field"><span>Посёлок, улица, дом</span><textarea id="fmAddr" rows="1" maxlength="100" placeholder="Улица и дом">${e(old ? old.location : 'Архипо-Осиповка, ')}</textarea><div class="addr-sug" id="fmAddrSug" data-addr-sug hidden></div></label>
                <div class="addr-tools"><button type="button" class="ghost-btn small" id="fmMapPick" data-addr-map><i class="fas fa-map-location-dot"></i> Указать точку на карте</button><span class="pick-dist" id="pickDist"></span></div>
                <small class="form-hint">Начните вводить адрес — появятся варианты, выберите свой.</small>
                <label class="field"><span>Описание</span><textarea id="fmDesc" rows="4" maxlength="800" placeholder="Что есть в жилье, чем оно удобно">${e(old ? old.description : '')}</textarea></label>
                <label class="field"><span id="fmRoomsLabel">Комнаты и площадь</span><textarea id="fmRooms" rows="1" maxlength="40" placeholder="1 комната · 32 м²">${e(f.rooms || '')}</textarea></label>
            </div>

            <div class="form-block only-rent">
                <label class="field"><span>Сколько гостей</span><input id="fmGuests" type="number" inputmode="numeric" min="1" max="30" value="${e(f.guests || '')}" placeholder="3"></label>
                <div class="form-h">Удобства</div>
                <div class="chip-row" id="fmAmen">${AMENITIES.map(a =>
                    `<button type="button" class="chip chip-toggle ${formState.amenities.has(a.l) ? 'on' : ''}" data-a="${e(a.l)}"><i class="fas ${a.i}"></i>${e(a.l)}</button>`).join('')}</div>
            </div>

            <div class="form-block only-rent">
                <div class="form-h">Условия заселения</div>
                <div class="two-cols">
                    <label class="field"><span>Заезд с</span><input id="fmIn" type="time" value="${e(f.from || '14:00')}"></label>
                    <label class="field"><span>Выезд до</span><input id="fmOut" type="time" value="${e(f.out || '12:00')}"></label>
                </div>
                <label class="field"><span>Залог</span><textarea id="fmDeposit" rows="1" maxlength="60" placeholder="2000 ₽ или «не нужен»">${e(f.deposit || '')}</textarea></label>
            </div>

            <div class="form-block only-rent">
                <div class="form-h">Занятые даты</div>
                <div class="cal" id="fmCal"></div>
            </div>

            <div class="form-save-space"></div>
        </div>

        <div class="listing-actions">
            <button class="act-call" onclick="closeAdForm()"><span>Отмена</span></button>
            <button class="act-write" id="fmSave"><i class="fas fa-check"></i><span>${old ? 'Сохранить' : 'Опубликовать'}</span></button>
        </div>
    `;

    screen.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    wireAdForm(screen);
    applyFormType(screen);
    renderFormPhotos();
    formCal = buildCalendar(document.getElementById('fmCal'), { busy: formState.busy, edit: true });

}

function applyFormType(screen) {
    const long = formState.term === 'long';
    document.getElementById('fmPriceLabel').textContent = long ? 'Цена за месяц, ₽' : 'Цена за сутки, ₽';
    document.getElementById('fmPrice').placeholder = long ? '35000' : '2500';
    document.querySelectorAll('#fmType button').forEach(b => b.classList.toggle('on', b.dataset.type === formState.term));
}

function catHint() {
    const c = AD_CATS.find(x => x.id === formState.category) || AD_CATS[0];
    return 'Объявление появится в лентах «Жильё · ' + c.label + '» и «Жильё» (все).';
}

function wireAdForm(screen) {
    const catBox = screen.querySelector('#fmCat'), catHintEl = screen.querySelector('#fmCatHint');
    if (catHintEl) catHintEl.textContent = catHint();
    // как только поле заполнено правильно — красная рамка снимается сразу
    const unwatch = (ev) => {
        const el = ev.target;
        if (!el || !el.id || !el.classList || !el.classList.contains('invalid')) return;
        if (adFieldOk(el.id, el.value)) el.classList.remove('invalid');
    };
    screen.addEventListener('input', unwatch);
    screen.addEventListener('change', unwatch);
    catBox.onclick = (ev) => {
        const b = ev.target.closest('button[data-cat]');
        if (!b) return;
        formState.category = b.dataset.cat;
        catBox.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        catHintEl.textContent = catHint();
    };
    screen.querySelector('#fmType').onclick = (ev) => {
        const b = ev.target.closest('button[data-type]');
        if (!b) return;
        formState.term = b.dataset.type === 'long' ? 'long' : 'daily';
        applyFormType(screen);
    };

    screen.querySelector('#fmAmen').onclick = (ev) => {
        const b = ev.target.closest('.chip-toggle');
        if (!b) return;
        const a = b.dataset.a;
        if (formState.amenities.has(a)) formState.amenities.delete(a); else formState.amenities.add(a);
        b.classList.toggle('on');
    };

    const file = screen.querySelector('#fmFile');
    file.onchange = async () => {
        const room = 6 - formState.photos.length;   // сервер хранит до 6 фото объявления
        const picked = [...file.files].slice(0, Math.max(0, room));
        if (!picked.length) { showToast('Можно загрузить не больше 6 фото'); file.value = ''; return; }
        showToast('Загружаю фото…');
        for (const f of picked) {
            try { formState.photos.push(await fileToDataURL(f, 1000, 0.72)); } catch (err) { /* пропускаем битый файл */ }
        }
        file.value = '';
        renderFormPhotos();
    };

    screen.querySelector('#fmPhotos').onclick = (ev) => {
        const cover = ev.target.closest('[data-cover]');
        if (cover) { movePhoto(Number(cover.dataset.cover), 0); return; }   // звёздочка: фото становится главным
        const del = ev.target.closest('[data-del]');
        if (del) { formState.photos.splice(Number(del.dataset.del), 1); renderFormPhotos(); return; }
        if (ev.target.closest('.photo-add')) file.click();
    };

    // перетаскивание фото мышью: бросили на другое место — порядок поменялся (на телефоне для этого звёздочка)
    photoGridDnD(screen.querySelector('#fmPhotos'), movePhoto);

    // Адрес: подсказки при вводе, карта с меткой и «Выбрать». Тот же сценарий, что у развлечений,
    // поездок и работы — он живёт в addrPickerInit, чтобы вёл себя одинаково везде.
    addrPickerInit({
        root: screen,
        input: screen.querySelector('#fmAddr'),
        coords: formState.coords,
        onPoint: (c, name, keepText) => applyAddrPoint(name, c, keepText)
    });
    updatePickDist();

    screen.querySelector('#fmSave').onclick = saveAdForm;
}

// Перетаскивание фото мышью: grid — контейнер с плитками [data-i], onMove(from, to) — что сделать с порядком.
// На телефоне перетаскивания нет — там звёздочка «сделать главным» (data-cover).
function photoGridDnD(grid, onMove) {
    if (!grid) return;
    let from = -1;
    grid.addEventListener('dragstart', (ev) => {
        const tile = ev.target.closest('[data-i]');
        if (!tile) return;
        from = Number(tile.dataset.i);
        tile.classList.add('dragging');
        if (ev.dataTransfer) { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', String(from)); }
    });
    grid.addEventListener('dragend', () => {
        from = -1;
        grid.querySelectorAll('.dragging, .drag-over').forEach((x) => x.classList.remove('dragging', 'drag-over'));
    });
    grid.addEventListener('dragover', (ev) => {
        const tile = ev.target.closest('[data-i]');
        if (!tile || from < 0) return;
        ev.preventDefault();
        grid.querySelectorAll('.drag-over').forEach((x) => { if (x !== tile) x.classList.remove('drag-over'); });
        tile.classList.add('drag-over');
        if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
    });
    grid.addEventListener('drop', (ev) => {
        const tile = ev.target.closest('[data-i]');
        if (!tile || from < 0) return;
        ev.preventDefault();
        const f = from;
        from = -1;
        if (typeof onMove === 'function') onMove(f, Number(tile.dataset.i));
    });
}

function renderFormPhotos() {
    const grid = document.getElementById('fmPhotos');
    if (!grid) return;
    grid.innerHTML = formState.photos.map((src, i) => `
        <div class="photo-tile ${i === 0 ? 'cover' : ''}" draggable="true" data-i="${i}">
            <img src="${src}" alt="${i === 0 ? 'Главное фото' : ''}">
            ${i === 0 ? '' : `<button type="button" class="photo-cover-set" data-cover="${i}" aria-label="Сделать главным" title="Сделать главным"><i class="fas fa-star"></i></button>`}
            <button type="button" data-del="${i}" aria-label="Убрать фото"><i class="fas fa-xmark"></i></button>
        </div>`).join('') +
        (formState.photos.length < 6 ? '<button type="button" class="photo-add"><i class="fas fa-camera"></i><span>Добавить</span></button>' : '');
}

// Фото можно перетащить мышью, а на телефоне — нажать звёздочку. Главное фото всегда первое: оно идёт в обложку.
function movePhoto(from, to) {
    const n = formState.photos.length;
    if (!(from >= 0 && from < n) || !(to >= 0 && to < n) || from === to) return;
    const [p] = formState.photos.splice(from, 1);
    formState.photos.splice(to, 0, p);
    renderFormPhotos();
    showToast(to === 0 ? 'Это фото теперь главное' : 'Порядок фото изменён');
}

// Адрес для человека: если в названии из геокодера нет посёлка, подставляем свой
function addrFull(name) {
    const t = String(name || '').trim();
    if (!t) return '';
    return /архипо|осипов|адлер|анап|геленджик|джубга|туапсе|новороссийск|сочи|крым/i.test(t) ? t : 'Архипо-Осиповка, ' + t;
}

// ---------- ТОЧКА НА КАРТЕ ПО АДРЕСУ ----------
// Открывается карта на весь экран с меткой выбранного адреса. Метку можно перетащить или поставить тапом —
// над кнопкой «Выбрать» сразу показывается адрес под меткой (обратный геокодер на нашем сервере).
// «Выбрать» вписывает этот адрес в поле.
function openAddressPicker(name, coords, onDone) {
    const start = Array.isArray(coords) && coords.length === 2 ? coords.slice() : MAP_DEFAULT.slice();
    let picked = start.slice(), pickedName = String(name || ''), addrSpan = null, revTimer = 0, revSeq = 0;
    const showAddr = (raw) => {
        pickedName = String(raw || '');
        if (addrSpan) addrSpan.textContent = addrFull(pickedName) || 'Точка на карте';
    };
    // метку сдвинули — спрашиваем адрес под ней (с паузой, чтобы не дёргать геокодер на каждый пиксель)
    const askReverse = () => {
        clearTimeout(revTimer);
        revTimer = setTimeout(() => {
            const my = ++revSeq;
            reverseGeocode(picked).then((n) => { if (my === revSeq && n) showAddr(n); });
        }, 450);
    };
    openPointMap({
        title: 'Точка на карте', coords: start, pin: 'home', draggable: true,
        onMove: (c) => { picked = c; askReverse(); },
        panel: `<p class="pick-addr" id="pickAddr"><i class="fas fa-location-dot"></i><span>${escapeHtml(addrFull(pickedName) || 'Точка на карте')}</span></p>
            <button type="button" class="primary-btn wide-btn" id="pickOk"><i class="fas fa-check"></i> Выбрать</button>
            <small class="pick-note">Перетащите метку или нажмите на карту — адрес появится над кнопкой.</small>`,
        init: (panel) => {
            addrSpan = panel.querySelector('#pickAddr span');
            const ok = panel.querySelector('#pickOk');
            if (ok) ok.onclick = () => {
                closePointMap();
                const c = picked.slice(), n = addrFull(pickedName);
                if (typeof onDone === 'function') onDone(c, n);
            };
        }
    });
}

function applyAddrPoint(name, coords, keepText) {
    if (!Array.isArray(coords) || coords.length !== 2) return;
    const round5 = (n) => Math.round(n * 1e5) / 1e5;
    formState.coords = [round5(coords[0]), round5(coords[1])];   // [широта, долгота]
    formState.pinTouched = true;
    const addr = document.getElementById('fmAddr');
    if (addr && name && !keepText) { addr.value = name; if (typeof autoGrowField === 'function') autoGrowField(addr); }
    updatePickDist();
    showToast('Точка выбрана · до моря ' + fmtDist(distMeters(formState.coords, formState.beach)));
}

// Адрес с подсказками и картой — один сценарий для объявления, развлечений, поездок и работы.
// opts: { root, input, coords, onPoint(coords, name, keepText) }
//   root — где искать [data-addr-sug] (список подсказок) и [data-addr-map] (кнопка карты)
function addrPickerInit(opts) {
    const input = opts.input;
    let coords = Array.isArray(opts.coords) && opts.coords.length === 2 ? opts.coords.slice() : null;
    if (!input) return { get: () => coords };
    const root = opts.root || input.closest('.addr-field') || document;
    const sug = root.querySelector('[data-addr-sug]');
    const mapBtn = root.querySelector('[data-addr-map]');
    let timer = 0, seq = 0, list = [], hold = false;
    const hide = () => { if (sug) { sug.hidden = true; sug.innerHTML = ''; } };
    const paint = (rows) => {
        list = rows;
        if (!sug) return;
        if (!rows.length) { hide(); return; }
        sug.innerHTML = rows.map((r, i) => `<button type="button" data-sug="${i}"><i class="fas fa-location-dot"></i><span>${escapeHtml(addrFull(r.name))}</span></button>`).join('');
        sug.hidden = false;
    };
    const ask = () => {
        const q = input.value.trim();
        if (addrBody(q).length < 3) { hide(); return; }   // уже вписанный посёлок за ввод не считаем
        const my = ++seq;
        fetch(SERVER_URL + '/api/geocode?n=5&q=' + encodeURIComponent(q))
            .then((r) => r.json())
            .then((d) => { if (my === seq) paint(d && d.ok && Array.isArray(d.results) ? d.results : []); })
            .catch(() => { if (my === seq) hide(); });
    };
    const take = (c, name, keepText) => {
        coords = c.slice();
        if (typeof opts.onPoint === 'function') opts.onPoint(coords, name, keepText);
    };
    const pick = (name, c) => openAddressPicker(name, c, (picked, pickedName) => take(picked, pickedName));
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(ask, 350); });
    // палец сначала уводит фокус с поля, а потом приходит нажатие по варианту: не прячем список раньше времени
    input.addEventListener('blur', () => setTimeout(() => { if (!hold) hide(); hold = false; }, 300));
    input.addEventListener('change', () => {
        const q = input.value.trim();
        if (addrBody(q).length < 3) return;
        geocodeOne(q).then((r) => { if (r) take([r.lat, r.lng], addrFull(r.name), true); });
    });
    if (sug) {
        sug.addEventListener('pointerdown', () => { hold = true; }, true);
        sug.addEventListener('click', (ev) => {
            const b = ev.target.closest('[data-sug]');
            if (!b) return;
            const r = list[Number(b.dataset.sug)];
            if (!r) return;
            hide();
            pick(addrFull(r.name), [r.lat, r.lng]);
        });
    }
    if (mapBtn) mapBtn.onclick = () => {
        const typed = input.value.trim();
        if (!typed) { pick('', coords || MAP_DEFAULT); return; }
        // сначала ищем написанный адрес: иначе карта откроется на центре посёлка и человек подумает, что это его адрес
        mapBtn.disabled = true;
        geocodeOne(typed).then((r) => {
            mapBtn.disabled = false;
            if (r) pick(addrFull(r.name), [r.lat, r.lng]);
            else { showToast('Адрес не нашёлся — поставьте метку на карте вручную'); pick(typed, coords || MAP_DEFAULT); }
        });
    };
    return { get: () => coords };
}

// Адрес без уже вписанного посёлка: «Архипо-Осиповка, » стоит по умолчанию, его за ввод не считаем
function addrBody(q) {
    return String(q || '').replace(/^\s*архипо[-\s]?осиповка\s*,?\s*/i, '').trim();
}

// Адрес по точке (обратный геокодер на нашем сервере): метку двигают — под ней меняется адрес
function reverseGeocode(coords) {
    if (!Array.isArray(coords) || coords.length !== 2) return Promise.resolve(null);
    return fetch(SERVER_URL + '/api/geocode/reverse?lat=' + encodeURIComponent(coords[0]) + '&lng=' + encodeURIComponent(coords[1]))
        .then((r) => r.json())
        .then((d) => (d && d.ok && d.name ? String(d.name) : null))
        .catch(() => null);
}

// Один адрес по строке: когда человек написал адрес, но не выбрал подсказку
function geocodeOne(q) {
    const text = String(q || '').trim();
    if (text.length < 3) return Promise.resolve(null);
    return fetch(SERVER_URL + '/api/geocode?q=' + encodeURIComponent(text))
        .then((r) => r.json())
        .then((d) => (d && d.ok && typeof d.lat === 'number' ? { lat: d.lat, lng: d.lng, name: d.name } : null))
        .catch(() => null);
}

function updatePickDist() {
    const box = document.getElementById('pickDist');
    if (!box) return;
    if (!formState.pinTouched) { box.innerHTML = '<i class="fas fa-map-pin"></i> Точка не отмечена'; return; }
    const m = distMeters(formState.coords, formState.beach);
    box.innerHTML = `<i class="fas fa-umbrella-beach"></i> До моря <b>${fmtDist(m)}</b> · ≈ ${walkMinutes(m)} мин пешком`;
}

// ---------- СОХРАНЕНИЕ ----------
// обязательные поля карточки: одно правило и для подсветки при вводе, и для проверки при публикации
function adFieldOk(id, value) {
    const v = String(value == null ? '' : value).trim();
    if (id === 'fmTitle') return v.length >= 3;
    if (id === 'fmPrice') return Number(v) > 0;
    if (id === 'fmAddr') return v.length >= 6 && /\d/.test(v) && /[а-яёa-z]/i.test(v) && !/^\s*\d+\s*$/.test(v);
    if (id === 'fmGuests') return Number(v) > 0;
    return true;
}

function saveAdForm() {
    const val = (id) => (document.getElementById(id) ? document.getElementById(id).value.trim() : '');
    const sale = false, long = formState.term === 'long';

    const title = val('fmTitle');
    const priceNum = Number(val('fmPrice'));
    const addrRaw = val('fmAddr');
    const guestsRaw = val('fmGuests');

    // обязательные поля: название, цена, адрес с улицей и номером дома, количество гостей
    const bad = [];
    const mark = (id, ok) => { const el = document.getElementById(id); if (!el) return ok; el.classList.toggle('invalid', !ok); if (!ok) bad.push(el); return ok; };
    const addrOk = adFieldOk('fmAddr', addrRaw);
    document.querySelectorAll('#form-screen .invalid').forEach((el) => el.classList.remove('invalid'));
    mark('fmTitle', adFieldOk('fmTitle', title));
    mark('fmPrice', adFieldOk('fmPrice', priceNum));
    mark('fmAddr', addrOk);
    mark('fmGuests', adFieldOk('fmGuests', guestsRaw));
    if (bad.length) {
        const first = bad[0];
        try { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (first.focus) first.focus({ preventScroll: true }); } catch (e) {}
        showToast(addrRaw && !addrOk ? 'Укажите улицу и номер дома в адресе' : 'Заполните поля, отмеченные красным');
        return;
    }

    const guests = val('fmGuests');
    const rooms = val('fmRooms');
    const from = val('fmIn'), out = val('fmOut');
    const deposit = val('fmDeposit');

    const facts = [];
    if (!sale && guests) facts.push({ i: 'fa-users', t: 'до ' + guests + ' гостей' });
    if (rooms) facts.push({ i: sale ? 'fa-ruler-combined' : 'fa-bed', t: rooms });

    const terms = [{ i: 'fa-calendar-days', l: 'Срок аренды', v: long ? 'На длительный срок' : 'Посуточно' }];
    if (!sale) {
        if (from) terms.push({ i: 'fa-door-open', l: 'Заезд', v: 'с ' + from });
        if (out) terms.push({ i: 'fa-door-closed', l: 'Выезд', v: 'до ' + out });
        if (deposit) terms.push({ i: 'fa-shield-halved', l: 'Залог', v: deposit });
    }

    const now = new Date();
    const ad = {
        id: formState.id || 'my-' + Date.now(),
        mine: true,
        since: formState.since,
        type: formState.type,
        category: formState.category,
        title,
        priceNum,
        price: fmtMoney(priceNum) + (long ? '/мес' : '/сут'),
        location: val('fmAddr'),
        description: val('fmDesc'),
        image: formState.photos[0] || '',
        photos: [...formState.photos],
        date: 'Сегодня',
        time: p2(now.getHours()) + ':' + p2(now.getMinutes()),
        views: 0,
        isVerified: false,
        isUrgent: false,
        facts,
        amenities: [...formState.amenities],
        terms,
        rules: [],
        coords: formState.coords.slice(),
        beach: formState.beach.slice(),
        busy: sale ? [] : [...formState.busy].sort(),
        form: { rooms, guests, from, out, deposit }
    };

    // объявление публикуется на сервере: так его увидят все
    const remoteId = isRemoteAdId(formState.id) ? formState.id : null;
    const legacyId = formState.id && !remoteId ? formState.id : null;
    const adCat = AD_CATS.find(c => c.id === formState.category) || AD_CATS[0];
    if (!remoteId && !legacyId && !formState._previewOk && typeof cardPreview === 'function') {      // новое объявление: сначала предпросмотр
        cardPreview('ad', ad, () => { formState._previewOk = true; saveAdForm(); });
        return;
    }
    formState._previewOk = false;
    const wasNew = !remoteId && !legacyId;
    // Мгновенный переход: форма прячется сразу (но не уничтожается), публикация идёт в фоне.
    // Если сервер отказал (стоп-слова, ошибки полей, лимит, дубль) — форма вернётся с тем же содержимым.
    if (wasNew) {
        hideAdForm();
        if (typeof pubShowInFeed === 'function') pubShowInFeed({ section: 'housing', kind: 'offer', room: adCat.room, adId: '' });
    }
    publishAd(ad, remoteId, (ok, saved, err) => {
        if (!ok) {
            // данные не теряем: возвращаем заполненную форму на экран
            if (wasNew) {
                showAdForm();
            }
            return;
        }
        closeAdForm();
        if (legacyId) saveMyAds(getMyAds().filter(a => String(a.id) !== String(legacyId)));
        if (!wasNew) { renderProfile(); renderFeatured(); }
        if (saved && saved._held) {
            showToast(saved._heldMsg || 'Объявление отправлено на проверку');
            if (wasNew && typeof pubShowInFeed === 'function') pubShowInFeed({ section: 'housing', kind: 'offer', room: adCat.room, adId: saved.id });
            return;
        }
        if (wasNew) {
            showToast('Объявление опубликовано в «Жильё · ' + adCat.label + '»');
            if (typeof pubShowInFeed === 'function') pubShowInFeed({ section: 'housing', kind: 'offer', room: adCat.room, adId: saved ? saved.id : ad.id });
        } else showToast('Готово: объявление видно в ленте «Жильё · ' + adCat.label + '»');
    });
}

function closeAdForm() {
    formCal = null;
    const screen = document.getElementById('form-screen');
    if (screen) { screen.style.display = 'none'; screen.innerHTML = ''; }
    document.body.style.overflow = '';
}

// Спрятать форму, не теряя введённое: если публикация не удалась, форма вернётся как была
function hideAdForm() {
    formCal = null;
    const screen = document.getElementById('form-screen');
    if (screen) screen.style.display = 'none';
    document.body.style.overflow = '';
}

function showAdForm() {
    const screen = document.getElementById('form-screen');
    if (!screen) return false;
    screen.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    return true;
}
