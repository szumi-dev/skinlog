"""Config flow: one entry per profile (person), then the skin concerns (can be changed later in the settings)."""
from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult
from homeassistant.helpers.selector import SelectSelector, SelectSelectorConfig

from .const import DOMAIN
from .core.advice import CONCERNS, UNKNOWN


class SkinlogConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1
    _name: str = ""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            await self.async_set_unique_id(user_input["name"].strip().lower())
            self._abort_if_unique_id_configured()
            self._name = user_input["name"].strip()
            return await self.async_step_concerns()
        return self.async_show_form(step_id="user", data_schema=vol.Schema({vol.Required("name"): str}))

    async def async_step_concerns(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            picked = [c for c in user_input.get("concerns", []) if c in CONCERNS]
            if UNKNOWN in user_input.get("concerns", []) or not picked:
                picked = [UNKNOWN]
            return self.async_create_entry(title=self._name, data={"concerns": picked})
        schema = vol.Schema({vol.Optional("concerns", default=[]): SelectSelector(
            SelectSelectorConfig(options=[*CONCERNS, UNKNOWN], multiple=True, translation_key="concern"))})
        return self.async_show_form(step_id="concerns", data_schema=schema)
