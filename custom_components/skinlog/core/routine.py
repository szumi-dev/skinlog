"""Evening rhythm, routine building and skin-feeling rules. Pure Python, no Home Assistant imports."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from .rules import ONE_PER_EVENING, check_evening, excluded_present

REST = "rest"
MORNING, EVENING = "morning", "evening"

# Ready-made rhythms (editable by the user). Entries are an active class or "rest".
TEMPLATES: dict[str, list[str]] = {
    "gentle": ["exfoliating_acid", REST, "retinoid", REST],
    "balanced": ["exfoliating_acid", "azelaic_acid", "retinoid", REST],
    "minimal": [REST],
}

# Fixed feeling list. The first group counts as irritated (rest evening, rhythm pauses).
FEELINGS = ("calm", "tight", "burning", "flaking", "itchy", "new_pimples", "oily")
IRRITATED_FEELINGS = frozenset({"burning", "flaking", "itchy"})

# Default wait (minutes) after a product, by its strongest active class. Used when the product has no own value (None).
DEFAULT_WAIT = {
    "exfoliating_acid": 10, "retinoid": 20, "vitamin_c": 15, "hydroquinone": 10,
    "azelaic_acid": 5, "benzoyl_peroxide": 5, "sulfur": 5, "brightening": 5, "bakuchiol": 5,
}


def effective_wait(p: dict[str, Any]) -> int:
    """The product's own wait time; None (not set) means: automatic from its active classes. 0 means: no wait."""
    own = p.get("wait_minutes")
    if own is not None:
        return int(own)
    return max((DEFAULT_WAIT.get(c, 0) for c in (p.get("classes") or [])), default=0)


CATEGORY_ORDER = {
    MORNING: ("cleanser", "toner", "serum", "moisturizer", "sunscreen"),
    EVENING: ("cleanser", "toner", "serum", "moisturizer"),
}
DEFAULT_SLOTS = {
    "cleanser": [MORNING, EVENING], "toner": [MORNING, EVENING], "serum": [MORNING, EVENING],
    "moisturizer": [MORNING, EVENING], "sunscreen": [MORNING], "mask": [], "extra": [], "other": [],
}


def default_slots(category: str) -> list[str]:
    return list(DEFAULT_SLOTS.get(category, []))


def is_irritated(feelings: list[str] | set[str]) -> bool:
    return bool(set(feelings) & IRRITATED_FEELINGS)


def effective_sequence(sequence: list[str], excluded: frozenset[str]) -> list[str]:
    """Types the person excluded (pregnancy, intolerance) become rest evenings."""
    seq = [REST if t in excluded else t for t in sequence]
    return seq or [REST]


def current_type(sequence: list[str], position: int, irritated: bool, excluded: frozenset[str] = frozenset()) -> str:
    seq = effective_sequence(sequence, excluded)
    return REST if irritated else seq[position % len(seq)]


def next_type(sequence: list[str], position: int, excluded: frozenset[str] = frozenset()) -> str:
    seq = effective_sequence(sequence, excluded)
    return seq[(position + 1) % len(seq)]


def advance(sequence: list[str], position: int, irritated: bool) -> int:
    """Position after a finished evening. An irritated evening is a forced rest and does not use up the rhythm."""
    if irritated or not sequence:
        return position % max(len(sequence), 1)
    return (position + 1) % len(sequence)


@dataclass
class Step:
    product_id: str
    name: str
    category: str
    wait_minutes: int = 0
    warnings: list[str] = field(default_factory=list)


@dataclass
class Routine:
    slot: str
    evening_type: str | None
    steps: list[Step]
    warnings: list[dict[str, Any]]


def _classes(p: dict[str, Any]) -> frozenset[str]:
    return frozenset(p.get("classes") or [])


def build_routine(products: dict[str, dict[str, Any]], slot: str, evening_type: str = REST,
                  excluded: frozenset[str] = frozenset()) -> Routine:
    """Pick products by category order for one slot.

    A product with a strong active (retinoid, acid, ...) is only used in the evening and only when it
    matches that evening's type. Products with an excluded class are left out and reported.
    products: id -> {name, category, slots, classes, wait_minutes, status, state}
    """
    order = CATEGORY_ORDER[slot]
    chosen: list[tuple[str, dict[str, Any]]] = []
    skipped: list[dict[str, Any]] = []
    for pid, p in sorted(products.items()):
        if p.get("status") == "empty" or slot not in (p.get("slots") if p.get("slots") is not None else default_slots(p.get("category", "other"))):
            continue
        cls = _classes(p)
        if cls & excluded:
            skipped.append({"code": "excluded_class", "product_id": pid, "classes": sorted(cls & excluded)})
            continue
        strong = cls & set(ONE_PER_EVENING)
        if strong and (slot != EVENING or evening_type not in strong):
            continue
        chosen.append((pid, p))
    chosen.sort(key=lambda t: (order.index(t[1]["category"]) if t[1].get("category") in order else len(order)))
    steps: list[Step] = []
    taken: set[str] = set()
    for pid, p in chosen:
        strong = _classes(p) & set(ONE_PER_EVENING)
        if strong and strong & taken:
            continue  # at most one product per strong active class
        taken |= strong
        warn = ["expired"] if p.get("state") == "expired" else []
        steps.append(Step(pid, p.get("name", pid), p.get("category", "other"), effective_wait(p), warn))
    warnings: list[dict[str, Any]] = list(skipped)
    if slot == EVENING:
        used = [_classes(products[s.product_id]) for s in steps]
        for v in check_evening(used) + excluded_present(used, excluded):
            warnings.append({"code": v.code, "classes": list(v.classes)})
    return Routine(slot, evening_type if slot == EVENING else None, steps, warnings)
