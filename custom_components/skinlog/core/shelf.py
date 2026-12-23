"""Shelf life: opening date + period after opening (PAO) and printed best-before date."""
from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import date

NONE, UNKNOWN, OK, SOON, EXPIRED = "none", "unknown", "ok", "soon", "expired"


@dataclass(frozen=True)
class ShelfStatus:
    state: str
    expires: date | None
    days: int | None


def add_months(d: date, months: int) -> date:
    """Add whole months, clamping the day to the end of the target month."""
    total = d.month - 1 + months
    year, month = d.year + total // 12, total % 12 + 1
    return date(year, month, min(d.day, calendar.monthrange(year, month)[1]))


def evaluate(opened: date | None, pao_months: int, best_before: date | None,
             unknown_age: bool, today: date, soon_days: int = 30) -> ShelfStatus:
    """The earlier of (opened + PAO) and the printed best-before date wins."""
    candidates = []
    if opened and pao_months > 0:
        candidates.append(add_months(opened, pao_months))
    if best_before:
        candidates.append(best_before)
    if not candidates:
        return ShelfStatus(UNKNOWN if unknown_age else NONE, None, None)
    expires = min(candidates)
    days = (expires - today).days
    state = EXPIRED if days < 0 else SOON if days <= soon_days else OK
    return ShelfStatus(state, expires, days)
