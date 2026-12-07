// ============================================
// TELL — страница жилья (профиль хозяина):
// галерея, условия, расстояние до моря, карта,
// календарь свободных дат, звонок и сообщение
// ============================================

const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

// Все удобства и их иконки (используются и в форме добавления)
const AMENITIES = [
    { l: 'Wi-Fi', i: 'fa-wifi' },
    { l: 'Кондиционер', i: 'fa-snowflake' },
    { l: 'Кухня', i: 'fa-utensils' },
    { l: 'Стиральная машина', i: 'fa-shirt' },
    { l: 'Телевизор', i: 'fa-tv' },
    { l: 'Балкон', i: 'fa-door-open' },
    { l: 'Парковка', i: 'fa-square-parking' },
    { l: 'Бассейн', i: 'fa-person-swimming' },
    { l: 'Мангал', i: 'fa-fire' },
    { l: 'Для детей', i: 'fa-child' },
    { l: 'С животными', i: 'fa-paw' }
];

function amenityIcon(label) {
    const f = AMENITIES.find(a => a.l === label);
    return f ? f.i : 'fa-check';
}

// ---------- ДАТЫ И РАССТОЯНИЯ ----------
function p2(n) { return String(n).padStart(2, '0'); }
function toISO(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
function fromISO(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); }
function addDays(iso, n) { const d = fromISO(iso); d.setDate(d.getDate() + n); return toISO(d); }
function daysBetween(a, b) { return Math.round((fromISO(b) - fromISO(a)) / 86400000); }
function fmtDay(iso) { const d = fromISO(iso); return d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()]; }
function fmtMoney(n) { return Math.round(n).toLocaleString('ru-RU') + ' ₽'; }

function nightsWord(n) {
    const last = n % 10, two = n % 100;
    if (two >= 11 && two <= 14) return 'ночей';
    if (last === 1) return 'ночь';
    if (last >= 2 && last <= 4) return 'ночи';
    return 'ночей';
}

function distMeters(a, b) {
    const R = 6371000, rad = x => x * Math.PI / 180;
    const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
}

function fmtDist(m) {
    if (m < 1000) return Math.max(10, Math.round(m / 10) * 10) + ' м';
    return (m / 1000).toFixed(1).replace('.', ',') + ' км';
}

function walkMinutes(m) { return Math.max(1, Math.round(m / 80)); }

function ratingWord(n) {
    const last = n % 10, two = n % 100;
    if (two >= 11 && two <= 14) return 'отзывов';
    if (last === 1) return 'отзыв';
    if (last >= 2 && last <= 4) return 'отзыва';
    return 'отзывов';
}

