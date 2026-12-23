"""Open Beauty Facts helpers: tidy up product data and suggest active-ingredient classes. Pure Python."""
from __future__ import annotations

import re
from typing import Any

from .rules import ACID, AZELAIC, BAKUCHIOL, BENZOYL, BRIGHTENING, CARE, HYDROQUINONE, RETINOID, SULFUR, VITAMIN_C

# INCI names that point to a class. Deliberately conservative: weak or ambiguous ingredients
# (retinyl palmitate, lactic acid, ascorbyl palmitate) are left out. The user always confirms.
PATTERNS: dict[str, tuple[str, ...]] = {
    ACID: (r"salicylic acid", r"glycolic acid", r"mandelic acid", r"betaine salicylate"),
    RETINOID: (r"retinol", r"retinal", r"retinaldehyde", r"tretinoin", r"adapalene", r"hydroxypinacolone retinoate"),
    AZELAIC: (r"azelaic acid",),
    SULFUR: (r"sulfur", r"sulphur"),
    VITAMIN_C: (r"l-ascorbic acid", r"ascorbic acid", r"ascorbyl glucoside", r"ascorbyl phosphate", r"ethyl ascorbic acid"),
    BENZOYL: (r"benzoyl peroxide",),
    BRIGHTENING: (r"tranexamic acid", r"kojic acid", r"arbutin", r"alpha-arbutin"),
    HYDROQUINONE: (r"hydroquinone",),
    BAKUCHIOL: (r"bakuchiol",),
    CARE: (r"niacinamide", r"ceramide [a-z]+", r"hyaluronic acid", r"sodium hyaluronate", r"urea", r"panthenol", r"palmitoyl [a-z]*peptide", r"copper tripeptide-1"),
}
_COMPILED = {cls: [re.compile(rf"(?<![a-z]){p}(?![a-z])") for p in pats] for cls, pats in PATTERNS.items()}


def suggest_classes(ingredients: str | None) -> list[str]:
    text = (ingredients or "").lower()
    found = [cls for cls, pats in _COMPILED.items() if any(p.search(text) for p in pats)]
    # "retinal" must not fire on "retinol"-free text containing e.g. "retinyl"; the lookarounds handle it.
    return sorted(found)


_CATEGORY_HINTS = (
    ("sunscreen", ("sunscreen", "sun care", "solaire", "sonnenschutz", "spf")),
    ("cleanser", ("cleanser", "cleansing", "face wash", "foaming", "soaps", "reinigung", "reinigings", "nettoyant", "moussant", "waschgel", "wash gel")),
    ("toner", ("toner", "tonic", "lotions")),
    ("mask", ("mask", "masque")),
    ("serum", ("serum", "ampoule", "essence")),
    ("moisturizer", ("moisturi", "cream", "creme", "crème", "lotion", "gel-cr")),
)


def guess_category(categories: str | None, name: str | None = None) -> str:
    text = f"{categories or ''} {name or ''}".lower()
    for cat, words in _CATEGORY_HINTS:
        if any(w in text for w in words):
            return cat
    return "other"


def normalize(p: dict[str, Any]) -> dict[str, Any] | None:
    """One candidate for the user to pick from, or None if it has no usable name."""
    name = (p.get("product_name") or p.get("product_name_en") or "").strip()
    if not name:
        return None
    ingredients = p.get("ingredients_text") or p.get("ingredients_text_en") or ""
    brand = (p.get("brands") or "").split(",")[0].strip()
    return {
        "barcode": str(p.get("code") or ""), "name": name[:80], "brand": brand[:60],
        "category": guess_category(p.get("categories"), name),
        "classes": suggest_classes(ingredients), "has_ingredients": bool(ingredients.strip()),
    }
