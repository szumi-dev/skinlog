"""Persistent storage for one Skinlog profile."""
from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import DOMAIN, STORAGE_VERSION
from .core.routine import TEMPLATES

MAX_HISTORY = 400


class SkinlogStore:
    """Wraps the HA Store. Data: products, rhythm, profile settings, routine history, skin feelings."""

    def __init__(self, hass: HomeAssistant, entry_id: str) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, f"{DOMAIN}.{entry_id}")
        self.data: dict[str, Any] = {}
        self._defaults()

    def _defaults(self) -> None:
        self.data.setdefault("products", {})
        self.data.setdefault("rhythm", {"sequence": list(TEMPLATES["gentle"]), "position": 0})
        self.data.setdefault("profile", {"excluded_classes": []})
        self.data.setdefault("history", [])
        self.data.setdefault("feelings", [])
        self.data.setdefault("trip", None)

    async def async_load(self) -> None:
        loaded = await self._store.async_load()
        if loaded:
            self.data = loaded
        self._defaults()

    async def async_save(self) -> None:
        del self.data["history"][:-MAX_HISTORY]
        del self.data["feelings"][:-MAX_HISTORY]
        await self._store.async_save(self.data)

    @property
    def products(self) -> dict[str, dict[str, Any]]:
        return self.data["products"]

    @property
    def rhythm(self) -> dict[str, Any]:
        return self.data["rhythm"]

    @property
    def profile(self) -> dict[str, Any]:
        return self.data["profile"]

    @property
    def history(self) -> list[dict[str, Any]]:
        return self.data["history"]

    @property
    def trip(self) -> dict[str, Any] | None:
        return self.data["trip"]

    @property
    def feelings(self) -> list[dict[str, Any]]:
        return self.data["feelings"]

    async def async_remove(self) -> None:
        await self._store.async_remove()
