"""Trip planning: when travel mode is active, which evenings occur and what to pack. Pure Python."""
from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from .routine import REST

MORNING, EVENING = "morning", "evening"
PACK, THERE, HOME = "pack", "there", "home"
BASIC_CATEGORIES = ("cleanser", "moisturizer", "sunscreen")
STRONG = ("exfoliating_acid", "retinoid", "azelaic_acid", "sulfur", "benzoyl_peroxide")


def window(start: date, start_slot: str, end: date, end_slot: str) -> tuple[datetime, datetime]:
    """Travel mode switches on at 04:00 (morning) or 16:00 (evening) of the start day and off at 12:00 (morning)
    of the end day or at 04:00 the next day (evening)."""
    begin = datetime.combine(start, datetime.min.time()).replace(hour=4 if start_slot == MORNING else 16)
    if end_slot == MORNING:
        finish = datetime.combine(end, datetime.min.time()).replace(hour=12)
    else:
        finish = datetime.combine(end + timedelta(days=1), datetime.min.time()).replace(hour=4)
    return begin, finish


def is_active(now: datetime, start: date, start_slot: str, end: date, end_slot: str) -> bool:
    begin, finish = window(start, start_slot, end, end_slot)
    return begin <= now.replace(tzinfo=None) < finish


def evening_count(start: date, start_slot: str, end: date, end_slot: str) -> int:
    """Evenings spent away: the start day counts unless the trip starts in the evening of... (it does count),
    the end day counts only if the trip ends in the evening."""
    if end < start:
        return 0
    days = (end - start).days + 1
    return days if end_slot == EVENING else days - 1


def travel_sequence(active_classes: list[str]) -> list[str]:
    """While travelling: the chosen actives, then a rest evening."""
    seq = [c for c in active_classes if c in STRONG]
    return seq + [REST]


def suggest_items(products: dict[str, dict[str, Any]], active_classes: list[str]) -> dict[str, str]:
    """First product per basic category and every product with a chosen active are packed, the rest stays home."""
    items = {pid: HOME for pid in products}
    seen: set[str] = set()
    for pid, p in sorted(products.items()):
        cat = p.get("category")
        if p.get("status") == "empty":
            continue
        classes = set(p.get("classes") or [])
        if classes & set(active_classes) and classes & set(STRONG):
            items[pid] = PACK
        elif cat in BASIC_CATEGORIES and cat not in seen and not (classes & set(STRONG)):
            items[pid] = PACK
            seen.add(cat)
    return items


def packing_list(products: dict[str, dict[str, Any]], items: dict[str, str], active_classes: list[str],
                 evenings: int) -> dict[str, list[dict[str, Any]]]:
    """pack: what to take (with the number of evenings for actives); there: already at the destination."""
    seq = travel_sequence(active_classes)
    counts = {t: 0 for t in seq}
    for i in range(evenings):
        counts[seq[i % len(seq)]] += 1
    out: dict[str, list[dict[str, Any]]] = {"pack": [], "there": []}
    for pid, p in sorted(products.items()):
        where = items.get(pid)
        if where not in (PACK, THERE):
            continue
        strong = [c for c in (p.get("classes") or []) if c in counts]
        entry: dict[str, Any] = {"product_id": pid, "name": p.get("name", pid), "category": p.get("category", "other")}
        if strong:
            entry["evenings"] = counts[strong[0]]
        out["pack" if where == PACK else "there"].append(entry)
    return out
