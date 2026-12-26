"""Skinlog: skincare products, shelf life, routine and travel planner for Home Assistant."""
from __future__ import annotations

import hashlib
from dataclasses import dataclass, field
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import voluptuous as vol
from aiohttp import ClientError

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.typing import ConfigType
from homeassistant.util import dt as dt_util

from .const import DOMAIN, SIGNAL_UPDATED, URL_BASE, VERSION
from .core import advice, obf, routine, trip as trips
from .core.rules import ACID, AZELAIC, BAKUCHIOL, BENZOYL, BRIGHTENING, CARE, HYDROQUINONE, RETINOID, SULFUR, VITAMIN_C
from .engine import snapshot, trip_state
from .store import SkinlogStore

PLATFORMS = [Platform.SENSOR]

CATEGORIES = ["cleanser", "toner", "serum", "moisturizer", "sunscreen", "mask", "extra", "other"]
STATUSES = ["new", "open", "empty"]
CLASSES = [ACID, RETINOID, AZELAIC, SULFUR, VITAMIN_C, BENZOYL, BRIGHTENING, HYDROQUINONE, BAKUCHIOL, CARE]
SLOTS = [routine.MORNING, routine.EVENING]
EVENING_TYPES = [routine.REST, ACID, RETINOID, AZELAIC, SULFUR, BENZOYL]

SET_PRODUCT_SCHEMA = vol.Schema(
    {
        vol.Required("config_entry_id"): cv.string,
        vol.Required("product_id"): cv.slug,
        vol.Required("name"): cv.string,
        vol.Optional("brand", default=""): cv.string,
        vol.Optional("category", default="other"): vol.In(CATEGORIES),
        vol.Optional("status", default="new"): vol.In(STATUSES),
        vol.Optional("opened"): vol.Any(None, cv.date),
        vol.Optional("pao_months", default=0): vol.All(vol.Coerce(int), vol.Range(min=0, max=120)),
        vol.Optional("best_before"): vol.Any(None, cv.date),
        vol.Optional("age_unknown", default=False): cv.boolean,
        vol.Optional("slots"): vol.All(cv.ensure_list, [vol.In(SLOTS)]),
        vol.Optional("classes", default=[]): vol.All(cv.ensure_list, [vol.In(CLASSES)]),
        vol.Optional("wait_minutes", default=None): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=120))),
    }
)
CFG = {vol.Required("config_entry_id"): cv.string}
SET_RHYTHM_SCHEMA = vol.Schema({**CFG, vol.Optional("template"): vol.In(list(routine.TEMPLATES)),
                                vol.Optional("sequence"): vol.All(cv.ensure_list, [vol.In(EVENING_TYPES)], vol.Length(min=1, max=14))})
SET_PROFILE_SCHEMA = vol.Schema({**CFG, vol.Optional("excluded_classes"): vol.All(cv.ensure_list, [vol.In(CLASSES)]),
                                 vol.Optional("concerns"): vol.All(cv.ensure_list, [vol.In([*advice.CONCERNS, advice.UNKNOWN])])})
COMPLETE_SCHEMA = vol.Schema({**CFG, vol.Required("slot"): vol.In(SLOTS)})
FEELING_SCHEMA = vol.Schema({**CFG, vol.Optional("feelings", default=[]): vol.All(cv.ensure_list, [vol.In(routine.FEELINGS)]),
                             vol.Optional("note", default=""): vol.All(cv.string, vol.Length(max=200))})
TRIP_SCHEMA = vol.Schema({**CFG, vol.Required("start"): cv.date, vol.Required("start_slot"): vol.In(SLOTS),
                          vol.Required("end"): cv.date, vol.Required("end_slot"): vol.In(SLOTS),
                          vol.Optional("active_classes"): vol.All(cv.ensure_list, [vol.In(trips.STRONG)])})
TRIP_ITEM_SCHEMA = vol.Schema({**CFG, vol.Required("product_id"): cv.slug, vol.Required("where"): vol.In([trips.PACK, trips.THERE, trips.HOME])})
PACKED_SCHEMA = vol.Schema({**CFG, vol.Required("product_id"): cv.slug})
LOOKUP_SCHEMA = vol.Schema({vol.Required("query"): vol.All(cv.string, vol.Strip, vol.Length(min=2, max=80))})
OBF = "https://world.openbeautyfacts.org"
OBF_FIELDS = "code,product_name,product_name_en,brands,categories,ingredients_text,ingredients_text_en"
TIMER_SCHEMA = vol.Schema({**CFG, vol.Required("product_id"): cv.slug, vol.Optional("minutes"): vol.All(vol.Coerce(int), vol.Range(min=1, max=120))})
DELETE_PRODUCT_SCHEMA = vol.Schema({vol.Required("config_entry_id"): cv.string, vol.Required("product_id"): cv.slug})


