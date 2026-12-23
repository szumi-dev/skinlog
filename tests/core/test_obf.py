from custom_components.skinlog.core import obf


def test_suggest_known_actives():
    assert obf.suggest_classes("AQUA, GLYCERIN, SALICYLIC ACID, GLUCONOLACTONE") == ["exfoliating_acid"]
    assert obf.suggest_classes("aqua, retinol, tocopherol") == ["retinoid"]
    assert obf.suggest_classes("Aqua, Azelaic Acid, Sulfur") == ["azelaic_acid", "sulfur"]
    assert obf.suggest_classes("Aqua, Magnesium Ascorbyl Phosphate") == ["vitamin_c"]


def test_weak_or_unrelated_not_suggested():
    assert obf.suggest_classes("Aqua, Retinyl Palmitate, Ascorbyl Palmitate, Lactic Acid, Hyaluronic Acid, Sodium Sulfate") == []
    assert obf.suggest_classes("") == [] and obf.suggest_classes(None) == []


def test_normalize_and_category():
    p = obf.normalize({"code": 123, "product_name": " Foam Cleanser ", "brands": "CeraVe, L'Oreal",
                       "categories": "Face cleansers", "ingredients_text": "aqua, salicylic acid"})
    assert p == {"barcode": "123", "name": "Foam Cleanser", "brand": "CeraVe", "category": "cleanser",
                 "classes": ["exfoliating_acid"], "has_ingredients": True}
    assert obf.normalize({"code": "1", "product_name": ""}) is None
    assert obf.guess_category("Sun care", "Daily fluid SPF 50") == "sunscreen"
    assert obf.guess_category(None, "Mystery") == "other"
