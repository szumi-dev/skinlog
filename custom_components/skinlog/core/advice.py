"""Skin concerns and one complementary suggestion. Pure Python.

Deliberately simple and general (not medical advice): it looks at which active classes the person already has
in non-expired products and suggests the first missing one for their concerns. It never suggests a brand.
"""
from __future__ import annotations

from typing import Any

from .rules import ACID, AZELAIC, BAKUCHIOL, BRIGHTENING, CARE, HYDROQUINONE, RETINOID, VITAMIN_C

CONCERNS = ("acne", "pigmentation", "aging", "dry_sensitive")
UNKNOWN = "unknown"
BASICS = ("cleanser", "moisturizer", "sunscreen")

# Per concern: what to look at first. ("category", x) = a product category, ("class", x) = an active class.
PRIORITY: dict[str, tuple[tuple[str, str], ...]] = {
    "acne": (("category", "cleanser"), ("class", ACID), ("class", AZELAIC), ("class", RETINOID), ("category", "moisturizer")),
    "pigmentation": (("category", "sunscreen"), ("class", AZELAIC), ("class", BRIGHTENING), ("class", VITAMIN_C), ("class", RETINOID)),
    "aging": (("category", "sunscreen"), ("class", RETINOID), ("class", VITAMIN_C), ("class", CARE)),
    "dry_sensitive": (("category", "moisturizer"), ("class", CARE), ("category", "cleanser"), ("category", "sunscreen")),
}
# Without concerns ("don't know"): only the basics are checked.
GENERAL = (("category", "cleanser"), ("category", "moisturizer"), ("category", "sunscreen"))
# Gentle people get the mild option instead of a strong one.
GENTLE_SKIP = {RETINOID, ACID}
GENTLE_ALT = {RETINOID: BAKUCHIOL}


def present(products: dict[str, dict[str, Any]]) -> tuple[set[str], set[str]]:
    """Categories and active classes of products that are in use and not expired."""
    cats: set[str] = set()
    classes: set[str] = set()
    for p in products.values():
        if p.get("status") == "empty" or p.get("state") == "expired":
            continue
        cats.add(p.get("category", "other"))
        classes |= set(p.get("classes") or [])
    return cats, classes


def suggest_all(concerns: list[str], products: dict[str, dict[str, Any]], excluded: frozenset[str] = frozenset(),
                irritated: bool = False) -> list[dict[str, Any]]:
    """One suggestion per chosen concern: [{"kind": "category"|"class", "key": ..., "concern": ...}]. Empty if none."""
    if irritated:
        return []  # irritated skin: no new actives, rest first
    cats, classes = present(products)
    chosen = [c for c in concerns if c in CONCERNS]
    sensitive = "dry_sensitive" in chosen
    plan = [(c, PRIORITY[c]) for c in chosen] or [(UNKNOWN, GENERAL)]
    out: list[dict[str, Any]] = []
    used: set[tuple[str, str]] = set()
    for concern, steps in plan:
        for kind, key in steps:
            if kind == "class":
                if key in excluded or key == HYDROQUINONE:
                    continue
                if sensitive and key in GENTLE_SKIP:
                    key = GENTLE_ALT.get(key, "")
                    if not key or key in classes or key in excluded:
                        continue
                if key in classes:
                    continue
            elif key in cats:
                continue
            if (kind, key) in used:
                continue  # already suggested for another concern
            used.add((kind, key))
            out.append({"kind": kind, "key": key, "concern": concern})
            break
    return out


def suggest(concerns: list[str], products: dict[str, dict[str, Any]], excluded: frozenset[str] = frozenset(),
            irritated: bool = False) -> dict[str, Any] | None:
    """The first suggestion only, or None."""
    found = suggest_all(concerns, products, excluded, irritated)
    return found[0] if found else None


def suggest_list(concerns: list[str], products: dict[str, dict[str, Any]], excluded: frozenset[str] = frozenset(),
                 irritated: bool = False) -> list[dict[str, Any]]:
    """Everything still missing, per concern in priority order: [{"kind", "key", "concern"}]. Same rules as suggest_all."""
    if irritated:
        return []
    cats, classes = present(products)
    chosen = [c for c in concerns if c in CONCERNS]
    sensitive = "dry_sensitive" in chosen
    plan = [(c, PRIORITY[c]) for c in chosen] or [(UNKNOWN, GENERAL)]
    out: list[dict[str, Any]] = []
    used: set[tuple[str, str]] = set()
    for concern, steps in plan:
        for kind, key in steps:
            if kind == "class":
                if key in excluded or key == HYDROQUINONE:
                    continue
                if sensitive and key in GENTLE_SKIP:
                    key = GENTLE_ALT.get(key, "")
                    if not key or key in classes or key in excluded:
                        continue
                if key in classes:
                    continue
            elif key in cats:
                continue
            if (kind, key) in used:
                continue
            used.add((kind, key))
            out.append({"kind": kind, "key": key, "concern": concern})
    return out
