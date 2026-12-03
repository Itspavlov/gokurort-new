// ============================================
// SERVICES-SCREEN.JS — экран «Развлечения» с большими карточками.
//  • плитки услуг (.sv-grid + serviceFeedHTML), поиск и фильтр по категориям;
//  • карта точки «куда подойти» на весь экран и ссылки на маршрут;
//  • helpers карты (openPointMap / closePointMap) нужны и карточкам жилья, и выбору адреса.
// «Движ» (поиски компании) удалён — здесь только развлечения.
// ============================================

const dvEsc = (s) => escapeHtml(String(s == null ? '' : s));
const dvPrice = (a) => a && a.price ? Number(a.price).toLocaleString('ru-RU') + ' ₽' + (a.unit ? ' ' + a.unit : '') : '';
const dvAuthed = () => ({ 'Content-Type': 'application/json', Authorization: 'Bearer ' + getToken() });
const dvGet = (path) => svApi(path, getToken() ? { headers: { Authorization: 'Bearer ' + getToken() } } : undefined);

// «сб, 12 июня · 10:00»
function dvWhen(w) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(w || '');
    if (!m) return '';
    const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    return d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' }) + ' · ' + m[4] + ':' + m[5];
}
const dvFmtCoords = (c) => c[0].toFixed(5) + ', ' + c[1].toFixed(5);

// ---------- карта ----------
// Карты (Яндекс, а если не загрузился — OpenStreetMap) подключает ymap.js; здесь только метка точки сбора.
function dvOpenMap(el, center, zoom, o) {
    o = o || {};
    return YM.open(el, { center, zoom, zoomControl: true }).then((map) => {
        if (!map) return null;
        let mk = null;
        const pin = '<div class="map-pin pin-meet"><i class="fas fa-flag"></i></div>';
        if (o.onClick) map.onClick(o.onClick);
        return {
            setPoint(c, z) {
                if (mk) mk.setCoords(c);
                else mk = map.addMarker({ coords: c, html: pin, size: [40, 40], draggable: !!o.draggable, onDrag: o.onDrag });
                if (z) map.setView(c, z);
            },
            clearPoint() { if (mk) { mk.remove(); mk = null; } },
            getZoom() { return map.getZoom(); }
        };
    });
}

// Поиск адреса: запрос идёт через наш сервер (/api/geocode). Ключ геокодера хранится только там.
function dvGeocode(q) {
    q = String(q || '').trim();
    if (q.length < 2) return Promise.resolve(null);
    return fetch(SERVER_URL + '/api/geocode?q=' + encodeURIComponent(q))
        .then((r) => r.json())
        .then((d) => (d && d.ok ? { lat: d.lat, lng: d.lng, name: d.name } : null))
        .catch(() => null);
}

