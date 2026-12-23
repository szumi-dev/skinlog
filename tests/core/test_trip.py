from datetime import date, datetime

from custom_components.skinlog.core import trip as t

P = {
    "wash": {"name": "Wash", "category": "cleanser"}, "wash2": {"name": "Wash2", "category": "cleanser"},
    "cream": {"name": "Cream", "category": "moisturizer"}, "spf": {"name": "SPF", "category": "sunscreen"},
    "ret": {"name": "Ret", "category": "serum", "classes": ["retinoid"]},
    "bha": {"name": "BHA", "category": "serum", "classes": ["exfoliating_acid"]},
    "toner": {"name": "Toner", "category": "toner"},
}


def test_window_edges():
    a, b = date(2026, 12, 23), date(2026, 12, 26)
    assert not t.is_active(datetime(2026, 12, 23, 15, 59), a, "evening", b, "morning")
    assert t.is_active(datetime(2026, 12, 23, 16, 0), a, "evening", b, "morning")
    assert t.is_active(datetime(2026, 12, 26, 11, 59), a, "evening", b, "morning")
    assert not t.is_active(datetime(2026, 12, 26, 12, 0), a, "evening", b, "morning")
    assert t.is_active(datetime(2026, 12, 27, 3, 0), a, "evening", b, "evening")
    assert not t.is_active(datetime(2026, 12, 27, 4, 0), a, "evening", b, "evening")


def test_evening_count():
    a, b = date(2026, 12, 23), date(2026, 12, 26)
    assert t.evening_count(a, "evening", b, "morning") == 3
    assert t.evening_count(a, "evening", b, "evening") == 4
    assert t.evening_count(a, "morning", a, "morning") == 0


def test_suggestion_and_list():
    items = t.suggest_items(P, ["retinoid"])
    assert items["ret"] == "pack" and items["bha"] == "home" and items["toner"] == "home"
    assert items["wash"] == "pack" and items["wash2"] == "home"
    items["wash"] = "there"
    lst = t.packing_list(P, items, ["retinoid", "azelaic_acid"], 3)
    assert [e["name"] for e in lst["there"]] == ["Wash"]
    ret = [e for e in lst["pack"] if e["name"] == "Ret"][0]
    assert ret["evenings"] == 1  # retinoid, azelaic (no product), rest


def test_sequence_always_ends_with_rest():
    assert t.travel_sequence(["retinoid", "bogus"]) == ["retinoid", "rest"]
    assert t.travel_sequence([]) == ["rest"]


def test_plan_sequence_follows_rhythm_and_counts_match():
    from custom_components.skinlog.core import trip as t
    rhythm = ["exfoliating_acid", "rest", "retinoid", "rest"]
    plan = t.plan_sequence(rhythm, 1, 4)
    assert plan == ["rest", "retinoid", "rest", "exfoliating_acid"]
    assert t.plan_classes(plan) == ["retinoid", "exfoliating_acid"]
    prods = {"r": {"name": "R", "category": "serum", "classes": ["retinoid"]}, "a": {"name": "A", "category": "serum", "classes": ["exfoliating_acid"]}}
    out = t.packing_list(prods, {"r": "pack", "a": "pack"}, t.plan_classes(plan), 4, plan)
    assert {e["product_id"]: e["evenings"] for e in out["pack"]} == {"r": 1, "a": 1}
    assert t.plan_sequence(rhythm, 0, 0) == ["rest"]
