from custom_components.skinlog.core import advice as a

P = {"w": {"category": "cleanser"}, "c": {"category": "moisturizer"}, "s": {"category": "sunscreen"}}


def test_unknown_checks_basics_only():
    assert a.suggest(["unknown"], {}) == {"kind": "category", "key": "cleanser", "concern": "unknown"}
    assert a.suggest([], {"w": P["w"]})["key"] == "moisturizer"
    assert a.suggest([], P) is None


def test_acne_suggests_first_missing_active():
    assert a.suggest(["acne"], P) == {"kind": "class", "key": "exfoliating_acid", "concern": "acne"}
    p = {**P, "b": {"category": "serum", "classes": ["exfoliating_acid"]}}
    assert a.suggest(["acne"], p)["key"] == "azelaic_acid"


def test_expired_and_empty_do_not_count():
    p = {**P, "b": {"category": "serum", "classes": ["exfoliating_acid"], "state": "expired"}}
    assert a.suggest(["acne"], p)["key"] == "exfoliating_acid"


def test_pigmentation_and_aging_start_with_sunscreen():
    no_spf = {"w": P["w"], "c": P["c"]}
    assert a.suggest(["pigmentation"], no_spf)["key"] == "sunscreen"
    assert a.suggest(["aging"], no_spf)["key"] == "sunscreen"
    assert a.suggest(["aging"], P)["key"] == "retinoid"


def test_sensitive_gets_gentle_alternative_and_exclusions_respected():
    assert a.suggest(["aging", "dry_sensitive"], P)["key"] == "bakuchiol"
    assert a.suggest(["aging"], P, excluded=frozenset({"retinoid"}))["key"] == "vitamin_c"


def test_no_suggestion_when_irritated_and_never_hydroquinone():
    assert a.suggest(["acne"], P, irritated=True) is None
    assert all(a.suggest(c, P) is None or a.suggest(c, P)["key"] != "hydroquinone" for c in (["pigmentation"], ["aging"]))


def test_one_suggestion_per_concern_without_duplicates():
    out = a.suggest_all(["acne", "pigmentation", "aging"], P)
    assert [(o["concern"], o["key"]) for o in out] == [("acne", "exfoliating_acid"), ("pigmentation", "azelaic_acid"), ("aging", "retinoid")]
    both = a.suggest_all(["pigmentation", "aging"], {"w": P["w"], "c": P["c"]})
    assert [o["key"] for o in both] == ["sunscreen", "retinoid"]  # sunscreen is not repeated for aging
    assert a.suggest_all(["acne"], P, irritated=True) == []


def test_suggest_list_gives_all_missing_in_priority_order():
    from custom_components.skinlog.core import advice as a
    out = a.suggest_list(["aging"], {})
    assert [(x["kind"], x["key"]) for x in out] == [("category", "sunscreen"), ("class", "retinoid"), ("class", "vitamin_c"), ("class", "care")]
    assert a.suggest_list(["aging"], {}, irritated=True) == []
    have = {"s": {"category": "sunscreen", "classes": [], "state": "ok"}}
    assert [x["key"] for x in a.suggest_list(["aging"], have)] == ["retinoid", "vitamin_c", "care"]
