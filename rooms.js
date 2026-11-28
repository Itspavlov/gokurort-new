// ============================================
// ROOMS.JS — чаты жилья по типам (чипсы сверху) и всплывающие подсказки-тултипы.
// Подключается раньше app.js; всё, что здесь, вызывается уже после загрузки страницы.
// ============================================

const HOUSING_CATS = [
    { id: 'all',       room: 'housing',           label: 'Все',      one: 'Все типы',     icon: 'fa-border-all' },
    { id: 'apartment', room: 'housing-apartment', label: 'Квартиры', one: 'Квартира',     icon: 'fa-building' },
    { id: 'house',     room: 'housing-house',     label: 'Дома',     one: 'Дом',          icon: 'fa-house' },
    { id: 'hotel',     room: 'housing-hotel',     label: 'Отели',    one: 'Отель',        icon: 'fa-hotel' },
    { id: 'room',      room: 'housing-room',      label: 'Комнаты',  one: 'Комната',      icon: 'fa-door-open' },
    { id: 'guest',     room: 'housing-guest',     label: 'Гостевые', one: 'Гостевой дом', icon: 'fa-bed' }
];
const AD_CATS = HOUSING_CATS.filter(c => c.id !== 'all');

function isHousingRoom(room) { return room === 'housing' || (typeof room === 'string' && room.startsWith('housing-')); }
function housingCatByRoom(room) { return HOUSING_CATS.find(c => c.room === room) || HOUSING_CATS[0]; }

// Категория объявления. У старых объявлений её нет — угадываем по названию.
function adCategory(ad) {
    if (ad && AD_CATS.some(c => c.id === ad.category)) return ad.category;
    const t = String((ad && ad.title) || '').toLowerCase();
    if (/гостев|хостел/.test(t)) return 'guest';
    if (/отел|гостиниц/.test(t)) return 'hotel';
    if (/(^|\s)комнат(у|а|ы)(\s|$)/.test(t)) return 'room';
    if (/квартир|студи|апарт/.test(t)) return 'apartment';
    if (/дом|коттедж|вилл|дач/.test(t)) return 'house';
    return 'apartment';
}

// Объявления, которые должны стоять в данном чате жилья
function adsForRoom(room) {
    const cat = housingCatByRoom(room);
    return (list) => cat.id === 'all' ? list : list.filter(a => adCategory(a) === cat.id);
}

function housingCounts() {
    const c = { all: 0 };
    AD_CATS.forEach(x => c[x.id] = 0);
    (typeof getAllAds === 'function' ? getAllAds() : []).forEach(a => { c.all++; c[adCategory(a)]++; });
    return c;
}

function housingChipsHTML(room) {
    const counts = housingCounts();
    // «Все» — общая лента; повторное нажатие на выбранный тип тоже возвращает её
    return `<div class="cat-chips-wrap"><div class="cat-chips" id="catChips" role="tablist" aria-label="Тип жилья">${HOUSING_CATS.map(c => `
        <button type="button" role="tab" class="cat-chip ${c.room === room ? 'on' : ''}" aria-selected="${c.room === room}" data-room="${c.room}" onclick="openHousingRoom('${c.room === room ? 'housing' : c.room}')">
            <i class="fas ${c.icon}"></i><span>${c.label}</span>${counts[c.id] ? `<b>${counts[c.id]}</b>` : ''}
        </button>`).join('')}</div></div>`;
}

function openHousingRoom(room) {
    if (room === currentRoom) return;
    closeTip();
    openGroup(room);
}

// Цифры на чипсах обновляются, когда с сервера приходят объявления
function refreshHousingChips() {
    const wrap = document.getElementById('catChips');
    if (!wrap || !isHousingRoom(currentRoom)) return;
    const counts = housingCounts();
    wrap.querySelectorAll('.cat-chip').forEach(btn => {
        const c = housingCatByRoom(btn.dataset.room);
        let b = btn.querySelector('b');
        if (counts[c.id]) { if (!b) { b = document.createElement('b'); btn.appendChild(b); } b.textContent = counts[c.id]; }
        else if (b) b.remove();
    });
}