// ---------- КАЛЕНДАРЬ ----------
// opts: { busy: Set<ISO>, edit: bool, onChange(sel) }
function buildCalendar(host, opts) {
    const busy = opts.busy;
    const edit = !!opts.edit;
    const today = toISO(new Date());
    const view = new Date();
    view.setDate(1);
    view.setHours(12, 0, 0, 0);
    let sel = { start: null, end: null };

    function nightsFree(a, b) {
        for (let d = a; d < b; d = addDays(d, 1)) if (busy.has(d)) return false;
        return true;
    }

    function render() {
        const y = view.getFullYear(), m = view.getMonth();
        const lead = (new Date(y, m, 1, 12).getDay() + 6) % 7;      // неделя с понедельника
        const days = new Date(y, m + 1, 0).getDate();
        const now = new Date();
        const canPrev = y > now.getFullYear() || (y === now.getFullYear() && m > now.getMonth());

        let cells = '';
        for (let i = 0; i < lead; i++) cells += '<span class="cal-empty"></span>';
        for (let d = 1; d <= days; d++) {
            const iso = y + '-' + p2(m + 1) + '-' + p2(d);
            const past = iso < today;
            let cls = 'cal-day';
            if (past) cls += ' past';
            else if (busy.has(iso)) cls += ' busy';
            if (iso === today) cls += ' today';
            if (sel.start === iso) cls += ' sel-start';
            if (sel.end === iso) cls += ' sel-end';
            if (sel.start && sel.end && iso > sel.start && iso < sel.end) cls += ' in-range';
            cells += `<button type="button" class="${cls}" data-iso="${iso}" ${past ? 'disabled' : ''}>${d}</button>`;
        }

        const legend = edit
            ? '<span><i class="lg lg-busy"></i>Занято</span><span><i class="lg lg-free"></i>Свободно</span><em>Нажмите на дату, чтобы отметить её занятой</em>'
            : '<span><i class="lg lg-free"></i>Свободно</span><span><i class="lg lg-busy"></i>Занято</span><span><i class="lg lg-sel"></i>Ваш выбор</span>';

        host.innerHTML = `
            <div class="cal-head">
                <button type="button" class="cal-nav" data-nav="-1" ${canPrev ? '' : 'disabled'} aria-label="Предыдущий месяц"><i class="fas fa-chevron-left"></i></button>
                <div class="cal-title">${MONTHS[m]} ${y}</div>
                <button type="button" class="cal-nav" data-nav="1" aria-label="Следующий месяц"><i class="fas fa-chevron-right"></i></button>
            </div>
            <div class="cal-week"><span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span></div>
            <div class="cal-grid">${cells}</div>
            <div class="cal-legend">${legend}</div>`;
    }

    host.onclick = (e) => {
        const nav = e.target.closest('[data-nav]');
        if (nav) {
            if (!nav.disabled) { view.setMonth(view.getMonth() + Number(nav.dataset.nav)); render(); }
            return;
        }
        const btn = e.target.closest('.cal-day');
        if (!btn || btn.disabled) return;
        const iso = btn.dataset.iso;

        if (edit) {
            if (busy.has(iso)) busy.delete(iso); else busy.add(iso);
            render();
            if (opts.onChange) opts.onChange();
            return;
        }

        const isBusy = busy.has(iso);
        if (!sel.start || sel.end) {
            if (isBusy) { showToast('Эти даты уже заняты'); return; }
            sel = { start: iso, end: null };
        } else if (iso <= sel.start) {
            if (isBusy) { showToast('Эти даты уже заняты'); return; }
            sel = { start: iso, end: null };
        } else if (nightsFree(sel.start, iso)) {
            sel.end = iso;               // день выезда может быть занят следующим гостем
        } else if (!isBusy) {
            sel = { start: iso, end: null };
        } else {
            showToast('В выбранном периоде есть занятые даты');
            return;
        }
        render();
        if (opts.onChange) opts.onChange(sel);
    };

    render();
    return {
        getSel: () => sel,
        clear: () => { sel = { start: null, end: null }; render(); }
    };
}

// ---------- ДИАЛОГИ (личные чаты с хозяевами) ----------
function getDialogs() {
    try { return JSON.parse(localStorage.getItem('tell-dialogs') || '[]'); } catch (e) { return []; }
}

function saveDialog(d) {
    const list = getDialogs().filter(x => x.roomId !== d.roomId);
    list.unshift(d);
    try { localStorage.setItem('tell-dialogs', JSON.stringify(list.slice(0, 30))); } catch (e) {}
}

// ---------- СТРАНИЦА ЖИЛЬЯ ----------
let listingMapInst = null;
let listingCal = null;
let listingAd = null;
let listingSel = { start: null, end: null };
let listingPhotos = [];
// стек переходов «другие объявления»: закрытие возвращает к предыдущей карточке
let listingStack = [];
let listingReturning = false;

