// ============================================
// ВАРИАНТЫ ВНУТРИ КАРТОЧКИ ЖИЛЬЯ
// Один адрес — одна карточка. Само объявление — первый вариант (своя цена, гости, фото, календарь).
// Если по этому адресу есть ещё номера или домики, они добавляются как варианты 2…10: у каждого своё название,
// описание, цена, гости, удобства, фото (до 8) и календарь занятости. В ленте остаётся одна карточка «от N ₽».
// Файл надстраивает форму из profile.js и страницу из listing.js, не переписывая их.
// Здесь же календарь занятости с выбором диапазона дат («с 1 по 15» → «Эти даты заняты»).
// ============================================
const UNITS_MAX = 9;             // дополнительных вариантов (вместе с карточкой — 10)
const UNIT_PHOTOS_MAX = 8;       // фото одного варианта
const UNITS_PHOTOS_TOTAL = 30;   // и всего во всех вариантах карточки

const unitEsc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(String(s == null ? '' : s)) : String(s == null ? '' : s));
const unitsWord = (n) => { const k = n % 100, d = n % 10; return n + ' ' + (k >= 11 && k <= 14 ? 'вариантов' : d === 1 ? 'вариант' : d >= 2 && d <= 4 ? 'варианта' : 'вариантов'); };
const unitPerWord = () => (formState && formState.term === 'long' ? '/мес' : '/сут');

function unitFromServer(u) {
    return {
        id: u.id || '', name: u.name || '', priceNum: Number(u.priceNum) || 0, guests: u.guests || '', rooms: u.rooms || '',
        description: u.description || '', amenities: [...(u.amenities || [])], photos: [...(u.photos || [])], busy: new Set(u.busy || [])
    };
}

// ---------- КАЛЕНДАРЬ ЗАНЯТОСТИ: выбор диапазона ----------
// Нажмите первую и последнюю дату (с 1 по 15): период подсветится красным, ниже кнопка «Эти даты заняты».
// Если все выбранные даты уже заняты, кнопка называется «Освободить даты». opts: { busy: Set<ISO> (меняется на месте), onChange() }
function busyRangeEditor(host, opts) {
    const busy = opts.busy;
    const today = toISO(new Date());
    const view = new Date(); view.setDate(1); view.setHours(12, 0, 0, 0);
    let sel = { start: null, end: null };
    if (opts.pick && opts.pick.start) {       // период уже выделен (запрос гостя): открываем его месяц
        sel = { start: opts.pick.start, end: opts.pick.end && opts.pick.end !== opts.pick.start ? opts.pick.end : null };
        const ps = opts.pick.start > today ? opts.pick.start : today;
        view.setFullYear(Number(ps.slice(0, 4)), Number(ps.slice(5, 7)) - 1, 1);
    }
    const lastDay = () => sel.end || sel.start;
    const pickDays = () => { const out = []; if (!sel.start) return out; for (let d = sel.start; d <= lastDay(); d = addDays(d, 1)) if (d >= today) out.push(d); return out; };

    function render() {
        const y = view.getFullYear(), m = view.getMonth();
        const lead = (new Date(y, m, 1, 12).getDay() + 6) % 7;
        const days = new Date(y, m + 1, 0).getDate();
        const now = new Date();
        const canPrev = y > now.getFullYear() || (y === now.getFullYear() && m > now.getMonth());
        let cells = '';
        for (let i = 0; i < lead; i++) cells += '<span class="cal-empty"></span>';
        for (let d = 1; d <= days; d++) {
            const iso = y + '-' + p2(m + 1) + '-' + p2(d);
            const past = iso < today;
            let cls = 'cal-day';
            if (past) cls += ' past'; else if (busy.has(iso)) cls += ' busy';
            if (iso === today) cls += ' today';
            if (sel.start && iso >= sel.start && iso <= lastDay()) cls += ' pick' + (iso === sel.start ? ' pick-start' : '') + (iso === lastDay() ? ' pick-end' : '');
            cells += `<button type="button" class="${cls}" data-iso="${iso}" ${past ? 'disabled' : ''}>${d}</button>`;
        }
        const pd = pickDays();
        let bar = '<div class="cal-act hint">Нажмите первую и последнюю дату, например с 1 по 15</div>';
        if (sel.start) {
            const free = pd.length && pd.every(d => busy.has(d));
            const label = sel.end && sel.end !== sel.start ? fmtDay(sel.start) + ' — ' + fmtDay(sel.end) + ' · ' + pd.length + ' дн.' : fmtDay(sel.start);
            bar = `<div class="cal-act"><span class="cal-act-label">${label}</span>
                <button type="button" class="cal-act-btn ${free ? 'free' : 'busy'}" data-act="${free ? 'free' : 'busy'}" ${pd.length ? '' : 'disabled'}>${free ? 'Освободить даты' : (sel.end && sel.end !== sel.start ? 'Эти даты заняты' : 'Эта дата занята')}</button>
                <button type="button" class="cal-act-x" data-act="clear" aria-label="Снять выбор"><i class="fas fa-xmark"></i></button></div>`;
        }
        host.classList.add('cal-edit');
        host.innerHTML = `
            <div class="cal-head">
                <button type="button" class="cal-nav" data-nav="-1" ${canPrev ? '' : 'disabled'} aria-label="Предыдущий месяц"><i class="fas fa-chevron-left"></i></button>
                <div class="cal-title">${MONTHS[m]} ${y}</div>
                <button type="button" class="cal-nav" data-nav="1" aria-label="Следующий месяц"><i class="fas fa-chevron-right"></i></button>
            </div>
            <div class="cal-week"><span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span></div>
            <div class="cal-grid">${cells}</div>
            ${bar}
            <div class="cal-legend"><span><i class="lg lg-busy"></i>Занято</span><span><i class="lg lg-free"></i>Свободно</span></div>`;
    }

    host.onclick = (e) => {
        const nav = e.target.closest('[data-nav]');
        if (nav) { if (!nav.disabled) { view.setMonth(view.getMonth() + Number(nav.dataset.nav)); render(); } return; }
        const act = e.target.closest('[data-act]');
        if (act) {
            if (act.dataset.act === 'clear') { sel = { start: null, end: null }; render(); return; }
            const pd = pickDays();
            pd.forEach(d => { if (act.dataset.act === 'busy') busy.add(d); else busy.delete(d); });
            sel = { start: null, end: null }; render();
            if (opts.onChange) opts.onChange();
            return;
        }
        const btn = e.target.closest('.cal-day');
        if (!btn || btn.disabled) return;
        const iso = btn.dataset.iso;
        if (!sel.start || sel.end) sel = { start: iso, end: null };
        else if (iso < sel.start) sel = { start: iso, end: sel.start };
        else sel.end = iso;
        render();
    };
    render();
    return { getSel: () => sel, clear: () => { sel = { start: null, end: null }; render(); } };
}

