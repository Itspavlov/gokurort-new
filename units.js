// ============================================
// ВАРИАНТЫ ВНУТРИ КАРТОЧКИ ЖИЛЬЯ
// Один адрес — одна карточка. Если на участке несколько номеров или домиков, каждый добавляется вариантом
// (до 10): своя цена, гости, фото и календарь занятости. В ленте остаётся одна карточка «от N ₽».
// Файл надстраивает форму из profile.js, не переписывая её: добавляет блок «Номера и домики»,
// а при сохранении подставляет цену, гостей и занятые даты карточки по вариантам.
// ============================================
const UNITS_MAX = 10;
const UNIT_PHOTOS_MAX = 8;       // фото одного варианта
const UNITS_PHOTOS_TOTAL = 30;   // и всего во всех вариантах карточки

const unitEsc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(String(s == null ? '' : s)) : String(s == null ? '' : s));
const unitPerWord = () => (formState && formState.term === 'long' ? '/мес' : '/сут');

function unitFromServer(u) {
    return {
        id: u.id || '', name: u.name || '', priceNum: Number(u.priceNum) || 0, guests: u.guests || '', rooms: u.rooms || '',
        description: u.description || '', photos: [...(u.photos || [])], busy: new Set(u.busy || [])
    };
}

// те же правила, что на сервере: карточка занята только тогда, когда заняты все варианты
function unitsBusyAll(units) {
    if (!units.length) return [];
    return [...units[0].busy].filter(d => units.every(u => u.busy.has(d))).sort();
}

function unitsInit(editId) {
    const screen = document.getElementById('form-screen');
    if (!screen || !document.getElementById('fmTitle') || !formState) return;
    const anchor = document.getElementById('fmTitle').closest('.form-block');
    if (!anchor || document.getElementById('fmUnits')) return;
    const old = editId ? myAdsAll().find(a => String(a.id) === String(editId)) : null;
    formState.units = old && Array.isArray(old.units) && old.units.length >= 2 ? old.units.map(unitFromServer) : [];
    anchor.insertAdjacentHTML('afterend', `
        <div class="form-block" id="fmUnits">
            <div class="form-h">Номера и домики</div>
            <div class="form-hint" id="fmUnitsHint"></div>
            <div id="fmUnitList"></div>
            <button type="button" class="ghost-btn small" id="fmUnitAdd"><i class="fas fa-plus"></i> <span></span></button>
        </div>`);
    document.getElementById('fmUnitAdd').onclick = () => unitEdit(-1);
    document.getElementById('fmUnitList').onclick = (ev) => {
        const ed = ev.target.closest('[data-unit-edit]'), del = ev.target.closest('[data-unit-del]');
        if (ed) unitEdit(Number(ed.dataset.unitEdit));
        else if (del) unitRemove(Number(del.dataset.unitDel));
    };
    unitsPaint();
}

// поля «цена, гости, комнаты, календарь» принадлежат одному варианту; когда вариантов несколько, их заменяет список
function unitsSingleEls() {
    const w = (id) => { const el = document.getElementById(id); return el ? el.closest('label.field, .form-block') : null; };
    return [w('fmPrice'), w('fmGuests'), w('fmRooms'), document.getElementById('fmCal') ? document.getElementById('fmCal').closest('.form-block') : null].filter(Boolean);
}

