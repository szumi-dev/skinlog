// Skinlog routine card: today's morning and evening routine, wait timers, skin feeling, rhythm.
// Config: {type: custom:skinlog-routine-card, entity: sensor.skinlog_<profile>_routine}
const SRT = {
  de: { title: 'Routine', morning: 'Morgen', evening: 'Abend', done: 'Erledigt', doneOk: 'Heute erledigt', start: 'Einwirkzeit starten', min: m => `${m} Min.`, running: 'läuft', cancel: 'Abbrechen',
    feel: 'Wie fühlt sich die Haut an?', rhythm: 'Rhythmus', tonight: 'Heute Abend', next: 'Danach', none: 'Keine Produkte für diese Routine.', irritated: 'Gereizte Haut: Ruheabend, der Rhythmus wartet.',
    expired: 'abgelaufen', w: { never_together: 'Diese Wirkstoffe nicht am selben Abend', one_per_evening: 'Nur ein Produkt dieser Wirkstoffklasse pro Abend', excluded_class: 'Ausgeschlossener Wirkstoff' },
    types: { rest: 'Ruhe', exfoliating_acid: 'Peeling-Säure', retinoid: 'Retinoid', azelaic_acid: 'Azelainsäure', sulfur: 'Schwefel', vitamin_c: 'Vitamin C', benzoyl_peroxide: 'Benzoylperoxid', brightening: 'Aufhellend', hydroquinone: 'Hydrochinon', bakuchiol: 'Bakuchiol', care: 'Pflege' },
    feelings: { calm: 'Ruhig', tight: 'Spannt', burning: 'Brennt', flaking: 'Schuppt', itchy: 'Juckt', new_pimples: 'Neue Pickel', oily: 'Ölig' }, saved: 'Gespeichert' },
  en: { title: 'Routine', morning: 'Morning', evening: 'Evening', done: 'Done', doneOk: 'Done today', start: 'Start wait timer', min: m => `${m} min`, running: 'running', cancel: 'Cancel',
    feel: 'How does your skin feel?', rhythm: 'Rhythm', tonight: 'Tonight', next: 'Next', none: 'No products for this routine.', irritated: 'Irritated skin: rest evening, the rhythm waits.',
    expired: 'expired', w: { never_together: 'Do not combine these actives in one evening', one_per_evening: 'Only one product of this active class per evening', excluded_class: 'Excluded ingredient' },
    types: { rest: 'Rest', exfoliating_acid: 'Exfoliating acid', retinoid: 'Retinoid', azelaic_acid: 'Azelaic acid', sulfur: 'Sulfur', vitamin_c: 'Vitamin C', benzoyl_peroxide: 'Benzoyl peroxide', brightening: 'Brightening', hydroquinone: 'Hydroquinone', bakuchiol: 'Bakuchiol', care: 'Care' },
    feelings: { calm: 'Calm', tight: 'Tight', burning: 'Burning', flaking: 'Flaking', itchy: 'Itchy', new_pimples: 'New pimples', oily: 'Oily' }, saved: 'Saved' },
};
class SkinlogRoutineCard extends HTMLElement {
  setConfig(c) { this._c = c; this._tab = null; this._sel = []; this._key = null; }
  static getStubConfig() { return { entity: '' }; }
  getCardSize() { return 6; }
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
  set hass(h) { if (!this._auto(h)) return;
    this._h = h; const s = h.states[this._c.entity];
    const k = JSON.stringify([s && s.state, s && s.attributes, h.language]);
    if (!this.shadowRoot || k !== this._key) { this._key = k; this._draw(); }
  }
  _T() { return SRT[((this._h && this._h.language) || 'en').startsWith('de') ? 'de' : 'en']; }
  _e(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  _call(svc, d) { this._h.callService('skinlog', svc, { config_entry_id: this._h.states[this._c.entity].attributes.entry_id, ...d }); }
  _left(iso) { const s = Math.max(0, Math.round((new Date(iso) - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  _draw() {
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    const T = this._T(), st = this._h.states[this._c.entity], a = (st && st.attributes) || {};
    if (!this._tab) this._tab = new Date().getHours() >= 15 ? 'evening' : 'morning';
    const tab = this._tab, r = a[tab] || { steps: [], warnings: [] }, done = tab === 'morning' ? a.done_morning : a.done_evening, timers = a.timers || {};
    const steps = r.steps.map((s, i) => {
      const t = timers[s.product_id];
      return `<div class="s"><span class="n">${i + 1}</span><span class="t"><b>${this._e(s.name)}</b>${s.warnings.includes('expired') ? `<small class="bad">${T.expired}</small>` : ''}</span>${s.wait_minutes ? (t ? `<button type="button" class="tm on" data-x="${s.product_id}">${T.running} · <span class="cd" data-e="${t}">${this._left(t)}</span></button>` : `<button type="button" class="tm" data-t="${s.product_id}">${T.min(s.wait_minutes)}</button>`) : ''}</div>`;
    }).join('') || `<p class="em">${T.none}</p>`;
    const warns = r.warnings.map(w => `<div class="w">${this._e(T.w[w.code] || w.code)}${w.classes ? ': ' + w.classes.map(c => T.types[c] || c).join(', ') : ''}</div>`).join('');
    const chips = Object.keys(T.feelings).map(f => `<button type="button" class="c${this._sel.includes(f) ? ' on' : ''}" data-f="${f}">${T.feelings[f]}</button>`).join('');
    const seq = (a.sequence || []).map((t, i) => `<span class="q${i === a.position ? ' cur' : ''}">${T.types[t] || t}</span>`).join('');
    this.shadowRoot.innerHTML = `<style>
      :host{display:block}.k{background:var(--card-background-color);border-radius:max(var(--ha-card-border-radius,16px),26px);padding:20px;border:0;box-shadow:var(--ha-card-box-shadow,0 6px 20px rgba(0,0,0,.1));color:var(--primary-text-color)}
      .kh{display:flex;align-items:center;gap:10px;margin-bottom:10px}.kh ha-icon{color:var(--primary-color);flex:none;width:40px;height:40px;border-radius:50%;background:color-mix(in srgb,var(--primary-color) 14%,transparent);display:flex;align-items:center;justify-content:center;--mdc-icon-size:22px}.kh b{font-size:20px;font-weight:600}
      .tabs{display:flex;gap:6px;margin-bottom:10px}.tabs button,.c,.tm,.dn,.cl{font:inherit;font-size:14px;color:inherit;border:0;background:var(--secondary-background-color);border-radius:999px;padding:7px 14px;cursor:pointer}
      .tabs .on,.c.on{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
      .ty{color:var(--secondary-text-color);font-size:13px;margin:0 0 8px}.s{display:flex;align-items:center;gap:12px;padding:9px 0;border-top:1px dashed var(--divider-color)}
      .n{flex:none;width:32px;height:32px;border-radius:50%;background:color-mix(in srgb,var(--primary-color) 16%,transparent);color:var(--primary-color);font-weight:600;display:grid;place-items:center;font-size:14px}.t{flex:1;display:flex;flex-direction:column;min-width:0}.t small.bad{color:var(--error-color,#db4437);font-size:12px}
      .tm{font-size:12.5px;padding:5px 10px}.tm.on{background:var(--warning-color,#e8a200);border-color:var(--warning-color,#e8a200);color:#000}
      .w{margin-top:8px;padding:8px 12px;border-radius:12px;background:color-mix(in srgb,var(--warning-color,#e8a200) 18%,transparent);font-size:13px}
      .dn{margin-top:14px;width:100%;border-radius:22px;padding:14px;font-weight:600;box-shadow:0 6px 14px color-mix(in srgb,var(--primary-color) 35%,transparent);background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}.dn[disabled]{opacity:.55;cursor:default}
      h4{margin:16px 0 8px;font-size:12px;letter-spacing:.05em;text-transform:uppercase;color:var(--secondary-text-color);font-weight:500}.ch{display:flex;flex-wrap:wrap;gap:6px}
      .q{font-size:12.5px;padding:3px 10px;border-radius:999px;border:1px solid var(--divider-color);color:var(--secondary-text-color)}.q.cur{background:var(--primary-color);color:var(--text-primary-color,#fff);border-color:var(--primary-color)}
      .em{color:var(--secondary-text-color);font-size:14px}.ir{margin-top:8px;font-size:13px;color:var(--error-color,#db4437)}</style>
      <div class="k"><div class="kh"><ha-icon icon="mdi:format-list-checks"></ha-icon><b>${T.title}</b></div>
      <div class="tabs"><button type="button" data-tab="morning" class="${tab === 'morning' ? 'on' : ''}">${T.morning}</button><button type="button" data-tab="evening" class="${tab === 'evening' ? 'on' : ''}">${T.evening}</button></div>
      ${tab === 'evening' ? `<p class="ty">${T.tonight}: <b>${T.types[a.evening_type] || a.evening_type || ''}</b>${a.next_type ? ` · ${T.next}: ${T.types[a.next_type] || a.next_type}` : ''}</p>` : ''}
      ${steps}${warns}
      <button type="button" class="dn" ${done ? 'disabled' : ''}>${done ? T.doneOk : T.done}</button>
      <h4>${T.feel}</h4><div class="ch">${chips}</div>${a.irritated ? `<div class="ir">${T.irritated}</div>` : ''}
      <h4>${T.rhythm}</h4><div class="ch">${seq}</div></div>`;
    const R = this.shadowRoot;
    R.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { this._tab = b.dataset.tab; this._draw(); }));
    R.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => this._call('start_timer', { product_id: b.dataset.t })));
    R.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', () => this._call('cancel_timer', { product_id: b.dataset.x })));
    R.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => {
      const f = b.dataset.f; this._sel = this._sel.includes(f) ? this._sel.filter(x => x !== f) : (f === 'calm' ? ['calm'] : [...this._sel.filter(x => x !== 'calm'), f]);
      this._call('log_feeling', { feelings: this._sel }); this._draw();
    }));
    const dn = R.querySelector('.dn'); if (dn && !done) dn.addEventListener('click', () => this._call('complete_routine', { slot: tab }));
    clearInterval(this._iv);
    if (R.querySelector('.cd')) this._iv = setInterval(() => R.querySelectorAll('.cd').forEach(e => { e.textContent = this._left(e.dataset.e); }), 1000);
  }
  disconnectedCallback() { clearInterval(this._iv); }
}
customElements.define('skinlog-routine-card', SkinlogRoutineCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'skinlog-routine-card', name: 'Skinlog Routine', description: 'Daily routine, timers and skin feeling' });
