from custom_components.skinlog.core import routine as r

P = {
    "wash": {"name": "Wash", "category": "cleanser"},
    "toner": {"name": "Toner", "category": "toner"},
    "bha": {"name": "BHA", "category": "serum", "classes": ["exfoliating_acid"], "wait_minutes": 10, "slots": ["evening"]},
    "ret": {"name": "Ret", "category": "serum", "classes": ["retinoid"], "slots": ["evening"]},
    "cream": {"name": "Cream", "category": "moisturizer"},
    "spf": {"name": "SPF", "category": "sunscreen"},
    "old": {"name": "Old", "category": "serum", "status": "empty"},
}


def names(rt):
    return [s.name for s in rt.steps]


def test_rhythm_cycle_and_pause():
    seq = r.TEMPLATES["gentle"]
    assert r.current_type(seq, 0, False) == "exfoliating_acid"
    assert r.current_type(seq, 0, True) == r.REST
    assert r.advance(seq, 3, False) == 0
    assert r.advance(seq, 1, True) == 1  # irritated: rhythm waits
    assert r.next_type(seq, 3) == "exfoliating_acid"


def test_excluded_type_becomes_rest():
    assert r.current_type(["retinoid", "rest"], 0, False, frozenset({"retinoid"})) == "rest"


def test_irritation_list():
    assert r.is_irritated(["burning"]) and not r.is_irritated(["tight", "oily"])


def test_morning_has_sunscreen_no_actives():
    rt = r.build_routine(P, "morning")
    assert names(rt) == ["Wash", "Toner", "Cream", "SPF"]


def test_evening_picks_matching_active_in_order():
    assert names(r.build_routine(P, "evening", "exfoliating_acid")) == ["Wash", "Toner", "BHA", "Cream"]
    assert names(r.build_routine(P, "evening", "retinoid")) == ["Wash", "Toner", "Ret", "Cream"]
    assert names(r.build_routine(P, "evening", "rest")) == ["Wash", "Toner", "Cream"]
    assert r.build_routine(P, "evening", "exfoliating_acid").steps[2].wait_minutes == 10


def test_excluded_class_left_out_and_reported():
    rt = r.build_routine(P, "evening", "retinoid", frozenset({"retinoid"}))
    assert "Ret" not in names(rt)
    assert any(w["code"] == "excluded_class" for w in rt.warnings)


def test_two_actives_of_same_class_only_one():
    p = {**P, "ret2": {"name": "Ret2", "category": "serum", "classes": ["retinoid"], "slots": ["evening"]}}
    assert sum(1 for s in r.build_routine(p, "evening", "retinoid").steps if "Ret" in s.name) == 1


def test_expired_flag():
    p = {**P, "wash": {**P["wash"], "state": "expired"}}
    assert r.build_routine(p, "morning").steps[0].warnings == ["expired"]


def test_effective_wait_auto_own_and_none():
    assert r.effective_wait({"classes": ["retinoid"]}) == 20  # not set: automatic from the active class
    assert r.effective_wait({"classes": ["retinoid", "exfoliating_acid"], "wait_minutes": None}) == 20  # strongest wins
    assert r.effective_wait({"classes": ["retinoid"], "wait_minutes": 0}) == 0  # explicit: no wait
    assert r.effective_wait({"classes": ["retinoid"], "wait_minutes": 5}) == 5  # own value wins
    assert r.effective_wait({"classes": ["care"]}) == 0 and r.effective_wait({}) == 0
