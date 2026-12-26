from datetime import date
from types import SimpleNamespace

import pytest

engine = pytest.importorskip("custom_components.skinlog.engine")


def test_history_log_is_compact_and_cut():
    store = SimpleNamespace(
        history=[
            {"date": "2026-12-20", "slot": "morning"}, {"date": "2026-12-20", "slot": "evening", "evening_type": "retinoid"},
            {"date": "2026-12-21", "slot": "evening"}, {"date": "2020-01-01", "slot": "morning"},
        ],
        feelings=[{"date": "2026-12-20", "feelings": ["calm"], "note": "x"}, {"date": "2026-12-20", "feelings": ["tight"], "note": ""}],
    )
    log = engine.history_log(store, date(2026, 12, 26))
    assert log["days"] == {"2026-12-20": {"m": 1, "e": "retinoid"}, "2026-12-21": {"e": "rest"}}
    assert log["feelings"] == {"2026-12-20": {"f": ["tight"], "n": ""}}  # last entry of the day wins
