# Skinlog

<img src="assets/skinlog-icon.svg" width="96" align="right" alt="Skinlog icon">

A skincare tracker for Home Assistant: products and shelf life, evening rhythm, daily routines, wait timers, skin feelings and a trip planner with a packing list. Every person gets their own profile. The interface is available in English and German.

**Status: early development (0.5.1).** Not medical advice. See the [roadmap](https://github.com/szumi-dev/skinlog/issues/1) for what is done and what is planned.

## Features
- **Products and shelf life:** opened date, period after opening (PAO) and best-before date, or "don't know". Shows what is expired or expiring soon.
- **Evening rhythm:** a sequence of evenings (an active ingredient class or a rest evening), from ready-made templates or your own order.
- **Routines:** morning and evening routines built from your products by category. A strong active is only used on its own evening, and only one product per active class.
- **Rules:** warns about actives that should not be combined, and lets you decide. Each profile can exclude ingredient classes.
- **Skin feeling:** tap how your skin feels. Burning, flaking or itching switches to a rest evening and pauses the rhythm.
- **Wait timers:** a wait time per product, with the event `skinlog_wait_finished` for your automations.
- **Trip planner:** dates, which actives to bring, a packing list you can tick off, and products already at the destination. While travelling only the packed products are used.
- **Product lookup:** search Open Beauty Facts by barcode or name to prefill a product and get active-ingredient suggestions, which you always confirm.
- **Skin profile:** pick your skin concerns (acne, pigmentation, aging, dry or sensitive skin, or "I don't know") when you set up a profile, change them later on the profile card, and get one suggestion for an ingredient or product category that is still missing from your shelf. Not medical advice.
- **Barcode:** search Open Beauty Facts by name or barcode, or take a photo of the barcode (read in the browser, nothing is uploaded).
- **Cards:** a profile card, a guided walk-through card, a routine overview card, a product card, a trip card, a settings card (rhythm and excluded actives) and an all-in-one card.
- **Events and sensors** for your own automations. No built-in reminders.

## Install
1. In Home Assistant open **Settings > Marketplace** (HACS before 2026.11), choose **Custom repositories** and add `https://github.com/szumi-dev/skinlog` as an integration.
2. Install **Skinlog** and restart Home Assistant.
3. Go to **Settings > Devices & services > Add integration > Skinlog** and enter a profile name. Add one entry per person.

## Use
Skinlog adds a **Skinlog** entry to the sidebar with all cards on one page, no dashboard needed. To hide it, open the integration, choose **Configure** and switch off **Show Skinlog in the sidebar**.

Or add the all-in-one card to a dashboard of your own:

```yaml
type: custom:skinlog-dashboard-card
```

With several profiles, add `entity: sensor.skinlog_<profile>_routine` to pick one. The single cards are `skinlog-profile-card`, `skinlog-guide-card` (walk-through), `skinlog-routine-card` (overview, not in the all-in-one card), `skinlog-card` (products), `skinlog-history-card` (month calendar with finished routines and skin feelings), `skinlog-trip-card` and `skinlog-settings-card`.

Sensors per profile: shelf life, routine (state = tonight's evening type) and trip (none, planned, active, over). Services: `set_product`, `delete_product`, `set_rhythm`, `set_profile`, `complete_routine`, `log_feeling`, `start_timer`, `cancel_timer`, `set_trip`, `clear_trip`, `set_trip_item`, `toggle_packed`.

## Development
```
python -m venv venv
venv/bin/pip install pytest-homeassistant-custom-component
venv/bin/python -m pytest -q
```

## Transparency and disclaimer
Skinlog was designed and written together with an AI assistant (Claude, by Anthropic). The maintainer decides what gets built and tests it in a real Home Assistant installation. AI-written code can contain mistakes, so please test before you rely on it.

- Skinlog is **not medical advice**. Rules and suggestions about ingredients are general hints, not a diagnosis or treatment. See a dermatologist for skin problems, and always follow the instructions on your products.
- Shelf-life values are guidelines. If smell, colour or texture change, stop using the product.
- The software is provided "as is", without warranty (see the MIT license). It is in early development, so back up your Home Assistant before installing and expect changes between versions.

## License
MIT
