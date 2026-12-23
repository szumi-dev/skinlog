"""Integration tests: config flow, sensor, services (run against a real Home Assistant core)."""
from datetime import date, timedelta

from homeassistant.config_entries import SOURCE_USER
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.setup import async_setup_component

from custom_components.skinlog.const import DOMAIN


async def _create_profile(hass: HomeAssistant, name: str = "Anna"):
    assert await async_setup_component(hass, "http", {})
    assert await async_setup_component(hass, DOMAIN, {})
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert result["type"] == FlowResultType.FORM
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"name": name})
    assert result["type"] == FlowResultType.FORM and result["step_id"] == "concerns"
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"concerns": []})
    assert result["type"] == FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    return result["result"]


async def test_config_flow_and_duplicate(hass: HomeAssistant):
    await _create_profile(hass, "Anna")
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"name": "anna"})
    assert result["type"] == FlowResultType.ABORT


async def test_two_profiles_have_separate_data(hass: HomeAssistant):
    a = await _create_profile(hass, "Anna")
    b = await _create_profile(hass, "Ben")
    await hass.services.async_call(DOMAIN, "set_product", {"config_entry_id": a.entry_id, "product_id": "serum", "name": "Serum"}, blocking=True)
    assert "serum" in a.runtime_data.store.products
    assert b.runtime_data.store.products == {}


async def test_sensor_counts_expired_and_soon(hass: HomeAssistant):
    entry = await _create_profile(hass)
    today = date.today()
    call = lambda data: hass.services.async_call(DOMAIN, "set_product", {"config_entry_id": entry.entry_id, **data}, blocking=True)
    await call({"product_id": "old", "name": "Old", "opened": (today - timedelta(days=400)).isoformat(), "pao_months": 12})
    await call({"product_id": "soon", "name": "Soon", "opened": (today - timedelta(days=350)).isoformat(), "pao_months": 12})
    await call({"product_id": "fine", "name": "Fine", "opened": today.isoformat(), "pao_months": 12})
    await call({"product_id": "mystery", "name": "Mystery", "age_unknown": True})
    await hass.async_block_till_done()
    state = hass.states.get("sensor.skinlog_anna_shelf_life")
    assert state is not None
    assert state.state == "2"
    assert state.attributes["expired"] == 1 and state.attributes["soon"] == 1 and state.attributes["unknown_age"] == 1
    assert state.attributes["products"]["old"]["state"] == "expired"


async def test_delete_and_unknown_profile(hass: HomeAssistant):
    import pytest
    from homeassistant.exceptions import ServiceValidationError

    entry = await _create_profile(hass)
    await hass.services.async_call(DOMAIN, "set_product", {"config_entry_id": entry.entry_id, "product_id": "x", "name": "X"}, blocking=True)
    await hass.services.async_call(DOMAIN, "delete_product", {"config_entry_id": entry.entry_id, "product_id": "x"}, blocking=True)
    assert entry.runtime_data.store.products == {}
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "delete_product", {"config_entry_id": "nope", "product_id": "x"}, blocking=True)


async def _svc(hass, entry, service, **data):
    await hass.services.async_call(DOMAIN, service, {"config_entry_id": entry.entry_id, **data}, blocking=True)
    await hass.async_block_till_done()


async def _seed(hass, entry):
    for pid, name, cat, extra in [
        ("wash", "Wash", "cleanser", {}), ("cream", "Cream", "moisturizer", {}), ("spf", "SPF", "sunscreen", {}),
        ("bha", "BHA", "serum", {"slots": ["evening"], "classes": ["exfoliating_acid"], "wait_minutes": 10}),
        ("ret", "Ret", "serum", {"slots": ["evening"], "classes": ["retinoid"]}),
    ]:
        await _svc(hass, entry, "set_product", product_id=pid, name=name, category=cat, **extra)


def _names(state, slot):
    return [s["name"] for s in state.attributes[slot]["steps"]]


async def test_routine_sensor_rhythm_and_completion(hass: HomeAssistant):
    entry = await _create_profile(hass)
    await _seed(hass, entry)
    await _svc(hass, entry, "set_rhythm", sequence=["exfoliating_acid", "rest", "retinoid"])
    st = hass.states.get("sensor.skinlog_anna_routine")
    assert st.state == "exfoliating_acid" and st.attributes["next_type"] == "rest"
    assert _names(st, "evening") == ["Wash", "BHA", "Cream"]
    assert _names(st, "morning") == ["Wash", "Cream", "SPF"]
    await _svc(hass, entry, "complete_routine", slot="evening")
    st = hass.states.get("sensor.skinlog_anna_routine")
    assert st.state == "rest" and st.attributes["done_evening"] is True and st.attributes["done_morning"] is False
    await _svc(hass, entry, "complete_routine", slot="evening")  # second tap the same day changes nothing
    assert hass.states.get("sensor.skinlog_anna_routine").state == "rest"
    assert len(entry.runtime_data.store.history) == 1


