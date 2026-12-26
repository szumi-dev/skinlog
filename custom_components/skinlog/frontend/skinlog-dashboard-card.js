// Skinlog all-in-one card: routine, trip and products in one card. One click to add.
// Config: {type: custom:skinlog-dashboard-card}  (several profiles: add  entity: sensor.skinlog_<profile>_routine)
class SkinlogDashboardCard extends HTMLElement {
  setConfig(c) { this._c = c || {}; this._made = null; }
  static getStubConfig() { return {}; }
  getCardSize() { return 12; }
  _find(h) {
    const all = Object.values(h.states).filter(s => s.entity_id.startsWith('sensor.skinlog_') && s.attributes.entry_id);
    let id = this._c.entity && h.states[this._c.entity] && h.states[this._c.entity].attributes.entry_id;
    if (!id && all.length) id = all[0].attributes.entry_id;
    const mine = all.filter(s => s.attributes.entry_id === id);
    return {
      routine: mine.find(s => 'morning' in s.attributes), shelf: mine.find(s => 'products' in s.attributes),
      trip: mine.find(s => !('morning' in s.attributes) && !('products' in s.attributes)),
    };
  }
  set hass(h) {
    this._h = h;
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    const f = this._find(h), key = [f.routine, f.shelf, f.trip].map(s => s && s.entity_id).join('|');
    if (key !== this._made) {
      this._made = key; this._kids = [];
      this.shadowRoot.innerHTML = '<style>:host{display:block}.g{display:grid;gap:12px}</style><div class="g"></div>';
      const g = this.shadowRoot.querySelector('.g');
      const add = (tag, cfg) => { if (!cfg.entity) return; const el = document.createElement(tag); el.setConfig(cfg); g.append(el); this._kids.push(el); };
      add('skinlog-profile-card', { entity: f.routine && f.routine.entity_id });
      add('skinlog-guide-card', { entity: f.routine && f.routine.entity_id });
      add('skinlog-trip-card', { entity: f.trip && f.trip.entity_id, products: f.shelf && f.shelf.entity_id });
      add('skinlog-history-card', { entity: f.routine && f.routine.entity_id });
      add('skinlog-card', { entity: f.shelf && f.shelf.entity_id });
      add('skinlog-settings-card', { entity: f.routine && f.routine.entity_id });
    }
    (this._kids || []).forEach(k => { k.hass = h; });
  }
}
customElements.define('skinlog-dashboard-card', SkinlogDashboardCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'skinlog-dashboard-card', name: 'Skinlog', description: 'Routine, trip and products in one card' });
