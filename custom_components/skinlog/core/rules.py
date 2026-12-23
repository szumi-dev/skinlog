"""Safety rules for an evening routine, based on ingredient classes (not product names)."""
from __future__ import annotations

from dataclasses import dataclass

ACID = "exfoliating_acid"      # BHA / AHA
RETINOID = "retinoid"
SULFUR = "sulfur"
AZELAIC = "azelaic_acid"
VITAMIN_C = "vitamin_c"
BENZOYL = "benzoyl_peroxide"
BRIGHTENING = "brightening"      # tranexamic acid, kojic acid, arbutin
HYDROQUINONE = "hydroquinone"
BAKUCHIOL = "bakuchiol"          # plant-based retinol alternative, not a retinoid
CARE = "care"                    # niacinamide, ceramides, hyaluronic acid, urea, peptides: no rules

# Pairs that must never share an evening.
NEVER_TOGETHER = (
    frozenset({ACID, RETINOID}),
    frozenset({SULFUR, ACID}),
    frozenset({SULFUR, RETINOID}),
    frozenset({BENZOYL, RETINOID}),
    frozenset({VITAMIN_C, RETINOID}),  # split by time of day: vitamin C in the morning
)
# Active classes of which at most one product may be used per evening.
ONE_PER_EVENING = (ACID, RETINOID, AZELAIC, SULFUR, BENZOYL)


@dataclass(frozen=True)
class Violation:
    code: str                  # translation key, e.g. "never_together"
    classes: tuple[str, ...]   # classes involved, sorted


def check_evening(product_classes: list[frozenset[str]]) -> list[Violation]:
    """product_classes: one frozenset of ingredient classes per product used this evening."""
    present = set().union(*product_classes) if product_classes else set()
    found: list[Violation] = []
    for pair in NEVER_TOGETHER:
        if pair <= present:
            found.append(Violation("never_together", tuple(sorted(pair))))
    for cls in ONE_PER_EVENING:
        if sum(1 for p in product_classes if cls in p) > 1:
            found.append(Violation("one_per_evening", (cls,)))
    return found


def evening_type_allowed(irritated: bool, evening_type: str, rest_type: str = "rest") -> bool:
    """Irritated skin: only the rest evening is allowed."""
    return (not irritated) or evening_type == rest_type


def excluded_present(product_classes: list[frozenset[str]], excluded: frozenset[str]) -> list[Violation]:
    """Profile setting: ingredient classes the person wants to avoid (pregnancy, intolerance)."""
    present = set().union(*product_classes) if product_classes else set()
    hit = sorted(present & excluded)
    return [Violation("excluded_class", (cls,)) for cls in hit]