async def test_irritation_forces_rest_and_pauses_rhythm(hass: HomeAssistant):
    entry = await _create_profile(hass)
    await _seed(hass, entry)
    await _svc(hass, entry, "set_rhythm", sequence=["retinoid", "rest"])
    await _svc(hass, entry, "log_feeling", feelings=["burning"], note="after sun")
    st = hass.states.get("sensor.skinlog_anna_routine")
    assert st.state == "rest" and st.attributes["irritated"] is True
    await _svc(hass, entry, "complete_routine", slot="evening")
    assert entry.runtime_data.store.rhythm["position"] == 0  # retinoid still waiting
    await _svc(hass, entry, "log_feeling", feelings=["calm"])
    assert hass.states.get("sensor.skinlog_anna_routine").state == "retinoid"


async def test_excluded_class_is_skipped(hass: HomeAssistant):
    entry = await _create_profile(hass)
    await _seed(hass, entry)
    await _svc(hass, entry, "set_rhythm", sequence=["retinoid"])
    await _svc(hass, entry, "set_profile", excluded_classes=["retinoid"])
    st = hass.states.get("sensor.skinlog_anna_routine")
    assert st.state == "rest" and "Ret" not in _names(st, "evening")


async def test_timer_fires_event(hass: HomeAssistant):
    from datetime import timedelta

    from homeassistant.exceptions import ServiceValidationError
    from homeassistant.util import dt as dt_util
    from pytest_homeassistant_custom_component.common import async_fire_time_changed
    import pytest

    entry = await _create_profile(hass)
    await _seed(hass, entry)
    events = []
    hass.bus.async_listen("skinlog_wait_finished", lambda e: events.append(e.data))
    await _svc(hass, entry, "start_timer", product_id="bha")
    assert "bha" in hass.states.get("sensor.skinlog_anna_routine").attributes["timers"]
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(minutes=11))
    await hass.async_block_till_done()
    assert events and events[0]["product_id"] == "bha"
    assert hass.states.get("sensor.skinlog_anna_routine").attributes["timers"] == {}
    with pytest.raises(ServiceValidationError):
        await _svc(hass, entry, "start_timer", product_id="wash")  # no wait time set


async def test_data_survives_reload(hass: HomeAssistant):
    entry = await _create_profile(hass)
    await _seed(hass, entry)
    await _svc(hass, entry, "set_rhythm", template="balanced")
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.runtime_data.store.rhythm["sequence"][1] == "azelaic_acid"
    assert "bha" in entry.runtime_data.store.products


async def test_trip_plan_activation_and_packing(hass: HomeAssistant, freezer):
    from datetime import date

    freezer.move_to("2026-12-23 17:00:00")
    entry = await _create_profile(hass)
    await _seed(hass, entry)
    await _svc(hass, entry, "set_product", product_id="toner", name="Toner", category="toner")
    await _svc(hass, entry, "set_rhythm", sequence=["exfoliating_acid", "rest"])
    await _svc(hass, entry, "set_trip", start=date(2026, 12, 23), start_slot="evening", end=date(2026, 12, 26), end_slot="morning",
               active_classes=["retinoid"])
    tr = hass.states.get("sensor.skinlog_anna_trip")
    assert tr.state in ("planned", "active")
    assert tr.attributes["evenings"] == 3
    pack = {e["product_id"] for e in tr.attributes["packing"]["pack"]}
    assert pack == {"wash", "cream", "spf", "ret"}
    # travelling: only packed items, travel sequence retinoid -> rest
    rt = hass.states.get("sensor.skinlog_anna_routine")
    if tr.state == "active":
        assert rt.state == "retinoid" and "BHA" not in _names(rt, "evening") and rt.attributes["traveling"]
    await _svc(hass, entry, "toggle_packed", product_id="ret")
    assert any(e["packed"] for e in hass.states.get("sensor.skinlog_anna_trip").attributes["packing"]["pack"] if e["product_id"] == "ret")
    await _svc(hass, entry, "set_trip_item", product_id="wash", where="there")
    assert [e["product_id"] for e in hass.states.get("sensor.skinlog_anna_trip").attributes["packing"]["there"]] == ["wash"]
    await _svc(hass, entry, "clear_trip")
    assert hass.states.get("sensor.skinlog_anna_trip").state == "none"
    assert hass.states.get("sensor.skinlog_anna_routine").attributes["traveling"] is False