// все календари «для хозяина» (edit: true) — с выбором диапазона; для гостей остаётся прежний
const _buildCalendarUnits = buildCalendar;
buildCalendar = function (host, opts) {
    return opts && opts.edit ? busyRangeEditor(host, opts) : _buildCalendarUnits.apply(this, arguments);
};

// Зима для автопродления: с 1 октября по 30 апреля (проверку делает и сервер)
const winterNow = (d = new Date()) => { const m = d.getMonth() + 1; return m >= 10 || m <= 4; };

// ---------- ФОРМА: «Другие номера и домики» ----------
function unitsInit(editId) {
    const screen = document.getElementById('form-screen');
    if (!screen || !document.getElementById('fmTitle') || !formState) return;
    const calBlock = document.getElementById('fmCal') ? document.getElementById('fmCal').closest('.form-block') : null;
    if (!calBlock || document.getElementById('fmUnits')) return;
    const old = editId ? myAdsAll().find(a => String(a.id) === String(editId)) : null;
    formState.units = old && Array.isArray(old.units) ? old.units.map(unitFromServer) : [];
    if (old && old.main) {           // у карточки с вариантами цена, гости и занятость на верхнем уровне — общие, а свои лежат в main
        const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
        set('fmPrice', old.main.priceNum || ''); set('fmGuests', old.main.guests || ''); set('fmRooms', old.main.rooms || '');
        formState.busy = new Set(old.main.busy || []);
    }
    calBlock.insertAdjacentHTML('afterend', `
        <div class="form-block" id="fmUnits">
            <div class="form-h">Ещё номера и домики по этому адресу</div>
            <div class="form-hint">Это объявление — вариант 1. Если по этому адресу есть ещё номера или домики, добавьте их: у каждого своё название, цена, фото и календарь. Всего до ${UNITS_MAX + 1} вариантов.</div>
            <div id="fmUnitList"></div>
            <button type="button" class="ghost-btn small" id="fmUnitAdd"><i class="fas fa-plus"></i> <span></span></button>
        </div>`);
    if (winterNow()) {          // автопродление на зиму: галочка видна с 1 октября по 30 апреля
        document.getElementById('fmUnits').insertAdjacentHTML('afterend', `
        <div class="form-block" id="fmWinterBlock">
            <label class="winter-check"><input type="checkbox" id="fmWinter"${old && old.autoWinter ? ' checked' : ''}><span><b><i class="fas fa-snowflake"></i> Автопродление на зиму</b><small>С 1 октября по 30 апреля объявление продлевается само. Раз в месяц спросим, актуальны ли цены и даты. Если не ответите 3 дня, объявление скроется. Летом обновляйте вручную.</small></span></label>
        </div>`);
    }
    document.getElementById('fmUnitAdd').onclick = () => unitEdit(-1);
    document.getElementById('fmUnitList').onclick = (ev) => {
        const ed = ev.target.closest('[data-unit-edit]'), del = ev.target.closest('[data-unit-del]');
        if (ed) unitEdit(Number(ed.dataset.unitEdit));
        else if (del) { formState.units.splice(Number(del.dataset.unitDel), 1); unitsPaint(); }
    };
    unitsPaint();
}

function unitsPaint() {
    const list = document.getElementById('fmUnitList');
    if (!list || !formState) return;
    const units = formState.units || [];
    const btn = document.getElementById('fmUnitAdd');
    btn.querySelector('span').textContent = 'Добавить вариант ' + (units.length + 2);
    btn.style.display = units.length >= UNITS_MAX ? 'none' : '';
    list.innerHTML = units.map((u, i) => `
        <div class="unit-row">
            <button type="button" class="unit-main" data-unit-edit="${i}"><b>${unitEsc(u.name)}</b>
                <small>Вариант ${i + 2} · ${unitEsc(fmtMoney(u.priceNum))}${unitPerWord()}${u.guests ? ' · до ' + unitEsc(u.guests) + ' гост.' : ''}${u.busy.size ? ' · занято дат: ' + u.busy.size : ''}</small></button>
            <button type="button" data-unit-edit="${i}" aria-label="Изменить"><i class="fas fa-pen"></i></button>
            <button type="button" data-unit-del="${i}" aria-label="Удалить"><i class="fas fa-trash"></i></button>
        </div>`).join('');
}

