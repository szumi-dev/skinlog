// Skinlog card: products with shelf life. Tap a product to edit it, "+" adds one.
// Config: {type: custom:skinlog-card, entity: sensor.skinlog_<profile>_shelf_life}
const SLT = {
  de: { title: 'Produkte', expired: 'abgelaufen', soon: 'bald', ok: 'ok', none: 'keine Angabe', unknown: 'Alter unbekannt', left: d => `noch ${d} ${d === 1 ? 'Tag' : 'Tage'}`, ago: d => `seit ${-d} ${-d === 1 ? 'Tag' : 'Tagen'}`,
    opened: 'Geöffnet', today: 'Heute', agoM: n => n >= 12 && n % 12 === 0 ? `vor ${n / 12} ${n === 12 ? 'Jahr' : 'Jahren'}` : n === 18 ? 'vor 1,5 Jahren' : `vor ${n} ${n === 1 ? 'Monat' : 'Monaten'}`, dk: "Weiß ich nicht", date: 'Datum', pao: 'Haltbarkeit nach dem Öffnen', other: 'Anderer Wert (Monate)', mo: n => `${n} Mon.`, bb: 'Mindesthaltbarkeit (optional)',
    save: 'Speichern', del: 'Löschen', close: 'Schließen', empty: 'Noch keine Produkte. Tippe auf „Produkt hinzufügen“.', add: 'Produkt hinzufügen', name: 'Name', cat: 'Art', find: 'Produkt suchen (Barcode oder Name)', scan: 'Foto vom Strichcode', noCode: 'Strichcode nicht erkannt. Näher ran, mehr Licht.', reading: 'Lese Strichcode ...', go: 'Suchen', searching: 'Suche läuft ...', nores: 'Nichts gefunden. Du kannst das Produkt selbst eintragen.', fail: 'Suche nicht erreichbar.', sug: 'Vorschlag aus Open Beauty Facts. Tippe die passenden Wirkstoffe an.', noing: 'Keine Zutaten gefunden. Bitte Wirkstoffe selbst wählen.', sugNote: 'Gestrichelt = Vorschlag', slots: 'Verwendet in der', morning: 'Morgenroutine', evening: 'Abendroutine', actives: 'Wirkstoffe (falls enthalten)', wait: 'Einwirkzeit', waitAuto: 'Automatisch', waitNone: 'Keine', waitM: n => `${n} Min.`,
    classes: { exfoliating_acid: 'Peeling-Säure', retinoid: 'Retinoid', azelaic_acid: 'Azelainsäure', sulfur: 'Schwefel', vitamin_c: 'Vitamin C', benzoyl_peroxide: 'Benzoylperoxid', brightening: 'Aufhellend', hydroquinone: 'Hydrochinon', bakuchiol: 'Bakuchiol', care: 'Pflege' }, until: d => `bis ${d}`, note: 'Richtwerte. Ändern sich Geruch, Farbe oder Konsistenz, nicht mehr benutzen.', sum: (a, b) => `${a} abgelaufen · ${b} bald`, allgood: 'Alles im grünen Bereich',
    cats: { cleanser: 'Reinigung', toner: 'Toner', serum: 'Serum', moisturizer: 'Creme', sunscreen: 'Sonnenschutz', mask: 'Maske', extra: 'Extra', other: 'Sonstiges' } },
  en: { title: 'Products', expired: 'expired', soon: 'soon', ok: 'ok', none: 'not set', unknown: 'age unknown', left: d => `${d} ${d === 1 ? 'day' : 'days'} left`, ago: d => `${-d} ${-d === 1 ? 'day' : 'days'} ago`,
    opened: 'Opened', today: 'Today', agoM: n => n >= 12 && n % 12 === 0 ? `${n / 12} ${n === 12 ? 'year' : 'years'} ago` : n === 18 ? '1.5 years ago' : `${n} ${n === 1 ? 'month' : 'months'} ago`, dk: "Don't know", date: 'Date', pao: 'Period after opening', other: 'Other value (months)', mo: n => `${n} mo.`, bb: 'Best before (optional)',
    save: 'Save', del: 'Delete', close: 'Close', empty: 'No products yet. Tap "Add product".', add: 'Add product', name: 'Name', cat: 'Type', find: 'Find product (barcode or name)', scan: 'Photo of the barcode', noCode: 'Barcode not recognised. Move closer, more light.', reading: 'Reading barcode ...', go: 'Search', searching: 'Searching ...', nores: 'Nothing found. You can enter the product yourself.', fail: 'Search not reachable.', sug: 'Suggestion from Open Beauty Facts. Tap the actives that fit.', noing: 'No ingredients found. Please pick the actives yourself.', sugNote: 'Dashed = suggestion', slots: 'Used in the', morning: 'Morning routine', evening: 'Evening routine', actives: 'Active ingredients (if any)', wait: 'Wait time', waitAuto: 'Automatic', waitNone: 'None', waitM: n => `${n} min`,
    classes: { exfoliating_acid: 'Exfoliating acid', retinoid: 'Retinoid', azelaic_acid: 'Azelaic acid', sulfur: 'Sulfur', vitamin_c: 'Vitamin C', benzoyl_peroxide: 'Benzoyl peroxide', brightening: 'Brightening', hydroquinone: 'Hydroquinone', bakuchiol: 'Bakuchiol', care: 'Care' }, until: d => `until ${d}`, note: 'Guidelines only. If smell, colour or texture change, stop using it.', sum: (a, b) => `${a} expired · ${b} soon`, allgood: 'All good',
    cats: { cleanser: 'Cleanser', toner: 'Toner', serum: 'Serum', moisturizer: 'Moisturizer', sunscreen: 'Sunscreen', mask: 'Mask', extra: 'Extra', other: 'Other' } },
};
const SL_CATS = ['cleanser', 'toner', 'serum', 'moisturizer', 'sunscreen', 'mask', 'extra', 'other'];
const SL_SLOT_DEFAULT = { cleanser: ['morning', 'evening'], toner: ['morning', 'evening'], serum: ['morning', 'evening'], moisturizer: ['morning', 'evening'], sunscreen: ['morning'], mask: [], extra: [], other: [] };
const SL_CLASSES = ['exfoliating_acid', 'retinoid', 'azelaic_acid', 'sulfur', 'vitamin_c', 'benzoyl_peroxide', 'brightening', 'hydroquinone', 'bakuchiol', 'care'];
const SL_WAIT = [0, 5, 10, 15, 20, 30];
const SL_PAO = [3, 6, 9, 12, 18, 24, 36];
const SL_AGO = [1, 2, 3, 6, 12, 18, 24];

