// ============================================
// REQUESTS.JS — «Ищут / Предлагают», запросы арендаторов и счётчик объявлений.
// Все ограничения (пауза между запросами, дневной лимит карточек) проверяет сервер;
// здесь только показ таймера и счётчика.
let rqForceNext = false;   // «это другая карточка»: следующая отправка идёт с force:true
// ============================================
let reqList = [];
let reqListSec = '';                 // раздел, которому принадлежит reqList
const reqCache = {};                 // последний список по разделам: при входе показываем сразу, а свежий подтягиваем фоном
let reqLoadSeq = 0;                  // номер последнего запроса списка: старые ответы отбрасываются
let reqLastSec = '';                // раздел, в котором выбрана вкладка
let reqView = 'offer';               // seek | offer: вкладки сверху, «все» убрано
let reqCooldownUntil = 0;
let reqTicker = 0;
let reqEditing = null;

const REQ_NOUN = { apartment: 'квартиру', house: 'дом', hotel: 'отель', room: 'комнату', guest: 'гостевой дом' };
const REQ_CATS = [['', 'Любое жильё'], ['apartment', 'Квартира'], ['house', 'Дом'], ['hotel', 'Отель'], ['room', 'Комната'], ['guest', 'Гостевой дом']];
const REQ_STATUS = { active: 'Активен', found: 'Найдено', closed: 'Закрыт', expired: 'Истёк срок' };

// Разделы без жилья: «Ищу» и «Предлагаю» — простые карточки
const SEC = {
    work:   { seek: { head: 'Ищу работу', ph: 'Например: официант, опыт 2 года' }, offer: { head: 'Предлагаю работу', ph: 'Например: нужен повар на лето' }, price: 'Оплата, ₽', date: '', seats: '' },
    trips:  { seek: { head: 'Найти транспорт', ph: 'Например: ищу попутчиков Сочи → Адлер' }, offer: { head: 'Найти пассажиров', ph: 'Например: еду в Краснодар, есть 2 места' }, price: 'Цена, ₽', date: 'Дата поездки', seats: 'Мест' },
    services: { seek: { head: 'Ищу развлечение', ph: 'Например: ищу компанию на морскую прогулку' }, offer: { head: 'Предлагаю развлечение', ph: 'Например: экскурсия на джипах, яхта на день' }, price: 'Цена, ₽', date: '', seats: '' }
};
const isHousingReq = (r) => !r || !r.section || r.section === 'housing';
// Раздел открытой комнаты: housing, work, trips или services
// на вкладке «Мои публикации» раздел задаёт выбранный чипс (window._reqSecOverride)
const reqSection = () => (window._reqSecOverride && SEC[window._reqSecOverride]) ? window._reqSecOverride : (typeof currentRoom === 'string' && SEC[currentRoom]) ? currentRoom : 'housing';

// Подписи вкладок (сверху, что смотреть) и кнопок (внизу, что создать) для каждого раздела
const SEEK_LABELS = {
    housing:  { tabs: ['Запросы', 'Готовые предложения'], subs: ['сейчас ищут', 'сейчас предлагают'], btns: ['Хочу снять', 'Сдать жильё'] },
    work:     { tabs: ['Соискатели', 'Вакансии'], subs: ['сейчас ищут', 'готовые предложения'], btns: ['Ищу работу', 'Найти сотрудника'] },
    trips:    { tabs: ['Пассажиры', 'Водители'], subs: ['сейчас ищут', 'готовые предложения'], btns: ['Найти транспорт', 'Найти пассажиров'] },
    services: { tabs: ['Ищут развлечения', 'Предлагают развлечения'], subs: ['сейчас ищут', 'сейчас предлагают'], btns: ['Ищу развлечение', 'Добавить развлечение'] }
};
const SEEK_TIP = 'Ваша карточка появится в ленте, и хозяева увидят её и смогут предложить жильё. Мы подберём варианты под ваш запрос и пришлём уведомление, как только найдётся что-то подходящее.';
let seekTipTimer = null;
function hideSeekTip() { clearTimeout(seekTipTimer); const t = document.getElementById('seekTip'); if (t) t.remove(); }
// подсказка под вкладкой «Хочу снять»
function showSeekTip(anchor) {
    hideSeekTip();
    if (!anchor) return;
    const r = anchor.getBoundingClientRect();
    const tip = document.createElement('div');
    tip.id = 'seekTip'; tip.className = 'seek-tip'; tip.setAttribute('role', 'status');
    tip.innerHTML = `<button type="button" class="seek-tip-x" aria-label="Закрыть подсказку"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg></button><b>Как это работает</b><span>${SEEK_TIP}</span>`;
    document.body.appendChild(tip);
    const w = Math.min(320, window.innerWidth - 24);
    tip.style.width = w + 'px';
    const left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), window.innerWidth - w - 12);
    tip.style.left = left + 'px';
    tip.style.top = (r.bottom + 10) + 'px';
    tip.style.setProperty('--ax', Math.round(r.left + r.width / 2 - left) + 'px');
    tip.addEventListener('click', hideSeekTip);
    seekTipTimer = setTimeout(hideSeekTip, 15000);
}
const secLabels = (sec) => SEEK_LABELS[sec || reqSection()] || SEEK_LABELS.housing;

const reqAuthHeaders = () => ({ 'Content-Type': 'application/json', Authorization: 'Bearer ' + getToken() });
const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const fmtShortDate = (iso) => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${Number(d)}.${m}`; };
const fmtCountdown = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
const cooldownLeft = () => Math.max(0, Math.ceil((reqCooldownUntil - Date.now()) / 1000));
const setCooldown = (sec) => { reqCooldownUntil = Date.now() + Math.max(0, sec) * 1000; tickCooldown(); };

// ---------- загрузка ----------
function loadRequests(cb) {
    const room = typeof currentRoom === 'string' ? currentRoom : '';
    const cat = (typeof housingCatByRoom === 'function' && room.startsWith('housing-') && housingCatByRoom(room)) ? housingCatByRoom(room).id : '';
    const sec = reqSection(), seq = ++reqLoadSeq;
    const url = `${SERVER_URL}/api/requests?status=active&section=${sec}${cat ? '&category=' + cat : ''}`;
    // если сервер ответил ошибкой или связь дрогнула, пробуем ещё до трёх раз: лента не должна оставаться пустой
    const attempt = (n) => {
        const h = getToken() ? { Authorization: 'Bearer ' + getToken() } : {};
        fetch(url, { headers: h }).then(r => r.json()).then(d => {
            if (!d || !d.ok) throw new Error('bad');
            // ответ опоздал: пока он шёл, человек перешёл в другой раздел. Чужой список не показываем
            if (seq !== reqLoadSeq || reqSection() !== sec || (typeof currentRoom === 'string' && currentRoom !== room)) return;
            reqList = d.requests || []; reqListSec = sec; reqCache[sec] = reqList;
            if (getToken() && typeof d.cooldown === 'number') setCooldown(d.cooldown);
            paintRequests();
            cb && cb();
        }).catch(() => {
            if (n < 3 && seq === reqLoadSeq) setTimeout(() => { if (seq === reqLoadSeq) attempt(n + 1); }, 700 * n);
            else if (seq === reqLoadSeq && reqListSec !== sec) { reqList = []; reqListSec = sec; paintRequests(); }     // сервер молчит: убираем заглушки, чтобы не висели вечно
        });
    };
    attempt(1);
}


// ---------- аватар и «в сети» владельца карточки ----------
function seenText(ts) {
    const min = Math.floor((Date.now() - ts) / 60000);
    if (min < 1) return 'был в сети только что';
    if (min < 60) return 'был в сети ' + min + ' мин назад';
    const h = Math.floor(min / 60);
    if (h < 24) return 'был в сети ' + h + ' ' + plural(h, 'час', 'часа', 'часов') + ' назад';
    const d = Math.floor(h / 24);
    if (d < 30) return 'был в сети ' + d + ' ' + plural(d, 'день', 'дня', 'дней') + ' назад';
    return 'был в сети давно';
}
function reqPresenceHTML(r) {
    const live = r.mine || r.ownerOnline || (r.ownerSeen && Date.now() - r.ownerSeen < 120000);
    if (live) return '<div class="rq-pres on"><i></i>онлайн</div>';
    if (r.ownerSeen) return `<div class="rq-pres"><i></i>${seenText(r.ownerSeen)}</div>`;
    return '';
}
function reqAvatarHTML(r) {
    const e = escapeHtml;
    let src = r.mine ? ((typeof getProfile === 'function' && getProfile().avatar) || '') : avatarUrl(r.ownerAvatar);
    if (src && !/^(avatars\/|data:image\/)/.test(src)) src = '';
    return `<div class="rq-ava" style="background:${dmColor(r.ownerName)}">${src ? `<img src="${e(src)}" alt="">` : e(Array.from(r.ownerName)[0] || '?')}</div>`;
}

// ---------- карточки ----------
const MEDIA_ID_RE = /^vm_[0-9a-f]{32}$/;
const carUrl = (id) => SERVER_URL + '/api/media/' + id;
// фото автомобиля: до 3 снимков, листаются пальцем прямо на карточке; нажатие открывает на весь экран
function carGalleryHTML(r) {
    const ph = (Array.isArray(r.photos) ? r.photos : []).filter(id => MEDIA_ID_RE.test(String(id))).slice(0, 3);
    if (!ph.length) return '';
    const e = escapeHtml;
    return `<div class="rq-gal${ph.length > 1 ? ' multi' : ''}"><div class="rq-gal-track">${ph.map((id, i) =>
        `<img src="${e(carUrl(id))}" alt="Фото автомобиля ${i + 1}" data-ph="${i}" loading="${i ? 'lazy' : 'eager'}" decoding="async" draggable="false" onload="this.classList.add('ld')" onerror="this.style.visibility='hidden'">`).join('')}</div>`
        + (ph.length > 1 ? `<div class="rq-gal-dots" aria-hidden="true">${ph.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : '') + '</div>';
}
// Фото авто показываются на карточке шириной ~200 пикселей, поэтому хранить их в полном размере незачем:
// до 960 пикселей по длинной стороне и ≈ 110–160 КБ вместо 300+ КБ. Грузятся втрое быстрее, а на экране разницы не видно.
async function carPhotoShrink(file) {
    const raw = await svReadFile(file);
    for (const [side, q] of [[960, 0.72], [800, 0.66], [640, 0.6], [520, 0.55]]) {
        const out = await svShrink(raw, side, q);
        if (out.length <= 210000) return out;
    }
    throw new Error('big');
}
function openCarPhotos(r, i) {
    const ph = (r.photos || []).filter(id => MEDIA_ID_RE.test(String(id)));
    if (!ph.length || typeof openLightbox !== 'function') return;
    listingPhotos = ph.map(carUrl);
    openLightbox(Math.min(Math.max(0, i), ph.length - 1));
}
// точки под фото переключаются вместе с прокруткой (событие scroll не всплывает, поэтому ловим на этапе погружения)
document.addEventListener('scroll', (ev) => {
    const tr = ev.target;
    if (!tr || !tr.classList || !tr.classList.contains('rq-gal-track')) return;
    const dots = tr.parentNode.querySelectorAll('.rq-gal-dots i');
    const k = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth));
    dots.forEach((d, j) => d.classList.toggle('on', j === k));
}, { capture: true, passive: true });