// окно варианта: i = -1 — новый
function unitEdit(i) {
    const units = formState.units || [];
    const isNew = i < 0;
    if (isNew && units.length >= UNITS_MAX) { showToast('Не больше ' + (UNITS_MAX + 1) + ' вариантов'); return; }
    const u = isNew ? { id: '', name: '', priceNum: '', guests: '', rooms: '', description: '', amenities: [], photos: [], busy: new Set() } : units[i];
    const draft = { ...u, photos: [...u.photos], busy: new Set(u.busy), amenities: new Set(u.amenities) };
    const others = units.filter((x, k) => k !== i).reduce((n, x) => n + x.photos.length, 0);
    const photoRoom = () => Math.min(UNIT_PHOTOS_MAX - draft.photos.length, UNITS_PHOTOS_TOTAL - others - draft.photos.length);
    const n = (isNew ? units.length : i) + 2;
    openSheet('Вариант ' + n, `
        <div class="unit-form">
            <label class="field"><span>Название</span><input id="unName" maxlength="40" value="${unitEsc(draft.name)}" placeholder="Например: комната на двоих"></label>
            <label class="field"><span>Коротко о варианте</span><textarea id="unDesc" rows="2" maxlength="500" placeholder="Чем отличается: вид, этаж, кровати">${unitEsc(draft.description)}</textarea></label>
            <div class="two-cols">
                <label class="field"><span>Цена, ₽ ${unitPerWord() === '/мес' ? 'за месяц' : 'за сутки'}</span><input id="unPrice" type="number" inputmode="numeric" min="0" value="${draft.priceNum || ''}" placeholder="2500"></label>
                <label class="field"><span>Сколько гостей</span><input id="unGuests" type="number" inputmode="numeric" min="1" max="30" value="${unitEsc(draft.guests)}" placeholder="3"></label>
            </div>
            <label class="field"><span>Комнаты и площадь</span><input id="unRooms" maxlength="40" value="${unitEsc(draft.rooms)}" placeholder="1 комната · 32 м²"></label>
            <div class="form-h">Удобства</div>
            <div class="chip-row" id="unAmen">${AMENITIES.map(a => `<button type="button" class="chip chip-toggle ${draft.amenities.has(a.l) ? 'on' : ''}" data-a="${unitEsc(a.l)}"><i class="fas ${a.i}"></i>${unitEsc(a.l)}</button>`).join('')}</div>
            <div class="form-h">Фото (до ${UNIT_PHOTOS_MAX} шт.)</div>
            <div class="photo-grid" id="unPhotos"></div>
            <input type="file" id="unFile" accept="image/*" multiple hidden>
            <div class="form-h">Занятые даты</div>
            <div class="cal" id="unCal"></div>
            <button type="button" class="act-write unit-save" id="unSave"><i class="fas fa-check"></i><span>Готово</span></button>
        </div>`, (el) => {
        const $ = (id) => el.querySelector('#' + id);
        const paintPhotos = () => {
            $('unPhotos').innerHTML = draft.photos.map((src, k) => `<div class="photo-tile ${k === 0 ? 'cover' : ''}"><img src="${src}" alt=""><button type="button" data-del="${k}" aria-label="Убрать фото"><i class="fas fa-xmark"></i></button></div>`).join('')
                + (photoRoom() > 0 ? '<button type="button" class="photo-add"><i class="fas fa-camera"></i><span>Добавить</span></button>' : '');
        };
        paintPhotos();
        $('unAmen').onclick = (ev) => {
            const b = ev.target.closest('.chip-toggle'); if (!b) return;
            if (draft.amenities.has(b.dataset.a)) draft.amenities.delete(b.dataset.a); else draft.amenities.add(b.dataset.a);
            b.classList.toggle('on');
        };
        $('unPhotos').onclick = (ev) => {
            const d = ev.target.closest('[data-del]');
            if (d) { draft.photos.splice(Number(d.dataset.del), 1); paintPhotos(); return; }
            if (ev.target.closest('.photo-add')) $('unFile').click();
        };
        $('unFile').onchange = async () => {
            const room = photoRoom();
            if (room <= 0) showToast('Всего не больше ' + UNITS_PHOTOS_TOTAL + ' фото во всех вариантах');
            for (const f of [...$('unFile').files].slice(0, Math.max(0, room))) {
                try { draft.photos.push(await fileToDataURL(f, 1000, 0.72)); } catch (e) { /* битый файл пропускаем */ }
            }
            $('unFile').value = ''; paintPhotos();
        };
        buildCalendar($('unCal'), { busy: draft.busy, edit: true });
        $('unSave').onclick = () => {
            const name = $('unName').value.trim(), price = Number($('unPrice').value);
            if (!name) { showToast('Назовите вариант, например «комната на двоих»'); $('unName').focus(); return; }
            if (!price || price <= 0) { showToast('Укажите цену варианта'); return; }
            const out = { ...draft, name, priceNum: price, guests: $('unGuests').value.trim(), rooms: $('unRooms').value.trim(), description: $('unDesc').value.trim(), amenities: [...draft.amenities] };
            if (isNew) units.push(out); else units[i] = out;
            closeSheet();
            unitsPaint();
        };
    });
}

