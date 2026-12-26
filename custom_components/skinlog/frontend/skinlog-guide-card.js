// Skinlog guided routine card: one step at a time, wait timers with countdown, skin feeling at the end.
// Config: {type: custom:skinlog-guide-card, entity: sensor.skinlog_<profile>_routine}
const SGT = {
  de: { title: 'Durchlauf', morning: 'Morgen', evening: 'Abend', start: 'Starten', doneOk: 'Heute erledigt', none: 'Keine Produkte für diese Routine.', step: (i, n) => `Schritt ${i} von ${n}`,
    applied: 'Aufgetragen', next: 'Weiter', skip: 'Überspringen', waitMsg: 'Einwirken lassen', after: 'Danach', feel: 'Wie fühlt sich die Haut an?', finish: 'Fertig', back: 'Zurück', abort: 'Abbrechen',
    expired: 'abgelaufen', tonight: 'Heute Abend', w: { never_together: 'Diese Wirkstoffe nicht am selben Abend', one_per_evening: 'Nur ein Produkt dieser Wirkstoffklasse pro Abend', excluded_class: 'Ausgeschlossener Wirkstoff' },
    types: { rest: 'Ruhe', exfoliating_acid: 'Peeling-Säure', retinoid: 'Retinoid', azelaic_acid: 'Azelainsäure', sulfur: 'Schwefel', vitamin_c: 'Vitamin C', benzoyl_peroxide: 'Benzoylperoxid', brightening: 'Aufhellend', hydroquinone: 'Hydrochinon', bakuchiol: 'Bakuchiol', care: 'Pflege' },
    feelings: { calm: 'Ruhig', tight: 'Spannt', burning: 'Brennt', flaking: 'Schuppt', itchy: 'Juckt', new_pimples: 'Neue Pickel', oily: 'Ölig' } },
  en: { title: 'Walk-through', morning: 'Morning', evening: 'Evening', start: 'Start', doneOk: 'Done today', none: 'No products for this routine.', step: (i, n) => `Step ${i} of ${n}`,
    applied: 'Applied', next: 'Next', skip: 'Skip', waitMsg: 'Let it absorb', after: 'Next up', feel: 'How does your skin feel?', finish: 'Finish', back: 'Back', abort: 'Cancel',
    expired: 'expired', tonight: 'Tonight', w: { never_together: 'Do not combine these actives in one evening', one_per_evening: 'Only one product of this active class per evening', excluded_class: 'Excluded ingredient' },
    types: { rest: 'Rest', exfoliating_acid: 'Exfoliating acid', retinoid: 'Retinoid', azelaic_acid: 'Azelaic acid', sulfur: 'Sulfur', vitamin_c: 'Vitamin C', benzoyl_peroxide: 'Benzoyl peroxide', brightening: 'Brightening', hydroquinone: 'Hydroquinone', bakuchiol: 'Bakuchiol', care: 'Care' },
    feelings: { calm: 'Calm', tight: 'Tight', burning: 'Burning', flaking: 'Flaking', itchy: 'Itchy', new_pimples: 'New pimples', oily: 'Oily' } },
};
class SkinlogGuideCard extends HTMLElement {
  setConfig(c) { this._c = c; this._tab = null; this._ph = 'start'; this._i = 0; this._sel = []; this._key = null; }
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
  set hass(h) { if (!this._auto(h)) return;
    this._h = h; const s = h.states[this._c.entity];
    const k = JSON.stringify([s && s.state, s && s.attributes, h.language]);
    if (!this.shadowRoot || k !== this._key) { this._key = k; this._sync(); this._draw(); }
  }
  _T() { return SGT[((this._h && this._h.language) || 'en').startsWith('de') ? 'de' : 'en']; }
  _e(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  _a() { const s = this._h.states[this._c.entity]; return (s && s.attributes) || {}; }
  _call(svc, d) { this._h.callService('skinlog', svc, { config_entry_id: this._a().entry_id, ...d }); }
  _steps() { const a = this._a(), r = a[this._tab] || { steps: [] }; return r.steps; }
  _left(iso) { return Math.max(0, Math.round((new Date(iso) - Date.now()) / 1000)); }
  _fmt(s) { return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  // Keep the walk-through in step with the server: a vanished timer ends the wait, a running one resumes it after a reload.
  _sync() {
    const a = this._a(), timers = a.timers || {}, steps = this._steps();
    if (this._ph === 'wait') { const s = steps[this._i]; if (!s || !timers[s.product_id]) this._advance(false); }
    else if (this._ph === 'start') {
      const i = steps.findIndex(s => timers[s.product_id]);
      if (i >= 0) { this._ph = 'wait'; this._i = i; }
    }
  }
  _advance(cancel) {
    const steps = this._steps(), s = steps[this._i];
    if (cancel && s) this._call('cancel_timer', { product_id: s.product_id });
    if (this._i + 1 >= steps.length) this._ph = 'end'; else { this._i += 1; this._ph = 'step'; }
  }
  _draw() {
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    const T = this._T(), a = this._a(), timers = a.timers || {};
    if (!this._tab) this._tab = new Date().getHours() >= 15 ? 'evening' : 'morning';
    const tab = this._tab, r = a[tab] || { steps: [], warnings: [] }, steps = r.steps, n = steps.length;
    const done = tab === 'morning' ? a.done_morning : a.done_evening, ph = this._ph, cur = steps[this._i];
    let body = '';
    if (ph === 'start') {
      const warns = r.warnings.map(w => `<div class="w">${this._e(T.w[w.code] || w.code)}${w.classes ? ': ' + w.classes.map(c => T.types[c] || c).join(', ') : ''}</div>`).join('');
      const list = steps.map((s, i) => `<div class="l"><span class="n">${i + 1}</span><span class="t">${this._e(s.name)}${s.warnings.includes('expired') ? ` <small class="bad">${T.expired}</small>` : ''}</span>${s.wait_minutes ? `<small>${s.wait_minutes} min</small>` : ''}</div>`).join('') || `<p class="em">${T.none}</p>`;
      body = `<div class="tabs"><button type="button" data-tab="morning" class="${tab === 'morning' ? 'on' : ''}">${T.morning}</button><button type="button" data-tab="evening" class="${tab === 'evening' ? 'on' : ''}">${T.evening}</button></div>
        ${tab === 'evening' ? `<p class="ty">${T.tonight}: <b>${T.types[a.evening_type] || a.evening_type || ''}</b></p>` : ''}${list}${warns}
        <button type="button" class="big" data-go ${done || !n ? 'disabled' : ''}>${done ? T.doneOk : T.start}</button>`;
    } else if (ph === 'end') {
      const chips = Object.keys(T.feelings).map(f => `<button type="button" class="c${this._sel.includes(f) ? ' on' : ''}" data-f="${f}">${T.feelings[f]}</button>`).join('');
      body = `<h4>${T.feel}</h4><div class="ch">${chips}</div><button type="button" class="big" data-fin>${T.finish}</button>`;
    } else if (cur) {
      const dots = steps.map((_, i) => `<i class="${i < this._i ? 'd' : i === this._i ? 'c' : ''}"></i>`).join('');
      const nxt = steps[this._i + 1];
      let main;
      if (ph === 'wait') {
        const t = timers[cur.product_id], s = t ? this._left(t) : 0;
        main = `<div class="wt">${T.waitMsg}</div><div class="cd" data-e="${t || ''}">${this._fmt(s)}</div><button type="button" class="big sec" data-skip>${T.skip}</button>`;
      } else {
        main = `<button type="button" class="big" data-ok>${cur.wait_minutes ? `${T.applied} · ${cur.wait_minutes} min` : T.next}</button>`;
      }
      const C = 2 * Math.PI * 26, ring = `<div class="rg"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="var(--divider-color)" stroke-width="7"/><circle cx="32" cy="32" r="26" fill="none" stroke="var(--primary-color)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - (this._i + 1) / n)).toFixed(1)}"/></svg><b>${this._i + 1}/${n}</b></div>`;
      body = `<div class="hd">${ring}<p class="ty">${T.step(this._i + 1, n)}</p></div>
        <div class="now">${this._e(cur.name)}${cur.warnings.includes('expired') ? `<small class="bad">${T.expired}</small>` : ''}</div>
        ${nxt && ph !== 'wait' ? '' : ''}${main}
        <div class="ft"><button type="button" class="lk" data-back ${this._i === 0 && ph !== 'wait' ? 'disabled' : ''}>${T.back}</button><button type="button" class="lk" data-abort>${T.abort}</button></div>
        ${nxt ? `<p class="ty">${T.after}: ${this._e(nxt.name)}</p>` : ''}`;
    }
    this.shadowRoot.innerHTML = `<style>
      :host{display:block}.k{background:var(--card-background-color);border-radius:max(var(--ha-card-border-radius,16px),26px);padding:20px;border:0;box-shadow:var(--ha-card-box-shadow,0 6px 20px rgba(0,0,0,.1));color:var(--primary-text-color)}
      .kh{display:flex;align-items:center;gap:10px;margin-bottom:10px}.kh ha-icon{color:var(--primary-color);flex:none;width:40px;height:40px;border-radius:50%;background:color-mix(in srgb,var(--primary-color) 14%,transparent);display:flex;align-items:center;justify-content:center;--mdc-icon-size:22px}.kh b{font-size:20px;font-weight:600}
      button{font:inherit;color:inherit;cursor:pointer}.tabs{display:flex;gap:6px;margin-bottom:10px}.tabs button,.c{font-size:14px;border:0;background:var(--secondary-background-color);border-radius:999px;padding:7px 14px}
      .tabs .on,.c.on{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
      .ty{color:var(--secondary-text-color);font-size:13px;margin:6px 0}.l{display:flex;align-items:center;gap:12px;padding:8px 0;border-top:1px dashed var(--divider-color)}
      .n{flex:none;width:32px;height:32px;border-radius:50%;background:color-mix(in srgb,var(--primary-color) 16%,transparent);color:var(--primary-color);font-weight:600;display:grid;place-items:center;font-size:14px}.t{flex:1}.l small{color:var(--secondary-text-color)}small.bad,.bad{color:var(--error-color,#db4437);font-size:12px}
      .w{margin-top:8px;padding:8px 12px;border-radius:12px;background:color-mix(in srgb,var(--warning-color,#e8a200) 18%,transparent);font-size:13px}
      .big{display:block;width:100%;margin-top:14px;padding:16px;border-radius:22px;border:0;box-shadow:0 6px 14px color-mix(in srgb,var(--primary-color) 35%,transparent);background:var(--primary-color);color:var(--text-primary-color,#fff);font-size:17px;font-weight:500}.big.sec{background:var(--secondary-background-color);color:var(--primary-text-color)}.big[disabled]{opacity:.55;cursor:default}
      .hd{display:flex;align-items:center;gap:14px;margin:4px 0}.hd .ty{margin:0;font-size:14px}.rg{position:relative;width:64px;height:64px;flex:none}.rg svg{width:64px;height:64px;transform:rotate(-90deg)}.rg b{position:absolute;inset:0;display:grid;place-items:center;font-size:15px}.dots{display:flex;gap:6px;margin:4px 0}.dots i{flex:1;height:5px;border-radius:3px;background:var(--divider-color)}.dots i.d{background:var(--primary-color)}.dots i.c{background:var(--warning-color,#e8a200)}
      .now{display:flex;flex-direction:column;font-size:26px;font-weight:500;margin:14px 0 4px;line-height:1.2}.now small{font-size:13px;font-weight:400;margin-top:4px}
      .wt{margin-top:16px;color:var(--secondary-text-color);font-size:14px}.cd{font-size:56px;font-weight:300;font-variant-numeric:tabular-nums;margin:4px 0}
      .ft{display:flex;justify-content:space-between;margin-top:8px}.lk{background:none;border:0;color:var(--secondary-text-color);font-size:13px;padding:8px 2px}.lk[disabled]{visibility:hidden}
      h4{margin:12px 0 8px;font-size:12px;letter-spacing:.05em;text-transform:uppercase;color:var(--secondary-text-color);font-weight:500}.ch{display:flex;flex-wrap:wrap;gap:6px}.em{color:var(--secondary-text-color);font-size:14px}</style>
      <div class="k"><div class="kh"><ha-icon icon="mdi:play-circle-outline"></ha-icon><b>${T.title}</b></div>${body}</div>`;
    const R = this.shadowRoot, on = (q, f) => R.querySelectorAll(q).forEach(b => b.addEventListener('click', f));
    on('[data-tab]', e => { this._tab = e.currentTarget.dataset.tab; this._draw(); });
    on('[data-go]', () => { this._i = 0; this._ph = 'step'; this._draw(); });
    on('[data-ok]', () => {
      if (cur && cur.wait_minutes) { this._ph = 'wait'; this._call('start_timer', { product_id: cur.product_id }); } else this._advance(false);
      this._draw();
    });
    on('[data-skip]', () => { this._advance(true); this._draw(); });
    on('[data-back]', () => { if (ph === 'wait') { this._call('cancel_timer', { product_id: cur.product_id }); this._ph = 'step'; } else if (this._i > 0) { this._i -= 1; this._ph = 'step'; } this._draw(); });
    on('[data-abort]', () => { if (cur && timers[cur.product_id]) this._call('cancel_timer', { product_id: cur.product_id }); this._ph = 'start'; this._i = 0; this._sel = []; this._draw(); });
    on('[data-f]', e => {
      const f = e.currentTarget.dataset.f; this._sel = this._sel.includes(f) ? this._sel.filter(x => x !== f) : (f === 'calm' ? ['calm'] : [...this._sel.filter(x => x !== 'calm'), f]);
      this._draw();
    });
    on('[data-fin]', () => {
      if (this._sel.length) this._call('log_feeling', { feelings: this._sel });
      this._call('complete_routine', { slot: tab }); this._ph = 'start'; this._i = 0; this._sel = []; this._draw();
    });
    clearInterval(this._iv);
    const cd = R.querySelector('.cd');
    if (cd && cd.dataset.e) this._iv = setInterval(() => {
      const s = this._left(cd.dataset.e); cd.textContent = this._fmt(s);
      if (s <= 0) { clearInterval(this._iv); this._advance(false); this._draw(); }
    }, 500);
  }
  disconnectedCallback() { clearInterval(this._iv); }
}
customElements.define('skinlog-guide-card', SkinlogGuideCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'skinlog-guide-card', name: 'Skinlog Walk-through', description: 'Guided routine, one step at a time, with wait timers' });
