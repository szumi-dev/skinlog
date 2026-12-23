from datetime import date

from custom_components.skinlog.core import shelf

TODAY = date(2026, 12, 23)


def test_add_months_clamps_day():
    assert shelf.add_months(date(2026, 1, 31), 1) == date(2026, 2, 28)
    assert shelf.add_months(date(2026, 12, 15), 2) == date(2027, 2, 15)
    assert shelf.add_months(date(2024, 1, 31), 1) == date(2024, 2, 29)


def test_none_and_unknown():
    assert shelf.evaluate(None, 0, None, False, TODAY).state == shelf.NONE
    assert shelf.evaluate(None, 12, None, True, TODAY).state == shelf.UNKNOWN


def test_pao_ok_soon_expired():
    assert shelf.evaluate(date(2026, 12, 1), 12, None, False, TODAY).state == shelf.OK
    s = shelf.evaluate(date(2026, 1, 1), 12, None, False, TODAY)
    assert s.expires == date(2027, 1, 1) and s.days == 9 and s.state == shelf.SOON
    assert shelf.evaluate(date(2025, 12, 11), 12, None, False, TODAY).state == shelf.EXPIRED


def test_earlier_date_wins():
    s = shelf.evaluate(date(2026, 12, 1), 36, date(2027, 3, 1), False, TODAY)
    assert s.expires == date(2027, 3, 1)


def test_best_before_alone_and_boundaries():
    assert shelf.evaluate(None, 0, date(2029, 9, 23), False, TODAY).state == shelf.OK
    assert shelf.evaluate(None, 0, TODAY, False, TODAY).state == shelf.SOON      # today still usable
    assert shelf.evaluate(None, 0, date(2026, 12, 22), False, TODAY).state == shelf.EXPIRED