// форма: добавляем блок вариантов. Цепляемся к wireAdForm, а не к openAdForm: «Добавить новое жильё» и «Изменить» из окна выбора
// открывают форму в обход обёрток openAdForm, а wireAdForm вызывается при любом открытии формы
const _wireAdFormUnits = wireAdForm;
wireAdForm = function (screen) {
    _wireAdFormUnits.apply(this, arguments);
    try { unitsInit(formState && formState.id ? formState.id : null); } catch (e) { /* без вариантов форма работает как раньше */ }
};

const _saveAdFormUnits = saveAdForm;
saveAdForm = function () {
    const units = (formState && formState.units) || [];
    if (formState) formState._units = units.length ? units : null;
    const w = document.getElementById('fmWinter');
    if (formState) formState._winter = w ? w.checked : undefined;     // галочки нет (лето) — флаг не трогаем
    return _saveAdFormUnits.apply(this, arguments);
};

// отправка: варианты едут вместе с карточкой, фото вариантов сжимаются сильнее обычных; цену «от» и общую занятость считает сервер
const _publishAdUnits = publishAd;
publishAd = async function (ad, remoteId, done) {
    const units = formState && document.getElementById('fmTitle') ? formState._units : null;
    if (formState) formState._units = null;          // варианты едут только с этим сохранением, а не со следующим
    const winter = formState && document.getElementById('fmTitle') ? formState._winter : undefined;
    if (typeof winter === 'boolean') ad = { ...ad, autoWinter: winter };
    if (units && units.length) {
        try {
            const out = [];
            for (const u of units) {
                const photos = [];
                for (const p of u.photos.slice(0, UNIT_PHOTOS_MAX)) { const fit = await fitPhoto(p, 150000); if (fit) photos.push(fit); }
                out.push({ id: u.id || undefined, name: u.name, priceNum: u.priceNum, price: fmtMoney(u.priceNum) + unitPerWord(), guests: u.guests, rooms: u.rooms, description: u.description, amenities: u.amenities, photos, busy: [...u.busy].sort() });
            }
            ad = { ...ad, units: out, facts: [...(ad.facts || []), { i: 'fa-door-open', t: 'Вариантов: ' + (units.length + 1) }] };
        } catch (e) { showToast('Не удалось подготовить варианты'); done(false); return; }
    }
    return _publishAdUnits.call(this, ad, remoteId, done);
};

// ---------- СТРАНИЦА ОБЪЯВЛЕНИЯ ----------
let unitPick = null;      // { adId, unit } — вариант, который гость сейчас смотрит

const _openListingUnits = openListing;
openListing = function (adId) {
    unitPick = null;
    _openListingUnits.apply(this, arguments);
    try { unitsListing(); } catch (e) { /* без вариантов страница работает как раньше */ }
};

const unitWordOf = (ad) => (ad && ad.terms && ad.terms.some(t => t && t.l === 'Срок аренды' && /длит/i.test(t.v)) ? '/мес' : '/сут');
const unitPrice = (ad, u) => u.price || (fmtMoney(u.priceNum) + unitWordOf(ad));