// Карточки «Работа» и «Поездки»: сплошная заливка своего цвета и тень, чтобы каждая выделялась; без картинок
const RQ_VEH = { car: ['Легковая', 'fa-car-side'], minivan: ['Минивен', 'fa-van-shuttle'], microbus: ['Микроавтобус', 'fa-bus-simple'], bus: ['Автобус', 'fa-bus'] };
let rqVeh = '', rqQ = '';        // фильтр поездок: тип авто и слова из поиска
const RQ_ICONS = { work: 'fa-briefcase', trips: 'fa-car-side', services: 'fa-champagne-glasses' };
const RQ_COLORS = ['#2F7DE1', '#E8643F', '#12A8A8', '#7C5CFF', '#C2417A', '#25A85A', '#D9822B', '#3F5BD9'];
const rqColor = (id) => { let h = 0; for (const ch of String(id || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return RQ_COLORS[h % RQ_COLORS.length]; };
const PAY_LABELS = { daily: 'ежедневно', weekly: 'раз в неделю', biweekly: 'раз в две недели', monthly: 'раз в месяц' };
const rubFmt = (n) => Number(n).toLocaleString('ru-RU');
// «от 40 000 до 60 000 ₽», «от 40 000 ₽», «до 60 000 ₽»
function rqSalary(r) {
    const f = Number(r.salaryFrom) || 0, t = Number(r.salaryTo) || 0;
    if (f && t) return f === t ? `${rubFmt(f)} ₽` : `от ${rubFmt(f)} до ${rubFmt(t)} ₽`;
    if (f) return `от ${rubFmt(f)} ₽`;
    if (t) return `до ${rubFmt(t)} ₽`;
    return '';
}
function cardHTML(r) {
    const e = escapeHtml, sec = SEC[r.section];
    const seek = r.kind !== 'offer', work = r.section === 'work';
    const act = r.status === 'active';
    const ph = (Array.isArray(r.photos) ? r.photos : []).filter(id => MEDIA_ID_RE.test(String(id))).slice(0, 3);
    const kind = !act ? (REQ_STATUS[r.status] || '') : (seek ? 'Ищет' : 'Предлагает');
    const where = [r.city ? `<i class="fas fa-location-dot"></i>${e(r.city)}` : '', r.dateFrom ? `<i class="fas fa-calendar"></i>${fmtShortDate(r.dateFrom)}` : '',
        r.guests ? `<i class="fas fa-user-group"></i>${r.guests} ${sec && sec.seats ? 'мест' : 'чел.'}` : ''].filter(Boolean).map(x => `<span>${x}</span>`).join('');
    let price = work ? rqSalary(r) : '';
    if (!price && r.budget) price = `${seek && !work ? 'до ' : ''}${rubFmt(r.budget)} ₽`;
    const pay = work && !seek && r.payPeriod && PAY_LABELS[r.payPeriod] ? `Выплата ${PAY_LABELS[r.payPeriod]}` : '';
    const priceHTML = price ? `<span class="sv-t-price"><b>${e(price)}</b>${pay ? `<small>${e(pay)}</small>` : ''}</span>${typeof topBadge === 'function' ? topBadge(r) : ''}`
        : `<span class="sv-t-price ask"><small>${r.negotiable ? (work ? 'Оплата договорная' : 'Цена договорная') : ''}</small>${pay ? `<small>${e(pay)}</small>` : ''}</span>`;
    const delBtn = `<button type="button" class="sv-cta req-del-btn" data-act="delete"><i class="fas fa-trash"></i><span>Удалить</span></button>`;
    // точка на карте: есть адрес с подсказок — показываем кнопку, как у развлечений
    const mapBtn = Array.isArray(r.coords) && r.coords.length === 2
        ? `<button type="button" class="sv-cta" data-req-map="${e(String(r.coords[0]))},${e(String(r.coords[1]))}" onclick="event.stopPropagation();openReqMap(this)"><i class="fas fa-map-location-dot"></i><span>Карта</span></button>` : '';
    const hasPhone = work || (r.section === 'trips' && !seek);
    const call = r.phone || r.phoneLocked ? `<a class="sv-cta call" href="${r.phone ? 'tel:' + e(r.phone) : PHONE_LOCKED_HREF}"${r.phone ? '' : ' data-locked="1"'} aria-label="Позвонить"><i class="fas fa-phone"></i><span>Позвонить</span></a>`
        : (hasPhone ? `<span class="sv-cta call off" role="button" aria-disabled="true" aria-label="Номер не указан"><i class="fas fa-phone-slash"></i><span>Номер не указан</span></span>` : '');
    const btns = !act ? (r.mine ? delBtn : '') : (r.mine
        ? `<button type="button" class="sv-cta" data-act="edit"><i class="fas fa-pen"></i><span>Изменить</span></button><button type="button" class="sv-cta" data-act="closed"><span>Закрыть</span></button>` + delBtn
        : `<button type="button" class="main sv-cta" data-act="write-dm"><i class="far fa-comment-dots"></i><span>Написать</span></button>` + call
          + (typeof sfReportBtn === 'function' ? sfReportBtn({ kind: 'request', id: r.id, ownerId: r.ownerId, ownerName: r.ownerName, title: r.title || r.text, icon: true }) : ''));
    const tripTags = r.section === 'trips' ? [RQ_VEH[r.vehicle] ? `<span class="rq-tag"><i class="fas ${RQ_VEH[r.vehicle][1]}"></i>${RQ_VEH[r.vehicle][0]}</span>` : '',
        r.animal ? '<span class="rq-tag"><i class="fas fa-paw"></i>С животным</span>' : '', r.luggage ? '<span class="rq-tag"><i class="fas fa-suitcase-rolling"></i>Багаж</span>' : ''].filter(Boolean).join('') : '';
    const tagsHTML = tripTags ? `<div class="rq-tags">${tripTags}</div>` : '';
    const tileIco = r.section === 'trips' && RQ_VEH[r.vehicle] ? RQ_VEH[r.vehicle][1] : (RQ_ICONS[r.section] || 'fa-star');
    const ownerName = r.mine ? 'Вы' : r.ownerName;
    const kindCls = act ? (seek ? ' seek' : ' offer') : ' st';
    const isTrips = r.section === 'trips';
    // у поездок вместо «Предлагает / Ищет» — «Проверенный / Не проверенный» и сердце избранного
    const kindPill = `<span class="rq-kind${kindCls}">${e(kind)}</span>`;
    const verPill = isTrips ? `<span class="rq-kind rq-ver ${r.ownerVerified ? 'ok' : 'no'}"><i class="fas ${r.ownerVerified ? 'fa-circle-check' : 'fa-circle-question'}"></i>${r.ownerVerified ? 'Проверен' : 'Не проверен'}</span>` : '';
    const isFav = typeof favIds !== 'undefined' && favIds.has(r.id);
    const favBtn = isTrips && !r.mine ? `<button type="button" class="card-fav rq-fav${isFav ? ' on' : ''}" data-fav="${e(r.id)}" aria-pressed="${isFav}" aria-label="${isFav ? 'Убрать из избранного' : 'В избранное'}" onclick="event.stopPropagation();toggleCardFav('${e(r.id)}',this)"><i class="far fa-heart"></i><i class="fas fa-heart"></i></button>` : '';
    const who = `<span class="sv-t-who"><span class="chat-avatar" data-avn="${avEsc(r.ownerName)}" style="background:${dmColor(r.ownerName)}">${avInner(r.ownerName)}</span>
                    <span class="sv-t-by"><b>${e(ownerName)}${r.ownerVerified ? ' <i class="fas fa-circle-check pf-check"></i>' : ''}</b></span></span>`;
    // с фото автомобиля — карточка того же размера и вида, что в «Готовых услугах»; без фото — компактная белая
    if (ph.length) {
        const slides = `<div class="sv-slides${ph.length < 2 ? ' one' : ''}" data-loaded="1">${ph.map((id, i) => `<div class="sv-slide"><img src="${e(carUrl(id))}" alt="Фото ${i + 1}" data-ph="${i}" loading="lazy" decoding="async" draggable="false" onerror="this.style.visibility='hidden'"></div>`).join('')}</div>`;
        return `<div class="sv-cell req-card rq-sv rq-photo card-${seek ? 'seek' : 'offer'}${r.mine ? ' mine' : ''}" data-rid="${e(r.id)}">
        <div class="sv-tile sv-g${String(r.section || 'x').length % 5}">
            <div class="sv-t-bg">${slides}</div>
            <div class="sv-t-top">${who}${ph.length > 1 ? `<em><i class="fas fa-images"></i><span><span class="cur">1</span>/${ph.length}</span></em>` : ''}</div>
            ${favBtn}
        </div>
        <div class="sv-panel">
            <div class="sv-row1"><b class="sv-t-title">${e(r.title || '')}</b>${isTrips ? verPill : kindPill}</div>
            <div class="sv-row2"><small class="sv-t-city rq-where">${where || ''}</small>${priceHTML}</div>
            ${tagsHTML}
            ${r.text ? `<p class="req-text">${e(r.text)}</p>` : ''}
            ${btns || mapBtn ? `<span class="sv-t-btns">${btns}${mapBtn}</span>` : ''}
        </div></div>`;
    }
    return `<div class="sv-cell req-card rq-sv rq-plain card-${seek ? 'seek' : 'offer'}${r.mine ? ' mine' : ''}" data-rid="${e(r.id)}">
        <div class="sv-tile rq-tile">
            <i class="fas ${tileIco} rq-ico"></i>
            <div class="sv-t-top">${who}${isTrips ? '' : kindPill}</div>
            ${favBtn}
        </div>
        <div class="sv-panel">
            <div class="sv-row1"><b class="sv-t-title">${e(r.title || '')}</b>${verPill}</div>
            <div class="sv-row2"><small class="sv-t-city rq-where">${where || ''}</small>${priceHTML}</div>
            ${tagsHTML}
            ${r.text ? `<p class="req-text">${e(r.text)}</p>` : ''}
            ${btns || mapBtn ? `<span class="sv-t-btns">${btns}${mapBtn}</span>` : ''}
        </div></div>`;
}

// «Карта» у карточки поездки/работы: точка, выбранная по адресу при создании
function openReqMap(btn) {
    const [la, lo] = String(btn && btn.dataset ? btn.dataset.reqMap : '').split(',').map(Number);
    if (!Number.isFinite(la) || !Number.isFinite(lo)) return;
    openPointMap({ title: 'Точка на карте', coords: [la, lo], pin: 'flag' });
}

function reqCardHTML(r, opts = {}) {
    if (!isHousingReq(r)) return cardHTML(r);
    const e = escapeHtml;
    const noun = REQ_NOUN[r.category] || 'жильё';
    const lines = [
        (r.city || r.district) ? `<span><i class="fas fa-location-dot"></i>${e([r.city, r.district].filter(Boolean).join(', '))}</span>` : '',
        r.dateFrom ? `<span><i class="fas fa-calendar"></i>${fmtShortDate(r.dateFrom)}${r.dateTo ? '–' + fmtShortDate(r.dateTo) : ''}</span>` : '',
        r.guests ? `<span><i class="fas fa-user-group"></i>${r.guests} ${plural(r.guests, 'гость', 'гостя', 'гостей')}</span>` : '',
        r.budget ? `<span><i class="fas fa-ruble-sign"></i>до ${Number(r.budget).toLocaleString('ru-RU')} ₽/сутки</span>` : '',
        r.pets ? `<span><i class="fas fa-paw"></i>с животными</span>` : '',
        r.sea ? `<span><i class="fas fa-umbrella-beach"></i>до моря ${seaLabel(r.sea)}</span>` : ''
    ].join('');
    const st = r.status !== 'active' ? `<em class="req-status">${REQ_STATUS[r.status] || ''}</em>` : '';
    // отправить запрос в личную группу: знакомые с подходящим жильём смогут сразу предложить его
    const grp = `<button type="button" class="grp" data-act="group" title="Отправить запрос в мою группу" aria-label="Отправить запрос в мою группу"><i class="fas fa-user-group"></i> В группу</button>`;
    const found = r.mine && r.status === 'active'
        ? `<button type="button" class="main" data-act="options"><i class="fas fa-house-circle-check"></i> Варианты${r.matchCount ? ': ' + r.matchCount : ''}${r.similarCount ? (r.matchCount ? ' · ' : ': ') + 'другие типы ' + r.similarCount : ''}${r.offerCount ? ' · предложений ' + r.offerCount : ''}</button>` : '';
    const actions = r.mine
        ? (r.status === 'active' ? found + grp + `<button type="button" data-act="notify" title="Сообщать, когда появится подходящее жильё"><i class="fas ${r.notify === false ? 'fa-bell-slash' : 'fa-bell'}"></i> ${r.notify === false ? 'Не сообщать' : 'Сообщать о новом'}</button><button type="button" data-act="found">Нашёл жильё</button><button type="button" data-act="edit">Изменить</button><button type="button" data-act="closed">Закрыть</button>` : '')
        : (r.status === 'active' ? `<button type="button" class="main" data-act="write"><i class="fas fa-paper-plane"></i> Предложить жильё</button>` + grp + (typeof sfReportBtn === 'function' ? sfReportBtn({ kind: 'request', id: r.id, ownerId: r.ownerId, ownerName: r.ownerName, title: r.text || ('Запрос на ' + noun), icon: true }) : '') : '');
    return `<div class="req-card rq2${r.mine ? ' mine' : ''}" data-rid="${e(r.id)}">
        <div class="rq-top">${reqAvatarHTML(r)}<div class="rq-who"><b>${e(r.mine ? 'Вы' : r.ownerName)}${r.ownerVerified ? ' <i class="fas fa-circle-check pf-check" title="Проверен"></i>' : ''}</b><small>${fmtAgo ? fmtAgo(r.created) : ''}</small></div>${st}</div>
        <div class="rq-title">${r.mine ? 'Ваш запрос' : 'Запрос'} на ${noun}</div>
        ${reqPresenceHTML(r)}
        ${lines ? `<div class="req-lines">${lines}</div>` : ''}
        ${r.text ? `<p class="req-text">${e(r.text)}</p>` : ''}
        ${actions ? `<div class="req-actions">${actions}</div>` : ''}</div>`;
}

// Время элемента ленты: у карточек запросов data-ts, у сообщений — из id вида msg_<время>_...
function itemTs(el) {
    if (el.dataset && el.dataset.ts) return Number(el.dataset.ts);
    const m = /^msg_(\d{10,})_/.exec((el.dataset && el.dataset.id) || '');
    return m ? Number(m[1]) : 0;
}

// В карточных разделах (жильё, работа, поездки, услуги) новые публикации стоят сверху.
// Один упорядочиватель на всё: карточки и объявления сортируются по времени, свежие — вверх.
function cardsNewestFirst(box) {
    box = box || document.getElementById('chatMessages');
    if (!box || !box.classList.contains('cards')) return;
    const kids = Array.from(box.children);
    const keyed = kids.map((el, i) => ({ el, i, ts: el.classList.contains('chat-welcome') ? Number.MAX_SAFE_INTEGER : itemTs(el) }));
    keyed.sort((a, b) => (b.ts - a.ts) || (a.i - b.i));
    if (keyed.every((k, i) => k.el === kids[i])) return;
    if (box._nfObs) box._nfObs.disconnect();
    const frag = document.createDocumentFragment();
    keyed.forEach(k => frag.appendChild(k.el));
    box.appendChild(frag);
    if (box._nfObs) box._nfObs.observe(box, { childList: true });
}
function watchCardsOrder(box) {
    if (!box || box._nfObs || !window.MutationObserver) return;
    let raf = 0;
    box._nfObs = new MutationObserver(() => {
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = 0; cardsNewestFirst(box); });
    });
    box._nfObs.observe(box, { childList: true });
    cardsNewestFirst(box);
}