function openListing(adId) {
    const ad = findAd(adId);
    if (!ad) return;
    // в общем списке у объявлений с сервера только обложка: догружаем все фото
    if (ad.partial) { fetchFullAd(ad.id, (ok) => { if (ok) openListing(adId); }); return; }
    closeListingMap();

    // если карточка уже открыта и открывают другую (например, «ещё у этого хозяина») — запомним текущую
    if (!listingReturning && listingAd && String(listingAd.id) !== String(adId)) {
        const opened = document.getElementById('listing-screen');
        const sc = document.getElementById('listingScroll');
        if (opened && opened.style.display !== 'none') listingStack.push({ id: listingAd.id, scroll: sc ? sc.scrollTop : 0 });
    }
    listingReturning = false;

    listingAd = ad;
    listingSel = { start: null, end: null };

    const owner = getOwner(ad);
    const mineAd = !!(ad.mine || String(ad.id).startsWith('my-') || owner.id === 'me');   // своё объявление: без «Позвонить/Написать», с «Удалить»
    const rent = ad.type !== 'sale';
    const photos = (ad.photos && ad.photos.length ? ad.photos : [ad.image]).filter(Boolean);
    listingPhotos = photos;
    const hasMap = Array.isArray(ad.coords) && ad.coords.length === 2;
    const e = escapeHtml;

    // галерея
    const gallery = photos.length
        ? `<div class="gallery-track" id="galleryTrack">${photos.map((src, i) =>
            `<img src="${src}" alt="Фото ${i + 1}" loading="${i ? 'lazy' : 'eager'}" onclick="openLightbox(${i})" onerror="this.style.visibility='hidden'">`).join('')}</div>`
        : '<div class="gallery-empty"><i class="fas fa-image"></i><span>Фото пока нет</span></div>';

    // хозяин
    const ownerAvatar = owner.avatar
        ? `<img src="${owner.avatar}" alt="">`
        : e((owner.name || '?')[0]);
    const ratingLine = owner.rating
        ? `<span class="owner-rating"><i class="fas fa-star"></i> ${String(owner.rating).replace('.', ',')}</span> · ${owner.reviews} ${ratingWord(owner.reviews)}`
        : 'Новый хозяин';
    const sinceLine = owner.since ? `На сайте с ${owner.since} года` : '';

    // условия
    const facts = (ad.facts || []).map(f => `<span class="chip"><i class="fas ${f.i}"></i>${e(f.t)}</span>`).join('');
    const amenities = (ad.amenities || []).map(a => `<span class="chip chip-soft"><i class="fas ${amenityIcon(a)}"></i>${e(a)}</span>`).join('');
    const terms = (ad.terms || []).map(t => `<div class="term-row"><i class="fas ${t.i}"></i><span class="term-label">${e(t.l)}</span><span class="term-value">${e(t.v)}</span></div>`).join('');
    const vN = Number(ad.views), vK = vN % 100, vD = vN % 10;
    const viewsLine = Number.isFinite(vN) && ad.views != null && !String(ad.id).startsWith('my-')
        ? `<div class="l-views"><i class="fas fa-eye"></i><span>${vN} ${vK >= 11 && vK <= 14 ? 'просмотров' : vD === 1 ? 'просмотр' : vD >= 2 && vD <= 4 ? 'просмотра' : 'просмотров'}</span></div>` : '';
    const rules = (ad.rules || []).map(r => `<li>${e(r)}</li>`).join('');

    // другие объявления хозяина
    const others = getAllAds().filter(a => a.id !== ad.id && getOwner(a).id === owner.id);
    const othersBlock = others.length ? `
        <section class="l-section" id="lstOthers">
            <h2 class="l-h">Ещё у этого хозяина</h2>
            <div class="featured-list featured-list-inner">${others.map(a => `
                <div class="ad-card" onclick="openListing('${a.id}')">
                    <div class="ad-card-img">${adImg(a)}</div>
                    <div class="ad-card-body">
                        <div class="ad-card-price">${e(a.price)}</div>
                        <div class="ad-card-title">${e(a.title)}</div>
                    </div>
                </div>`).join('')}</div>
        </section>` : '';

    const phoneDigits = (owner.phone || '').replace(/[^\d+]/g, '');
    const callBtn = phoneDigits || owner.phoneLocked
        ? `<a class="act-call" href="${phoneDigits ? 'tel:' + phoneDigits : PHONE_LOCKED_HREF}"${phoneDigits ? '' : ' data-locked="1"'}><i class="fas fa-phone"></i><span>Позвонить</span></a>`
        : `<button class="act-call" onclick="showToast('Хозяин не указал телефон')"><i class="fas fa-phone"></i><span>Позвонить</span></button>`;

    let screen = document.getElementById('listing-screen');
    if (!screen) {
        screen = document.createElement('section');
        screen.id = 'listing-screen';
        screen.className = 'listing-screen';
        document.body.appendChild(screen);
    }

    screen.innerHTML = `
        <div class="listing-scroll" id="listingScroll">
            <div class="listing-gallery">
                ${gallery}
                <button class="gallery-back" onclick="closeListing()" aria-label="Назад"><i class="fas fa-arrow-left"></i></button>
                ${photos.length > 1 ? `<div class="gallery-count" id="galleryCount">1 / ${photos.length}</div>` : ''}
                ${ad.isUrgent ? '<div class="ad-badge ad-badge-urgent gallery-badge">Срочно</div>' : ''}
            </div>

            <div class="listing-body">
                <div class="listing-price-row">
                    <div class="listing-price">${e(ad.price)}</div>
                    ${adIsVerified(ad) ? '<span class="vbadge ok big"><i class="fas fa-check"></i>Проверен</span>' : '<span class="vbadge no big">Не проверен</span>'}
                </div>
                <h1 class="listing-title">${e(ad.title)}</h1>
                <div class="listing-loc"><i class="fas fa-map-marker-alt"></i>${e(ad.location)}</div>
                ${facts ? `<div class="chip-row">${facts}</div>` : ''}

                <section class="owner-card" id="lstOwner" role="button" tabindex="0" aria-label="Профиль хозяина">
                    <div class="owner-avatar" style="background:${owner.color || '#E8643F'}">${ownerAvatar}</div>
                    <div class="owner-info">
                        <div class="owner-name">${e(owner.name || 'Хозяин')}</div>
                        <div class="owner-sub">${ratingLine}</div>
                        <div class="owner-sub">${[sinceLine, owner.response].filter(Boolean).map(e).join(' · ')}</div>
                    </div>
                    <i class="fas fa-chevron-right owner-go" aria-hidden="true"></i>
                </section>
                ${!mineAd && !adIsVerified(ad) ? `<div class="unver-note"><i class="fas fa-triangle-exclamation"></i><span>Этот ${rent ? 'арендодатель' : 'продавец'} не проверен. Будьте бдительны</span></div>` : ''}
                ${owner.about ? `<p class="owner-about">${e(owner.about)}</p>` : ''}

                <section class="l-section">
                    <h2 class="l-h">Описание</h2>
                    <p class="l-text">${e(ad.description || 'Описание не указано.')}</p>
                </section>

                ${amenities ? `<section class="l-section"><h2 class="l-h">${rent ? 'Удобства' : 'Что есть'}</h2><div class="chip-row">${amenities}</div></section>` : ''}

                ${terms ? `<section class="l-section"><h2 class="l-h">${rent ? 'Условия заселения' : 'Условия сделки'}</h2><div class="terms">${terms}</div></section>` : ''}

                ${rules ? `<section class="l-section"><h2 class="l-h">Правила</h2><ul class="rules">${rules}</ul></section>` : ''}

                ${hasMap ? `
                <section class="l-section">
                    <h2 class="l-h">Расположение</h2>
                    <button type="button" class="loc-btn" id="listingMapBtn"><i class="fas fa-map-location-dot"></i><span>Показать на карте</span></button>
                </section>` : ''}

                ${rent ? `
                <section class="l-section">
                    <h2 class="l-h">Свободные даты</h2>
                    <div class="cal" id="listingCal"></div>
                    <div class="cal-summary" id="calSummary">Выберите дату заезда и дату выезда</div>
                </section>` : ''}

                ${othersBlock}
                ${viewsLine}
                ${mineAd ? `<div class="own-end"><button type="button" class="own-del" id="ownDel"><i class="fas fa-trash"></i><span>Удалить объявление</span></button></div>` : ''}
            </div>
        </div>

        ${mineAd ? '' : `<div class="listing-actions">
            ${callBtn}
            <button class="act-write" onclick="openDM('${ad.id}')"><i class="fas fa-comment-dots"></i><span id="actWriteText">Написать</span></button>
        </div>`}
    `;
    screen.classList.toggle('listing-own', mineAd);
    const ownDel = document.getElementById('ownDel');
    if (ownDel) ownDel.onclick = () => {
        if (!ownDel.classList.contains('sure')) {      // первое нажатие просит подтвердить
            ownDel.classList.add('sure'); ownDel.querySelector('span').textContent = 'Точно удалить? Нажмите ещё раз';
            setTimeout(() => { if (ownDel.isConnected) { ownDel.classList.remove('sure'); ownDel.querySelector('span').textContent = 'Удалить объявление'; } }, 3500);
            return;
        }
        ownDel.disabled = true;
        const id = ad.id;
        if (isRemoteAdId(id)) { deleteRemoteAd(id).then(() => { if (!findAd(id)) closeListing(); else ownDel.disabled = false; }); return; }
        saveMyAds(getMyAds().filter(a => String(a.id) !== String(id)));
        document.querySelectorAll('.chat-message-ad').forEach(el => { if (el.dataset.adId === String(id)) el.remove(); });
        if (typeof renderProfile === 'function') renderProfile();
        if (typeof renderFeatured === 'function') renderFeatured();
        showToast('Объявление удалено');
        closeListing();
    };

    screen.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    // счётчик фото
    const track = document.getElementById('galleryTrack');
    const counter = document.getElementById('galleryCount');
    if (track && counter) {
        track.addEventListener('scroll', () => {
            const i = Math.round(track.scrollLeft / track.clientWidth);
            counter.textContent = (i + 1) + ' / ' + photos.length;
        }, { passive: true });
    }

    // календарь
    const calHost = document.getElementById('listingCal');
    if (calHost) {
        listingCal = buildCalendar(calHost, {
            busy: new Set(ad.busy || []),
            onChange: (sel) => { listingSel = sel || { start: null, end: null }; updateCalSummary(); }
        });
    }

    // карта открывается по кнопке
    const mapBtn = document.getElementById('listingMapBtn');
    if (mapBtn) mapBtn.onclick = () => openListingMap(ad.id);

    // профиль хозяина: открывается поверх карточки, «назад» возвращает в карточку
    const ownerRow = document.getElementById('lstOwner');
    if (ownerRow) {
        const openOwner = () => {
            if (mineAd) { closeListing(); if (typeof switchTab === 'function') switchTab('profile'); return; }
            if (typeof openUserProfile === 'function') openUserProfile({ id: owner.id || ad.ownerId, name: owner.name });
            // профиль должен быть выше карточки
            setTimeout(() => { const us = document.getElementById('user-screen'); if (us) us.style.zIndex = '765'; }, 60);
        };
        ownerRow.addEventListener('click', openOwner);
        ownerRow.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openOwner(); } });
    }
}

