# Skinlog

Skincare tracker for Home Assistant: products, shelf life (PAO / best-before), per-profile data. / Skincare-Verwaltung für Home Assistant: Produkte, Haltbarkeit (PAO / MHD), Daten pro Profil.

**Status: early development (0.1.0).** Right now: profiles, products with opened date / PAO / best-before, a shelf-life sensor and a card. Rhythm, routines, timers and barcode lookup are planned (see `SPEC.md`).

## Install (HACS custom repository)
1. HACS → Integrations → ⋮ → Custom repositories → add this repository (type: Integration).
2. Install **Skinlog**, restart Home Assistant.
3. Settings → Devices & services → Add integration → **Skinlog**, enter a profile name (one entry per person).

## Use
- Services `skinlog.set_product` / `skinlog.delete_product` (`config_entry_id`, `product_id`, `name`, `opened`, `pao_months`, `best_before`, `age_unknown`).
- Sensor `sensor.skinlog_<profile>_shelf_life`: state = number of products that are expiring soon or expired.
- Card: `type: custom:skinlog-card`, `entity: sensor.skinlog_<profile>_shelf_life`.

Not medical advice. / Keine medizinische Beratung.

## Development
```
python -m venv venv && venv/bin/pip install pytest-homeassistant-custom-component
venv/bin/python -m pytest -q
```
License: MIT