// Запросы встают в ленту по времени: новые сверху
function paintRequests() {
    const msgs = document.getElementById('chatMessages');
    if (!msgs) return;
    // карточки запросов и (в разделе «Услуги») карточки услуг встают в ленту по времени вместе
    const trips = reqSection() === 'trips', qq = rqQ.trim().toLowerCase();
    const loaded = reqListSec === reqSection();
    // список ещё не пришёл: вместо пустого окна показываем заглушки (в жилье свои заглушки)
    if (!loaded && reqSection() !== 'housing') {
        if (msgs._rqSig !== 'skel') {
            msgs.querySelectorAll('.req-item').forEach(n => n.remove());
            msgs.insertAdjacentHTML('beforeend', Array.from({ length: 3 }, (_, i) => `<div class="req-item req-skel" aria-hidden="true" data-ts="${Date.now() - i}"><div class="sv-cell rq-sv rq-plain"><div class="sv-tile rq-tile"></div><div class="sv-panel"><span class="sk sk-t"></span><span class="sk sk-l"></span><span class="sk sk-b"></span></div></div></div>`).join(''));
            msgs._rqSig = 'skel';
        }
        updateDockState();
        return;
    }
    const searchable = trips || reqSection() === 'work';      // у поездок и работы есть поиск по словам
    const shown = (loaded ? reqList : []).filter(r => !searchable || ((!trips || !rqVeh || r.vehicle === rqVeh)
        && (!qq || [r.title, r.city, r.text, RQ_VEH[r.vehicle] ? RQ_VEH[r.vehicle][0] : ''].join(' ').toLowerCase().includes(qq))));
    paintVehMenu();
    // ничего не изменилось с прошлой отрисовки — ленту не трогаем, иначе карточки мигают и прокрутка прыгает
    const sig = JSON.stringify([reqSection(), shown, reqSection() === 'services' && typeof serviceFeed !== 'undefined' ? serviceFeed.map(x => [x.id, x.updated]) : 0]);
    if (msgs._rqSig === sig && !msgs.querySelector('.req-skel')) { updateDockState(); return; }
    msgs._rqSig = sig;
    msgs.querySelectorAll('.req-item').forEach(n => n.remove());
    const items = shown.map(r => ({ ts: r.top || r.created, kind: r.kind === 'offer' ? 'offer' : 'seek', rid: r.id, html: reqCardHTML(r) }));
    if (reqSection() === 'services' && typeof serviceFeed !== 'undefined') {
        serviceFeed.forEach(sv => items.push({ ts: sv.updated || sv.created, kind: 'offer', sid: sv.id, tag: sv.tag || 'other', html: serviceFeedHTML(sv) }));
    }
    items.sort((x, y) => y.ts - x.ts);
    let added = 0;
    for (const it of items) {
        const w = document.createElement('div');
        w.className = 'req-item'; w.dataset.ts = it.ts; w.dataset.kind = it.kind;
        if (it.rid) w.dataset.rid = it.rid; else { w.dataset.sid = it.sid; w.dataset.tag = it.tag; w.classList.add('sv-item'); }
        w.innerHTML = it.html;
        msgs.appendChild(w);
        added++;
    }
    cardsNewestFirst(msgs);
    updateDockState();
    if (typeof paintCardFavs === 'function') paintCardFavs();
    if (added) msgs.scrollTop = 0;
}

// Меню «тип авто» у поездок (как «Все категории» в готовых услугах)
function paintVehMenu() {
    const lbl = document.getElementById('rqVehLbl'), menu = document.getElementById('rqVehMenu');
    if (!lbl || !menu) return;
    const list = reqListSec === 'trips' ? reqList : [], n = (k) => list.filter(r => r.vehicle === k).length;
    lbl.textContent = rqVeh ? RQ_VEH[rqVeh][0] : 'Любой транспорт';
    const item = (k, label, icon, c) => `<button type="button" role="option" class="dv-cat-item ${rqVeh === k ? 'on' : ''}" data-veh="${k}" aria-selected="${rqVeh === k}"><i class="fas ${icon}"></i><span>${label}</span><b>${c || ''}</b></button>`;
    menu.innerHTML = item('', 'Любой транспорт', 'fa-border-all', list.length) + Object.entries(RQ_VEH).map(([k, [l, ic]]) => item(k, l, ic, n(k))).join('');
}
function bindTripsFilter() {
    const bar = document.getElementById('rqFBar'); if (!bar || bar.dataset.on) return;
    bar.dataset.on = '1';
    const menu = document.getElementById('rqVehMenu'), btn = document.getElementById('rqVehBtn'), sq = document.getElementById('rqSQ'), sb = document.getElementById('rqSBtn'), q = document.getElementById('rqQ');
    if (menu && btn) {          // меню «тип авто» есть только у поездок
        const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
        btn.addEventListener('click', (ev) => { ev.stopPropagation(); const open = menu.hidden; menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); });
        menu.addEventListener('click', (ev) => { const it = ev.target.closest('[data-veh]'); if (!it) return; rqVeh = it.dataset.veh; close(); paintRequests(); });
        bar.addEventListener('click', (ev) => { if (!ev.target.closest('.dv-cat')) close(); });
    }
    sb.addEventListener('click', () => {
        const open = sq.hidden; sq.hidden = !open; sb.setAttribute('aria-expanded', String(open));
        if (open) q.focus(); else { q.value = ''; rqQ = ''; sb.classList.remove('on'); paintRequests(); }
    });
    let tm = 0;
    q.addEventListener('input', () => { rqQ = q.value; sb.classList.toggle('on', !!rqQ.trim()); clearTimeout(tm); tm = setTimeout(paintRequests, 160); });
    q.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); q.blur(); } });
}

// Счётчики на вкладках и подсказка, когда в выбранной вкладке пусто
function updateDockState() {
    const msgs = document.getElementById('chatMessages');
    if (!msgs) return;
    const seeks = msgs.querySelectorAll('.req-item[data-kind="seek"]').length;
    const offers = msgs.querySelectorAll('.req-item[data-kind="offer"], .chat-message-ad:not(.ad-skel)').length;
    const set = (v, txt, n) => { const b = document.querySelector(`.seek-tab[data-v="${v}"] b`); if (b) b.textContent = txt + ' ' + n; };
    const SB = secLabels().subs; set('seek', SB[0], seeks); set('offer', SB[1], offers);
    const empty = document.getElementById('reqEmpty');
    if (!empty) return;
    if (msgs.querySelector('.ad-skel, .req-skel')) { empty.hidden = true; return; }   // идёт загрузка жилья: сообщение «пока пусто» не нужно
    const shown = reqView === 'seek' ? seeks : reqView === 'offer' ? offers : seeks + offers;
    empty.hidden = shown > 0;
    if (!shown && rqQ.trim() && reqSection() !== 'housing') {
        empty.innerHTML = `<i class="fas fa-magnifying-glass"></i><b>Ничего не нашлось</b><span>Попробуйте другое слово или закройте поиск, чтобы увидеть все карточки.</span>`;
    } else if (!shown) {
        const housing = reqSection() === 'housing', L = secLabels();
        empty.innerHTML = reqView === 'offer'
            ? `<i class="fas fa-circle-plus"></i><b>Пока нет предложений</b><span>${housing ? 'Сдаёте жильё? Нажмите «' + L.btns[1] + '» внизу.' : 'Нажмите «' + L.btns[1] + '» внизу и добавьте карточку.'}</span>`
            : `<i class="fas fa-magnifying-glass"></i><b>Пока никто не ищет</b><span>${housing ? 'Ищете жильё? Нажмите «' + L.btns[0] + '» внизу: хозяева увидят запрос и предложат варианты.' : 'Нажмите «' + L.btns[0] + '» внизу и добавьте карточку.'}</span>`;
    }
}