function updateCalSummary() {
    const box = document.getElementById('calSummary');
    const btn = document.getElementById('actWriteText');
    if (!box || !listingAd) return;
    const { start, end } = listingSel;
    if (start && end) {
        const n = daysBetween(start, end);
        const total = (listingAd.priceNum || 0) * n;
        box.innerHTML = `<b>${fmtDay(start)} — ${fmtDay(end)}</b> · ${n} ${nightsWord(n)}` +
            (total ? `<span class="cal-total">≈ ${fmtMoney(total)}</span>` : '');
        box.classList.add('ready');
        if (btn) btn.textContent = 'Написать · ' + fmtDay(start) + ' — ' + fmtDay(end);
    } else if (start) {
        box.textContent = 'Заезд ' + fmtDay(start) + '. Теперь выберите дату выезда';
        box.classList.remove('ready');
        if (btn) btn.textContent = 'Написать';
    } else {
        box.textContent = 'Выберите дату заезда и дату выезда';
        box.classList.remove('ready');
        if (btn) btn.textContent = 'Написать';
    }
}

// ---------- КАРТА ----------
// Подложка: спутниковые снимки Esri World Imagery, ключ API не нужен.
function mapTiles(opts) {
    return L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', Object.assign({ maxZoom: 19, attribution: 'Tiles © Esri' }, opts || {}));
}