class SkinlogCard extends HTMLElement {
  setConfig(c) { this._c = c; this._edit = null; this._key = null; }
  static getStubConfig() { return { entity: '' }; }
  getCardSize() { return 6; }
  // No entity configured: use the first Skinlog sensor of the right kind (several profiles: set `entity`).
  _auto(h) {
    if (this._c.entity && h.states[this._c.entity]) return true;
    const all = Object.values(h.states).filter(s => s.entity_id.startsWith('sensor.skinlog_') && s.attributes.entry_id);
    const m = all.find(s => (a => 'products' in a)(s.attributes));
    if (!m) return false;
    this._c = { ...this._c, entity: m.entity_id };
    if ('products' in this._c && !this._c.products) { const p = all.find(s => s.attributes.entry_id === m.attributes.entry_id && 'products' in s.attributes); if (p) this._c.products = p.entity_id; }
    return true;
  }
  set hass(h) { if (!this._auto(h)) return;
    this._h = h;
    const s = h.states[this._c.entity];
    const k = JSON.stringify([s && s.attributes.products, s && s.state, h.language]);
    if (!this.shadowRoot || k !== this._key) { this._key = k; this._draw(); }
  }
  _T() { return SLT[((this._h && this._h.language) || 'en').startsWith('de') ? 'de' : 'en']; }
  _e(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  _iso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  _ago(n) { const d = new Date(), t = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() - n); d.setDate(Math.min(t, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return this._iso(d); }
  _fmt(i) { return i ? `${i.slice(8, 10)}.${i.slice(5, 7)}.${i.slice(0, 4)}` : ''; }
  _slug(n) { return (n.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'product').slice(0, 30) + '_' + Math.random().toString(36).slice(2, 6); }
  // Barcode from a photo: the camera app opens, the picture is read in the browser (nothing is uploaded).
  _lib() {
    if (!this._zx) this._zx = window.ZXing ? Promise.resolve() : new Promise((ok, no) => { const e = document.createElement('script'); e.src = '/skinlog_static/vendor/zxing.min.js'; e.onload = ok; e.onerror = no; document.head.append(e); });
    return this._zx;
  }
  async _decode(url) {
    await this._lib();
    const Z = window.ZXing, hints = new Map();
    hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E, Z.BarcodeFormat.CODE_128]);
    hints.set(Z.DecodeHintType.TRY_HARDER, true);
    return (await new Z.BrowserMultiFormatReader(hints).decodeFromImageUrl(url)).getText();
  }
  _pick(ok, fail) {
    if (!this._fi) { this._fi = document.createElement('input'); this._fi.type = 'file'; this._fi.accept = 'image/*'; this._fi.setAttribute('capture', 'environment'); this._fi.style.display = 'none'; this.append(this._fi); }
    const fi = this._fi; fi.value = '';
    fi.onchange = async () => {
      const f = fi.files && fi.files[0]; if (!f) return;
      const u = URL.createObjectURL(f);
      try { ok(await this._decode(u)); } catch (e) { fail(); } finally { URL.revokeObjectURL(u); }
    };
    fi.click();
  }
  _call(svc, data) { const s = this._h.states[this._c.entity]; this._h.callService('skinlog', svc, { config_entry_id: s.attributes.entry_id, ...data }); }
  _draw() {
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    const h = this._h, T = this._T(), st = h.states[this._c.entity];
    const P = (st && st.attributes.products) || {};
    const col = { expired: 'var(--error-color,#db4437)', soon: 'var(--warning-color,#e8a200)', unknown: 'var(--warning-color,#e8a200)', ok: 'var(--success-color,#2e9b5f)', none: 'var(--secondary-text-color)' };
    const sub = p => p.state === 'none' ? T.none : p.state === 'unknown' ? T.unknown : p.state === 'expired' ? `${T.expired} · ${T.ago(p.days)}` : T.left(p.days);
    const keys = Object.keys(P).sort((a, b) => (P[a].days ?? 99999) - (P[b].days ?? 99999));
    const ab = keys.filter(k => P[k].state === 'expired').length, ba = keys.filter(k => P[k].state === 'soon').length;
    const chip = (on, attr, label) => `<button type="button" class="c${on ? ' on' : ''}" ${attr}>${label}</button>`;
    const bar = p => { const tot = (p.pao_months || 0) * 30.4; if (!(tot > 0) || !['expired', 'soon', 'ok'].includes(p.state)) return ''; const f = p.state === 'expired' ? 1 : Math.max(0.05, Math.min(1, (p.days || 0) / tot)); return `<span class="bar"><i style="width:${(f * 100).toFixed(0)}%;background:${col[p.state]}"></i></span>`; };
    const rows = keys.map(k => {
      const p = P[k], open = this._edit && this._edit.id === k;
      return `<div class="z${open ? ' open' : ''}"><button type="button" class="r" data-k="${this._e(k)}"><span class="pt" style="background:${col[p.state] || col.none}"></span><span class="t"><b>${this._e(p.name)}</b><small>${this._e(sub(p))}${p.expires ? ' · ' + T.until(this._fmt(p.expires)) : ''}</small>${bar(p)}</span></button>${open ? this._form(T, chip, true) : ''}</div>`;
    }).join('');
    const adding = this._edit && this._edit.id === null;
    this.shadowRoot.innerHTML = `<style>
      :host{display:block}.k{background:var(--card-background-color);border-radius:max(var(--ha-card-border-radius,16px),26px);padding:20px;border:0;box-shadow:var(--ha-card-box-shadow,0 6px 20px rgba(0,0,0,.1));color:var(--primary-text-color)}
      .kh{display:flex;align-items:center;gap:10px}.kh ha-icon{color:var(--primary-color);flex:none;width:40px;height:40px;border-radius:50%;background:color-mix(in srgb,var(--primary-color) 14%,transparent);display:flex;align-items:center;justify-content:center;--mdc-icon-size:22px}.kh b{font-size:20px;font-weight:600}.sum{color:var(--secondary-text-color);font-size:14px;margin:4px 0 12px}
      .l{display:grid;gap:8px}.z{background:var(--secondary-background-color);border-radius:20px;overflow:hidden}
      .r{display:flex;align-items:center;gap:14px;width:100%;text-align:left;font:inherit;color:inherit;background:none;border:none;padding:12px 14px;cursor:pointer}
      .pt{flex:none;width:12px;height:12px;border-radius:50%}.t{display:flex;flex-direction:column;min-width:0;flex:1}.bar{display:block;height:6px;border-radius:99px;background:var(--divider-color);margin-top:7px;overflow:hidden}.bar i{display:block;height:100%;border-radius:99px}.t small{color:var(--secondary-text-color);font-size:12.5px}
      .ed{padding:2px 14px 14px;display:grid;gap:8px}.ed small{color:var(--secondary-text-color);font-size:11px;letter-spacing:.05em;text-transform:uppercase;margin-top:4px}
      .ch{display:flex;flex-wrap:wrap;gap:6px}.c{font:inherit;font-size:13px;color:inherit;border:0;background:var(--secondary-background-color);border-radius:999px;padding:6px 12px;cursor:pointer}
      .c.on{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
      .dt{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--secondary-text-color)}
      input{font:inherit;font-size:14px;color:var(--primary-text-color);background:var(--secondary-background-color);border:1px solid var(--divider-color);border-radius:10px;padding:6px 10px}input.nm{width:100%;box-sizing:border-box}input.qs{flex:1;min-width:0}.c.sc{padding:5px 10px;--mdc-icon-size:22px;display:inline-flex;align-items:center}.c.sc ha-icon{display:flex}
      .ak{display:flex;gap:8px;margin-top:6px;flex-wrap:wrap}.ak button,.add{font:inherit;font-size:14px;border-radius:12px;padding:8px 16px;cursor:pointer;border:1px solid var(--divider-color);background:none;color:inherit}
      .ak .sv{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}.ak .dl{color:var(--error-color,#db4437)}
      .hit{display:flex;align-items:center;gap:14px;width:100%;text-align:left;font:inherit;color:inherit;background:none;border:1px solid var(--divider-color);border-radius:12px;padding:8px 12px;cursor:pointer}.c.sg{border-style:dashed;border-color:var(--primary-color)}.hn{width:100%;font-size:12.5px;color:var(--secondary-text-color)}.add{margin-top:10px;display:inline-flex;align-items:center;gap:6px}.nt{margin-top:12px;color:var(--secondary-text-color);font-size:12px}.em{color:var(--secondary-text-color);font-size:14px;margin:0 0 12px}
      .dd{font:inherit;font-size:14px;color:var(--primary-text-color);background:var(--secondary-background-color);border:0;border-radius:12px;padding:10px 12px;width:100%;box-sizing:border-box}.z .dd,.na .dd{background:var(--card-background-color)}.dd2{background:var(--card-background-color);border-radius:12px;padding:0 12px}.dd2 summary{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;font-size:14px;cursor:pointer;list-style:none}.dd2 summary::-webkit-details-marker{display:none}.dd2 summary::after{content:'';flex:none;width:7px;height:7px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg);margin:-3px 2px 0 0;opacity:.6}.dd2[open] summary::after{transform:rotate(-135deg);margin:3px 2px 0 0}.dd2 .ch{padding:0 0 12px}.dd2 .c{background:var(--secondary-background-color)}.na{border:1px solid var(--divider-color);border-radius:14px;margin-top:8px}</style>
      <div class="k"><div class="kh"><ha-icon icon="mdi:timer-sand"></ha-icon><b>${T.title}</b></div>
      ${keys.length ? `<div class="sum">${ab + ba ? T.sum(ab, ba) : T.allgood}</div>` : `<p class="em">${T.empty}</p>`}
      <div class="l">${rows}</div>
      ${adding ? `<div class="na">${this._form(T, chip, false)}</div>` : `<button type="button" class="add"><ha-icon icon="mdi:plus"></ha-icon>${T.add}</button>`}
      <div class="nt">${T.note}</div></div>`;
    this._wire(P);
  }
  _form(T, chip, existing) {
    const s = this._edit, today = this._iso(new Date());
    const opt = (v, label, on) => `<option value="${this._e(v)}"${on ? ' selected' : ''}>${this._e(label)}</option>`;
    const sel = (cls, opts) => `<select class="dd ${cls}">${opts.join('')}</select>`;
    const agoVals = SL_AGO.map(n => this._ago(n));
    const custom = s.opened && s.opened !== today && !agoVals.includes(s.opened) ? [opt(s.opened, this._fmt(s.opened), true)] : [];
    const g = sel('ddg', [opt('', '–', !s.unknown && !s.opened), opt(today, T.today, !s.unknown && s.opened === today)]
      .concat(SL_AGO.map((n, i) => opt(agoVals[i], T.agoM(n), !s.unknown && s.opened === agoVals[i])), custom, [opt('unknown', T.dk, s.unknown)]));
    const p = sel('ddp', [opt('', '–', !s.pao)].concat(SL_PAO.map(n => opt(String(n), T.mo(n), Number(s.pao) === n))));
    const labs = (arr, f) => arr.map(f).join(', ') || '–';
    const o = s.open || {};
    const sl = `<details class="dd2" data-o="s"${o.s ? ' open' : ''}><summary>${this._e(labs(s.slots, x => T[x]))}</summary><div class="ch">${['morning', 'evening'].map(x => chip(s.slots.includes(x), `data-s="${x}"`, T[x])).join('')}</div></details>`;
    const cl = `<details class="dd2" data-o="k"${o.k ? ' open' : ''}><summary>${this._e(labs(s.classes, x => T.classes[x]))}</summary><div class="ch">${SL_CLASSES.map(x => { const sg = (s.suggest || []).includes(x) && !s.classes.includes(x); return `<button type="button" class="c${s.classes.includes(x) ? ' on' : ''}${sg ? ' sg' : ''}" data-k="${x}">${T.classes[x]}</button>`; }).join('')}</div></details>` + (s.hint ? `<div class="hn">${s.hint === 'none' ? T.noing : T.sug + ' ' + T.sugNote}</div>` : '');
    const wt = sel('ddw', [opt('auto', T.waitAuto, s.wait == null)].concat(SL_WAIT.map(n => opt(String(n), n ? T.waitM(n) : T.waitNone, s.wait != null && Number(s.wait) === n))));
    const cats = sel('ddc', SL_CATS.map(c => opt(c, T.cats[c], s.category === c)));
    const search = existing ? '' : `<small>${T.find}</small><div class="ch"><input class="qs" type="text" value="${this._e(s.q || '')}" maxlength="80" placeholder="3337875597197"><button type="button" class="c sc" aria-label="${T.scan}" title="${T.scan}"><ha-icon icon="mdi:barcode-scan"></ha-icon></button><button type="button" class="c go">${T.go}</button></div>${s.scanErr ? `<div class="hn">${T.noCode}</div>` : ''}${s.busy ? `<div class="hn">${T.searching}</div>` : ''}${s.err ? `<div class="hn">${T.fail}</div>` : ''}${s.results && !s.results.length ? `<div class="hn">${T.nores}</div>` : ''}${(s.results || []).map((r, i) => `<button type="button" class="hit" data-hit="${i}"><span class="t"><b>${this._e(r.name)}</b><small>${this._e([r.brand, r.barcode].filter(Boolean).join(' · '))}</small></span></button>`).join('')}`;
    return `<div class="ed">${search}<small>${T.name}</small><input class="nm" type="text" value="${this._e(s.name)}" maxlength="60">
      <small>${T.cat}</small>${cats}
      <small>${T.slots}</small>${sl}<small>${T.actives}</small>${cl}<small>${T.wait}</small>${wt}
      <small>${T.opened}</small>${g}
      <small>${T.pao}</small>${p}<label class="dt"><span>${T.other}</span><input type="number" class="dp" min="1" max="120" inputmode="numeric" value="${SL_PAO.includes(Number(s.pao)) || !s.pao ? '' : this._e(s.pao)}"></label>
      <small>${T.bb}</small><label class="dt"><input type="date" class="dm" value="${this._e(s.best_before)}"></label>
      <div class="ak"><button type="button" class="sv">${T.save}</button>${existing ? `<button type="button" class="dl">${T.del}</button>` : ''}<button type="button" class="zu">${T.close}</button></div></div>`;
  }
  _wire(P) {
    const R = this.shadowRoot, s = () => this._edit, again = () => this._draw();
    R.querySelectorAll('.r').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.k;
      if (s() && s().id === k) this._edit = null; else { const p = P[k]; this._edit = { id: k, name: p.name, category: p.category || 'other', opened: p.opened || '', pao: p.pao_months || 0, best_before: p.best_before || '', unknown: !!p.age_unknown, slots: p.slots || SL_SLOT_DEFAULT[p.category || 'other'] || [], classes: p.classes || [], wait: p.wait_minutes == null ? null : p.wait_minutes }; }
      again();
    }));
    const add = R.querySelector('.add'); if (add) add.addEventListener('click', () => { this._edit = { id: null, name: '', category: 'other', opened: '', pao: 0, best_before: '', unknown: false, slots: [], classes: [], wait: null }; again(); });
    if (!s()) return;
    const qs = R.querySelector('.qs'); const run = async () => {
      const q = (s().q || '').trim(); if (q.length < 2) return; s().busy = true; s().err = false; s().results = null; again();
      try { const r = await this._h.callWS({ type: 'call_service', domain: 'skinlog', service: 'lookup_product', service_data: { query: q }, return_response: true }); s().results = (r.response && r.response.results) || []; }
      catch (e) { s().err = true; s().results = null; }
      s().busy = false; again();
    };
    if (qs) { qs.addEventListener('input', () => { s().q = qs.value; }); qs.addEventListener('keydown', e => { if (e.key === 'Enter') run(); }); }
    const go = R.querySelector('.go'); if (go) go.addEventListener('click', run);
    const sc = R.querySelector('.sc'); if (sc) sc.addEventListener('click', () => this._pick(async text => { s().q = text; s().scanErr = false; await run(); }, () => { s().scanErr = true; again(); }));
    R.querySelectorAll('[data-hit]').forEach(b => b.addEventListener('click', () => {
      const r = s().results[Number(b.dataset.hit)]; s().name = [r.brand, r.name].filter(Boolean).join(' ').slice(0, 60); s().category = r.category; s().slots = [...(SL_SLOT_DEFAULT[r.category] || [])];
      s().suggest = r.classes; s().classes = []; s().hint = r.has_ingredients ? 'sug' : 'none'; s().results = null; again();
    }));
    const nm = R.querySelector('.nm'); if (nm) nm.addEventListener('input', () => { s().name = nm.value; });
    const ddc = R.querySelector('.ddc'); if (ddc) ddc.addEventListener('change', () => { s().category = ddc.value; s().slots = [...(SL_SLOT_DEFAULT[ddc.value] || [])]; again(); });
    R.querySelectorAll('details[data-o]').forEach(d => d.addEventListener('toggle', () => { s().open = { ...(s().open || {}), [d.dataset.o]: d.open }; }));
    const tog = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];
    R.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => { s().slots = tog(s().slots, b.dataset.s); again(); }));
    R.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { s().classes = tog(s().classes, b.dataset.k); again(); }));
    const ddw = R.querySelector('.ddw'); if (ddw) ddw.addEventListener('change', () => { s().wait = ddw.value === 'auto' ? null : Number(ddw.value); again(); });
    const ddg = R.querySelector('.ddg'); if (ddg) ddg.addEventListener('change', () => { if (ddg.value === 'unknown') { s().unknown = true; s().opened = ''; } else { s().unknown = false; s().opened = ddg.value; } again(); });
        const ddp = R.querySelector('.ddp'); if (ddp) ddp.addEventListener('change', () => { s().pao = ddp.value ? Number(ddp.value) : 0; again(); });
        const dp = R.querySelector('.dp'); if (dp) dp.addEventListener('change', () => { const n = parseInt(dp.value, 10); s().pao = n > 0 ? Math.min(n, 120) : 0; again(); });
    const dm = R.querySelector('.dm'); if (dm) dm.addEventListener('change', () => { s().best_before = dm.value; again(); });
    const sv = R.querySelector('.sv'); if (sv) sv.addEventListener('click', () => {
      const e = s(); const name = (e.name || '').trim(); if (!name) { nm && nm.focus(); return; }
      const d = { product_id: e.id || this._slug(name), name, category: e.category, pao_months: e.pao || 0, age_unknown: !!e.unknown, slots: e.slots, classes: e.classes, wait_minutes: e.wait == null ? null : e.wait };
      if (e.opened) d.opened = e.opened; if (e.best_before) d.best_before = e.best_before;
      this._call('set_product', d); this._edit = null; again();
    });
    const dl = R.querySelector('.dl'); if (dl) dl.addEventListener('click', () => { this._call('delete_product', { product_id: s().id }); this._edit = null; again(); });
    const zu = R.querySelector('.zu'); if (zu) zu.addEventListener('click', () => { this._edit = null; again(); });
  }
}
customElements.define('skinlog-card', SkinlogCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'skinlog-card', name: 'Skinlog', description: 'Products and shelf life' });