function centerActiveChip() {
    const on = document.querySelector('#catChips .cat-chip.on');
    const wrap = document.getElementById('catChips');
    if (on && wrap) wrap.scrollLeft = on.offsetLeft - (wrap.clientWidth - on.offsetWidth) / 2;
}

// ============================================
// ПОДСКАЗКИ (тултипы)
// ============================================
let tipEl = null, tipSpot = null, tipAnchor = null;

function tipSeen(key) { try { return localStorage.getItem('yy-tour-' + key) === '1'; } catch (e) { return false; } }
function tipMark(key) { try { localStorage.setItem('yy-tour-' + key, '1'); } catch (e) {} }
function resetTips() {
    try { Object.keys(localStorage).filter(k => k.startsWith('yy-tour-')).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    showToast('Подсказки покажутся снова');
}

let tipWatch = null;
// Анимация-демонстрация свайпа: карточка сама сдвигается влево, появляется кружок «в группу» и загорается
let demoTimer = null, demoEl = null, demoTimeouts = [];
function stopTipDemo() {
    if (demoTimer) { clearInterval(demoTimer); demoTimer = null; }
    demoTimeouts.forEach(clearTimeout); demoTimeouts = [];
    if (demoEl) {
        const el = demoEl; demoEl = null;
        el.style.transition = 'transform .2s ease-out'; el.style.transform = '';
        const h = el.querySelector(':scope > .swipe-hint'); if (h) h.remove();
        setTimeout(() => { el.style.transition = ''; }, 260);
    }
}
function startSwipeDemo(el) {
    stopTipDemo();
    demoEl = el;
    const hint = document.createElement('div');
    hint.className = 'swipe-hint'; hint.innerHTML = '<i class="fas fa-user-group"></i>';
    el.appendChild(hint);
    const later = (fn, ms) => demoTimeouts.push(setTimeout(fn, ms));
    const cycle = () => {
        if (demoEl !== el) return;
        el.style.transition = 'transform .6s cubic-bezier(.3,.7,.2,1)'; el.style.transform = 'translateX(-84px)';
        later(() => hint.classList.add('ready'), 450);
        later(() => { el.style.transition = 'transform .4s ease-out'; el.style.transform = ''; hint.classList.remove('ready'); }, 1700);
    };
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.style.transform = 'translateX(-60px)'; hint.classList.add('ready'); return; }
    later(cycle, 500);
    demoTimer = setInterval(cycle, 3000);
}

function closeTip() {
    stopTipDemo();
    if (tipWatch) { clearInterval(tipWatch); tipWatch = null; }
    if (tipEl) { tipEl.remove(); tipEl = null; }
    if (tipSpot) { tipSpot.remove(); tipSpot = null; }
    tipAnchor = null;
    window.removeEventListener('resize', placeTip);
}