// ---------- вкладки сверху (что смотреть) и кнопки внизу (что создать) ----------
// Вкладки стоят под чипсами типов, а внизу только две кнопки создания.
function seekBarHTML(room) {
    if (room === 'services') { reqView = 'offer'; return ''; }      // в «Развлечениях» нет вкладок «ищут / предлагают»: только услуги
    const L = secLabels(SEC[room] ? room : 'housing');
    // вкладка («ищут» / «предлагают») помнится только внутри одного раздела; в другом разделе всегда открываются предложения
    const secKey = (typeof isHousingRoom === 'function' && isHousingRoom(room)) ? 'housing' : room;
    if (secKey !== reqLastSec) { reqView = 'offer'; rqVeh = ''; rqQ = ''; }
    reqLastSec = secKey;
    if (reqView !== 'seek') reqView = 'offer';
    const t = (v, l) => `<button type="button" role="tab" class="seek-tab${l.length > 18 ? ' sm' : ''} ${reqView === v ? 'on' : ''}" data-v="${v}" aria-selected="${reqView === v}"><span>${l}</span><b>${L.subs[v === 'seek' ? 0 : 1]} 0</b></button>`;
    // кнопка «Фильтры» (только жильё) стоит справа от вкладок
    const filt = (typeof isHousingRoom === 'function' && isHousingRoom(room)) ? '<button type="button" class="seek-filter" id="filtBtn" aria-label="Фильтры"><i class="fas fa-sliders"></i><span class="fbadge" hidden>0</span></button>' : '';
    const veh = room === 'trips' ? '<div class="dv-cat"><button type="button" class="dv-cat-btn" id="rqVehBtn" aria-haspopup="listbox" aria-expanded="false"><span id="rqVehLbl">Любой транспорт</span><i class="fas fa-chevron-down"></i></button><div class="dv-cat-menu" id="rqVehMenu" role="listbox" hidden></div></div>' : '';
    const fbar = room === 'trips' || room === 'work' ? `<div class="dv-svc-bar rq-fbar" id="rqFBar"><button type="button" class="dv-sbtn${rqQ ? ' on' : ''}" id="rqSBtn" aria-label="Поиск" aria-expanded="${rqQ ? 'true' : 'false'}"><i class="fas fa-magnifying-glass"></i></button>
        ${veh}</div>
        <label class="dv-sq rq-sq" id="rqSQ"${rqQ ? '' : ' hidden'}><i class="fas fa-magnifying-glass"></i><input id="rqQ" type="search" enterkeyhint="search" autocomplete="off" maxlength="40" placeholder="${room === 'trips' ? 'Куда, откуда, легковая…' : 'Должность или место'}" value="${escapeHtml(rqQ)}"></label>` : '';
    return `<div class="seek-bar" id="seekBar"><div class="seek-tabs" role="tablist">${t('offer', L.tabs[1])}${t('seek', L.tabs[0])}</div>${filt}</div>${fbar}`;
}
const dockBtnHTML = (icon, label) => `<i class="fas ${icon}"></i> ${label}`;
function cardsDockHTML(room) {
    const L = secLabels(SEC[room] ? room : 'housing');
    if (room === 'services') {
        return `<div class="cards-dock" id="cardsDock"><p class="dv-dock-hint">Морские прогулки, джипинг, экскурсии и другое</p>
            <div class="dock-actions"><button type="button" class="dock-btn main" id="dockOffer" aria-label="Добавить развлечение">${dockBtnHTML('fa-plus', L.btns[1])}</button></div></div>`;
    }
    const long = (s) => s.length > 17 ? ' nogly' : '';
    return `<div class="cards-dock" id="cardsDock">
        <div class="dock-actions">
            <button type="button" class="dock-btn seek${long(L.btns[0])}" id="dockSeek" aria-label="${L.btns[0]}: разместить запрос">${dockBtnHTML('fa-magnifying-glass', L.btns[0])}</button>
            <button type="button" class="dock-btn main${long(L.btns[1])}" id="dockOffer" aria-label="${L.btns[1]}: разместить предложение">${dockBtnHTML('fa-plus', L.btns[1])}</button>
        </div></div>`;
}