// ссылки «проложить маршрут»: из текущего положения человека до точки сбора
function dvRouteHTML(c) {
    const la = c[0], lo = c[1];
    return `<div class="dv-route">
        <a class="dv-rbtn main" href="https://yandex.ru/maps/?rtext=~${la}%2C${lo}&rtt=auto" target="_blank" rel="noopener"><i class="fas fa-route"></i> Маршрут · Яндекс</a>
        <a class="dv-rbtn" href="https://www.google.com/maps/dir/?api=1&destination=${la},${lo}" target="_blank" rel="noopener">Google</a>
        <a class="dv-rbtn" href="https://maps.apple.com/?daddr=${la},${lo}" target="_blank" rel="noopener">Apple</a></div>`;
}
// ---------- карта на весь экран ----------
// Одна карта на все карточки (услуга, жильё, место сбора): на весь экран, сверху «закрыть» и название,
// снизу плашка с адресом, маршрутом и кнопками. Закрытие возвращает туда, откуда открыли.
// o: { title, place, coords, pin: 'home'|'flag'|'ship', panel (HTML снизу), init(panelEl, getMap) → после открытия, markers: [{coords, html}] }
let ptMapInst = null, ptMapToken = null;
function openPointMap(o) {
    o = o || {};
    const api = { setLandmark() {} };
    if (!Array.isArray(o.coords) || o.coords.length !== 2) { showToast('Точка на карте не отмечена'); return api; }
    closePointMap();
    const e = escapeHtml;
    const view = document.createElement('div');
    view.id = 'ptMapView'; view.className = 'admap ptmap';
    view.innerHTML = `<div class="admap-top"><button type="button" class="chat-back-btn" data-pm="close" aria-label="Закрыть карту"><i class="fas fa-xmark"></i></button>
        <div class="admap-title ptmap-title">${e(o.title || 'На карте')}</div><span style="width:40px"></span></div>
        <div class="admap-map" id="ptMapBox" data-noswipe></div>
        <div class="ptmap-big" id="ptMapBig" hidden></div>
        <div class="ptmap-panel" id="ptMapPanel">${o.place ? `<p class="sv-where"><i class="fas fa-location-dot"></i><span>${e(o.place)}</span></p>` : ''}${o.panel || ''}</div>`;
    document.body.appendChild(view);
    view.addEventListener('click', (ev) => {
        if (!ev.target.closest('[data-pm="close"]')) return;
        if (typeof recentMapGesture === 'function' && recentMapGesture()) return;
        closePointMap();
    });
    const panel = view.querySelector('#ptMapPanel');
    const lift = () => view.style.setProperty('--ptp', (panel.offsetHeight + 20) + 'px');   // кнопки масштаба не прячем под плашкой
    lift();
    const token = ptMapToken = {};
    // фото-ориентир: маленькая картинка над меткой, тап — показать крупнее
    let lmSrc = o.landmark || '', lmMark = null, mapRef = null;
    const big = view.querySelector('#ptMapBig');
    big.addEventListener('click', () => { big.hidden = true; });
    const showBig = () => { big.innerHTML = `<img src="${e(lmSrc)}" alt="Ориентир"><span>Нажмите, чтобы закрыть</span>`; big.hidden = false; };
    // то же фото и в плашке снизу: так оно видно, даже если метку на карте не отрисовали
    const paintRow = () => {
        let row = panel.querySelector('.ptmap-lmrow');
        if (!lmSrc) { if (row) row.remove(); return; }
        if (!row) { row = document.createElement('button'); row.type = 'button'; row.className = 'ptmap-lmrow'; panel.insertBefore(row, panel.firstChild); row.onclick = showBig; }
        row.innerHTML = `<img src="${e(lmSrc)}" alt=""><span><b>Ориентир</b><small>Так выглядит место. Нажмите, чтобы увеличить</small></span>`;
        lift();
    };
    const applyLandmark = () => {
        paintRow();
        if (!mapRef) return;
        if (lmMark) { try { lmMark.remove(); } catch (x) {} lmMark = null; }
        if (!lmSrc) return;
        lmMark = mapRef.addMarker({ coords: o.coords, size: [84, 84], anchor: [42, 84 + 26], zIndex: 1100,
            html: `<div class="ptmap-lm"><img src="${e(lmSrc)}" alt="Ориентир"></div>`,
            onClick: showBig });
    };
    api.setLandmark = (src) => { lmSrc = src || ''; applyLandmark(); };
    paintRow();
    YM.open(view.querySelector('#ptMapBox'), { center: o.coords, zoom: o.zoom || 16, zoomControl: true, zoomBottom: panel.offsetHeight + 24 }).then((map) => {
        if (!map) return;
        if (ptMapToken !== token || !view.isConnected) { map.destroy(); return; }
        ptMapInst = map; mapRef = map;
        const icon = { home: ['pin-home', 'fa-home'], flag: ['pin-meet', 'fa-flag'], ship: ['pin-meet', 'fa-ship'] }[o.pin || 'flag'] || ['pin-meet', 'fa-flag'];
        const move = typeof o.onMove === 'function' ? o.onMove : null;
        // o.draggable: метку можно перетащить пальцем или поставить тапом по карте (так выбирают точку дома по адресу)
        const mainMark = map.addMarker({ coords: o.coords, html: mapPin(icon[0], icon[1]), size: [40, 40],
            draggable: !!o.draggable, onDrag: o.draggable && move ? (c) => move(c) : undefined });
        if (o.draggable && move) map.onClick((c) => { mainMark.setCoords(c); move(c); });
        (o.markers || []).forEach(m => map.addMarker({ coords: m.coords, html: m.html, size: [40, 40] }));
        applyLandmark();
        if (typeof o.init === 'function') o.init(panel, () => map);
        lift();
        setTimeout(() => { if (ptMapInst === map) { map.invalidate(); lift(); } }, 200);
    });
    return api;
}
function closePointMap() {
    ptMapToken = null;
    if (ptMapInst) { try { ptMapInst.destroy(); } catch (e) {} ptMapInst = null; }
    const v = document.getElementById('ptMapView'); if (v) v.remove();
}
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && document.getElementById('ptMapView')) closePointMap(); });

