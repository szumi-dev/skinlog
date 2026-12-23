"""Shelf-life sensor for one profile."""
from __future__ import annotations

from datetime import date
from typing import Any

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect, async_dispatcher_send
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.event import async_track_time_change
from homeassistant.util import dt as dt_util

from . import SkinlogConfigEntry
from .const import DOMAIN, SIGNAL_UPDATED
from .engine import evaluate_products, snapshot, trip_state


async def async_setup_entry(hass: HomeAssistant, entry: SkinlogConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback) -> None:
    async_add_entities([SkinlogShelfSensor(entry), SkinlogRoutineSensor(entry), SkinlogTripSensor(entry)])


class SkinlogShelfSensor(SensorEntity):
    """State = number of products that are expired or expire soon."""

    _attr_has_entity_name = True
    _attr_translation_key = "shelf_life"
    _attr_should_poll = False
    _attr_icon = "mdi:timer-sand"

    def __init__(self, entry: SkinlogConfigEntry) -> None:
        self._entry = entry
        self._attr_unique_id = f"{entry.entry_id}_shelf_life"
        self._attr_device_info = {"identifiers": {(DOMAIN, entry.entry_id)}, "name": f"Skinlog {entry.title}"}
        self._counts = {"soon": 0, "expired": 0, "unknown": 0}
        self._products: dict[str, Any] = {}

    async def async_added_to_hass(self) -> None:
        self._recalculate()
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_UPDATED.format(self._entry.entry_id), self._updated))
        self.async_on_remove(async_track_time_change(self.hass, self._midnight, hour=0, minute=5, second=0))

    @callback
    def _updated(self) -> None:
        self._recalculate()
        self.async_write_ha_state()

    @callback
    def _midnight(self, _now: Any) -> None:
        self._updated()

    def _recalculate(self) -> None:
        out = evaluate_products(self._entry.runtime_data.store, dt_util.now().date())
        counts = {"soon": 0, "expired": 0, "unknown": 0}
        for p in out.values():
            if p["state"] in counts:
                counts[p["state"]] += 1
        self._products, self._counts = out, counts

    @property
    def native_value(self) -> int:
        return self._counts["soon"] + self._counts["expired"]

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {"entry_id": self._entry.entry_id, "soon": self._counts["soon"], "expired": self._counts["expired"], "unknown_age": self._counts["unknown"], "products": self._products}


class SkinlogRoutineSensor(SensorEntity):
    """State = tonight's evening type; attributes carry both routines, rhythm, feelings and timers."""

    _attr_has_entity_name = True
    _attr_translation_key = "routine"
    _attr_should_poll = False
    _attr_icon = "mdi:format-list-checks"

    def __init__(self, entry: SkinlogConfigEntry) -> None:
        self._entry = entry
        self._attr_unique_id = f"{entry.entry_id}_routine"
        self._attr_device_info = {"identifiers": {(DOMAIN, entry.entry_id)}, "name": f"Skinlog {entry.title}"}
        self._info: dict[str, Any] = {}

    async def async_added_to_hass(self) -> None:
        self._info = snapshot(self._entry.runtime_data.store, dt_util.now())
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_UPDATED.format(self._entry.entry_id), self._updated))
        self.async_on_remove(async_track_time_change(self.hass, self._midnight, hour=0, minute=5, second=0))

    @callback
    def _updated(self) -> None:
        self._info = snapshot(self._entry.runtime_data.store, dt_util.now())
        self.async_write_ha_state()

    @callback
    def _midnight(self, _now: Any) -> None:
        self._updated()

    @property
    def native_value(self) -> str:
        return self._info.get("evening_type", "rest")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        timers = {pid: t["ends"] for pid, t in self._entry.runtime_data.timers.items()}
        return {"entry_id": self._entry.entry_id, **self._info, "timers": timers}


class SkinlogTripSensor(SensorEntity):
    """State = none, planned, active or over. Attributes hold the dates and the packing list."""

    _attr_has_entity_name = True
    _attr_translation_key = "trip"
    _attr_should_poll = False
    _attr_icon = "mdi:bag-suitcase"

    def __init__(self, entry: SkinlogConfigEntry) -> None:
        self._entry = entry
        self._attr_unique_id = f"{entry.entry_id}_trip"
        self._attr_device_info = {"identifiers": {(DOMAIN, entry.entry_id)}, "name": f"Skinlog {entry.title}"}
        self._info: dict[str, Any] = {"state": "none"}

    async def async_added_to_hass(self) -> None:
        self._info = trip_state(self._entry.runtime_data.store, dt_util.now())
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_UPDATED.format(self._entry.entry_id), self._updated))
        # the window opens and closes at 04:00, 12:00 and 16:00
        self.async_on_remove(async_track_time_change(self.hass, self._tick, hour=[0, 4, 12, 16], minute=[0, 5], second=0))

    @callback
    def _updated(self) -> None:
        old = self._info.get("state")
        self._info = trip_state(self._entry.runtime_data.store, dt_util.now())
        self.async_write_ha_state()
        if old != self._info["state"]:
            async_dispatcher_send(self.hass, SIGNAL_UPDATED.format(self._entry.entry_id))

    @callback
    def _tick(self, _now: Any) -> None:
        self._updated()

    @property
    def native_value(self) -> str:
        return self._info.get("state", "none")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {"entry_id": self._entry.entry_id, **{k: v for k, v in self._info.items() if k != "state"}}
