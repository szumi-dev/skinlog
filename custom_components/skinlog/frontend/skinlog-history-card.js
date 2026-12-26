// Skinlog history card: month calendar with finished routines and skin feelings. Tap a day for details.
// Config: {type: custom:skinlog-history-card, entity: sensor.skinlog_<profile>_routine}
const SHT = {
  de: { title: 'Verlauf', streak: n => n === 1 ? '1 Tag in Folge' : `${n} Tage in Folge`, none: 'Noch nichts erledigt', morning: 'Morgenroutine', evening: 'Abendroutine', done: 'erledigt', open: 'nicht erledigt', feel: 'Hautgefühl', empty: 'Kein Eintrag',
    types: { rest: 'Ruhe', exfoliating_acid: 'Peeling-Säure', retinoid: 'Retinoid', azelaic_acid: 'Azelainsäure', sulfur: 'Schwefel', vitamin_c: 'Vitamin C', benzoyl_peroxide: 'Benzoylperoxid', brightening: 'Aufhellend', hydroquinone: 'Hydrochinon', bakuchiol: 'Bakuchiol', care: 'Pflege' },
    feelings: { calm: 'Ruhig', tight: 'Spannt', burning: 'Brennt', flaking: 'Schuppt', itchy: 'Juckt', new_pimples: 'Neue Pickel', oily: 'Ölig' }, prev: 'Voriger Monat', next: 'Nächster Monat' },
  en: { title: 'History', streak: n => n === 1 ? '1 day in a row' : `${n} days in a row`, none: 'Nothing done yet', morning: 'Morning routine', evening: 'Evening routine', done: 'done', open: 'not done', feel: 'Skin feeling', empty: 'No entry',
    types: { rest: 'Rest', exfoliating_acid: 'Exfoliating acid', retinoid: 'Retinoid', azelaic_acid: 'Azelaic acid', sulfur: 'Sulfur', vitamin_c: 'Vitamin C', benzoyl_peroxide: 'Benzoyl peroxide', brightening: 'Brightening', hydroquinone: 'Hydroquinone', bakuchiol: 'Bakuchiol', care: 'Care' },
    feelings: { calm: 'Calm', tight: 'Tight', burning: 'Burning', flaking: 'Flaking', itchy: 'Itchy', new_pimples: 'New pimples', oily: 'Oily' }, prev: 'Previous month', next: 'Next month' },
};
const SH_BAD = ['burning', 'flaking', 'itchy'];
class SkinlogHistoryCard extends HTMLElement {
  setConfig(c) { this._c = c || {}; this._key = null; this._m = null; this._sel = null; }
  static getStubConfig() { return { entity: '' }; }
  getCardSize() { return 7; }
  _auto(h) {
    if (this._c.entity && h.states[this._c.entity]) return true;
    const m = Object.values(h.states).find(s => s.entity_id.startsWith('sensor.skinlog_') && s.attributes.entry_id && 'log' in s.attributes);
    if (!m) return false;
    this._c = { ...this._c, entity: m.entity_id };
    return true;
  }
  set hass(h) {
    if (!this._auto(h)) return;
    this._h = h;
    const s = h.states[this._c.entity], k = JSON.stringify([s && s.attributes.log, h.language]);
    if (!this.shadowRoot || k !== this._key) { this._key = k; this._draw(); }
  }
  _T() { return SHT[((this._h && this._h.language) || 'en').startsWith('de') ? 'de' : 'en']; }
  _e(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  _iso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  _streak(days) {
    const d = new Date(); let n = 0;
    if (!days[this._iso(d)]) d.setDate(d.getDate() - 1);
    while (days[this._iso(d)] && (days[this._iso(d)].m || days[this._iso(d)].e)) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  _draw() {
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    const T = this._T(), lang = (this._h.language || 'en'), a = (this._h.states[this._c.entity] || { attributes: {} }).attributes;
    const L = a.log || { days: {}, feelings: {} }, days = L.days || {}, feel = L.feelings || {};
    const now = new Date(), today = this._iso(now);
    if (!this._m) this._m = new Date(now.getFullYear(), now.getMonth(), 1);
    if (!this._sel) this._sel = today;
    const y = this._m.getFullYear(), mo = this._m.getMonth();
    const title = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' }).format(this._m);
    const wd = [...Array(7)].map((_, i) => new Intl.DateTimeFormat(lang, { weekday: 'narrow' }).format(new Date(2024, 0, 1 + i)));
    const lead = (this._m.getDay() + 6) % 7, count = new Date(y, mo + 1, 0).getDate();
    let cells = '<i></i>'.repeat(lead);
    for (let d = 1; d <= count; d++) {
      const iso = this._iso(new Date(y, mo, d)), e = days[iso] || {}, f = feel[iso];
      const bad = f && f.f.some(x => SH_BAD.includes(x));
      cells += `<button type="button" class="d${iso === today ? ' t' : ''}${iso === this._sel ? ' s' : ''}" data-d="${iso}"><span>${d}</span><em>${e.m ? '<b class="m"></b>' : ''}${e.e ? '<b class="e"></b>' : ''}${f ? `<b class="${bad ? 'x' : 'f'}"></b>` : ''}</em></button>`;
    }
    const sel = this._sel, e = days[sel] || {}, f = feel[sel];
    const label = new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(sel + 'T12:00:00'));
    const line = (name, ok, extra) => `<div class="r"><span class="p ${ok ? 'on' : ''}"></span><span class="t"><b>${name}</b><small>${ok ? T.done + (extra ? ' · ' + extra : '') : T.open}</small></span></div>`;
    let detail = line(T.morning, !!e.m) + line(T.evening, !!e.e, e.e ? (T.types[e.e] || e.e) : '');
    if (f) detail += `<div class="fe"><small>${T.feel}</small><div class="ch">${f.f.map(x => `<span class="q${SH_BAD.includes(x) ? ' bad' : ''}">${T.feelings[x] || x}</span>`).join('')}</div>${f.n ? `<p>${this._e(f.n)}</p>` : ''}</div>`;
    const st = this._streak(days);
    this.shadowRoot.innerHTML = `<style>
      :host{display:block}.k{background:var(--card-background-color);border-radius:max(var(--ha-card-border-radius,16px),26px);padding:20px;border:0;box-shadow:var(--ha-card-box-shadow,0 6px 20px rgba(0,0,0,.1));color:var(--primary-text-color)}
      .kh{display:flex;align-items:center;gap:10px;margin-bottom:4px}.kh ha-icon{color:var(--primary-color);flex:none;width:40px;height:40px;border-radius:50%;background:color-mix(in srgb,var(--primary-color) 14%,transparent);display:flex;align-items:center;justify-content:center;--mdc-icon-size:22px}.kh b{font-size:20px;font-weight:600}
      .sm{color:var(--secondary-text-color);font-size:14px;margin:0 0 12px}
      .mn{display:flex;align-items:center;justify-content:space-between;margin:6px 0 8px}.mn b{font-size:16px;font-weight:500;text-transform:capitalize}
      .mn button{font:inherit;color:inherit;border:0;background:var(--secondary-background-color);width:40px;height:40px;border-radius:50%;cursor:pointer;display:grid;place-items:center}
      .gr{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}.gr .w{font-size:12px;color:var(--secondary-text-color);padding:2px 0}
      .d{font:inherit;color:inherit;border:0;background:none;border-radius:14px;padding:6px 0 4px;min-height:46px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:3px}
      .d.t span{color:var(--primary-color);font-weight:700}.d.s{background:var(--secondary-background-color)}.d span{font-size:14px}
      .d em{display:flex;gap:3px;height:6px;font-style:normal}.d b{width:6px;height:6px;border-radius:50%;display:block}
      .d .m{background:var(--primary-color)}.d .e{background:var(--accent-color,#a0694b)}.d .f{background:var(--success-color,#2e9b5f)}.d .x{background:var(--warning-color,#e8a200)}
      .dt{margin-top:14px;padding:14px 16px;border-radius:20px;background:var(--secondary-background-color)}.dt h4{margin:0 0 6px;font-size:15px;font-weight:600}
      .r{display:flex;align-items:center;gap:12px;padding:8px 0}.r+.r{border-top:1px dashed var(--divider-color)}.p{flex:none;width:12px;height:12px;border-radius:50%;border:2px solid var(--divider-color)}.p.on{background:var(--primary-color);border-color:var(--primary-color)}
      .t{display:flex;flex-direction:column}.t small{color:var(--secondary-text-color);font-size:12.5px}
      .fe{border-top:1px dashed var(--divider-color);padding-top:8px;margin-top:2px}.fe small{color:var(--secondary-text-color);font-size:11px;letter-spacing:.05em;text-transform:uppercase}.fe p{margin:6px 0 0;font-size:14px}
      .ch{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.q{font-size:12.5px;padding:3px 10px;border-radius:999px;background:var(--card-background-color)}.q.bad{background:color-mix(in srgb,var(--warning-color,#e8a200) 25%,transparent)}</style>
      <div class="k"><div class="kh"><ha-icon icon="mdi:calendar-month-outline"></ha-icon><b>${T.title}</b></div>
      <p class="sm">${st ? T.streak(st) : T.none}</p>
      <div class="mn"><button type="button" data-n="-1" aria-label="${T.prev}"><ha-icon icon="mdi:chevron-left"></ha-icon></button><b>${title}</b><button type="button" data-n="1" aria-label="${T.next}"><ha-icon icon="mdi:chevron-right"></ha-icon></button></div>
      <div class="gr">${wd.map(x => `<div class="w">${x}</div>`).join('')}${cells}</div>
      <div class="dt"><h4>${label}</h4>${detail}</div></div>`;
    this.shadowRoot.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => { this._m = new Date(y, mo + Number(b.dataset.n), 1); this._draw(); }));
    this.shadowRoot.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => { this._sel = b.dataset.d; this._draw(); }));
  }
}
if (!customElements.get('skinlog-history-card')) customElements.define('skinlog-history-card', SkinlogHistoryCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'skinlog-history-card', name: 'Skinlog History', description: 'Month calendar with finished routines and skin feelings' });