const mapPin = (cls, icon) => `<div class="map-pin ${cls}"><i class="fas ${icon}"></i></div>`;

// «Показать на карте»: карта на весь экран, на ней точка жилья (без маршрутов и расстояний)
function openListingMap(id) {
    const ad = typeof findAd === 'function' ? findAd(id) : null;
    if (!ad || !Array.isArray(ad.coords)) { showToast('У этого объявления нет точки на карте'); return; }
    openPointMap({ title: ad.title || 'На карте', place: ad.location, coords: ad.coords, pin: 'home',
        panel: `<a class="map-link" target="_blank" rel="noopener" href="https://yandex.ru/maps/?pt=${ad.coords[1]},${ad.coords[0]}&z=16&l=map"><i class="fas fa-diamond-turn-right"></i> Открыть в Яндекс Картах</a>` });
}

function closeListingMap() {
    if (typeof closePointMap === 'function') closePointMap();
}

// ---------- ПРОСМОТР ФОТО НА ВЕСЬ ЭКРАН ----------
function openLightbox(index) {
    closeLightbox();
    const box = document.createElement('div');
    box.id = 'lightbox';
    box.className = 'lightbox';
    box.innerHTML = `
        <button class="lightbox-close" onclick="closeLightbox()" aria-label="Закрыть"><i class="fas fa-xmark"></i></button>
        <div class="lightbox-track" id="lightboxTrack">
            ${listingPhotos.map(src => `<div class="lightbox-slide"><img src="${src}" alt=""></div>`).join('')}
        </div>
        <div class="lightbox-count" id="lightboxCount">${index + 1} / ${listingPhotos.length}</div>`;
    document.body.appendChild(box);

    const track = document.getElementById('lightboxTrack');
    track.scrollLeft = index * track.clientWidth;
    track.addEventListener('scroll', () => {
        const i = Math.round(track.scrollLeft / track.clientWidth);
        document.getElementById('lightboxCount').textContent = (i + 1) + ' / ' + listingPhotos.length;
    }, { passive: true });
}