function applyReqView() {
    const msgs = document.getElementById('chatMessages');
    if (!msgs) return;
    msgs.classList.toggle('view-seek', reqView === 'seek');
    msgs.classList.toggle('view-offer', reqView === 'offer');
    document.querySelectorAll('.seek-tab').forEach(b => { const on = b.dataset.v === reqView; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    updateDockState();
    msgs.scrollTop = 0;
}

function setupCards() {
    const dock = document.getElementById('cardsDock');
    const msgs = document.getElementById('chatMessages');
    if (!dock || !msgs || dock.dataset.on) return;
    dock.dataset.on = '1';
    bindTripsFilter();
    msgs.insertAdjacentHTML('beforeend', '<div class="req-empty" id="reqEmpty" hidden></div>');
    const bar = document.getElementById('seekBar');
    if (bar) bar.addEventListener('click', (ev) => {
        const tab = ev.target.closest('.seek-tab');
        if (!tab) return;
        reqView = tab.dataset.v; applyReqView();
        if (tab.dataset.v === 'seek' && reqSection() === 'housing') showSeekTip(tab); else hideSeekTip();
    });
    dock.addEventListener('click', (ev) => {
        if (ev.target.closest('#dockSeek')) { reqSection() === 'housing' ? openRequestSheet() : openCardFlow('seek'); return; }
        if (ev.target.closest('#dockOffer')) {
            const sec = reqSection();
            if (sec === 'housing') openAdForm();                 // у хозяина с объявлениями спросит: поднять старое или создать новое
            else if (sec === 'services') openServiceEditor();            // сразу форма: название, фото, цена
            else openCardFlow('offer');
        }
    });
    msgs.addEventListener('click', (ev) => { if (ev.target.closest('.req-card')) onReqCardClick(ev); });
    watchCardsOrder(msgs);
    if (reqListSec !== reqSection() && reqCache[reqSection()]) { reqList = reqCache[reqSection()]; reqListSec = reqSection(); }
    applyReqView();
    paintRequests();
    loadRequests();
    tickCooldown();
    // кнопка «?» с подсказками есть в каждом разделе, а в первый раз подсказки показываются сами
    const head = document.querySelector('#group-screen .room-head');
    if (head && !head.querySelector('.chat-help-btn')) head.insertAdjacentHTML('beforeend', '<button type="button" class="chat-header-btn chat-help-btn" onclick="cardsTour(true)" aria-label="Подсказки"><i class="fas fa-question"></i></button>');
    if (reqSection() !== 'housing') setTimeout(() => cardsTour(false), 900);
}

// ---------- подсказки у вкладок и кнопок ----------
const CARD_TIPS = {
    housing: { seek: 'Ищете жильё? Укажите город, даты, гостей и бюджет: хозяева увидят запрос и предложат варианты.', offer: 'Сдаёте жильё? Опубликуйте объявление. Если оно уже было, можно поднять его наверх списка раз в сутки.' },
    work:    { seek: 'Ищете работу? Напишите, кем и где хотите работать, и добавьте телефон (его можно скрыть): работодатели ответят вам.', offer: 'Нужен сотрудник? Укажите зарплату от и до, как часто платите и телефон (его можно скрыть). Прежние вакансии можно опубликовать заново.' },
    trips:   { seek: 'Нужен транспорт? Укажите откуда, дату, сколько мест, тип авто, едете ли с животным и есть ли багаж.', offer: 'Едете и есть свободные места? Добавьте фото машины, тип авто, цену и телефон (его можно скрыть): пассажиры напишут вам.' },
    services:{ seek: 'Ищете, чем заняться? Напишите, что хотите: морскую прогулку, экскурсию, джип-тур.', offer: 'Проводите экскурсии, катаете на катере, возите на джипах? Добавьте карточку с фото. Прежние можно поднять.' }
};
// Настоящая карточка для подсказки: берём карточку Yugi Yugi (по слову в названии), иначе любую первую
function tipCard(kw) {
    const cards = Array.from(document.querySelectorAll('#chatMessages .req-card, #dvFeed .sv-cell'));
    const by = (c) => (c.querySelector('.sv-t-by b') || {}).textContent || '';
    const ttl = (c) => ((c.querySelector('.sv-t-title') || {}).textContent || '').toLowerCase();
    const yy = cards.filter(c => /yugi\s*yugi/i.test(by(c)));
    return yy.find(c => ttl(c).includes(kw)) || yy[0] || cards[0] || null;
}
// Подсказки показываем, когда карточки уже на экране (до 5 секунд ждём список); без карточек шаг про карточку пропускается
function tipWhenCards(run) {
    let n = 0;
    const t = setInterval(() => { if (tipCard('') || ++n > 16) { clearInterval(t); run(); } }, 300);
}
function cardsTour(force) {
    const sec = reqSection(), t = CARD_TIPS[sec];
    if (!t) return;
    const L = secLabels(sec);
    // первая подсказка — как выглядит настоящая карточка (картинка), пульсирует вкладка с предложениями
    const first = sec === 'work'
        ? { sel: '.seek-tab[data-v="offer"]', pulse: true, img: 'images/tip-work.jpg?v=3', imgRatio: '760 / 456', imgAlt: 'Пример карточки вакансии',
            title: L.tabs[1], text: 'Так выглядит вакансия: зарплата, как часто платят, телефон (его можно скрыть) и кнопка «Написать». Ищете работу? Выбирайте здесь. А работодателям пригодится вкладка «' + L.tabs[0] + '»: там те, кто ищет работу.' }
        : { sel: '.seek-tab[data-v="offer"]', pulse: true, img: 'images/tip-trips.jpg?v=2', imgRatio: '760 / 859', imgAlt: 'Пример карточки водителя',
            title: L.tabs[1], text: 'Так выглядит предложение водителя: фото машины, маршрут, цена, тип авто и пометки «с животным» и «багаж». Тап по карточке раскрывает описание, сердце добавляет в избранное. Нужен транспорт? Выбирайте здесь. А водителям пригодится вкладка «' + L.tabs[0] + '»: там те, кто ищет поездку.' };
    if (first.img) { try { new Image().src = first.img; } catch (_) {} }
    const filt = { sel: '#rqFBar', title: 'Поиск и тип автомобиля', text: 'Лупа ищет по маршруту и словам. Меню «Любой транспорт» оставляет только легковые, минивены, микроавтобусы или автобусы.' };
    runTour('cards-' + sec + '5', sec === 'services' ? [
        { sel: '#dockOffer', title: 'Кнопка «' + L.btns[1] + '»', text: 'Катаете на катере, водите экскурсии, возите на джипах? Нажмите, заполните форму с фото и ценой: карточку увидят все.' }
    ] : [
        helpStep(),
        first,
        ...(sec === 'trips' ? [filt] : []),
        { sel: '#dockSeek', title: 'Кнопка «' + L.btns[0] + '»', text: t.seek },
        { sel: '#dockOffer', title: 'Кнопка «' + L.btns[1] + '»', text: t.offer }
    ], force);
}

const _openGroupForReq = openGroup;
openGroup = function () { const r = _openGroupForReq.apply(this, arguments); setTimeout(setupCards, 0); return r; };

// ---------- действия на карточке ----------
function onReqCardClick(ev) {
    const pic = ev.target.closest('.req-card .rq-gal img, .req-card .sv-slides img[data-ph]');
    if (pic) {
        const c = pic.closest('.req-card'), rr = c && (reqList.find(x => x.id === c.dataset.rid) || myReqs.find(x => x.id === c.dataset.rid));
        if (rr) openCarPhotos(rr, Number(pic.dataset.ph) || 0);
        return;
    }
    const po = ev.target.closest('.req-card [data-ph-open]');
    if (po) { const c = po.closest('.req-card'), rr = c && (reqList.find(x => x.id === c.dataset.rid) || myReqs.find(x => x.id === c.dataset.rid)); if (rr) openCarPhotos(rr, 0); return; }
    const cardEl = ev.target.closest('.req-card');
    if (cardEl && cardEl.classList.contains('rq-sv') && !ev.target.closest('button, a, .sv-t-who, .sv-t-btns')) {
        cardEl.classList.toggle('rq-open'); const tx = cardEl.querySelector('.req-text'); if (tx) tx.classList.toggle('open', cardEl.classList.contains('rq-open')); return;
    }
    const tx = ev.target.closest('.req-card .req-text');
    if (tx) { tx.classList.toggle('open'); return; }
    const btn = ev.target.closest('button[data-act]');
    const card = ev.target.closest('.req-card');
    if (!btn || !card) return;
    const r = reqList.find(x => x.id === card.dataset.rid) || myReqs.find(x => x.id === card.dataset.rid);
    if (!r) return;
    const act = btn.dataset.act;
    if (act === 'group') { addReqToGroup(r.id); return; }
    if (act === 'write') { openOfferSheet(r); return; }
    if (act === 'options') { openOptionsSheet(r); return; }
    if (act === 'write-dm' && !isHousingReq(r)) {
        startDm(r.ownerName, { id: 'req_' + r.id.slice(2, 30), title: (r.kind === 'offer' ? 'Предложение: ' : 'Запрос: ') + (r.title || '') },
            `Здравствуйте! По вашей карточке «${r.title || ''}»: `);
        return;
    }
    if (act === 'write-dm') {
        const dates = r.dateFrom ? ' на ' + fmtShortDate(r.dateFrom) + (r.dateTo ? '–' + fmtShortDate(r.dateTo) : '') : '';
        startDm(r.ownerName, { id: 'req_' + r.id.slice(2, 30), title: 'Запрос: ' + (r.city || 'жильё') + dates },
            `Здравствуйте! Видел ваш запрос${r.city ? ' (' + r.city + ')' : ''}${dates}. Могу предложить жильё: `);
    } else if (act === 'edit') openRequestSheet(r);
    else if (act === 'notify') {
        const on = r.notify === false;
        apiPost(`/api/requests/${encodeURIComponent(r.id)}/notify`, { on }).then(d => {
            if (!d.ok) { showToast(d.message || 'Не удалось изменить'); return; }
            showToast(on ? 'Сообщим, когда появится подходящее жильё' : 'Уведомления по этому запросу выключены');
            loadRequests(refreshMyRequests);
        }).catch(() => showToast('Нет связи с сервером'));
    }
    else if (act === 'delete') {
        if (!btn.classList.contains('sure')) {          // первое нажатие просит подтвердить
            btn.classList.add('sure'); btn.querySelector('span').textContent = 'Точно удалить?';
            setTimeout(() => { if (btn.isConnected) { btn.classList.remove('sure'); btn.querySelector('span').textContent = 'Удалить'; } }, 3000);
            return;
        }
        btn.disabled = true;
        fetch(`${SERVER_URL}/api/requests/${encodeURIComponent(r.id)}`, { method: 'DELETE', headers: reqAuthHeaders() }).then(x => x.json()).then(d => {
            if (!d.ok) { btn.disabled = false; showToast(d.message || 'Не удалось удалить'); return; }
            reqList = reqList.filter(x => x.id !== r.id); myReqs = myReqs.filter(x => x.id !== r.id);
            showToast('Удалено'); paintRequests(); loadRequests(refreshMyRequests);
        }).catch(() => { btn.disabled = false; showToast('Нет связи с сервером'); });
    }
    else if (act === 'found' || act === 'closed') {
        fetch(`${SERVER_URL}/api/requests/${encodeURIComponent(r.id)}/status`, { method: 'POST', headers: reqAuthHeaders(), body: JSON.stringify({ status: act }) })
            .then(x => x.json()).then(d => {
                if (!d.ok) { showToast(d.message || 'Не удалось изменить'); return; }
                showToast(act === 'found' ? 'Отлично! Запрос отмечен как найденный' : 'Запрос закрыт');
                loadRequests(refreshMyRequests);
            }).catch(() => showToast('Нет связи с сервером'));
    }
}

// «До моря» в запросе: метры (0 — любое). Считает сервер по координатам объявления.
const SEA_OPTS = [[0, 'Любое'], [100, 'до 100 м'], [500, 'до 500 м'], [1000, 'до 1 км'], [2000, 'до 2 км']];
const seaLabel = (v) => (Number(v) >= 1000 ? Number(v) / 1000 + ' км' : Number(v) + ' м');

// ---------- форма запроса ----------
function openRequestSheet(edit) {
    if (edit && edit.id && !isHousingReq(edit)) { openCardSheet(edit.kind, edit); return; }
    loginRequired(() => {
        reqEditing = edit && edit.id ? edit : null;
        const e = escapeHtml, r = reqEditing || (edit && typeof edit === 'object' ? edit : {});   // без id это заготовка («Публиковать снова»)
        const catOpts = REQ_CATS.map(([v, l]) => `<option value="${v}" ${(r.category || (typeof currentRoom === 'string' && currentRoom.startsWith('housing-') && housingCatByRoom(currentRoom).id) || '') === v ? 'selected' : ''}>${l}</option>`).join('');
        openSheet(reqEditing ? 'Изменить запрос' : 'Хочу снять жильё', `
            <p class="seek-note"><i class="fas fa-circle-info"></i><span>${SEEK_TIP} Запрос живёт 14 дней.</span></p>
            <label class="field"><span>Что ищете</span><select id="rqCat">${catOpts}</select></label>
            <label class="field"><span>Город</span><textarea id="rqCity" rows="1" maxlength="60" placeholder="Например: Адлер">${e(r.city || (r.id ? '' : 'Архипо-Осиповка'))}</textarea></label>
            <label class="field"><span>Район (необязательно)</span><textarea id="rqDistrict" rows="1" maxlength="60" placeholder="Например: ближе к морю">${e(r.district || '')}</textarea></label>
            <div class="f-h">До моря</div>
            <div class="chip-row" id="rqSea">${SEA_OPTS.map(([v, l]) => `<button type="button" class="chip chip-toggle ${(Number(r.sea) || 0) === v ? 'on' : ''}" data-sea="${v}">${l}</button>`).join('')}</div>
            <div class="rq-row"><label class="field"><span>Заезд</span><input id="rqFrom" type="date" min="${todayISO()}" value="${e(r.dateFrom || '')}"></label>
            <label class="field"><span>Выезд</span><input id="rqTo" type="date" min="${todayISO()}" value="${e(r.dateTo || '')}"></label></div>
            <div class="rq-row"><label class="field"><span>Гостей</span><input id="rqGuests" type="number" inputmode="numeric" min="1" max="30" value="${r.guests || ''}"></label>
            <label class="field"><span>Бюджет, ₽/сутки</span><input id="rqBudget" type="number" inputmode="numeric" min="1" value="${r.budget || ''}"></label></div>
            <label class="rq-pets"><input type="checkbox" id="rqPets" ${r.pets ? 'checked' : ''}><span><i class="fas fa-paw"></i> Еду с животными</span></label>
            <label class="field"><span>Пожелания</span><textarea id="rqText" maxlength="300" rows="3" placeholder="Например: недалеко от моря, рядом магазин">${e(r.text || '')}</textarea></label>
            <div class="auth-error" id="rqErr"></div>
            <button class="primary-btn wide-btn" id="rqSend"></button>`, (el) => {
            const btn = el.querySelector('#rqSend'), err = el.querySelector('#rqErr');
            const label = () => {
                const w = reqEditing ? 0 : cooldownLeft();
                btn.disabled = w > 0;
                btn.innerHTML = w > 0 ? `Следующий запрос через ${fmtCountdown(w)}` : (reqEditing ? '<i class="fas fa-check"></i> Сохранить' : '<i class="fas fa-paper-plane"></i> Опубликовать запрос');
            };
            label();
            const t = setInterval(() => { if (!document.body.contains(btn)) { clearInterval(t); return; } label(); }, 500);
            // «до моря»: выбранный вариант запоминаем и отправляем на сервер
            let sea = Number(r.sea) || 0;
            const seaBox = el.querySelector('#rqSea');
            if (seaBox) seaBox.addEventListener('click', (ev) => {
                const b = ev.target.closest('[data-sea]');
                if (!b) return;
                sea = Number(b.dataset.sea) || 0;
                seaBox.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === b));
            });
            let previewOk = false;
            btn.addEventListener('click', () => {
                const v = (id) => el.querySelector(id).value.trim();
                const from = v('#rqFrom'), to = v('#rqTo');
                if (to && !from) { err.textContent = 'Укажите дату заезда'; return; }
                if (from && to && to < from) { err.textContent = 'Выезд раньше заезда'; return; }
                if (!reqEditing && !previewOk && typeof cardPreview === 'function') {
                    cardPreview('request', { kind: 'seek', section: 'housing', category: v('#rqCat'), city: v('#rqCity'), district: v('#rqDistrict'), dateFrom: from, dateTo: to, guests: v('#rqGuests'), budget: v('#rqBudget'), pets: el.querySelector('#rqPets').checked, sea, text: v('#rqText') }, () => { previewOk = true; btn.click(); });
                    return;
                }
                previewOk = false;
                err.textContent = '';
                btn.disabled = true;
                const body = { category: v('#rqCat'), city: v('#rqCity'), district: v('#rqDistrict'), dateFrom: from, dateTo: to, guests: v('#rqGuests'), budget: v('#rqBudget'), pets: el.querySelector('#rqPets').checked, sea, text: v('#rqText') };
                if (rqForceNext) { body.force = true; rqForceNext = false; }
                const url = reqEditing ? `${SERVER_URL}/api/requests/${encodeURIComponent(reqEditing.id)}` : `${SERVER_URL}/api/requests`;
                fetch(url, { method: 'POST', headers: reqAuthHeaders(), body: JSON.stringify(body) }).then(async (x) => {
                    let d = null; try { d = await x.json(); } catch (_) {}
                    if (x.status === 401) { clearSession(); err.textContent = 'Сессия истекла. Войдите снова.'; return; }
                    if (!d || !d.ok) {
                        if (d && d.code === 'REQUEST_WAIT') setCooldown(d.wait || 60);
                        if (!publishError(d, { force: () => { rqForceNext = true; btn.click(); } })) err.textContent = (d && d.message) || 'Не удалось отправить';
                        label();
                        return;
                    }
                    if (!reqEditing) setCooldown(d.cooldown || 60);
                    closeSheet();
                    showToast(reqEditing ? 'Запрос обновлён' : (d.matches ? 'Мы нашли ' + d.matches + ' ' + plural(d.matches, 'вариант', 'варианта', 'вариантов') + ' под ваш запрос' : (d.similar ? 'Точных вариантов нет, но есть ' + d.similar + ' в других типах жилья' : 'Запрос опубликован. Хозяева его увидят')));
                    if (reqEditing) { applyReqView(); loadRequests(refreshMyRequests); }
                    else { refreshMyRequests(); pubShowInFeed({ section: 'housing', kind: 'seek', rid: d.request && d.request.id }); }
                    // после публикации сразу показываем найденные варианты во всплывающем окне
                    if (!reqEditing && (d.matches || d.similar)) setTimeout(() => openOptionsSheet(d.request), 350);
                    else if (!reqEditing) setTimeout(() => openNoMatchSheet(), 350);
                }).catch(() => { err.textContent = 'Нет связи с сервером'; label(); });
            });
        });
    });
}


