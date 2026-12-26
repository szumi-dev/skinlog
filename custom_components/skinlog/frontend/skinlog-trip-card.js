// Skinlog trip card: plan a trip, see the packing list and tick items off.
// Config: {type: custom:skinlog-trip-card, entity: sensor.skinlog_<profile>_trip, products: sensor.skinlog_<profile>_shelf_life}
const STT = {
  de: { title: 'Reise', plan: 'Reise planen', from: 'Von', to: 'Bis', morning: 'Morgen', evening: 'Abend', today: 'Heute', tomorrow: 'Morgen', actives: 'Welche Wirkstoffe mitnehmen?', byPlan: 'Nach meinem Plan', own: 'Selbst wählen', save: 'Speichern', cancel: 'Abbrechen',
    del: 'Reise löschen', pack: 'Einpacken', there: 'Schon vor Ort', homeL: 'Zu Hause', packing: 'Packliste', thereL: 'Ist schon vor Ort', evs: n => `${n} ${n === 1 ? 'Abend' : 'Abende'}`, edit: 'Produkte anpassen', done: 'Fertig',
    st: { planned: 'Geplant', active: 'Läuft gerade', over: 'Vorbei', none: '' }, noneTxt: 'Keine Reise geplant.', evn: n => `${n} ${n === 1 ? 'Abend' : 'Abende'}`, ab: 'ab', bis: 'bis',
    classes: { exfoliating_acid: 'Peeling-Säure', retinoid: 'Retinoid', azelaic_acid: 'Azelainsäure', sulfur: 'Schwefel', benzoyl_peroxide: 'Benzoylperoxid' }, hint: 'Unterwegs gelten nur eingepackte Produkte und die vor Ort.' },
  en: { title: 'Trip', plan: 'Plan a trip', from: 'From', to: 'To', morning: 'Morning', evening: 'Evening', today: 'Today', tomorrow: 'Tomorrow', actives: 'Which actives to bring?', byPlan: 'Follow my plan', own: 'Choose myself', save: 'Save', cancel: 'Cancel',
    del: 'Delete trip', pack: 'Pack', there: 'Already there', homeL: 'At home', packing: 'Packing list', thereL: 'Already at the destination', evs: n => `${n} ${n === 1 ? 'evening' : 'evenings'}`, edit: 'Adjust products', done: 'Done',
    st: { planned: 'Planned', active: 'Under way', over: 'Over', none: '' }, noneTxt: 'No trip planned.', evn: n => `${n} ${n === 1 ? 'evening' : 'evenings'}`, ab: 'from', bis: 'to',
    classes: { exfoliating_acid: 'Exfoliating acid', retinoid: 'Retinoid', azelaic_acid: 'Azelaic acid', sulfur: 'Sulfur', benzoyl_peroxide: 'Benzoyl peroxide' }, hint: 'While away only packed products and those at the destination are used.' },
};
const STC = ['exfoliating_acid', 'retinoid', 'azelaic_acid', 'sulfur', 'benzoyl_peroxide'];
class SkinlogTripCard extends HTMLElement {
  setConfig(c) { this._c = c; this._mode = null; this._f = null; this._key = null; }
  static getStubConfig() { return { entity: '', products: '' }; }
  getCardSize() { return 5; }
  // No entity configured: use the first Skinlog sensor of the right kind (several profiles: set `entity`).
  _auto(h) {
    if (this._c.entity && h.states[this._c.entity]) return true;
    const all = Object.values(h.states).filter(s => s.entity_id.startsWith('sensor.skinlog_') && s.attributes.entry_id);
    const m = all.find(s => (a => !('morning' in a) && !('products' in a))(s.attributes));
    if (!m) return false;
    this._c = { ...this._c, entity: m.entity_id };
    if ('products' in this._c && !this._c.products) { const p = all.find(s => s.attributes.entry_id === m.attributes.entry_id && 'products' in s.attributes); if (p) this._c.products = p.entity_id; }
    return true;
  }
  set hass(h) { if (!this._auto(h)) return; this._h = h; const s = h.states[this._c.entity], p = this._c.products && h.states[this._c.products]; const k = JSON.stringify([s && s.state, s && s.attributes, p && p.attributes.products && Object.keys(p.attributes.products).length, h.language]); if (!this.shadowRoot || k !== this._key) { this._key = k; this._draw(); } }
  _T() { return STT[((this._h && this._h.language) || 'en').startsWith('de') ? 'de' : 'en']; }
  _e(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  _iso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  _fmt(i) { return i ? `${i.slice(8, 10)}.${i.slice(5, 7)}.${i.slice(0, 4)}` : ''; }
  _call(svc, d) { this._h.callService('skinlog', svc, { config_entry_id: this._h.states[this._c.entity].attributes.entry_id, ...d }); }
  _names() { const p = this._c.products && this._h.states[this._c.products]; return (p && p.attributes.products) || {}; }
  _draw() {
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    const T = this._T(), st = this._h.states[this._c.entity], a = (st && st.attributes) || {}, state = st ? st.state : 'none';
    const chip = (on, attr, label) => `<button type="button" class="c${on ? ' on' : ''}" ${attr}>${label}</button>`;
    let body = '';
    if (this._mode === 'plan') {
      const f = this._f, t0 = this._iso(new Date()), t1 = this._iso(new Date(Date.now() + 864e5));
      body = `<h4>${T.from}</h4><div class="ch">${chip(f.start === t0, `data-sd="${t0}"`, T.today)}${chip(f.start === t1, `data-sd="${t1}"`, T.tomorrow)}<input type="date" class="d1" value="${f.start}"></div>
        <div class="ch">${chip(f.start_slot === 'morning', 'data-ss="morning"', T.morning)}${chip(f.start_slot === 'evening', 'data-ss="evening"', T.evening)}</div>
        <h4>${T.to}</h4><div class="ch"><input type="date" class="d2" value="${f.end}"></div>
        <div class="ch">${chip(f.end_slot === 'morning', 'data-es="morning"', T.morning)}${chip(f.end_slot === 'evening', 'data-es="evening"', T.evening)}</div>
        <h4>${T.actives}</h4><div class="ch">${chip(f.plan, 'data-pl="1"', T.byPlan)}${chip(!f.plan, 'data-pl="0"', T.own)}</div>${f.plan ? '' : `<div class="ch">${STC.map(c => chip(f.active_classes.includes(c), `data-ac="${c}"`, T.classes[c])).join('')}</div>`}
        <div class="ak"><button type="button" class="sv">${T.save}</button><button type="button" class="cn">${T.cancel}</button></div>`;
    } else if (state === 'none' || !st) {
      body = `<p class="em">${T.noneTxt}</p><button type="button" class="add"><ha-icon icon="mdi:plus"></ha-icon>${T.plan}</button>`;
    } else {
      const names = this._names(), pk = (a.packing && a.packing.pack) || [], th = (a.packing && a.packing.there) || [];
      const list = pk.map(e => `<button type="button" class="r" data-p="${e.product_id}"><span class="bx${e.packed ? ' on' : ''}"><ha-icon icon="${e.packed ? 'mdi:check' : ''}"></ha-icon></span><span class="t"><b>${this._e(e.name)}</b>${e.evenings ? `<small>${T.evs(e.evenings)}</small>` : ''}</span></button>`).join('');
      const there = th.map(e => `<div class="r2">${this._e(e.name)}</div>`).join('');
      let edit = '';
      if (this._mode === 'edit') {
        edit = Object.keys(names).sort((x, y) => names[x].name.localeCompare(names[y].name)).map(pid => { const w = (a.items || {})[pid] || 'home'; return `<div class="pr"><span>${this._e(names[pid].name)}</span><span class="ch">${chip(w === 'pack', `data-w="pack" data-pid="${pid}"`, T.pack)}${chip(w === 'there', `data-w="there" data-pid="${pid}"`, T.there)}${chip(w === 'home', `data-w="home" data-pid="${pid}"`, T.homeL)}</span></div>`; }).join('');
      }
      body = `<p class="ty"><b>${T.st[state] || state}</b> · ${this._fmt(a.start)} ${T[a.start_slot] || ''} ${T.bis} ${this._fmt(a.end)} ${T[a.end_slot] || ''} · ${T.evn(a.evenings || 0)}</p>
        <h4>${T.packing}</h4>${list || ''}${th.length ? `<h4>${T.thereL}</h4>${there}` : ''}
        <p class="nt">${T.hint}</p>
        <div class="ak"><button type="button" class="ed">${this._mode === 'edit' ? T.done : T.edit}</button><button type="button" class="dl">${T.del}</button></div>${edit ? `<div class="edl">${edit}</div>` : ''}`;
    }
    this.shadowRoot.innerHTML = `<style>
      :host{display:block}.k{background:var(--card-background-color);border-radius:max(var(--ha-card-border-radius,16px),26px);padding:20px;border:0;box-shadow:var(--ha-card-box-shadow,0 6px 20px rgba(0,0,0,.1));color:var(--primary-text-color)}
      .kh{display:flex;align-items:center;gap:10px;margin-bottom:8px}.kh ha-icon{color:var(--primary-color);flex:none;width:40px;height:40px;border-radius:50%;background:color-mix(in srgb,var(--primary-color) 14%,transparent);display:flex;align-items:center;justify-content:center;--mdc-icon-size:22px}.kh b{font-size:20px;font-weight:600}
      h4{margin:14px 0 8px;font-size:12px;letter-spacing:.05em;text-transform:uppercase;color:var(--secondary-text-color);font-weight:500}.ch{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:4px}
      .c,.add,.ak button{font:inherit;font-size:14px;color:inherit;border:0;background:var(--secondary-background-color);border-radius:999px;padding:7px 14px;cursor:pointer}.c.on,.ak .sv{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
      input{font:inherit;font-size:14px;color:var(--primary-text-color);background:var(--secondary-background-color);border:1px solid var(--divider-color);border-radius:10px;padding:6px 10px}
      .ak{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}.ak .dl{color:var(--error-color,#db4437)}.add{display:inline-flex;align-items:center;gap:6px;border-radius:12px}
      .r{display:flex;align-items:center;gap:12px;width:100%;text-align:left;font:inherit;color:inherit;background:none;border:none;border-top:1px dashed var(--divider-color);padding:10px 0;cursor:pointer}
      .bx{flex:none;width:24px;height:24px;border-radius:8px;border:2px solid var(--divider-color);display:grid;place-items:center;--mdc-icon-size:18px}.bx.on{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
      .t{display:flex;flex-direction:column}.t small{color:var(--secondary-text-color);font-size:12.5px}.r2{padding:8px 0;border-top:1px dashed var(--divider-color);color:var(--secondary-text-color)}
      .ty{margin:0;color:var(--secondary-text-color);font-size:14px}.nt{margin:12px 0 0;color:var(--secondary-text-color);font-size:12px}.em{color:var(--secondary-text-color);margin:0 0 10px}
      .edl{margin-top:12px}.pr{display:flex;flex-direction:column;gap:6px;padding:10px 0;border-top:1px dashed var(--divider-color)}.pr>span:first-child{font-weight:500}</style>
      <div class="k"><div class="kh"><ha-icon icon="mdi:bag-suitcase"></ha-icon><b>${T.title}</b></div>${body}</div>`;
    const R = this.shadowRoot;
    const add = R.querySelector('.add'); if (add) add.addEventListener('click', () => { const d = this._iso(new Date()), e = this._iso(new Date(Date.now() + 3 * 864e5)); this._mode = 'plan'; this._f = { start: d, start_slot: 'evening', end: e, end_slot: 'morning', active_classes: [], plan: true }; this._draw(); });
    const f = () => this._f, again = () => this._draw();
    R.querySelectorAll('[data-sd]').forEach(b => b.addEventListener('click', () => { f().start = b.dataset.sd; if (f().end <= f().start) f().end = this._iso(new Date(new Date(f().start).getTime() + 864e5)); again(); }));
    R.querySelectorAll('[data-ss]').forEach(b => b.addEventListener('click', () => { f().start_slot = b.dataset.ss; again(); }));
    R.querySelectorAll('[data-es]').forEach(b => b.addEventListener('click', () => { f().end_slot = b.dataset.es; again(); }));
    R.querySelectorAll('[data-pl]').forEach(b => b.addEventListener('click', () => { f().plan = b.dataset.pl === '1'; again(); }));
    R.querySelectorAll('[data-ac]').forEach(b => b.addEventListener('click', () => { const c = b.dataset.ac; f().active_classes = f().active_classes.includes(c) ? f().active_classes.filter(x => x !== c) : [...f().active_classes, c]; again(); }));
    const d1 = R.querySelector('.d1'); if (d1) d1.addEventListener('change', () => { if (d1.value) { f().start = d1.value; if (f().end < f().start) f().end = f().start; again(); } });
    const d2 = R.querySelector('.d2'); if (d2) d2.addEventListener('change', () => { if (d2.value) { f().end = d2.value < f().start ? f().start : d2.value; again(); } });
    const sv = R.querySelector('.sv'); if (sv) sv.addEventListener('click', () => { { const { plan, ...d } = f(); if (plan) delete d.active_classes; this._call('set_trip', d); } this._mode = null; again(); });
    const cn = R.querySelector('.cn'); if (cn) cn.addEventListener('click', () => { this._mode = null; again(); });
    R.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => this._call('toggle_packed', { product_id: b.dataset.p })));
    const ed = R.querySelector('.ed'); if (ed) ed.addEventListener('click', () => { this._mode = this._mode === 'edit' ? null : 'edit'; again(); });
    R.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', () => this._call('set_trip_item', { product_id: b.dataset.pid, where: b.dataset.w })));
    const dl = R.querySelector('.dl'); if (dl) dl.addEventListener('click', () => { this._call('clear_trip', {}); this._mode = null; });
  }
}
customElements.define('skinlog-trip-card', SkinlogTripCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'skinlog-trip-card', name: 'Skinlog Trip', description: 'Trip planner and packing list' });