// «Карта» у карточки услуги: где причал или куда подойти, и ссылки на маршрут
function openServiceMap(s) {
    if (!s || !s.coords) { showToast('Автор не отметил точку на карте'); return; }
    const m = openPointMap({ title: s.title || 'Развлечение', place: s.place, coords: s.coords, pin: 'flag', panel: dvRouteHTML(s.coords), landmark: s.mapPhoto || '' });
    // в ленте у карточки только признак, что фото есть: докачиваем его, пока карта уже открыта
    if (s.hasMapPhoto && !s.mapPhoto && s.id) {
        fetch(SERVER_URL + '/api/services/' + encodeURIComponent(s.id)).then(r => r.json())
            .then(d => { if (d && d.ok && d.service && d.service.mapPhoto) m.setLandmark(d.service.mapPhoto); }).catch(() => {});
    }
}

// ---------- экран ----------
let dvTab = 'svc', dvSvcCat = '', dvSvcQ = '';

function dvDockHTML() {
    return '<div class="dock-actions svc-dock"><button type="button" class="dv-svc-add" data-sv="new"><i class="fas fa-plus"></i> Добавить развлечение</button></div>';
}
function dvPaneHTML() {
    return `<div class="dv-svc" id="dvSvc">
        <div class="sec-note">Карточка 7 дней в ленте. Договариваться можно в личных сообщениях.</div>
        <div class="dv-svc-bar">
            <button type="button" class="dv-sbtn${dvSvcQ ? ' on' : ''}" id="dvSBtn" aria-label="Поиск" aria-expanded="${dvSvcQ ? 'true' : 'false'}"><i class="fas fa-magnifying-glass"></i></button>
            <div class="dv-cat"><button type="button" class="dv-cat-btn" id="dvCatBtn" aria-haspopup="listbox" aria-expanded="false"><span id="dvCatLbl">Все категории</span><i class="fas fa-chevron-down"></i></button>
            <div class="dv-cat-menu" id="dvCatMenu" role="listbox" hidden></div></div>
        </div>
        <label class="dv-sq" id="dvSQ"${dvSvcQ ? '' : ' hidden'}><i class="fas fa-magnifying-glass"></i><input id="dvSvcQ" type="search" enterkeyhint="search" placeholder="Поиск: катер, джип, экскурсия" value="${dvEsc(dvSvcQ)}"></label>
        <div class="sv-grid" id="dvSvcGrid"></div></div>`;
}

// ---------- «Готовые услуги» внутри движа ----------
function dvBindSvc() {
    const q = document.getElementById('dvSvcQ'), btn = document.getElementById('dvCatBtn'), menu = document.getElementById('dvCatMenu');
    if (!q || !btn || !menu) return;
    const sb = document.getElementById('dvSBtn'), sq = document.getElementById('dvSQ');
    sb.addEventListener('click', () => {
        const open = sq.hidden; sq.hidden = !open; sb.setAttribute('aria-expanded', String(open));
        if (open) q.focus(); else { q.value = ''; dvSvcQ = ''; sb.classList.remove('on'); dvPaintSvc(); }
    });
    q.addEventListener('input', () => { dvSvcQ = q.value.trim().toLowerCase(); sb.classList.toggle('on', !!dvSvcQ); dvPaintSvc(); });
    q.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); q.blur(); } });
    const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', (ev) => { ev.stopPropagation(); const open = menu.hidden; menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); });
    menu.addEventListener('click', (ev) => {
        const it = ev.target.closest('[data-cat]'); if (!it) return;
        dvSvcCat = it.dataset.cat; close(); dvPaintSvc();
    });
    document.getElementById('dvSvc').addEventListener('click', (ev) => { if (!ev.target.closest('.dv-cat')) close(); });
}
function dvLoadSvc() {
    svApi('/api/services').then(({ d }) => { if (d && d.ok) serviceFeed = d.services || []; dvPaintSvc(); }).catch(() => dvPaintSvc());
}
function dvRefreshSvc() { if (dvTab === 'svc' && document.getElementById('dvSvc')) dvLoadSvc(); }
function dvPaintSvc() {
    const grid = document.getElementById('dvSvcGrid');
    if (!grid) return;
    const counts = {};
    serviceFeed.forEach(s => { const t = s.tag || 'other'; counts[t] = (counts[t] || 0) + 1; });
    const lbl = document.getElementById('dvCatLbl');
    if (lbl) lbl.textContent = dvSvcCat ? (SV_TAGS[dvSvcCat] || 'Категория') : 'Все категории';
    const menu = document.getElementById('dvCatMenu');
    if (menu) {
        const item = (t, label, icon, n) => `<button type="button" role="option" class="dv-cat-item ${dvSvcCat === t ? 'on' : ''}" data-cat="${t}" aria-selected="${dvSvcCat === t}"><i class="fas ${icon}"></i><span>${label}</span><b>${n || ''}</b></button>`;
        menu.innerHTML = item('', 'Все категории', 'fa-border-all', serviceFeed.length) + Object.entries(SV_TAGS).map(([t, l]) => item(t, l, SV_ICONS[t], counts[t])).join('');
    }
    const list = serviceFeed.filter(s => (!dvSvcCat || (s.tag || 'other') === dvSvcCat)
        && (!dvSvcQ || ((s.title || '') + ' ' + (SV_TAGS[s.tag] || '') + ' ' + (s.city || '')).toLowerCase().includes(dvSvcQ)));
    if (!list.length) { grid.innerHTML = `<div class="dv-empty" style="grid-column:1/-1"><i class="fas fa-ship"></i><b>${serviceFeed.length ? 'Ничего не нашлось' : 'Пока нет развлечений'}</b><span>${serviceFeed.length ? 'Попробуйте другое слово или категорию.' : 'Катаете на катере или водите экскурсии? Добавьте карточку кнопкой внизу.'}</span></div>`; return; }
    // Плитки не пересоздаём, если они не менялись: раньше при входе лента рисовалась дважды (из памяти и после ответа сервера),
    // и картинки на долю секунды мигали. Теперь неизменившиеся плитки остаются на месте, а новые и изменённые заменяются.
    const acc = typeof getAccount === 'function' ? getAccount() : null, me = acc ? acc.id : '';
    const keyOf = (x) => [x.id, x.updated, x.title, x.price, x.unit, x.city, x.tag, x.phone, x.ownerName, x.verified, x.photoCount, (x.thumb || '').length, !!x.coords, me].join('|');
    const old = new Map();
    Array.from(grid.children).forEach((n) => { if (n.dataset && n.dataset.svk !== undefined) old.set(n.dataset.sid, n); });
    const nodes = list.map((x) => {

        const key = keyOf(x), had = old.get(String(x.id));
        if (had && had.dataset.svk === key) return had;
        const t = document.createElement('template'); t.innerHTML = serviceFeedHTML(x);
        const n = t.content.firstElementChild;
        n.dataset.svk = key; n.dataset.sid = String(x.id);
        return n;
    });
    if (grid.children.length === nodes.length && nodes.every((n, i) => grid.children[i] === n)) return;     // ничего не изменилось
    grid.replaceChildren(...nodes);
}