@dataclass
class SkinlogData:
    store: SkinlogStore
    timers: dict[str, dict[str, Any]] = field(default_factory=dict)  # product_id -> {"ends": iso, "cancel": callable}


type SkinlogConfigEntry = ConfigEntry[SkinlogData]


def _iso(value: date | None) -> str:
    return value.isoformat() if value else ""


def _file_tag(path: Path) -> str:
    """Short content hash of a file, empty if it cannot be read."""
    try:
        return hashlib.sha1(path.read_bytes()).hexdigest()[:8]
    except OSError:
        return "0"


PANEL = "skinlog"


async def _sync_panel(hass: HomeAssistant) -> None:
    """Sidebar entry with all cards: on while at least one profile wants it (option, default on)."""
    if "frontend" not in hass.config.components:
        return
    from homeassistant.components import frontend, panel_custom
    from homeassistant.setup import async_setup_component

    want = any(e.options.get("sidebar", True) for e in hass.config_entries.async_entries(DOMAIN) if e.state.value in ("loaded", "setup_in_progress"))
    have = PANEL in hass.data.get("frontend_panels", {})
    if want and not have:
        if not await async_setup_component(hass, "panel_custom", {}):
            return
        tag = await hass.async_add_executor_job(_file_tag, Path(__file__).parent / "frontend" / "skinlog-panel.js")
        await panel_custom.async_register_panel(
            hass, PANEL, "skinlog-panel", module_url=f"{URL_BASE}/skinlog-panel.js?v={VERSION}-{tag}",
            sidebar_title="Skinlog", sidebar_icon="mdi:face-woman-shimmer-outline", require_admin=False, config={})
    elif have and not want:
        frontend.async_remove_panel(hass, PANEL)


