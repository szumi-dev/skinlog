// Skinlog sidebar panel: all cards on one page. Registered by the integration (option "Sidebar", on by default).
class SkinlogPanel extends HTMLElement {
  set hass(h) { this._hass = h; this._build(); if (this._card) this._card.hass = h; if (this._menu) this._menu.hass = h; }
  set narrow(n) { this._narrow = n; if (this._menu) this._menu.narrow = n; }
  set panel(_p) {}
  _build() {
    if (this._built) return; this._built = true;
    const r = this.attachShadow({ mode: 'open' });
    r.innerHTML = `<style>
      :host{display:block;height:100%;background:var(--primary-background-color);color:var(--primary-text-color)}
      .bar{display:flex;align-items:center;gap:8px;height:56px;padding:0 12px;box-sizing:border-box;background:var(--app-header-background-color,var(--card-background-color));color:var(--app-header-text-color,var(--primary-text-color));border-bottom:1px solid var(--divider-color)}
      .bar b{font-size:20px;font-weight:500}.body{height:calc(100% - 56px);overflow:auto;box-sizing:border-box;padding:16px}.in{max-width:720px;margin:0 auto}</style>
      <div class="bar"><ha-menu-button></ha-menu-button><b>Skinlog</b></div><div class="body"><div class="in"></div></div>`;
    this._menu = r.querySelector('ha-menu-button'); this._menu.hass = this._hass; this._menu.narrow = this._narrow;
    this._card = document.createElement('skinlog-dashboard-card'); this._card.setConfig({}); r.querySelector('.in').append(this._card);
  }
}
if (!customElements.get('skinlog-panel')) customElements.define('skinlog-panel', SkinlogPanel);