function unitsPaint() {
    const list = document.getElementById('fmUnitList');
    if (!list || !formState) return;
    const units = formState.units || [], multi = units.length >= 2;
    unitsSingleEls().forEach(el => { el.style.display = multi ? 'none' : ''; });
    document.getElementById('fmUnitsHint').textContent = multi
        ? 'Одна карточка в ленте: цена «от» самой низкой, у каждого варианта свой календарь.'
        : 'Один адрес — одна карточка. Если здесь несколько номеров или домиков, добавьте каждый как вариант: у каждого своя цена, фото и календарь. Максимум ' + UNITS_MAX + '.';
    const btn = document.getElementById('fmUnitAdd');
    btn.querySelector('span').textContent = multi ? 'Добавить вариант' : 'Есть ещё номера или домики? Добавить';
    btn.style.display = units.length >= UNITS_MAX ? 'none' : '';
    list.innerHTML = units.map((u, i) => `
        <div class="unit-row">
            <div class="unit-main"><b>${unitEsc(u.name || 'Без названия')}</b>
                <small>${unitEsc(fmtMoney(u.priceNum))}${unitPerWord()}${u.guests ? ' · до ' + unitEsc(u.guests) + ' гост.' : ''}${u.busy.size ? ' · занято дат: ' + u.busy.size : ''}</small></div>
            <button type="button" data-unit-edit="${i}" aria-label="Изменить"><i class="fas fa-pen"></i></button>
            <button type="button" data-unit-del="${i}" aria-label="Удалить"><i class="fas fa-trash"></i></button>
        </div>`).join('');
}

// «Вариант 1» из обычных полей формы (когда человек впервые добавляет второй)
function unitFromSingle() {
    const v = (id) => (document.getElementById(id) ? document.getElementById(id).value.trim() : '');
    return { id: 'u1', name: '', priceNum: Number(v('fmPrice')) || 0, guests: v('fmGuests'), rooms: v('fmRooms'), description: '', photos: [], busy: new Set(formState.busy) };
}

function unitToSingle(u) {
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    set('fmPrice', u.priceNum || ''); set('fmGuests', u.guests || ''); set('fmRooms', u.rooms || '');
    formState.busy = new Set(u.busy);
    const host = document.getElementById('fmCal');
    if (host) formCal = buildCalendar(host, { busy: formState.busy, edit: true });
}

function unitRemove(i) {
    const units = formState.units;
    if (!units[i]) return;
    units.splice(i, 1);
    if (units.length === 1) { unitToSingle(units[0]); formState.units = []; showToast('Остался один вариант: вернули обычную форму'); }
    unitsPaint();
}

// окно варианта: i = -1 — новый. Когда вариантов ещё нет, сначала оформляется первый (из обычных полей формы), потом второй
function unitEdit(i, first) {
    const units = formState.units || [];
    const isNew = i < 0;
    if (isNew && units.length >= UNITS_MAX) { showToast('Не больше ' + UNITS_MAX + ' вариантов'); return; }
    let base = first || null;
    if (isNew && !units.length && !base) {
        const b0 = unitFromSingle();
        if (!b0.priceNum) { showToast('Сначала укажите цену в форме'); const p = document.getElementById('fmPrice'); if (p) p.focus(); return; }
        return unitSheet(b0, 'Первый вариант', (done) => unitEdit(-1, done));
    }
    const u = isNew ? { id: '', name: '', priceNum: '', guests: '', rooms: '', description: '', photos: [], busy: new Set() } : units[i];
    unitSheet(u, isNew ? 'Новый вариант' : 'Вариант', (out) => {
        if (isNew) { if (!units.length) formState.units = [base, out]; else units.push(out); } else units[i] = out;
        unitsPaint();
    }, isNew ? null : i);
}

