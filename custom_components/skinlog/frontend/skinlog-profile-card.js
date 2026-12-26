// Skinlog skin profile card: pick your skin concerns and get one suggestion per concern for something that is still missing.
// Config: {type: custom:skinlog-profile-card, entity: sensor.skinlog_<profile>_routine}
const SPT = {
  de: { title: 'Hautprofil', ask: 'Was möchtest du verbessern?', conc: { acne: 'Unreinheiten und Akne', pigmentation: 'Pigmentflecken', aging: 'Falten und Hautalterung', dry_sensitive: 'Trockene oder empfindliche Haut', unknown: 'Weiß ich nicht' },
    sug: 'Vorschlag', none: 'Aktuell fehlt dir nichts Wichtiges.', irritated: 'Deine Haut ist gerade gereizt. Erst beruhigen, keine neuen Wirkstoffe.', unk: 'Du hast „Weiß ich nicht“ gewählt. Skinlog prüft nur die Basis.',
    forc: c => `Für „${c}“`, forU: 'Zur Basis', why: (c, i) => `Für „${c}“ fehlt dir noch ${i}.`, whyU: i => `Zur Basis fehlt dir noch ${i}.`, note: 'Nur eine Anregung, keine medizinische Beratung. Neue Wirkstoffe einzeln und langsam ausprobieren. Bei starken Beschwerden zum Hautarzt.', hint: 'Nutze „Produkt hinzufügen“ und suche nach dem Wirkstoff.',
    cat: { cleanser: 'eine Reinigung', moisturizer: 'eine Feuchtigkeitspflege', sunscreen: 'ein täglicher Sonnenschutz' },
    cls: { exfoliating_acid: 'eine Peeling-Säure (zum Beispiel Salicylsäure)', azelaic_acid: 'Azelainsäure', retinoid: 'ein Retinoid (zum Beispiel Retinol)', vitamin_c: 'Vitamin C (am besten morgens)', brightening: 'ein aufhellender Wirkstoff (zum Beispiel Tranexamsäure)', care: 'ein pflegender Wirkstoff (zum Beispiel Ceramide oder Niacinamid)', bakuchiol: 'Bakuchiol (milde Alternative zu Retinol)' } },
  en: { title: 'Skin profile', ask: 'What would you like to improve?', conc: { acne: 'Blemishes and acne', pigmentation: 'Pigmentation spots', aging: 'Fine lines and skin aging', dry_sensitive: 'Dry or sensitive skin', unknown: "I don't know" },
    sug: 'Suggestion', none: 'Nothing important is missing right now.', irritated: 'Your skin is irritated right now. Calm it first, no new actives.', unk: 'You chose "I don\'t know". Skinlog only checks the basics.',
    forc: c => `For "${c}"`, forU: 'For the basics', why: (c, i) => `For "${c}" you are still missing ${i}.`, whyU: i => `For the basics you are still missing ${i}.`, note: 'Just an idea, not medical advice. Try new actives one at a time and slowly. See a dermatologist for strong symptoms.', hint: 'Use "Add product" and search for the ingredient.',
    cat: { cleanser: 'a cleanser', moisturizer: 'a moisturizer', sunscreen: 'a daily sunscreen' },
    cls: { exfoliating_acid: 'an exfoliating acid (for example salicylic acid)', azelaic_acid: 'azelaic acid', retinoid: 'a retinoid (for example retinol)', vitamin_c: 'vitamin C (best in the morning)', brightening: 'a brightening active (for example tranexamic acid)', care: 'a caring ingredient (for example ceramides or niacinamide)', bakuchiol: 'bakuchiol (a mild retinol alternative)' } },
};
const SPC = ['acne', 'pigmentation', 'aging', 'dry_sensitive', 'unknown'];
class SkinlogProfileCard extends HTMLElement {
  setConfig(c) { this._c = c; this._key = null; }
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
  set hass(h) { if (!this._auto(h)) return; this._h = h; const s = h.states[this._c.entity]; const k = JSON.stringify([s && s.attributes.concerns, s && s.attributes.advice, s && s.attributes.irritated, h.language]); if (!this.shadowRoot || k !== this._key) { this._key = k; this._draw(); } }
  _T() { return SPT[((this._h && this._h.language) || 'en').startsWith('de') ? 'de' : 'en']; }
  _call(svc, d) { this._h.callService('skinlog', svc, { config_entry_id: this._h.states[this._c.entity].attributes.entry_id, ...d }); }
  _draw() {
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    const T = this._T(), a = (this._h.states[this._c.entity] || { attributes: {} }).attributes, sel = a.concerns || ['unknown'], advs = Array.isArray(a.advice) ? a.advice : (a.advice ? [a.advice] : []);
    const list = Array.isArray(a.advice_list) && a.advice_list.length ? a.advice_list : advs;
    const groups = []; list.forEach(v => { let g = groups.find(x => x.c === v.concern); if (!g) groups.push(g = { c: v.concern, items: [] }); g.items.push(v.kind === 'category' ? T.cat[v.key] : T.cls[v.key]); });
    const grp = g => `<div class="g"><b>${g.c === 'unknown' ? T.forU : T.forc(T.conc[g.c])}</b><ul>${g.items.map(i => `<li>${i}</li>`).join('')}</ul></div>`;
    let box;
    if (a.irritated) box = `<div class="b">${T.irritated}</div>`;
    else if (advs.length) box = `<div class="b"><b>${T.sug}</b>${groups.map(grp).join('')}</div>`;
    else box = `<div class="b">${sel.includes('unknown') ? T.unk : T.none}</div>`;
    this.shadowRoot.innerHTML = `<style>
      :host{display:block}.k{background:var(--card-background-color);border-radius:max(var(--ha-card-border-radius,16px),26px);padding:20px;border:0;box-shadow:var(--ha-card-box-shadow,0 6px 20px rgba(0,0,0,.1));color:var(--primary-text-color)}
      .kh{display:flex;align-items:center;gap:10px;margin-bottom:6px}.kh ha-icon{color:var(--primary-color);flex:none;width:40px;height:40px;border-radius:50%;background:color-mix(in srgb,var(--primary-color) 14%,transparent);display:flex;align-items:center;justify-content:center;--mdc-icon-size:22px}.kh b{font-size:20px;font-weight:600}
      h4{margin:12px 0 8px;font-size:12px;letter-spacing:.05em;text-transform:uppercase;color:var(--secondary-text-color);font-weight:500}.ch{display:flex;flex-wrap:wrap;gap:6px}
      .c{font:inherit;font-size:14px;color:inherit;border:0;background:var(--secondary-background-color);border-radius:999px;padding:7px 14px;cursor:pointer}.c.on{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
      .b{margin-top:14px;padding:12px 14px;border-radius:14px;background:var(--secondary-background-color);font-size:14px;display:grid;gap:4px}.g b{font-weight:500;font-size:13px;color:var(--secondary-text-color)}.g ul{margin:4px 0 6px;padding-left:20px}.g li{margin:2px 0}.b small{color:var(--secondary-text-color);font-size:12.5px}.nt{margin-top:10px;font-size:12px;color:var(--secondary-text-color)}</style>
      <div class="k"><div class="kh"><ha-icon icon="mdi:face-woman-shimmer-outline"></ha-icon><b>${T.title}</b></div>
      <h4>${T.ask}</h4><div class="ch">${SPC.map(c => `<button type="button" class="c${sel.includes(c) ? ' on' : ''}" data-c="${c}">${T.conc[c]}</button>`).join('')}</div>${box}<div class="nt">${T.note}</div></div>`;
    this.shadowRoot.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => {
      const c = b.dataset.c; let next;
      if (c === 'unknown') next = ['unknown']; else { const base = sel.filter(x => x !== 'unknown'); next = base.includes(c) ? base.filter(x => x !== c) : [...base, c]; }
      this._call('set_profile', { concerns: next.length ? next : ['unknown'] });
    }));
  }
}
customElements.define('skinlog-profile-card', SkinlogProfileCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'skinlog-profile-card', name: 'Skinlog Skin Profile', description: 'Skin concerns and a suggestion for each' });