async def _options_updated(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await _sync_panel(hass)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the bundled card and the services (once for the whole domain)."""
    await hass.http.async_register_static_paths(
        [StaticPathConfig(URL_BASE, str(Path(__file__).parent / "frontend"), cache_headers=False)]
    )
    if "frontend" in hass.config.components:
        cards = ("skinlog-card.js", "skinlog-routine-card.js", "skinlog-guide-card.js", "skinlog-trip-card.js", "skinlog-settings-card.js", "skinlog-profile-card.js", "skinlog-history-card.js", "skinlog-dashboard-card.js")
        folder = Path(__file__).parent / "frontend"
        # The address carries a hash of the file, so browsers load a changed card right away (no hard reload needed).
        tags = await hass.async_add_executor_job(lambda: {js: _file_tag(folder / js) for js in cards})
        for js in cards:
            add_extra_js_url(hass, f"{URL_BASE}/{js}?v={VERSION}-{tags[js]}")

    def _entry(call: ServiceCall) -> SkinlogConfigEntry:
        entry = hass.config_entries.async_get_entry(call.data["config_entry_id"])
        if entry is None or entry.domain != DOMAIN or not hasattr(entry, "runtime_data"):
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="unknown_profile")
        return entry

    async def set_product(call: ServiceCall) -> None:
        entry = _entry(call)
        d = call.data
        entry.runtime_data.store.products[d["product_id"]] = {
            "name": d["name"], "brand": d["brand"], "category": d["category"], "status": d["status"],
            "opened": _iso(d.get("opened")), "pao_months": d["pao_months"],
            "best_before": _iso(d.get("best_before")), "age_unknown": d["age_unknown"],
            "slots": d["slots"] if "slots" in d else routine.default_slots(d["category"]),
            "classes": d["classes"], "wait_minutes": d["wait_minutes"],
        }
        await entry.runtime_data.store.async_save()
        async_dispatcher_send(hass, SIGNAL_UPDATED.format(entry.entry_id))

    async def delete_product(call: ServiceCall) -> None:
        entry = _entry(call)
        entry.runtime_data.store.products.pop(call.data["product_id"], None)
        await entry.runtime_data.store.async_save()
        async_dispatcher_send(hass, SIGNAL_UPDATED.format(entry.entry_id))

    hass.services.async_register(DOMAIN, "set_product", set_product, schema=SET_PRODUCT_SCHEMA)
    hass.services.async_register(DOMAIN, "delete_product", delete_product, schema=DELETE_PRODUCT_SCHEMA)

    async def _save(entry: SkinlogConfigEntry) -> None:
        await entry.runtime_data.store.async_save()
        async_dispatcher_send(hass, SIGNAL_UPDATED.format(entry.entry_id))

    async def set_rhythm(call: ServiceCall) -> None:
        entry = _entry(call)
        seq = call.data.get("sequence") or routine.TEMPLATES.get(call.data.get("template", ""), None)
        if not seq:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="rhythm_needed")
        entry.runtime_data.store.rhythm.update({"sequence": list(seq), "position": 0})
        await _save(entry)

    async def set_profile(call: ServiceCall) -> None:
        entry = _entry(call)
        profile = entry.runtime_data.store.profile
        if "excluded_classes" in call.data:
            profile["excluded_classes"] = sorted(set(call.data["excluded_classes"]))
        if "concerns" in call.data:
            picked = [c for c in call.data["concerns"] if c in advice.CONCERNS]
            profile["concerns"] = picked if picked and advice.UNKNOWN not in call.data["concerns"] else [advice.UNKNOWN]
        await _save(entry)

    async def complete_routine(call: ServiceCall) -> None:
        entry = _entry(call)
        store = entry.runtime_data.store
        now = dt_util.now()
        iso = now.date().isoformat()
        slot = call.data["slot"]
        if any(h.get("date") == iso and h.get("slot") == slot for h in store.history):
            return  # already done today
        info = snapshot(store, now)
        entry_data = {"date": iso, "time": now.strftime("%H:%M"), "slot": slot}
        if slot == routine.EVENING:
            entry_data["evening_type"] = info["evening_type"]
            if info["traveling"]:
                store.trip["position"] = routine.advance(info["sequence"], info["position"], info["irritated"])
            else:
                store.rhythm["position"] = routine.advance(store.rhythm["sequence"], info["position"], info["irritated"])
        store.history.append(entry_data)
        await _save(entry)
        hass.bus.async_fire(f"{DOMAIN}_routine_done", {"config_entry_id": entry.entry_id, **entry_data})

    async def log_feeling(call: ServiceCall) -> None:
        entry = _entry(call)
        now = dt_util.now()
        entry.runtime_data.store.feelings.append({"date": now.date().isoformat(), "time": now.strftime("%H:%M"),
                                                  "feelings": call.data["feelings"], "note": call.data["note"]})
        await _save(entry)

    async def start_timer(call: ServiceCall) -> None:
        entry = _entry(call)
        pid = call.data["product_id"]
        product = entry.runtime_data.store.products.get(pid)
        minutes = call.data.get("minutes") or (routine.effective_wait(product) if product else 0)
        if not product or minutes <= 0:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="no_wait_time")
        timers = entry.runtime_data.timers
        if pid in timers:
            timers.pop(pid)["cancel"]()

        @callback
        def _done(_now: Any) -> None:
            timers.pop(pid, None)
            hass.bus.async_fire(f"{DOMAIN}_wait_finished", {"config_entry_id": entry.entry_id, "product_id": pid, "name": product["name"]})
            async_dispatcher_send(hass, SIGNAL_UPDATED.format(entry.entry_id))

        ends = dt_util.now() + timedelta(minutes=minutes)
        timers[pid] = {"ends": ends.isoformat(), "cancel": async_call_later(hass, timedelta(minutes=minutes), _done)}
        async_dispatcher_send(hass, SIGNAL_UPDATED.format(entry.entry_id))

    async def cancel_timer(call: ServiceCall) -> None:
        entry = _entry(call)
        t = entry.runtime_data.timers.pop(call.data["product_id"], None)
        if t:
            t["cancel"]()
            async_dispatcher_send(hass, SIGNAL_UPDATED.format(entry.entry_id))

    async def set_trip(call: ServiceCall) -> None:
        entry = _entry(call)
        d = call.data
        begin, finish = trips.window(d["start"], d["start_slot"], d["end"], d["end_slot"])
        if finish <= begin:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="trip_dates")
        store = entry.runtime_data.store
        from_plan = "active_classes" not in d  # default: the actives follow the rhythm
        classes = [] if from_plan else list(d["active_classes"])
        old = store.trip or {}
        if from_plan:
            keep = bool(old.get("from_plan"))
            items = trips.suggest_items(store.products, [])
        else:
            keep = bool(old.get("items")) and not old.get("from_plan") and old.get("active_classes") == classes
            items = old["items"] if keep else trips.suggest_items(store.products, classes)
        store.data["trip"] = {"start": d["start"].isoformat(), "start_slot": d["start_slot"], "end": d["end"].isoformat(),
                              "end_slot": d["end_slot"], "active_classes": classes, "from_plan": from_plan,
                              "items": items, "manual": old.get("manual", {}) if from_plan and keep else {},
                              "packed": old.get("packed", []) if keep else [], "position": 0}
        await _save(entry)

    async def clear_trip(call: ServiceCall) -> None:
        entry = _entry(call)
        entry.runtime_data.store.data["trip"] = None
        await _save(entry)

    async def set_trip_item(call: ServiceCall) -> None:
        entry = _entry(call)
        store = entry.runtime_data.store
        if not store.trip or call.data["product_id"] not in store.products:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="no_trip")
        store.trip["items"][call.data["product_id"]] = call.data["where"]
        if store.trip.get("from_plan"):
            store.trip.setdefault("manual", {})[call.data["product_id"]] = call.data["where"]
        await _save(entry)

    async def toggle_packed(call: ServiceCall) -> None:
        entry = _entry(call)
        store = entry.runtime_data.store
        if not store.trip:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="no_trip")
        packed = set(store.trip.get("packed", []))
        packed ^= {call.data["product_id"]}
        store.trip["packed"] = sorted(packed)
        await _save(entry)

    async def lookup_product(call: ServiceCall) -> ServiceResponse:
        """Search Open Beauty Facts by barcode or name. Sends only the search text, nothing about the user."""
        query = call.data["query"]
        session = async_get_clientsession(hass)
        headers = {"User-Agent": f"Skinlog/{VERSION} (Home Assistant integration)"}
        try:
            if query.replace(" ", "").isdigit() and 8 <= len(query.replace(" ", "")) <= 14:
                url, params = f"{OBF}/api/v2/product/{query.replace(' ', '')}.json", {"fields": OBF_FIELDS}
                async with session.get(url, params=params, headers=headers, timeout=10) as resp:
                    data = await resp.json(content_type=None) if resp.status == 200 else {}
                raw = [data["product"] | {"code": data.get("code", "")}] if data.get("product") else []
            else:
                params = {"search_terms": query, "search_simple": 1, "action": "process", "json": 1, "page_size": 8, "fields": OBF_FIELDS}
                async with session.get(f"{OBF}/cgi/search.pl", params=params, headers=headers, timeout=10) as resp:
                    data = await resp.json(content_type=None) if resp.status == 200 else {}
                raw = data.get("products", [])
        except (TimeoutError, ClientError, ValueError) as err:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="lookup_failed") from err
        results = [r for r in (obf.normalize(p) for p in raw) if r]
        return {"results": results[:8]}

    hass.services.async_register(DOMAIN, "lookup_product", lookup_product, schema=LOOKUP_SCHEMA, supports_response=SupportsResponse.ONLY)
    hass.services.async_register(DOMAIN, "set_trip", set_trip, schema=TRIP_SCHEMA)
    hass.services.async_register(DOMAIN, "clear_trip", clear_trip, schema=vol.Schema(CFG))
    hass.services.async_register(DOMAIN, "set_trip_item", set_trip_item, schema=TRIP_ITEM_SCHEMA)
    hass.services.async_register(DOMAIN, "toggle_packed", toggle_packed, schema=PACKED_SCHEMA)
    hass.services.async_register(DOMAIN, "set_rhythm", set_rhythm, schema=SET_RHYTHM_SCHEMA)
    hass.services.async_register(DOMAIN, "set_profile", set_profile, schema=SET_PROFILE_SCHEMA)
    hass.services.async_register(DOMAIN, "complete_routine", complete_routine, schema=COMPLETE_SCHEMA)
    hass.services.async_register(DOMAIN, "log_feeling", log_feeling, schema=FEELING_SCHEMA)
    hass.services.async_register(DOMAIN, "start_timer", start_timer, schema=TIMER_SCHEMA)
    hass.services.async_register(DOMAIN, "cancel_timer", cancel_timer, schema=TIMER_SCHEMA)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: SkinlogConfigEntry) -> bool:
    store = SkinlogStore(hass, entry.entry_id)
    await store.async_load()
    if "concerns" not in store.profile:  # first start: take the answer from the setup dialog
        store.profile["concerns"] = list(entry.data.get("concerns", [advice.UNKNOWN]))
        await store.async_save()
    entry.runtime_data = SkinlogData(store=store)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(entry.add_update_listener(_options_updated))
    await _sync_panel(hass)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: SkinlogConfigEntry) -> bool:
    for t in entry.runtime_data.timers.values():
        t["cancel"]()
    entry.runtime_data.timers.clear()
    ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    await _sync_panel(hass)
    return ok


async def async_remove_entry(hass: HomeAssistant, entry: SkinlogConfigEntry) -> None:
    """Delete the stored data when a profile is removed."""
    await SkinlogStore(hass, entry.entry_id).async_remove()