function unitsListing() {
    const ad = typeof listingAd !== 'undefined' ? listingAd : null;
    if (!ad || !Array.isArray(ad.units) || !ad.units.length) return;
    const owner = document.querySelector('#listingScroll .owner-card');
    if (!owner || document.getElementById('listingUnits')) return;
    // сама страница — первый вариант: его цена и его календарь (а не общая «от» и пересечение занятости)
    if (ad.main) {
        const priceEl = document.querySelector('#listingScroll .listing-price');
        if (priceEl && ad.main.price) priceEl.textContent = ad.main.price;
        listingAd = { ...ad, priceNum: ad.main.priceNum };
        const host = document.getElementById('listingCal');
        if (host) listingCal = buildCalendar(host, { busy: new Set(ad.main.busy || []), onChange: (sel) => { listingSel = sel || { start: null, end: null }; updateCalSummary(); } });
    }
    owner.insertAdjacentHTML('beforebegin', `
        <section class="l-section" id="listingUnits">
            <h2 class="l-h">Ещё у этого хозяина <span class="unit-count">${unitsWord(ad.units.length + 1)} по этому адресу</span></h2>
            <div class="unit-tabs" role="tablist">${ad.units.map((u, i) => `
                <button type="button" class="unit-tab" role="tab" data-unit="${i}" aria-selected="false">
                    <b>${unitEsc(u.name)}</b><span>${unitEsc(unitPrice(ad, u))}</span>
                </button>`).join('')}</div>
            <div class="unit-detail" id="unitDetail"><p class="unit-note">Нажмите на вариант, чтобы увидеть его фото.</p></div>
        </section>`);
    // прежний блок «Ещё у этого хозяина» (его объявления по другим адресам) переименован, чтобы названия не совпадали
    document.querySelectorAll('#listingScroll .l-h').forEach(h => { if (!h.closest('#listingUnits') && h.textContent.trim() === 'Ещё у этого хозяина') h.textContent = 'Другие объявления этого хозяина'; });
    const detail = document.getElementById('unitDetail'), note = detail.innerHTML;
    document.getElementById('listingUnits').onclick = (ev) => {
        const ph = ev.target.closest('[data-unit-open]');
        if (ph) { unitOpen(Number(ph.dataset.unitOpen), Number(ph.dataset.photo || 0)); return; }
        const tab = ev.target.closest('.unit-tab');
        if (!tab) return;
        const i = Number(tab.dataset.unit), same = tab.classList.contains('on');
        document.querySelectorAll('#listingUnits .unit-tab').forEach(x => { const on = !same && x === tab; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
        if (same) { detail.innerHTML = note; return; }
        const u = ad.units[i];
        const meta = [u.guests ? 'до ' + u.guests + ' гост.' : '', u.rooms || ''].filter(Boolean).map(unitEsc).join(' · ');
        detail.innerHTML = `${u.photos && u.photos.length ? `<div class="unit-photos">${u.photos.map((src, k) => `<img src="${unitEsc(src)}" alt="" loading="lazy" data-unit-open="${i}" data-photo="${k}">`).join('')}</div>` : ''}
            <div class="unit-meta"><b>${unitEsc(unitPrice(ad, u))}</b>${meta ? ` · <span>${meta}</span>` : ''}</div>
            <button type="button" class="unit-open" data-unit-open="${i}">Открыть вариант <i class="fas fa-arrow-right"></i></button>`;
    };
}

// страница отдельного варианта: фото, цена, гости, описание, удобства, календарь
function unitOpen(i, photoIdx) {
    const ad = typeof listingAd !== 'undefined' ? listingAd : null;
    const u = ad && ad.units && ad.units[i];
    if (!u) return;
    unitPick = { adId: String(ad.id), unit: u };
    listingSel = { start: null, end: null };
    const e = unitEsc;
    const photos = (u.photos || []).filter(Boolean);
    const mine = !!ad.mine;
    const phone = (ad.owner && ad.owner.phone || '').replace(/[^\d+]/g, '');
    let screen = document.getElementById('unit-screen');
    if (!screen) { screen = document.createElement('section'); screen.id = 'unit-screen'; screen.className = 'listing-screen unit-screen'; document.body.appendChild(screen); }
    const chips = [u.guests ? `<span class="chip"><i class="fas fa-users"></i>до ${e(u.guests)} гост.</span>` : '', u.rooms ? `<span class="chip"><i class="fas fa-bed"></i>${e(u.rooms)}</span>` : ''].join('');
    const amen = (u.amenities || []).map(a => `<span class="chip chip-soft"><i class="fas ${typeof amenityIcon === 'function' ? amenityIcon(a) : 'fa-check'}"></i>${e(a)}</span>`).join('');
    screen.innerHTML = `
        <div class="listing-scroll" id="unitScroll">
            <div class="listing-gallery">
                ${photos.length ? `<div class="gallery-track" id="unitTrack">${photos.map((src, k) => `<img src="${e(src)}" alt="Фото ${k + 1}" loading="${k ? 'lazy' : 'eager'}" data-lb="${k}">`).join('')}</div>` : '<div class="gallery-empty"><i class="fas fa-image"></i><span>Фото пока нет</span></div>'}
                <button class="gallery-back" id="unitBack" aria-label="Назад"><i class="fas fa-arrow-left"></i></button>
                ${photos.length > 1 ? `<div class="gallery-count" id="unitCount">1 / ${photos.length}</div>` : ''}
            </div>
            <div class="listing-body">
                <div class="listing-price-row"><div class="listing-price">${e(unitPrice(ad, u))}</div></div>
                <h1 class="listing-title">${e(u.name)}</h1>
                <div class="listing-loc"><i class="fas fa-map-marker-alt"></i>${e(ad.location || '')}</div>
                ${chips ? `<div class="chip-row">${chips}</div>` : ''}
                ${u.description ? `<section class="l-section"><h2 class="l-h">Описание</h2><p class="l-text">${e(u.description)}</p></section>` : ''}
                ${amen ? `<section class="l-section"><h2 class="l-h">Удобства</h2><div class="chip-row">${amen}</div></section>` : ''}
                <section class="l-section">
                    <h2 class="l-h">Свободные даты</h2>
                    <div class="cal" id="unitCal"></div>
                    <div class="cal-summary" id="unitSummary">Выберите дату заезда и дату выезда</div>
                </section>
                <p class="unit-parent">Вариант жилья «${e(ad.title)}». <button type="button" class="rv-link" id="unitParent">Вернуться к объявлению</button></p>
            </div>
        </div>
        ${mine ? '' : `<div class="listing-actions">
            ${phone ? `<a class="act-call" href="tel:${e(phone)}"><i class="fas fa-phone"></i><span>Позвонить</span></a>` : `<button type="button" class="act-call" id="unitNoPhone"><i class="fas fa-phone"></i><span>Позвонить</span></button>`}
            <button type="button" class="act-write" id="unitWrite"><i class="fas fa-comment-dots"></i><span id="unitWriteText">Написать</span></button>
        </div>`}`;
    screen.style.display = 'flex';
    const close = () => { if (screen) { screen.style.display = 'none'; screen.innerHTML = ''; } };
    document.getElementById('unitBack').onclick = close;
    document.getElementById('unitParent').onclick = close;
    const np = document.getElementById('unitNoPhone'); if (np) np.onclick = () => showToast('Хозяин не указал телефон');
    const track = document.getElementById('unitTrack'), cnt = document.getElementById('unitCount');
    if (track) {
        if (photoIdx) track.scrollLeft = photoIdx * track.clientWidth;
        if (cnt) track.addEventListener('scroll', () => { cnt.textContent = (Math.round(track.scrollLeft / track.clientWidth) + 1) + ' / ' + photos.length; }, { passive: true });
        track.onclick = (ev) => { const im = ev.target.closest('[data-lb]'); if (im) { listingPhotos = photos; openLightbox(Number(im.dataset.lb)); } };
    }
    const sum = document.getElementById('unitSummary'), wt = document.getElementById('unitWriteText');
    buildCalendar(document.getElementById('unitCal'), {
        busy: new Set(u.busy || []),
        onChange: (sel) => {
            listingSel = sel || { start: null, end: null };
            const { start, end } = listingSel;
            if (start && end) {
                const n = daysBetween(start, end), total = (u.priceNum || 0) * n;
                sum.innerHTML = `<b>${fmtDay(start)} — ${fmtDay(end)}</b> · ${n} ${nightsWord(n)}` + (total ? `<span class="cal-total">≈ ${fmtMoney(total)}</span>` : '');
                sum.classList.add('ready'); if (wt) wt.textContent = 'Написать · ' + fmtDay(start) + ' — ' + fmtDay(end);
            } else {
                sum.textContent = start ? 'Заезд ' + fmtDay(start) + '. Теперь выберите дату выезда' : 'Выберите дату заезда и дату выезда';
                sum.classList.remove('ready'); if (wt) wt.textContent = 'Написать';
            }
        }
    });
    const w = document.getElementById('unitWrite');
    if (w) w.onclick = () => { const id = String(ad.id); close(); openDM(id); };
}

// в сообщении хозяину называем выбранный вариант
const _startDmUnits = startDm;
startDm = function (ownerName, ad, prefill) {
    if (unitPick && ad && String(ad.id) === unitPick.adId && typeof prefill === 'string') {
        prefill = prefill.replace('Интересует «' + ad.title + '»', 'Интересует «' + ad.title + '», вариант «' + unitPick.unit.name + '»');
    }
    // даты, выбранные гостем, уходят в сообщение словами («с 5 по 10 декабря») и отдельно — для кнопки «Проверить даты» у хозяина
    window._dmBooking = null;
    const sel = typeof listingSel !== 'undefined' ? listingSel : null;
    if (ad && /^l_/.test(String(ad.id)) && sel && sel.start && sel.end && typeof prefill === 'string') {
        const phrase = rangeRu(sel.start, sel.end);
        prefill = prefill.replace(/, даты: .*?\. Свободно\?$/, ', ' + phrase + '. Свободно?');
        window._dmBooking = { adId: String(ad.id), unit: unitPick && String(ad.id) === unitPick.adId && unitPick.unit ? unitPick.unit.id : undefined, from: sel.start, to: sel.end, phrase };
    }
    return _startDmUnits.call(this, ownerName, ad, prefill);
};

// ---------- ЗАПРОС ДАТ В СООБЩЕНИИ ----------
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
function rangeRu(from, to) {
    const f = from.split('-').map(Number), t = to.split('-').map(Number);
    if (from === to) return 'на ' + f[2] + ' ' + MONTHS_GEN[f[1] - 1];
    return f[1] === t[1] && f[0] === t[0] ? `с ${f[2]} по ${t[2]} ${MONTHS_GEN[t[1] - 1]}` : `с ${f[2]} ${MONTHS_GEN[f[1] - 1]} по ${t[2]} ${MONTHS_GEN[t[1] - 1]}`;
}

// к первому отправленному сообщению с этими датами прикладываем booking (при повторе отправки с тем же clientId он тоже уходит)
const bookingByClient = new Map();
const _sendDmBk = sendDm;
sendDm = function () {
    const b = window._dmBooking, input = document.getElementById('chatInput');
    if (b && typeof currentDm !== 'undefined' && currentDm && input && input.value.includes(b.phrase)) window._dmBookingSend = { adId: b.adId, unit: b.unit, from: b.from, to: b.to };
    try { return _sendDmBk.apply(this, arguments); } finally { window._dmBookingSend = null; }
};
const _socketAskBk = socketAsk;
socketAsk = function (event, data, cb) {
    if (event === 'dm-send' && data && data.clientId) {
        if (window._dmBookingSend) { bookingByClient.set(data.clientId, window._dmBookingSend); window._dmBookingSend = null; window._dmBooking = null; }
        const bk = bookingByClient.get(data.clientId);
        if (bk) data = { ...data, booking: bk };
    }
    return _socketAskBk.call(this, event, data, cb);
};

// диалог, который сейчас открыт: из него берём объявление, о котором идёт речь
let bkConv = null;
const _openDmChatBk = openDmChat;
openDmChat = function (conv) { bkConv = conv || null; return _openDmChatBk.apply(this, arguments); };

// даты из текста сообщения («с 5 по 10 декабря», «с 28 ноября по 3 декабря», «на 5 декабря») — если сервер даты не приложил
function bookingFromText(text) {
    const t = String(text || '');
    if (!/интересует/i.test(t)) return null;
    const M = MONTHS_GEN.join('|');
    let m = t.match(new RegExp(`с (\\d{1,2}) (${M}) по (\\d{1,2}) (${M})`)) || t.match(new RegExp(`с (\\d{1,2}) по (\\d{1,2}) (${M})`)) || t.match(new RegExp(`на (\\d{1,2}) (${M})`));
    if (!m) return null;
    let d1, m1, d2, m2;
    if (m.length === 5) [d1, m1, d2, m2] = [m[1], m[2], m[3], m[4]];
    else if (m.length === 4 && /^с/.test(m[0])) [d1, m1, d2, m2] = [m[1], m[3], m[2], m[3]];
    else [d1, m1, d2, m2] = [m[1], m[2], m[1], m[2]];
    const today = toISO(new Date()), y0 = new Date().getFullYear();
    const mk = (d, mon, y) => y + '-' + p2(MONTHS_GEN.indexOf(mon) + 1) + '-' + p2(Number(d));
    let y = y0, from = mk(d1, m1, y);
    if (from < addDays(today, -1)) { y++; from = mk(d1, m1, y); }
    let to = mk(d2, m2, y);
    if (to < from) to = mk(d2, m2, y + 1);
    const vm = t.match(/вариант «([^»]+)»/);
    return { from, to, unitName: vm ? vm[1] : '' };
}

// у хозяина под таким сообщением кнопка «Проверить даты» → календарь этого варианта
const _renderDmMessageBk = renderDmMessage;
renderDmMessage = function (m) {
    const html = _renderDmMessageBk.apply(this, arguments);
    if (!m) return html;
    const me = getAccount();
    if (me && m.from && m.from.id === me.id) return html;
    let b = m.booking;
    if (!b && bkConv && /^l_[a-f0-9]{16}$/.test(String(bkConv.adId || '')) && m.text) {
        const t = bookingFromText(m.text);
        if (t) b = { adId: bkConv.adId, from: t.from, to: t.to, unitName: t.unitName };
    }
    if (!b) return html;
    const e = unitEsc;
    const btn = `<button type="button" class="bk-check" data-bk-ad="${e(b.adId)}" data-bk-unit="${e(b.unit || '')}" data-bk-uname="${e(b.unitName || '')}" data-bk-from="${e(b.from)}" data-bk-to="${e(b.to)}"><i class="fas fa-calendar-check"></i>Проверить даты</button>`;
    return html.replace(/<\/div><\/div><\/div><\/div>$/, '</div>' + btn + '</div></div></div>');
};

// ---------- «МОИ ПУБЛИКАЦИИ»: управление календарём ----------
// Под карточкой одна кнопка «Календарь». Если у объявления есть варианты, по нажатию раскрывается список
// (Вариант 1 — основной, Вариант 2, 3…), у каждого своя кнопка «Календарь»; без вариантов кнопка сразу открывает календарь.
const pubUnitsOpen = new Set();
function pubUnitChipsHTML(ad) {
    const e = unitEsc;
    if (!ad || ad.mine === false) return '';
    if (!Array.isArray(ad.units) || !ad.units.length) {
        return `<div class="pub-units"><button type="button" class="pub-unit" data-pub-unit="${e(ad.id)}" data-pub-uid=""><i class="fas fa-calendar-days"></i>Календарь</button></div>`;
    }
    const open = pubUnitsOpen.has(String(ad.id));
    const row = (uid, label) => `<div class="pub-unit-row"><span>${e(label)}</span><button type="button" class="pub-unit" data-pub-unit="${e(ad.id)}" data-pub-uid="${e(uid)}"><i class="fas fa-calendar-days"></i>Календарь</button></div>`;
    return `<div class="pub-units pub-units-col">
        <button type="button" class="pub-unit pub-unit-toggle" data-pub-toggle="${e(ad.id)}" aria-expanded="${open}"><i class="fas fa-calendar-days"></i>Управление календарём <i class="fas fa-chevron-${open ? 'up' : 'down'}"></i></button>
        ${open ? `<div class="pub-unit-list">${row('', ad.title)}${ad.units.map((u) => row(u.id, u.name)).join('')}</div>` : ''}
    </div>`;
}

// Автопродление на зиму в «Моих публикациях»: вопрос «Цены и даты актуальны?» и переключатель
function pubWinterHTML(ad) {
    const e = unitEsc;
    if (!ad || ad.mine === false || String(ad.id).startsWith('my-')) return '';
    let h = '';
    if (ad.autoWinter && ad.winterAsk > 0) {
        const d = new Date(ad.winterAsk), p2 = (n) => String(n).padStart(2, '0');
        h += `<div class="pub-ask"><div><b><i class="fas fa-circle-question"></i> Цены и даты актуальны?</b><small>Ответьте до ${p2(d.getDate())}.${p2(d.getMonth() + 1)} ${p2(d.getHours())}:${p2(d.getMinutes())}, иначе объявление скроется</small></div><button type="button" class="rp-main" data-pub-confirm="${e(ad.id)}">Да, актуально</button></div>`;
    }
    if (winterNow() || ad.autoWinter) {
        h += `<label class="pub-auto"><input type="checkbox" data-pub-auto="${e(ad.id)}"${ad.autoWinter ? ' checked' : ''}${!winterNow() && !ad.autoWinter ? ' disabled' : ''}><span><i class="fas fa-snowflake"></i> Автопродление на зиму${ad.autoWinter ? '<small>до 30 апреля</small>' : ''}</span></label>`;
    }
    return h;
}

function pubWinterCall(path, body, btn, okMsg) {
    if (btn) btn.disabled = true;
    fetch(`${SERVER_URL}/api/listings/${encodeURIComponent(path.id)}/${path.act}`, { method: 'POST', headers: reqAuthHeaders(), body: JSON.stringify(body || {}) })
        .then(r => r.json()).then(d => {
            if (btn) btn.disabled = false;
            if (d && d.ok) { if (okMsg) showToast(okMsg); if (typeof fetchRemoteAds === 'function') fetchRemoteAds(); return; }
            if (btn && btn.type === 'checkbox') btn.checked = !btn.checked;
            showToast((d && d.message) || 'Не удалось сохранить');
        }).catch(() => { if (btn) { btn.disabled = false; if (btn.type === 'checkbox') btn.checked = !btn.checked; } showToast('Нет связи с сервером'); });
}

function pubUnitCalendar(adId, uid, req) {
    const ad = myAdsAll().find(a => String(a.id) === String(adId));
    if (!ad) return;
    if (ad.partial) { fetchFullAd(ad.id, (ok) => { if (ok) pubUnitCalendar(adId, uid, req); }); return; }
    const u = uid ? (ad.units || []).find(x => x.id === uid) : null;
    if (uid && !u) return;
    const busy = new Set(u ? u.busy || [] : (ad.main ? ad.main.busy || [] : ad.busy || []));
    const name = u ? u.name : ad.title;
    const photos = ((u ? u.photos : ad.photos) || []).filter(Boolean).slice(0, UNIT_PHOTOS_MAX);
    // запрос гостя: сколько из его дат уже занято
    let reqHTML = '';
    if (req && req.from && req.to) {
        const days = []; for (let d = req.from; d <= req.to && days.length < 200; d = addDays(d, 1)) days.push(d);
        const taken = days.filter(d => busy.has(d)).length;
        const st = taken === 0 ? '<span class="bk-ok">Свободно</span>' : taken === days.length ? '<span class="bk-bad">Все даты заняты</span>' : `<span class="bk-bad">Занято ${taken} из ${days.length} дн.</span>`;
        reqHTML = `<div class="bk-req"><span>Запрос гостя: <b>${unitEsc(rangeRu(req.from, req.to))}</b></span>${st}</div>`;
    }
    openSheet(unitEsc(name), `
        ${photos.length ? `<div class="unit-photos">${photos.map((src) => `<img src="${unitEsc(src)}" alt="">`).join('')}</div>` : ''}
        ${reqHTML}
        <p class="auth-note" style="margin:0 4px 10px">${req ? 'Даты гостя выделены. Если они не свободны, нажмите «Эти даты заняты», а затем «Сохранить».' : 'Нажмите первую и последнюю дату, например с 1 по 15. Период станет красным, затем нажмите «Эти даты заняты».'}</p>
        <div class="cal" id="pubCal"></div>
        <button type="button" class="act-write unit-save" id="pubCalSave"><i class="fas fa-check"></i><span>Сохранить</span></button>`, (el) => {
        buildCalendar(el.querySelector('#pubCal'), { busy, edit: true, pick: req && req.from ? { start: req.from, end: req.to } : null });
        const btn = el.querySelector('#pubCalSave');
        btn.onclick = () => {
            btn.disabled = true;
            fetch(`${SERVER_URL}/api/listings/${encodeURIComponent(ad.id)}/busy`, { method: 'POST', headers: reqAuthHeaders(), body: JSON.stringify({ unit: uid || undefined, busy: [...busy].sort() }) })
                .then(r => r.json()).then(d => {
                    if (d && d.ok) { closeSheet(); showToast('Календарь сохранён'); if (typeof fetchRemoteAds === 'function') fetchRemoteAds(); return; }
                    btn.disabled = false; showToast((d && d.message) || 'Не удалось сохранить');
                }).catch(() => { btn.disabled = false; showToast('Нет связи с сервером'); });
        };
    });
}

document.addEventListener('change', (ev) => {
    const c = ev.target && ev.target.matches && ev.target.matches('[data-pub-auto]') ? ev.target : null;
    if (c) pubWinterCall({ id: c.dataset.pubAuto, act: 'auto' }, { on: c.checked }, c, c.checked ? 'Автопродление включено до 30 апреля' : 'Автопродление выключено');
}, true);

document.addEventListener('click', (ev) => {
    const bk = ev.target.closest && ev.target.closest('[data-bk-ad]');
    if (bk) {
        ev.stopPropagation();
        const id = bk.dataset.bkAd;
        if (!myAdsAll().some(a => String(a.id) === id)) { showToast('Это объявление снято с ленты или удалено. Опубликуйте его снова в «Моих публикациях»'); return; }
        let uid = bk.dataset.bkUnit || '';
        if (!uid && bk.dataset.bkUname) { const ad = myAdsAll().find(a => String(a.id) === id), u = ad && (ad.units || []).find(x => x.name === bk.dataset.bkUname); if (u) uid = u.id; }
        pubUnitCalendar(id, uid, { from: bk.dataset.bkFrom, to: bk.dataset.bkTo });
        return;
    }
    const cf = ev.target.closest && ev.target.closest('[data-pub-confirm]');
    if (cf) { ev.stopPropagation(); pubWinterCall({ id: cf.dataset.pubConfirm, act: 'confirm' }, {}, cf, 'Спасибо! Объявление остаётся в ленте'); return; }
    const t = ev.target.closest && ev.target.closest('[data-pub-toggle]');
    if (t) {
        ev.stopPropagation();
        const id = String(t.dataset.pubToggle);
        if (pubUnitsOpen.has(id)) pubUnitsOpen.delete(id); else pubUnitsOpen.add(id);
        if (typeof paintPubs === 'function') paintPubs();
        return;
    }
    const b = ev.target.closest && ev.target.closest('[data-pub-unit]');
    if (b) { ev.stopPropagation(); pubUnitCalendar(b.dataset.pubUnit, b.dataset.pubUid || ''); }
}, true);

// Позвонить — только для вошедших: гостю вместо звонка открывается вход
document.addEventListener('click', (ev) => {
    const a = ev.target.closest && ev.target.closest('a[href^="tel:"]');
    if (!a) return;
    let acc = true;
    try { acc = typeof getAccount === 'function' ? !!getAccount() : true; } catch (_) {}
    if (acc) return;
    ev.preventDefault(); ev.stopPropagation();
    if (typeof showToast === 'function') showToast('Войдите, чтобы позвонить');
    if (typeof openAuthSheet === 'function') openAuthSheet(() => { if (typeof showToast === 'function') showToast('Вы вошли — нажмите «Позвонить»'); }, 'login');
}, true);