function closeLightbox() {
    const box = document.getElementById('lightbox');
    if (box) box.remove();
}

// ---------- ЗАКРЫТЬ СТРАНИЦУ ----------
function closeListing() {
    // пришли из «ещё у этого хозяина» — возвращаемся к предыдущей карточке, к её низу
    const prev = listingStack.pop();
    if (prev && typeof findAd === 'function' && findAd(prev.id)) {
        listingReturning = true;
        openListing(prev.id);
        setTimeout(() => {
            const sc = document.getElementById('listingScroll');
            if (!sc) return;
            const others = document.getElementById('lstOthers');
            sc.scrollTop = others ? Math.max(0, others.offsetTop - 12) : (prev.scroll || 0);
        }, 40);
        return;
    }
    closeLightbox();
    closeListingMap();
    const backId = listingAd && listingAd.id;
    const screen = document.getElementById('listing-screen');
    if (screen) { screen.style.display = 'none'; screen.innerHTML = ''; screen.style.zIndex = ''; }
    document.body.style.overflow = '';
    listingAd = null;
    listingCal = null;
    listingStack = [];
    // прокручиваем ленту к карточке, из которой заходили, и подсвечиваем её
    const box = document.getElementById('chatMessages');
    const card = box && backId ? box.querySelector('.chat-message-ad[data-ad-id="' + (window.CSS && CSS.escape ? CSS.escape(String(backId)) : String(backId)) + '"]') : null;
    if (card) {
        try { card.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { card.scrollIntoView(); }
        card.classList.add('ad-flash');
        setTimeout(() => card.classList.remove('ad-flash'), 1400);
    }
}

// ---------- НАПИСАТЬ ХОЗЯИНУ (личные сообщения, нужен аккаунт) ----------
function openDM(adId) {
    const ad = findAd(adId);
    if (!ad) return;
    const owner = getOwner(ad);
    if (owner.id === 'me') { showToast('Это ваше собственное объявление'); return; }

    let prefill = 'Здравствуйте! Интересует «' + ad.title + '»';
    const { start, end } = listingSel;
    if (start && end) {
        const n = daysBetween(start, end);
        prefill += ', даты: ' + fmtDay(start) + ' — ' + fmtDay(end) + ' (' + n + ' ' + nightsWord(n) + ')';
    }
    prefill += '. Свободно?';

    window._dmBackListing = String(ad.id);   // «назад» из диалога вернёт в карточку, к календарю
    window._dmRoomBefore = (typeof currentRoom === 'string' && currentRoom) ? currentRoom : null;   // какую ленту восстановить под карточкой
    startDm(owner.name || 'Хозяин', ad, prefill);
}
