from custom_components.skinlog.core import rules as r

F = frozenset


def test_clean_evening():
    assert r.check_evening([F({r.AZELAIC})]) == []
    assert r.check_evening([]) == []


def test_acid_and_retinoid_never_together():
    v = r.check_evening([F({r.ACID}), F({r.RETINOID})])
    assert [x.code for x in v] == ["never_together"]


def test_sulfur_with_acid_or_retinoid():
    assert r.check_evening([F({r.SULFUR}), F({r.ACID})])
    assert r.check_evening([F({r.SULFUR}), F({r.RETINOID})])
    assert r.check_evening([F({r.SULFUR}), F({r.AZELAIC})]) == []


def test_one_product_per_class():
    v = r.check_evening([F({r.RETINOID}), F({r.RETINOID})])
    assert [x.code for x in v] == ["one_per_evening"]


def test_irritated_only_rest():
    assert r.evening_type_allowed(True, "rest")
    assert not r.evening_type_allowed(True, "retinoid")
    assert r.evening_type_allowed(False, "retinoid")


def test_excluded_classes():
    assert r.excluded_present([F({r.RETINOID})], F({r.RETINOID})) == [r.Violation("excluded_class", (r.RETINOID,))]
    assert r.excluded_present([F({r.AZELAIC})], F({r.RETINOID})) == []
    assert r.excluded_present([], F({r.RETINOID})) == []


def test_vitamin_c_and_retinoid_warn_together():
    from custom_components.skinlog.core import rules as r

    found = r.check_evening([frozenset({r.VITAMIN_C}), frozenset({r.RETINOID})])
    assert [v.code for v in found] == ["never_together"]
    assert r.check_evening([frozenset({r.VITAMIN_C}), frozenset({r.CARE}), frozenset({r.BRIGHTENING})]) == []