function placeTip() {
    if (!tipEl || !tipAnchor || !document.body.contains(tipAnchor)) return;
    const r = tipAnchor.getBoundingClientRect();
    const pad = 6;
    if (tipSpot) Object.assign(tipSpot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    const W = window.innerWidth, H = window.innerHeight, m = 12;
    const w = Math.min(310, W - m * 2);
    tipEl.style.width = w + 'px';
    const h = tipEl.offsetHeight;
    const below = r.bottom + 14 + h + m <= H || r.top - 14 - h < m;
    const top = below ? Math.min(r.bottom + 14, H - h - m) : r.top - 14 - h;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(m, Math.min(left, W - w - m));
    tipEl.style.top = Math.max(m, top) + 'px';
    tipEl.style.left = left + 'px';
    tipEl.classList.toggle('above', !below);
    const ax = Math.max(22, Math.min(r.left + r.width / 2 - left, w - 22));
    tipEl.style.setProperty('--ax', ax + 'px');
}

// step: { sel | el, title, text, next, action: {label, fn}, index, total }
function showTip(step, onNext, onClose) {
    closeTip();
    const anchor = step.el || (step.get && step.get()) || (step.sel && document.querySelector(step.sel));
    if (!anchor) return false;
    if (!anchor.getClientRects().length) return 'hidden';     // экран уже закрыт (зашли и быстро вышли): подсказку не показываем
    tipAnchor = anchor;
    tipSpot = document.createElement('div');
    tipSpot.className = 'tip-spot' + (step.pulse ? ' pulse' : '');
    document.body.appendChild(tipSpot);
    tipEl = document.createElement('div');
    tipEl.className = 'tip';
    tipEl.setAttribute('role', 'dialog');
    tipEl.setAttribute('aria-label', step.title || 'Подсказка');

    const close = document.createElement('button');
    close.type = 'button'; close.className = 'tip-x'; close.setAttribute('aria-label', 'Закрыть подсказку');
    close.innerHTML = '<i class="fas fa-xmark"></i>';
    close.onclick = () => { closeTip(); if (onClose) onClose(); };
    const t = document.createElement('div'); t.className = 'tip-title'; t.textContent = step.title || '';
    const p = document.createElement('div'); p.className = 'tip-text'; p.textContent = step.text || '';
    // картинка-пример (скриншот карточки): место под неё резервируется заранее, чтобы подсказка не прыгала
    let pic = null;
    if (step.img) {
        pic = document.createElement('img'); pic.className = 'tip-img' + (step.imgRatio ? ' fit' : ''); if (step.imgRatio) { pic.style.setProperty('--r', step.imgRatio); const rr = String(step.imgRatio).split('/').map(Number); if (rr[0] && rr[1]) pic.style.setProperty('--rn', rr[0] / rr[1]); } pic.src = step.img; pic.alt = step.imgAlt || ''; pic.decoding = 'async'; pic.draggable = false;
        pic.onload = () => { if (tipEl) placeTip(); };
    }
    const foot = document.createElement('div'); foot.className = 'tip-foot';
    if (step.total > 1) { const c = document.createElement('span'); c.className = 'tip-count'; c.textContent = step.index + ' из ' + step.total; foot.appendChild(c); }
    if (step.action) {
        const a = document.createElement('button'); a.type = 'button'; a.className = 'tip-btn ghost'; a.textContent = step.action.label;
        a.onclick = () => { closeTip(); if (onClose) onClose(); step.action.fn(); };
        foot.appendChild(a);
    }
    const n = document.createElement('button'); n.type = 'button'; n.className = 'tip-btn'; n.textContent = step.next || 'Понятно';
    n.onclick = () => { if (onNext) onNext(); else closeTip(); };
    foot.appendChild(n);
    if (pic) { const wrap = document.createElement('div'); wrap.className = 'tip-pic'; wrap.appendChild(pic); tipEl.append(close, t, wrap, p, foot); } else tipEl.append(close, t, p, foot);
    document.body.appendChild(tipEl);

    const sc = anchor.closest('.chat-messages');
    if ((sc && anchor.classList.contains('chat-message')) || (anchor.matches && anchor.matches('.req-card, .sv-cell'))) anchor.scrollIntoView({ block: 'center' });
    window.addEventListener('resize', placeTip);
    placeTip();
    if (step.demo === 'swipe') startSwipeDemo(anchor);
    requestAnimationFrame(() => { if (tipEl) tipEl.classList.add('in'); });
    // человек вышел с экрана, к которому относится подсказка: убираем её, а не оставляем висеть поверх главной
    tipWatch = setInterval(() => { if (!tipAnchor || !document.body.contains(tipAnchor) || !tipAnchor.getClientRects().length) closeTip(); }, 250);
    return true;
}

// Тур из нескольких подсказок. Показывается один раз; force — по кнопке «?».
function runTour(id, steps, force) {
    if (!force && tipSeen(id)) return;
    const list = steps.filter(s => { const a = s.el || (s.get && s.get()) || (s.sel && document.querySelector(s.sel)); return a && a.getClientRects().length; });
    if (!list.length) return;
    let i = 0;
    const finish = () => { tipMark(id); closeTip(); };
    const go = () => {
        const s = list[i];
        const last = i === list.length - 1;
        const ok = showTip(Object.assign({}, s, { index: i + 1, total: list.length, next: last ? 'Понятно' : 'Дальше' }),
            () => { if (last) finish(); else { i++; go(); } }, finish);
        if (ok === 'hidden') { closeTip(); return; }               // не отмечаем как просмотренную: покажем в следующий раз
        if (!ok) finish();
    };
    go();
}

// Первый шаг любой подсказки: объясняем, что делает кнопка «?»
const helpStep = () => ({ sel: '.chat-help-btn', pulse: true, title: 'Что-то непонятно?', text: 'В любой момент нажмите кнопку с вопросом: здесь подсказки по этому разделу. Сейчас коротко покажем главное, нажимайте «Дальше».' });

// ---------- подсказки чата жилья (для всех) ----------
function housingTour(force) {
    runTour('housing4', [
        helpStep(),
        { sel: '#catChips', title: 'Выберите тип жилья', text: 'У каждого типа своя лента: только квартиры, только дома и так далее. Нажмите на выбранный тип ещё раз, чтобы увидеть всё жильё. Цифра — сколько объявлений.' },
        { sel: '.seek-tabs', title: 'Запросы и готовые предложения', text: 'Сверху выберите, что смотреть: запросы тех, кто хочет снять («Запросы»), или объявления хозяев («Готовые предложения»).' },
        { sel: '.chat-message-ad', title: 'Это объявление', text: 'Нажмите на карточку: откроются фото, описание, карта и свободные даты. Сердечко на фото добавляет в избранное, цифра с камерой — число фото. Плашка в углу показывает, проверен ли хозяин.' },
        { sel: '.chat-message-ad', demo: 'swipe', title: 'Свайп — в вашу группу', text: 'Потяните объявление влево: оно сразу попадёт в вашу группу, и друзья смогут посмотреть жильё и выбрать вместе. Так же можно нажать и подержать карточку.' },
        { sel: '#dockSeek', title: 'Кнопка «Хочу снять»', text: 'Ищете жильё? Укажите город, даты, гостей и бюджет: ваша карточка появится в ленте, хозяева увидят её и предложат варианты, а мы пришлём уведомление, когда что-то найдётся. Переписки в разделе нет, договариваться можно в личных сообщениях.' },
        { sel: '#dockOffer', title: 'Кнопка «Сдать жильё»', text: 'Сдаёте жильё? Опубликуйте объявление. Оно живёт в ленте 7 дней. Если оно уже было, его можно поднять наверх раз в сутки, опубликовать снова или создать новое.' }
    ], force);
}

// ---------- подсказки для хозяев ----------
function hostProfileTip() {
    runTour('host-pubs', [
        { sel: '#pubBody .pub-add', title: 'Разместить жильё', text: 'Нажмите, выберите тип (квартира, дом, отель, комната, гостевой дом), добавьте фото, цену и свободные даты. Объявление появится в чате этого типа и в общей ленте жилья. Публиковать могут проверенные хозяева — заявку отправите прямо из формы.' }
    ]);
}

function hostFormTip() {
    runTour('host-form', [
        { sel: '#fmCat', title: 'Выберите тип жилья', text: 'От этого зависит, в каком чате увидят ваше объявление: гостевые дома — в «Гостевые», комнаты — в «Комнаты». Ошибиться не страшно: тип можно изменить потом.' },
        { sel: '#fmType', title: 'Посуточно или надолго', text: 'Выберите срок аренды. От этого зависит подпись цены: за сутки или за месяц.' }
    ]);
}

// ---------- первый запуск: что где находится ----------
function homeTour() {
    const run = () => {
        // слайды «Добро пожаловать» или окно регистрации ещё открыты: подсказки главной покажем после них
        if (document.getElementById('onboard') || (document.querySelector('.sheet-overlay') && typeof tipSeen === 'function' && !tipSeen('home'))) { setTimeout(run, 1200); return; }
        if (document.getElementById('group-screen')?.style.display === 'flex' || document.querySelector('.sheet-overlay, .listing-screen.open')) return;
        runTour('home', [
            { sel: '.gc-housing', title: 'Чаты по темам', text: 'Нажмите на плитку — откроется чат. В «Жильё» сверху выбираете тип: квартиры, дома, отели, комнаты, гостевые.' },
            { sel: '.bottom-nav-inner', title: 'Нижняя панель', text: 'Главная — чаты по темам. Мои публикации — все ваши объявления, запросы и карточки. Сообщения — личные диалоги. Профиль — аккаунт, тема, уведомления и приглашение друзей.' }
        ]);
    };
    setTimeout(run, 1500);
}
window.addEventListener('load', homeTour);