async def test_snapshot_while_travelling_uses_only_packed_items(hass: HomeAssistant):
    from datetime import date, datetime

    from custom_components.skinlog.engine import snapshot

    entry = await _create_profile(hass)
    await _seed(hass, entry)
    await _svc(hass, entry, "set_rhythm", sequence=["exfoliating_acid", "rest"])
    await _svc(hass, entry, "set_trip", start=date(2026, 12, 23), start_slot="evening", end=date(2026, 12, 26), end_slot="morning",
               active_classes=["retinoid"])
    store = entry.runtime_data.store
    away = snapshot(store, datetime(2026, 12, 24, 20, 0))
    assert away["traveling"] and away["evening_type"] == "retinoid"
    assert [s["name"] for s in away["evening"]["steps"]] == ["Wash", "Ret", "Cream"]
    home = snapshot(store, datetime(2026, 12, 27, 20, 0))
    assert not home["traveling"] and home["evening_type"] == "exfoliating_acid"


async def test_trip_end_before_start_rejected(hass: HomeAssistant):
    from datetime import date

    import pytest
    from homeassistant.exceptions import ServiceValidationError

    entry = await _create_profile(hass)
    with pytest.raises(ServiceValidationError):
        await _svc(hass, entry, "set_trip", start=date(2026, 12, 23), start_slot="evening", end=date(2026, 12, 23), end_slot="morning")


async def test_lookup_by_name_and_barcode(hass: HomeAssistant, aioclient_mock):
    import pytest
    from homeassistant.exceptions import HomeAssistantError

    assert await async_setup_component(hass, "http", {})
    assert await async_setup_component(hass, DOMAIN, {})
    aioclient_mock.get("https://world.openbeautyfacts.org/cgi/search.pl", json={"products": [
        {"code": "1", "product_name": "Blemish Cleanser", "brands": "CeraVe", "categories": "Face cleansers", "ingredients_text": "aqua, salicylic acid"},
        {"code": "2", "product_name": "", "brands": "x"}]})
    aioclient_mock.get("https://world.openbeautyfacts.org/api/v2/product/3337875597197.json", json={
        "code": "3337875597197", "product": {"product_name": "Foaming Cleanser", "brands": "CeraVe", "ingredients_text": "aqua, niacinamide"}})
    res = await hass.services.async_call(DOMAIN, "lookup_product", {"query": "cerave"}, blocking=True, return_response=True)
    assert [r["name"] for r in res["results"]] == ["Blemish Cleanser"] and res["results"][0]["classes"] == ["exfoliating_acid"]
    res = await hass.services.async_call(DOMAIN, "lookup_product", {"query": "3337875597197"}, blocking=True, return_response=True)
    assert res["results"][0]["barcode"] == "3337875597197" and res["results"][0]["classes"] == ["care"]
    ua = aioclient_mock.mock_calls[0][3]["User-Agent"]
    assert ua.startswith("Skinlog/") and "@" not in ua
    aioclient_mock.clear_requests()
    aioclient_mock.get("https://world.openbeautyfacts.org/cgi/search.pl", exc=TimeoutError)
    with pytest.raises(HomeAssistantError):
        await hass.services.async_call(DOMAIN, "lookup_product", {"query": "cerave"}, blocking=True, return_response=True)


async def test_concerns_from_setup_and_advice(hass: HomeAssistant):
    assert await async_setup_component(hass, "http", {})
    assert await async_setup_component(hass, DOMAIN, {})
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"name": "Ben"})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"concerns": ["acne", "unknown"]})
    entry = result["result"]
    await hass.async_block_till_done()
    assert entry.runtime_data.store.profile["concerns"] == ["unknown"]  # "don't know" wins
    await _svc(hass, entry, "set_product", product_id="wash", name="Wash", category="cleanser")
    await _svc(hass, entry, "set_product", product_id="cream", name="Cream", category="moisturizer")
    await _svc(hass, entry, "set_product", product_id="spf", name="SPF", category="sunscreen")
    st = hass.states.get("sensor.skinlog_ben_routine")
    assert st.attributes["advice"] == []  # basics complete, nothing to add without concerns
    await _svc(hass, entry, "set_profile", concerns=["acne"])
    st = hass.states.get("sensor.skinlog_ben_routine")
    assert st.attributes["concerns"] == ["acne"]
    assert st.attributes["advice"] == [{"kind": "class", "key": "exfoliating_acid", "concern": "acne"}]
    await _svc(hass, entry, "set_profile", excluded_classes=["exfoliating_acid"])
    assert hass.states.get("sensor.skinlog_ben_routine").attributes["advice"][0]["key"] == "azelaic_acid"


async def test_trip_follows_rhythm_by_default(hass: HomeAssistant):
    entry = await _create_profile(hass)
    await _seed(hass, entry)
    await _svc(hass, entry, "set_rhythm", sequence=["exfoliating_acid", "rest"])
    await _svc(hass, entry, "set_trip", start=date(2026, 12, 23), start_slot="evening", end=date(2026, 12, 25), end_slot="morning")
    st = hass.states.get("sensor.skinlog_anna_trip")
    assert st.attributes["sequence"] == ["exfoliating_acid", "rest"]
    names = {e["product_id"]: e.get("evenings") for e in st.attributes["packing"]["pack"]}
    assert names.get("bha") == 1