// Экран «Развлечения»: большие плитки, поиск и категории (как было раньше)
function openServicesScreen() {
    if (typeof socket !== 'undefined' && socket && currentRoom) socket.emit('leave-room', currentRoom);
    currentRoom = null; currentDm = null; currentGroup = null;
    tabContents.forEach(section => { if (section.id === 'tab-search' && section.style.display !== 'none') return; section.style.display = 'none'; });
    let screen = document.getElementById('group-screen');
    if (!screen) {
        screen = document.createElement('section');
        screen.id = 'group-screen'; screen.className = 'group-screen';
        document.getElementById('appMain').appendChild(screen);
    }
    dvTab = 'svc';
    screen.innerHTML = `
        <div class="chat-header room-head">
            <button class="chat-back-btn" onclick="closeGroup()" aria-label="Назад"><i class="fas fa-arrow-left"></i></button>
            <div class="seek-bar dv-tabs"><div class="seek-tabs" role="tablist" aria-label="Раздел">
            <button type="button" role="tab" class="seek-tab dv-tab on" data-dvt="svc" aria-selected="true"><span>Развлечения</span><b>морские прогулки, экскурсии и др.</b></button>
        </div></div>
        </div>
        <div class="dv-pane" id="dvPane"></div>
        <div class="cards-dock dv-dock" id="dvDock"></div>`;
    screen.style.display = 'flex';
    dvSetSvc();
}

// Отрисовка панели услуг: список, поиск, категории
function dvSetSvc() {
    const scr = document.getElementById('group-screen');
    if (!scr) return;
    const pane = scr.querySelector('#dvPane'), dock = scr.querySelector('#dvDock');
    if (!pane || !dock) return;
    pane.innerHTML = dvPaneHTML();
    dock.innerHTML = dvDockHTML();
    dock.classList.add('svc');
    dvBindSvc(); dvPaintSvc(); dvLoadSvc();
}

// Любой переход в «Развлечения» (плитка на главной, кнопка «создать», лента) ведёт на этот экран
if (typeof openGroup === 'function') {
    const _openGroupSvc = openGroup;
    openGroup = function (id) { return id === 'services' ? openServicesScreen() : _openGroupSvc.apply(this, arguments); };
}