// общее окно редактирования одного варианта; onDone(вариант) вызывается после «Готово»
function unitSheet(u, title, onDone, editIndex) {
    const draft = { ...u, photos: [...u.photos], busy: new Set(u.busy) };
    const others = (formState.units || []).filter((x, k) => k !== editIndex).reduce((n, x) => n + x.photos.length, 0);
    const photoRoom = () => Math.min(UNIT_PHOTOS_MAX - draft.photos.length, UNITS_PHOTOS_TOTAL - others - draft.photos.length);
    openSheet(title, `
        <div class="unit-form">
            <label class="field"><span>Название</span><input id="unName" maxlength="40" value="${unitEsc(draft.name)}" placeholder="Например: комната на двоих"></label>
            <label class="field"><span>Цена, ₽ ${unitPerWord() === '/мес' ? 'за месяц' : 'за сутки'}</span><input id="unPrice" type="number" inputmode="numeric" min="0" value="${draft.priceNum || ''}" placeholder="2500"></label>
            <div class="two-cols">
                <label class="field"><span>Сколько гостей</span><input id="unGuests" type="number" inputmode="numeric" min="1" max="30" value="${unitEsc(draft.guests)}" placeholder="3"></label>
                <label class="field"><span>Комнаты и площадь</span><input id="unRooms" maxlength="40" value="${unitEsc(draft.rooms)}" placeholder="1 комната · 32 м²"></label>
            </div>
            <label class="field"><span>Коротко о варианте</span><textarea id="unDesc" rows="2" maxlength="300" placeholder="Чем отличается: вид, этаж, кровати">${unitEsc(draft.description)}</textarea></label>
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
            const out = { ...draft, name, priceNum: price, guests: $('unGuests').value.trim(), rooms: $('unRooms').value.trim(), description: $('unDesc').value.trim() };
            closeSheet();
            onDone(out);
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

// сохранение: цена, гости и занятые даты карточки собираются по вариантам, потом работает обычное сохранение
const _saveAdFormUnits = saveAdForm;
saveAdForm = function () {
    const units = (formState && formState.units) || [];
    if (units.length >= 2) {
        const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
        set('fmPrice', Math.min(...units.map(u => u.priceNum)));
        const g = units.map(u => parseInt(u.guests, 10)).filter(n => n > 0);
        set('fmGuests', g.length ? Math.max(...g) : '');
        set('fmRooms', '');
        formState.busy = new Set(unitsBusyAll(units));
        formState._units = units;
    } else if (formState) formState._units = null;
    return _saveAdFormUnits.apply(this, arguments);
};

// отправка: варианты едут вместе с карточкой, фото вариантов сжимаются как обычные
const _publishAdUnits = publishAd;
publishAd = async function (ad, remoteId, done) {
    const units = formState && document.getElementById('fmTitle') ? formState._units : null;
    if (formState) formState._units = null;          // варианты едут только с этим сохранением, а не со следующим
    if (units && units.length >= 2) {
        try {
            const out = [];
            for (const u of units) {
                const photos = [];
                for (const p of u.photos.slice(0, UNIT_PHOTOS_MAX)) { const fit = await fitPhoto(p, 150000); if (fit) photos.push(fit); }
                out.push({ id: u.id || undefined, name: u.name, priceNum: u.priceNum, price: fmtMoney(u.priceNum) + unitPerWord(), guests: u.guests, rooms: u.rooms, description: u.description, photos, busy: [...u.busy].sort() });
            }
            const min = Math.min(...units.map(u => u.priceNum));
            ad = { ...ad, units: out, priceNum: min, price: (units.some(u => u.priceNum !== min) ? 'от ' : '') + fmtMoney(min) + unitPerWord(), busy: unitsBusyAll(units),
                facts: [...(ad.facts || []).filter(f => f && f.i !== 'fa-bed'), { i: 'fa-door-open', t: 'Вариантов: ' + units.length }] };
        } catch (e) { showToast('Не удалось подготовить варианты'); done(false); return; }
    }
    return _publishAdUnits.call(this, ad, remoteId, done);
};

// ---------- «2 варианта», «5 вариантов» ----------
function unitsWord(n) {
    const k = n % 100, d = n % 10;
    return n + ' ' + (k >= 11 && k <= 14 ? 'вариантов' : d === 1 ? 'вариант' : d >= 2 && d <= 4 ? 'варианта' : 'вариантов');
}

// ---------- СТРАНИЦА ОБЪЯВЛЕНИЯ: выбор варианта показывает его цену, фото и свой календарь ----------
let unitPick = null;      // { adId, unit } — вариант, выбранный на открытой странице

const _openListingUnits = openListing;
openListing = function (adId) {
    unitPick = null;
    _openListingUnits.apply(this, arguments);
    try { unitsListing(); } catch (e) { /* без вариантов страница работает как раньше */ }
};

function unitsListing() {
    const ad = typeof listingAd !== 'undefined' ? listingAd : null;
    if (!ad || !Array.isArray(ad.units) || ad.units.length < 2) return;
    const owner = document.querySelector('#listingScroll .owner-card');
    if (!owner || document.getElementById('listingUnits')) return;
    const word = ad.terms && ad.terms.some(t => t && t.l === 'Срок аренды' && /длит/i.test(t.v)) ? '/мес' : '/сут';
    const priceOf = (u) => u.price || (fmtMoney(u.priceNum) + word);
    // компактно: ряд плашек «название · цена» (листается вбок), под ним подробности выбранного варианта
    owner.insertAdjacentHTML('beforebegin', `
        <section class="l-section" id="listingUnits">
            <h2 class="l-h">Номера и домики <span class="unit-count">${unitsWord(ad.units.length)}</span></h2>
            <div class="unit-tabs" role="tablist">${ad.units.map((u, i) => `
                <button type="button" class="unit-tab" role="tab" data-unit="${i}" aria-selected="false">
                    <b>${unitEsc(u.name)}</b><span>${unitEsc(priceOf(u))}</span>
                </button>`).join('')}</div>
            <div class="unit-detail" id="unitDetail"><p class="unit-note">Нажмите на вариант: покажем его фото, цену и свободные даты.</p></div>
        </section>`);
    const priceEl = document.querySelector('#listingScroll .listing-price');
    const calHead = document.querySelector('#listingCal') ? document.querySelector('#listingCal').closest('.l-section').querySelector('.l-h') : null;
    const baseAd = ad, basePrice = priceEl ? priceEl.textContent : '', baseHead = calHead ? calHead.textContent : '';
    const detail = document.getElementById('unitDetail');
    const noteHTML = detail.innerHTML;
    document.getElementById('listingUnits').onclick = (ev) => {
        const tab = ev.target.closest('.unit-tab');
        if (!tab) return;
        const i = Number(tab.dataset.unit), same = unitPick && unitPick.unit === baseAd.units[i];
        const u = same ? null : baseAd.units[i];
        unitPick = u ? { adId: String(baseAd.id), unit: u } : null;
        document.querySelectorAll('#listingUnits .unit-tab').forEach(x => { const on = !!u && x === tab; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
        if (u) {
            const meta = [u.guests ? 'до ' + u.guests + ' гост.' : '', u.rooms || ''].filter(Boolean).map(unitEsc).join(' · ');
            detail.innerHTML = `${u.photos && u.photos.length ? `<div class="unit-photos">${u.photos.map(src => `<img src="${unitEsc(src)}" alt="" loading="lazy">`).join('')}</div>` : ''}
                <div class="unit-meta"><b>${unitEsc(priceOf(u))}</b>${meta ? ` · <span>${meta}</span>` : ''}</div>
                ${u.description ? `<p class="unit-desc">${unitEsc(u.description)}</p>` : ''}`;
        } else detail.innerHTML = noteHTML;
        listingAd = u ? { ...baseAd, priceNum: u.priceNum } : baseAd;         // сумма за даты считается по цене выбранного варианта
        if (priceEl) priceEl.textContent = u ? priceOf(u) : basePrice;
        if (calHead) calHead.textContent = u ? baseHead + ' · ' + u.name : baseHead;
        const host = document.getElementById('listingCal');
        if (host) {
            listingSel = { start: null, end: null };
            listingCal = buildCalendar(host, { busy: new Set(u ? (u.busy || []) : (baseAd.busy || [])), onChange: (sel) => { listingSel = sel || { start: null, end: null }; updateCalSummary(); } });
            updateCalSummary();
        }
    };
}

// в сообщении хозяину называем выбранный вариант
const _startDmUnits = startDm;
startDm = function (ownerName, ad, prefill) {
    if (unitPick && ad && String(ad.id) === unitPick.adId && typeof prefill === 'string') {
        prefill = prefill.replace('Интересует «' + ad.title + '»', 'Интересует «' + ad.title + '», вариант «' + unitPick.unit.name + '»');
    }
    return _startDmUnits.call(this, ownerName, ad, prefill);
};
