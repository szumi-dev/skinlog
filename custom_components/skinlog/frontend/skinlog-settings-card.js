// Skinlog settings card: choose the evening rhythm and exclude ingredient classes.
// Config: {type: custom:skinlog-settings-card, entity: sensor.skinlog_<profile>_routine}
const SST = {
  de: { title: 'Einstellungen', rhythm: 'Abendrhythmus', tpl: 'Vorlage wählen', own: 'Eigene Reihenfolge', add: 'Abend hinzufügen', clear: 'Zurücksetzen', apply: 'Übernehmen', cur: 'Aktuell', excl: 'Diese Wirkstoffe meiden', exclHint: 'Ausgeschlossene Wirkstoffe kommen nie in die Routine. Keine medizinische Beratung.', empty: 'Noch leer',
    tpls: { gentle: 'Sanft', balanced: 'Ausgewogen', minimal: 'Minimal' }, tplHint: { gentle: 'Säure, Ruhe, Retinoid, Ruhe', balanced: 'Säure, Azelain, Retinoid, Ruhe', minimal: 'Immer Ruhe' },
    types: { rest: 'Ruhe', exfoliating_acid: 'Peeling-Säure', retinoid: 'Retinoid', azelaic_acid: 'Azelainsäure', sulfur: 'Schwefel', vitamin_c: 'Vitamin C', benzoyl_peroxide: 'Benzoylperoxid', brightening: 'Aufhellend', hydroquinone: 'Hydrochinon', bakuchiol: 'Bakuchiol', care: 'Pflege' } },
  en: { title: 'Settings', rhythm: 'Evening rhythm', tpl: 'Pick a template', own: 'Own sequence', add: 'Add an evening', clear: 'Reset', apply: 'Apply', cur: 'Current', excl: 'Avoid these actives', exclHint: 'Excluded actives never appear in the routine. Not medical advice.', empty: 'Empty',
    tpls: { gentle: 'Gentle', balanced: 'Balanced', minimal: 'Minimal' }, tplHint: { gentle: 'Acid, rest, retinoid, rest', balanced: 'Acid, azelaic, retinoid, rest', minimal: 'Always rest' },
    types: { rest: 'Rest', exfoliating_acid: 'Exfoliating acid', retinoid: 'Retinoid', azelaic_acid: 'Azelaic acid', sulfur: 'Sulfur', vitamin_c: 'Vitamin C', benzoyl_peroxide: 'Benzoyl peroxide', brightening: 'Brightening', hydroquinone: 'Hydroquinone', bakuchiol: 'Bakuchiol', care: 'Care' } },
};
const SSE = ['rest', 'exfoliating_acid', 'retinoid', 'azelaic_acid', 'sulfur', 'benzoyl_peroxide'];
const SSX = ['exfoliating_acid', 'retinoid', 'azelaic_acid', 'sulfur', 'vitamin_c', 'benzoyl_peroxide', 'brightening', 'hydroquinone', 'bakuchiol'];
class SkinlogSettingsCard extends HTMLElement {
  setConfig(c) { this._c = c; this._seq = null; this._key = null; }
  static getStubConfig() { return { entity: '' }; }
  getCardSize() { return 5; }
  // No entity configured: use the first Skinlog sensor of the right kind (several profiles: set `entity`).
  _auto(h) {
    if (this._c.entity && h.states[this._c.entity]) return true;
    const all = Object.values(h.states).filter(s => s.entity_id.startsWith('sensor.skinlog_') && s.attributes.entry_id);
    const m = all.find(s => (a => 'morning' in a)(s.attributes));
    if (!m) return false;
    this._c = { ...this._c, entity: m.entity_id };
    if ('products' in this._c && !this._c.products) { const p = all.find(s => s.attributes.entry_id === m.attributes.entry_id && 'products' in s.attributes); if (p) this._c.products = p.entity_id; }
    return true;
  }
  set hass(h) { if (!this._auto(h)) return; this._h = h; const s = h.states[this._c.entity]; const k = JSON.stringify([s && s.attributes.sequence, s && s.attributes.excluded_classes, h.language]); if (!this.shadowRoot || k !== this._key) { this._key = k; this._seq = null; this._draw(); } }
  _T() { return SST[((this._h && this._h.language) || 'en').startsWith('de') ? 'de' : 'en']; }
  _call(svc, d) { this._h.callService('skinlog', svc, { config_entry_id: this._h.states[this._c.entity].attributes.entry_id, ...d }); }
  _draw() {
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    const T = this._T(), a = ((this._h.states[this._c.entity]) || { attributes: {} }).attributes, seq = this._seq || [], excl = a.excluded_classes || [];
    const chip = (on, attr, label) => `<button type="button" class="c${on ? ' on' : ''}" ${attr}>${label}</button>`;
    this.shadowRoot.innerHTML = `<style>
      :host{display:block}.k{background:var(--card-background-color);border-radius:max(var(--ha-card-border-radius,16px),26px);padding:20px;border:0;box-shadow:var(--ha-card-box-shadow,0 6px 20px rgba(0,0,0,.1));color:var(--primary-text-color)}
      .kh{display:flex;align-items:center;gap:10px;margin-bottom:6px}.kh ha-icon{color:var(--primary-color);flex:none;width:40px;height:40px;border-radius:50%;background:color-mix(in srgb,var(--primary-color) 14%,transparent);display:flex;align-items:center;justify-content:center;--mdc-icon-size:22px}.kh b{font-size:20px;font-weight:600}
      h4{margin:14px 0 8px;font-size:12px;letter-spacing:.05em;text-transform:uppercase;color:var(--secondary-text-color);font-weight:500}.ch{display:flex;flex-wrap:wrap;gap:6px}
      .c,.ak button{font:inherit;font-size:14px;color:inherit;border:0;background:var(--secondary-background-color);border-radius:999px;padding:7px 14px;cursor:pointer}.c.on,.ak .ap{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
      .q{font-size:12.5px;padding:3px 10px;border-radius:999px;border:1px solid var(--divider-color);color:var(--secondary-text-color)}.q.cur{background:var(--primary-color);color:var(--text-primary-color,#fff);border-color:var(--primary-color)}
      .ak{display:flex;gap:8px;margin-top:10px}.hn{margin-top:8px;font-size:12.5px;color:var(--secondary-text-color)}.tpl small{display:block;font-size:11px;opacity:.75}</style>
      <div class="k"><div class="kh"><ha-icon icon="mdi:cog-outline"></ha-icon><b>${T.title}</b></div>
      <h4>${T.rhythm} · ${T.cur}</h4><div class="ch">${(a.sequence || []).map((t, i) => `<span class="q${i === a.position ? ' cur' : ''}">${T.types[t] || t}</span>`).join('')}</div>
      <h4>${T.tpl}</h4><div class="ch">${['gentle', 'balanced', 'minimal'].map(t => `<button type="button" class="c tpl" data-t="${t}">${T.tpls[t]}<small>${T.tplHint[t]}</small></button>`).join('')}</div>
      <h4>${T.own}</h4><div class="ch">${seq.length ? seq.map(t => `<span class="q">${T.types[t]}</span>`).join('') : `<span class="hn">${T.empty}</span>`}</div>
      <div class="ch" style="margin-top:8px">${SSE.map(t => chip(false, `data-a="${t}"`, '+ ' + T.types[t])).join('')}</div>
      <div class="ak"><button type="button" class="ap">${T.apply}</button><button type="button" class="cl">${T.clear}</button></div>
      <h4>${T.excl}</h4><div class="ch">${SSX.map(t => chip(excl.includes(t), `data-x="${t}"`, T.types[t])).join('')}</div><div class="hn">${T.exclHint}</div></div>`;
    const R = this.shadowRoot;
    R.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => this._call('set_rhythm', { template: b.dataset.t })));
    R.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => { if ((this._seq || []).length < 14) { this._seq = [...(this._seq || []), b.dataset.a]; this._draw(); } }));
    R.querySelector('.cl').addEventListener('click', () => { this._seq = []; this._draw(); });
    R.querySelector('.ap').addEventListener('click', () => { if (this._seq && this._seq.length) { this._call('set_rhythm', { sequence: this._seq }); this._seq = null; } });
    R.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', () => { const x = b.dataset.x; this._call('set_profile', { excluded_classes: excl.includes(x) ? excl.filter(e => e !== x) : [...excl, x] }); }));
  }
}
customElements.define('skinlog-settings-card', SkinlogSettingsCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'skinlog-settings-card', name: 'Skinlog Settings', description: 'Evening rhythm and excluded actives' });