// фото автомобиля уходит на сервер отдельным файлом (как фото в личных сообщениях), в карточке хранится только его номер
function dataUrlToBlob(d) {
    const m = /^data:([^;]+);base64,(.*)$/.exec(d), bin = atob(m[2]), a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return new Blob([a], { type: m[1] });
}
async function uploadCarPhoto(blob) {
    if (!getToken()) throw new Error('Войдите в аккаунт');
    let up, d = null;
    try { up = await fetch(`${SERVER_URL}/api/media/video?kind=photo`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg', Authorization: 'Bearer ' + getToken() }, body: blob }); }
    catch (_) { throw new Error('Нет связи с сервером'); }
    try { d = await up.json(); } catch (_) {}
    if (!up.ok || !d || !d.ok || !MEDIA_ID_RE.test(String(d.id))) {
        throw new Error(up.status === 413 ? 'Фото слишком большое' : up.status === 429 ? 'Слишком много загрузок. Подождите немного.' : up.status === 401 ? 'Сессия истекла. Войдите снова.' : 'Не удалось загрузить фото');
    }
    return d.id;
}

// ---------- форма карточки «Ищу / Предлагаю» для работы, поездок и вещей ----------
function openCardSheet(kind, edit, prefill) {
    loginRequired(() => {
        const r = edit && edit.id ? edit : null;
        const section = r ? r.section : reqSection();
        const sec = SEC[section];
        if (!sec) return;
        kind = kind === 'offer' ? 'offer' : 'seek';
        const carOn = section === 'trips' && kind === 'offer';
        const tripsOn = section === 'trips', work = section === 'work', salOn = work && kind === 'offer', phoneOn = work || (section === 'trips' && kind === 'offer');
        const cfg = sec[kind], e = escapeHtml, v0 = r || (prefill ? { ...prefill, dateFrom: prefill.dateFrom && prefill.dateFrom >= todayISO() ? prefill.dateFrom : '' } : {});
        openSheet(r ? 'Изменить карточку' : cfg.head, `
            <p class="auth-note" style="margin:0 4px 12px">Карточка 7 дней в ленте. Поднять её в топ можно за поднятие от друзей. Потом она уходит в «Снято», и её можно вернуть в ленту. Откликаются личным сообщением.</p>
            <label class="field"><span>Заголовок</span><textarea id="cdTitle" rows="1" maxlength="80" placeholder="${e(cfg.ph)}">${e(v0.title || '')}</textarea></label>
            <label class="field addr-field"><span>Город или место (необязательно)</span><textarea id="cdCity" rows="1" maxlength="60" placeholder="Улица и дом">${e(v0.city || (r ? '' : 'Архипо-Осиповка, '))}</textarea><div class="addr-sug" data-addr-sug hidden></div></label>
            <div class="addr-tools"><button type="button" class="ghost-btn small" data-addr-map><i class="fas fa-map-location-dot"></i> Указать точку на карте</button><span class="pick-dist" id="cdPointTip"></span></div>
            ${sec.date ? `<div class="rq-row"><label class="field"><span>${sec.date}</span><input id="cdDate" type="date" min="${todayISO()}" value="${e(v0.dateFrom || '')}"></label>
            <label class="field"><span>${sec.seats}</span><input id="cdSeats" type="number" inputmode="numeric" min="1" max="30" value="${v0.guests || ''}"></label></div>` : ''}
            ${salOn ? `<div class="rq-row" id="cdSalBox"><label class="field"><span>Зарплата от, ₽</span><input id="cdSalFrom" type="number" inputmode="numeric" min="1" value="${v0.salaryFrom || ''}" ${v0.negotiable ? 'disabled' : ''}></label>
            <label class="field"><span>до, ₽</span><input id="cdSalTo" type="number" inputmode="numeric" min="1" value="${v0.salaryTo || ''}" ${v0.negotiable ? 'disabled' : ''}></label></div>
            <div class="field"><span>Как часто платите</span><div class="rq-pay" id="cdPay">${[['daily', 'Ежедневно'], ['weekly', 'Раз в неделю'], ['biweekly', 'Раз в две недели'], ['monthly', 'Раз в месяц']].map(([k, t]) => `<button type="button" data-pp="${k}" class="${v0.payPeriod === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>`
            : (tripsOn && kind === 'seek' ? '' : `<label class="field" id="cdPriceBox"><span>${sec.price}</span><input id="cdPrice" type="number" inputmode="numeric" min="1" value="${v0.budget || ''}" ${v0.negotiable ? 'disabled placeholder="Цена договорная"' : ''}></label>`)}
            ${section !== 'services' ? `<label class="watch-top neg-row"><span><i class="fas fa-handshake"></i> Цена договорная</span><input type="checkbox" id="cdNeg" ${v0.negotiable ? 'checked' : ''}><i class="pref-sw"></i></label>` : ''}
            ${tripsOn ? `<div class="field"><span>Тип автомобиля</span><div class="rq-pay rq-veh" id="cdVeh">${Object.entries(RQ_VEH).map(([k, [l, ic]]) => `<button type="button" data-veh="${k}" class="${v0.vehicle === k ? 'on' : ''}"><i class="fas ${ic}"></i> ${l}</button>`).join('')}</div></div>
            <label class="watch-top neg-row"><span><i class="fas fa-paw"></i> ${kind === 'seek' ? 'Еду с животным' : 'Можно с животным'}</span><input type="checkbox" id="cdAnimal" ${v0.animal ? 'checked' : ''}><i class="pref-sw"></i></label>
            <label class="watch-top neg-row"><span><i class="fas fa-suitcase-rolling"></i> ${kind === 'seek' ? 'Есть багаж' : 'Можно с багажом'}</span><input type="checkbox" id="cdLuggage" ${v0.luggage ? 'checked' : ''}><i class="pref-sw"></i></label>` : ''}
            ${phoneOn ? `<label class="field"><span>Телефон (необязательно)</span><input id="cdPhone" type="tel" inputmode="tel" maxlength="30" placeholder="+7 900 123-45-67" value="${e(v0.phone || '')}"></label>
            <label class="watch-top neg-row"><span><i class="fas fa-eye-slash"></i> Скрыть номер от других</span><input type="checkbox" id="cdHidePhone" ${v0.hidePhone ? 'checked' : ''}><i class="pref-sw"></i></label>` : ''}
            ${carOn ? `<div class="field"><span>Фото автомобиля (до 3, необязательно)</span><div class="photo-grid sv-photo-grid rq-photo-grid" id="cdPhotos"></div><input type="file" id="cdFile" accept="image/*" multiple hidden><small class="rq-photo-hint">Первое фото видно на карточке, остальные листаются пальцем.</small></div>` : ''}
            <label class="field"><span>Подробности</span><textarea id="cdText" maxlength="300" rows="3">${e(v0.text || '')}</textarea></label>
            <div class="auth-error" id="cdErr"></div>
            <button class="primary-btn wide-btn" id="cdSend"></button>`, (el) => {
            const btn = el.querySelector('#cdSend'), err = el.querySelector('#cdErr');
            // адрес с подсказками и картой — как в объявлении жилья; точка нужна тем, кто поедет или придёт на место
            let coords = Array.isArray(v0.coords) && v0.coords.length === 2 ? v0.coords.slice() : null;
            addrPickerInit({
                input: el.querySelector('#cdCity'), root: el, coords,
                onPoint: (c, name, keepText) => {
                    coords = c;
                    const cityEl = el.querySelector('#cdCity');
                    if (cityEl && name && !keepText) { cityEl.value = name; if (typeof autoGrowField === 'function') autoGrowField(cityEl); }
                    const tip = el.querySelector('#cdPointTip');
                    if (tip) tip.innerHTML = '<i class="fas fa-circle-check"></i> Точка отмечена';
                }
            });
            const label = () => {
                const w = r ? 0 : cooldownLeft();
                btn.disabled = w > 0;
                btn.innerHTML = w > 0 ? `Следующая карточка через ${fmtCountdown(w)}` : (r ? '<i class="fas fa-check"></i> Сохранить' : '<i class="fas fa-paper-plane"></i> Опубликовать');
            };
            label();
            const t = setInterval(() => { if (!document.body.contains(btn)) { clearInterval(t); return; } label(); }, 500);
            // фото автомобиля: сжимаем на телефоне и загружаем сразу, в карточку уходят только номера файлов
            const carSrc = r || prefill;      // при «Опубликовать снова» фото прежней карточки подтягиваются
            let payPeriod = salOn ? (v0.payPeriod || '') : '';
            const payBox = el.querySelector('#cdPay');
            if (payBox) payBox.addEventListener('click', (ev) => {
                const b = ev.target.closest('[data-pp]'); if (!b) return;
                payPeriod = payPeriod === b.dataset.pp ? '' : b.dataset.pp;           // повторное нажатие снимает выбор
                payBox.querySelectorAll('[data-pp]').forEach(x => x.classList.toggle('on', x.dataset.pp === payPeriod));
            });
            let vehicle = tripsOn ? (v0.vehicle || '') : '';
            const vehBox = el.querySelector('#cdVeh');
            if (vehBox) vehBox.addEventListener('click', (ev) => {
                const b = ev.target.closest('[data-veh]'); if (!b) return;
                vehicle = vehicle === b.dataset.veh ? '' : b.dataset.veh;
                vehBox.querySelectorAll('[data-veh]').forEach(x => x.classList.toggle('on', x.dataset.veh === vehicle));
            });
            const cars = carOn && carSrc && Array.isArray(carSrc.photos) ? carSrc.photos.filter(id => MEDIA_ID_RE.test(String(id))).slice(0, 3).map(id => ({ id, src: carUrl(id) })) : [];
            let uploading = 0;
            const grid = el.querySelector('#cdPhotos'), file = el.querySelector('#cdFile');
            const paintCars = () => {
                if (!grid) return;
                grid.innerHTML = cars.map((c, i) => `<div class="photo-tile ${i === 0 ? 'cover' : ''}"><img src="${e(c.src)}" alt=""><button type="button" data-del="${i}" aria-label="Убрать фото"><i class="fas fa-xmark"></i></button></div>`).join('')
                    + (uploading ? '<div class="photo-tile rq-up"><i class="fas fa-spinner fa-spin"></i></div>' : '')
                    + (cars.length + uploading < 3 ? '<button type="button" class="photo-add"><i class="fas fa-camera"></i><span>Добавить</span></button>' : '');
            };
            if (grid) {
                paintCars();
                grid.addEventListener('click', (ev) => {
                    const del = ev.target.closest('[data-del]');
                    if (del) { cars.splice(Number(del.dataset.del), 1); paintCars(); return; }
                    if (ev.target.closest('.photo-add')) file.click();
                });
                file.addEventListener('change', async () => {
                    const list = Array.from(file.files || []).slice(0, 3 - cars.length - uploading);
                    file.value = '';
                    for (const f of list) {
                        uploading++; paintCars(); btn.disabled = true; err.textContent = '';
                        try {
                            const data = await carPhotoShrink(f);
                            const id = await uploadCarPhoto(dataUrlToBlob(data));
                            cars.push({ id, src: data });
                        } catch (x) { err.textContent = x && x.message && x.message !== 'big' ? x.message : 'Не удалось обработать фото'; }
                        uploading--; paintCars(); label();
                    }
                });
            }
            const neg = el.querySelector('#cdNeg'), priceInp = el.querySelector('#cdPrice');
            if (neg) neg.addEventListener('change', () => {
                if (priceInp) {
                    priceInp.disabled = neg.checked;
                    priceInp.placeholder = neg.checked ? 'Цена договорная' : '';
                    if (neg.checked) priceInp.value = '';
                }
                el.querySelectorAll('#cdSalFrom, #cdSalTo').forEach(i => { i.disabled = neg.checked; if (neg.checked) i.value = ''; });
            });
            let previewOk = false;
            btn.addEventListener('click', () => {
                const v = (id) => { const n = el.querySelector(id); return n ? n.value.trim() : ''; };
                if (uploading) { err.textContent = 'Подождите, фото загружается'; return; }
                if (!v('#cdTitle')) { err.textContent = 'Напишите заголовок'; return; }
                if (salOn && v('#cdSalFrom') && v('#cdSalTo') && Number(v('#cdSalTo')) < Number(v('#cdSalFrom'))) { err.textContent = 'Зарплата «до» не может быть меньше «от»'; return; }
                if (!r && !previewOk && typeof cardPreview === 'function') {
                    cardPreview('request', { section, kind, title: v('#cdTitle'), city: v('#cdCity'), dateFrom: v('#cdDate'), guests: v('#cdSeats'), budget: v('#cdPrice'), negotiable: !!(neg && neg.checked), text: v('#cdText'), photos: carOn ? cars.map(c => c.id) : undefined,
                        vehicle: tripsOn ? vehicle : '', animal: !!(el.querySelector('#cdAnimal') || {}).checked, luggage: !!(el.querySelector('#cdLuggage') || {}).checked,
                        phone: phoneOn && !(el.querySelector('#cdHidePhone') || {}).checked ? v('#cdPhone') : '', hidePhone: false,
                        salaryFrom: salOn ? v('#cdSalFrom') : undefined, salaryTo: salOn ? v('#cdSalTo') : undefined, payPeriod: salOn ? payPeriod : undefined }, () => { previewOk = true; btn.click(); });
                    return;
                }
                previewOk = false;
                err.textContent = '';
                btn.disabled = true;
                const body = { section, kind, title: v('#cdTitle'), city: v('#cdCity'), dateFrom: v('#cdDate'), guests: v('#cdSeats'), budget: v('#cdPrice'), negotiable: !!(neg && neg.checked), text: v('#cdText'), coords };
                if (rqForceNext) { body.force = true; rqForceNext = false; }
                if (carOn) body.photos = cars.map(c => c.id);
                if (tripsOn) { body.vehicle = vehicle; body.animal = !!(el.querySelector('#cdAnimal') || {}).checked; body.luggage = !!(el.querySelector('#cdLuggage') || {}).checked; }
                if (phoneOn) { body.phone = v('#cdPhone'); body.hidePhone = !!(el.querySelector('#cdHidePhone') || {}).checked; }
                if (salOn) { body.salaryFrom = v('#cdSalFrom'); body.salaryTo = v('#cdSalTo'); body.payPeriod = payPeriod; delete body.budget; }
                const url = r ? `${SERVER_URL}/api/requests/${encodeURIComponent(r.id)}` : `${SERVER_URL}/api/requests`;
                fetch(url, { method: 'POST', headers: reqAuthHeaders(), body: JSON.stringify(body) }).then(async (x) => {
                    let d = null; try { d = await x.json(); } catch (_) {}
                    if (x.status === 401) { clearSession(); err.textContent = 'Сессия истекла. Войдите снова.'; return; }
                    if (!d || !d.ok) {
                        if (d && d.code === 'REQUEST_WAIT') setCooldown(d.wait || 60);
                        if (!publishError(d, { force: () => { rqForceNext = true; btn.click(); } })) err.textContent = (d && d.message) || 'Не удалось отправить';
                        label();
                        return;
                    }
                    if (!r) setCooldown(d.cooldown || 60);
                    closeSheet();
                    showToast(d.held ? d.message : (r ? 'Карточка обновлена' : 'Карточка опубликована'));
                    if (r) loadRequests(refreshMyRequests);
                    else if (d.held) refreshMyRequests();
                    else { refreshMyRequests(); pubShowInFeed({ section: section, kind, rid: d.request && d.request.id }); }
                }).catch(() => { err.textContent = 'Нет связи с сервером'; label(); });
            });
        });
    });
}

// ---------- мои запросы (в профиле) ----------
let myReqs = [];
function refreshMyRequests() {
    if (!getToken()) { myReqs = []; paintMyRequests(); return; }
    fetch(`${SERVER_URL}/api/requests?mine=1&status=all`, { headers: { Authorization: 'Bearer ' + getToken() } }).then(r => r.json()).then(d => {
        if (d && d.ok) { myReqs = d.requests; if (typeof d.cooldown === 'number') setCooldown(d.cooldown); paintMyRequests(); }
    }).catch(() => {});
}
// строка «моей карточки»: карточка и кнопка удаления под ней (используется в окне запросов и на вкладке «Мои публикации»)
const myReqRow = (r) => `<div class="req-row">${reqCardHTML(r)}<button type="button" class="req-del" data-del="${escapeHtml(r.id)}" aria-label="Удалить запрос"><i class="fas fa-trash"></i><span>Удалить</span></button></div>`;
function paintMyRequests() {
    const act = myReqs.filter(r => r.status === 'active');
    const cnt = document.getElementById('rowReqCount');
    if (cnt) { cnt.hidden = !act.length; cnt.textContent = String(act.length); }
    if (typeof paintPubs === 'function') paintPubs();
    const box = document.getElementById('myReqBox');
    if (!box) return;
    if (!myReqs.length) { box.innerHTML = '<div class="req-empty"><i class="fas fa-magnifying-glass"></i><b>Запросов пока нет</b><span>Нажмите «Хочу снять» в разделе «Жильё»: хозяева увидят запрос, а подходящее жильё мы найдём сами.</span></div>'; return; }
    const hist = myReqs.filter(r => r.status !== 'active');
    const row = myReqRow;
    box.innerHTML = (act.length ? '<div class="opt-sec">Активные</div>' + act.map(row).join('') : '')
        + (hist.length ? '<div class="opt-sec" style="margin-top:8px">История</div>' + hist.slice(0, 15).map(row).join('') : '');
}

function onMyReqBoxClick(ev) {
        const del = ev.target.closest('.req-del');
        if (del) {
            if (!del.classList.contains('sure')) {      // первое нажатие — просим подтвердить
                del.classList.add('sure'); del.querySelector('span').textContent = 'Точно?';
                setTimeout(() => { if (del.isConnected) { del.classList.remove('sure'); del.querySelector('span').textContent = 'Удалить'; } }, 3000);
                return;
            }
            del.disabled = true;
            fetch(`${SERVER_URL}/api/requests/${encodeURIComponent(del.dataset.del)}`, { method: 'DELETE', headers: reqAuthHeaders() }).then(r => r.json()).then(d => {
                if (!d.ok) { del.disabled = false; showToast(d.message || 'Не удалось удалить'); return; }
                myReqs = myReqs.filter(x => x.id !== del.dataset.del);
                paintMyRequests(); showToast('Запрос удалён'); loadRequests();
            }).catch(() => { del.disabled = false; showToast('Нет связи с сервером'); });
            return;
        }
        const btn = ev.target.closest('button[data-act]'), card = ev.target.closest('.req-card');
        if (!btn || !card) return;
        const r = myReqs.find(x => x.id === card.dataset.rid); if (!r) return;
        if (btn.dataset.act === 'edit') openRequestSheet(r); else onReqCardClick(ev);
}

function openMyRequests() {
    loginRequired(() => {
        openSheet('Мои запросы', `<div id="myReqBox" class="req-mine"><p class="opt-empty">Загружаю…</p></div>
            <button class="primary-btn wide-btn" id="myReqAdd" style="margin-top:12px"><i class="fas fa-magnifying-glass"></i> Хочу снять</button>`, (el) => {
            paintMyRequests(); refreshMyRequests();
            el.querySelector('#myReqAdd').onclick = () => openRequestSheet();
            el.querySelector('#myReqBox').addEventListener('click', onMyReqBoxClick);
        });
    });
}

// ---------- счётчик объявлений («Сегодня опубликовано: 2 из 3») ----------
function loadQuota(cb) {
    if (!getToken()) return;
    fetch(`${SERVER_URL}/api/listings/quota`, { headers: { Authorization: 'Bearer ' + getToken() } }).then(r => r.json()).then(d => { if (d && d.ok) cb(d.quota); }).catch(() => {});
}
const quotaText = (q) => q.left > 0 ? `Сегодня осталось публикаций: ${q.left} из ${q.limit}` : `На сегодня лимит исчерпан (${q.limit} из ${q.limit}). Новые — завтра или после приглашения друга (Профиль → Мои друзья). Править можно всегда`;

const _openAdFormQuota = openAdForm;
openAdForm = function () {
    _openAdFormQuota.apply(this, arguments);
    const sp = document.querySelector('#form-screen .form-save-space');
    if (sp && getToken()) {
        sp.insertAdjacentHTML('beforebegin', '<div class="quota-line" id="quotaLineForm"></div>');
        loadQuota((q) => { const el = document.getElementById('quotaLineForm'); if (el) { el.textContent = quotaText(q) + (q.left > 0 ? '. Правка не расходует лимит' : ''); el.classList.toggle('full', q.left === 0); } });
    }
};

// ---------- таймер ----------
function tickCooldown() {
    clearInterval(reqTicker);
    const paint = () => {
        const w = cooldownLeft();
        const housing = ['housing', 'services'].includes(reqSection());     // у объявлений и услуг своего таймера нет
        const seek = document.getElementById('dockSeek'), offer = document.getElementById('dockOffer'), L = secLabels();
        if (seek) seek.innerHTML = w > 0 ? `<i class="fas fa-clock"></i> ${fmtCountdown(w)}` : dockBtnHTML('fa-magnifying-glass', L.btns[0]);
        // у жилья «Сдаю» — обычное объявление, у него своего таймера нет
        if (offer) offer.innerHTML = (w > 0 && !housing) ? `<i class="fas fa-clock"></i> ${fmtCountdown(w)}` : dockBtnHTML('fa-plus', L.btns[1]);
        if (w <= 0) clearInterval(reqTicker);
    };
    paint();
    if (cooldownLeft() > 0) reqTicker = setInterval(paint, 500);
}

// ---------- обновление в реальном времени ----------
const _onSocialEventReq = onSocialEvent;
onSocialEvent = function (ev, d) {
    if (ev === 'request-changed') { clearTimeout(onSocialEvent._rt); onSocialEvent._rt = setTimeout(() => { if (document.getElementById('cardsDock')) loadRequests(); if (document.getElementById('myReqBox') || document.getElementById('pubBody')) refreshMyRequests(); if (document.getElementById('matchReqBox') || document.getElementById('rowMatch')) refreshMatchingRequests(); }, 400); return; }
    return _onSocialEventReq.apply(this, arguments);
};


// ============================================
// АВТОПОДБОР: варианты для арендатора и «Подходящие арендаторы» для хозяина
// ============================================
const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return (m > 10 && m < 15) ? c : k === 1 ? a : (k > 1 && k < 5) ? b : c; };
const apiGet = (path) => fetch(SERVER_URL + path, { headers: { Authorization: 'Bearer ' + getToken() } }).then(r => r.json());
const apiPost = (path, body) => fetch(SERVER_URL + path, { method: 'POST', headers: reqAuthHeaders(), body: JSON.stringify(body || {}) }).then(r => r.json());

function listingMiniHTML(l, btns) {
    const e = escapeHtml;
    return `<div class="opt-card" data-lid="${e(l.id)}"><div class="opt-thumb" style="${l.thumb ? 'background-image:url(' + e(l.thumb) + ')' : ''}"></div>
        <div class="opt-info"><b>${e(l.title)}</b><small>${e(l.price || '')}${l.location ? ' · ' + e(l.location) : ''}</small>
        <div class="opt-btns">${btns}</div></div></div>`;
}

// --- арендатор: предложения хозяев и подходящее жильё ---
function openOptionsSheet(r) {
    openSheet('Варианты под ваш запрос', '<div id="optBox"><p class="opt-empty">Загружаю…</p></div>', (el) => {
        const box = el.querySelector('#optBox');
        Promise.all([apiGet(`/api/requests/${encodeURIComponent(r.id)}/offers`), apiGet(`/api/requests/${encodeURIComponent(r.id)}/matches`)]).then(([o, m]) => {
            if (!o.ok || !m.ok) { box.innerHTML = '<p class="opt-empty">Не удалось загрузить</p>'; return; }
            const offered = new Set(o.offers.map(x => x.listing.id));
            const offHTML = o.offers.length ? o.offers.map(x => listingMiniHTML(x.listing,
                `<button class="main" data-a="view">Посмотреть</button><button data-a="dm" data-owner="${escapeHtml(x.ownerName)}">Начать диалог</button><button data-a="no" data-oid="${escapeHtml(x.id)}">Не подходит</button>`)).join('') : '<p class="opt-empty">Предложений от хозяев пока нет</p>';
            const rest = m.listings.filter(l => !offered.has(l.id));
            const matHTML = rest.length ? rest.map(l => listingMiniHTML(l, `<button class="main" data-a="view">Посмотреть</button><button data-a="dm" data-owner="${escapeHtml(l.owner.name)}">Написать</button>`)).join('') : '<p class="opt-empty">Подходящего жилья пока нет. Как только хозяева опубликуют объявление, оно появится здесь</p>';
            const catName = Object.fromEntries(REQ_CATS);
            const alike = (m.similar || []).filter(l => !offered.has(l.id));
            const alikeHTML = alike.length ? `<div class="opt-sec" style="margin-top:14px">Другие типы жилья: ${alike.length}</div>
                <p class="opt-note">Подходят по цене, числу гостей, датам${r.pets ? ' и животным' : ''}. Не совпадает только тип${r.category ? ': вы искали «' + escapeHtml(catName[r.category] || '') + '»' : ''}.</p>` +
                alike.map(l => listingMiniHTML({ ...l, price: (catName[l.category] ? catName[l.category] + ' · ' : '') + (l.price || '') }, `<button class="main" data-a="view">Посмотреть</button><button data-a="dm" data-owner="${escapeHtml(l.owner.name)}">Написать</button>`)).join('') : '';
            box.innerHTML = `<div class="opt-sec">Предложения хозяев</div>${offHTML}<div class="opt-sec" style="margin-top:14px">Подходящее жильё: ${rest.length}</div>${matHTML}${alikeHTML}`;
        }).catch(() => { box.innerHTML = '<p class="opt-empty">Нет связи с сервером</p>'; });
        el.addEventListener('click', (ev) => {
            const b = ev.target.closest('button[data-a]'); if (!b) return;
            const card = b.closest('.opt-card'); const lid = card.dataset.lid;
            if (b.dataset.a === 'view') { closeSheet(); if (typeof openListing === 'function') openListing(lid); }
            else if (b.dataset.a === 'dm') {
                const title = card.querySelector('b').textContent;
                closeSheet(); startDm(b.dataset.owner, { id: lid, title }, 'Здравствуйте! Интересует «' + title + '»' + (r.dateFrom ? ' на ' + fmtShortDate(r.dateFrom) + (r.dateTo ? '–' + fmtShortDate(r.dateTo) : '') : '') + '. ');
            } else if (b.dataset.a === 'no') {
                b.disabled = true;
                apiPost(`/api/requests/${encodeURIComponent(r.id)}/offers/${encodeURIComponent(b.dataset.oid)}/reject`).then(d => {
                    if (d.ok) { card.remove(); loadRequests(refreshMyRequests); } else { b.disabled = false; showToast(d.message || 'Не удалось'); }
                }).catch(() => { b.disabled = false; });
            }
        });
    });
}

// --- хозяин: предложить своё жильё под запрос ---
function openOfferSheet(r) {
    loginRequired(() => {
        openSheet('Предложить жильё', '<div id="offBox"><p class="opt-empty">Проверяю ваши объявления…</p></div>', (el) => {
            const box = el.querySelector('#offBox');
            const dm = () => { closeSheet(); startDm(r.ownerName, { id: 'req_' + r.id.slice(2, 30), title: 'Запрос: ' + (r.city || 'жильё') }, 'Здравствуйте! Видел ваш запрос' + (r.city ? ' (' + r.city + ')' : '') + '. '); };
            apiGet('/api/requests/matching').then((d) => {
                const hit = d.ok && d.requests.find(x => x.id === r.id);
                const list = hit ? hit.myMatches.map(m => `<div class="opt-card" data-lid="${escapeHtml(m.id)}"><div class="opt-info"><b>${escapeHtml(m.title)}</b><small>${escapeHtml(m.price || '')}</small>
                    <div class="opt-btns"><button class="main" data-a="offer" ${m.offered ? 'disabled' : ''}>${m.offered ? 'Уже предложено' : 'Предложить'}</button></div></div></div>`).join('') : '';
                box.innerHTML = (hit ? `<p class="auth-note" style="margin:0 4px 12px">Эти ваши объекты подходят под запрос: свободны на даты и укладываются в бюджет.</p>${list}`
                    : '<p class="opt-empty">Под этот запрос у вас нет подходящего жилья: оно занято на эти даты, дороже бюджета или другого типа. Можно просто написать человеку.</p>')
                    + '<button class="ghost-btn wide-btn" data-a="dm" style="margin-top:6px"><i class="fas fa-paper-plane"></i> Просто написать</button>';
            }).catch(() => { box.innerHTML = '<p class="opt-empty">Нет связи с сервером</p><button class="ghost-btn wide-btn" data-a="dm">Просто написать</button>'; });
            el.addEventListener('click', (ev) => {
                const b = ev.target.closest('button[data-a]'); if (!b) return;
                if (b.dataset.a === 'dm') { dm(); return; }
                b.disabled = true;
                apiPost(`/api/requests/${encodeURIComponent(r.id)}/offers`, { listingId: b.closest('.opt-card').dataset.lid }).then(d => {
                    if (d.ok) { b.textContent = 'Отправлено'; showToast('Предложение отправлено. Арендатор получил уведомление'); refreshMatchingRequests(); }
                    else { b.disabled = false; showToast(d.message || 'Не удалось отправить'); }
                }).catch(() => { b.disabled = false; showToast('Нет связи с сервером'); });
            });
        });
    });
}

// --- профиль хозяина: «Подходящие арендаторы» (отдельное окно) ---
let matchReqs = [];
function paintMatchRow() {
    const row = document.getElementById('rowMatch'), cnt = document.getElementById('rowMatchCount');
    if (row) row.hidden = !matchReqs.length;
    if (cnt) { cnt.hidden = !matchReqs.length; cnt.textContent = String(matchReqs.length); }
}
function refreshMatchingRequests() {
    if (!getToken()) { matchReqs = []; paintMatchRow(); return; }
    apiGet('/api/requests/matching').then(d => {
        matchReqs = d.ok ? d.requests : [];
        paintMatchRow();
        const box = document.getElementById('matchReqBox');
        if (box) {
            box.innerHTML = matchReqs.length ? matchReqs.slice(0, 10).map(r => `<div class="req-item-s">${reqCardHTML({ ...r, mine: false })}</div>`).join('') : '<p class="opt-empty">Сейчас нет запросов под ваше жильё.</p>';
            box.querySelectorAll('.req-card').forEach(c => { const x = matchReqs.find(q => q.id === c.dataset.rid); if (x) c._r = x; });
        }
    }).catch(() => {});
}
function openMatchingSheet() {
    openSheet('Подходящие арендаторы', '<p class="auth-note" style="margin:0 4px 12px">Эти люди ищут жильё, которое подходит под ваши объявления.</p><div id="matchReqBox" class="req-mine"><p class="opt-empty">Загружаю…</p></div>', (el) => {
        el.querySelector('#matchReqBox').addEventListener('click', (ev) => {
            const btn = ev.target.closest('button[data-act="write"]'), card = ev.target.closest('.req-card');
            if (btn && card && card._r) openOfferSheet(card._r);
        });
        refreshMatchingRequests();
    });
}

function openNoMatchSheet() {
    openSheet('Запрос опубликован', `<p class="opt-empty" style="padding:6px 4px 14px">Подходящего жилья в базе пока нет. Хозяева видят ваш запрос и могут предложить варианты: они появятся в карточке запроса, в кнопке «Варианты».</p>
        <button class="primary-btn wide-btn" id="nmOk">Понятно</button>`, (el) => { el.querySelector('#nmOk').onclick = closeSheet; });
}

// при выходе из раздела вкладка сбрасывается: следующий раздел откроется на «предлагают»
(function resetReqViewOnClose() {
    if (typeof closeGroup !== 'function') return;
    const orig = closeGroup;
    closeGroup = function () { reqLastSec = ''; return orig.apply(this, arguments); };
})();
