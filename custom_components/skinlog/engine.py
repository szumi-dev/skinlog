"""Combines stored data and the pure logic into one snapshot per profile (used by the sensors)."""
from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from .core import advice, routine, shelf, trip as trips
from .store import SkinlogStore


def _date(value: str | None) -> date | None:
    try:
        return date.fromisoformat(value) if value else None
    except ValueError:
        return None


def evaluate_products(store: SkinlogStore, today: date) -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    for pid, p in store.products.items():
        st = shelf.evaluate(_date(p.get("opened")), int(p.get("pao_months") or 0), _date(p.get("best_before")),
                            bool(p.get("age_unknown")), today)
        out[pid] = {**p, "state": st.state, "expires": st.expires.isoformat() if st.expires else None, "days": st.days}
    return out


def latest_feelings(store: SkinlogStore, today: date) -> dict[str, Any] | None:
    """Most recent skin-feeling entry from today or yesterday."""
    for entry in reversed(store.feelings):
        d = _date(entry.get("date"))
        if d and d >= today - timedelta(days=1):
            return entry
        if d:
            break
    return None


def trip_state(store: SkinlogStore, now: datetime) -> dict[str, Any]:
    """none / planned / active plus everything needed to show and pack the trip."""
    t = store.trip
    if not t:
        return {"state": "none"}
    start, end = _date(t["start"]), _date(t["end"])
    if not start or not end:
        return {"state": "none"}
    active = trips.is_active(now, start, t["start_slot"], end, t["end_slot"])
    _, finish = trips.window(start, t["start_slot"], end, t["end_slot"])
    products = evaluate_products(store, now.date())
    evenings = trips.evening_count(start, t["start_slot"], end, t["end_slot"])
    plan = None
    classes, items = t["active_classes"], t["items"]
    if t.get("from_plan"):  # default: take the actives from the rhythm for exactly these evenings
        excl = frozenset(store.profile.get("excluded_classes") or [])
        plan = trips.plan_sequence(store.rhythm.get("sequence") or [], int(store.rhythm.get("position") or 0), evenings, excl)
        classes = trips.plan_classes(plan)
        items = {**trips.suggest_items(products, classes), **t.get("manual", {})}
    packing = trips.packing_list(products, items, classes, evenings, plan)
    packed = set(t.get("packed", []))
    for e in packing["pack"]:
        e["packed"] = e["product_id"] in packed
    state = "active" if active else ("planned" if now.replace(tzinfo=None) < finish else "over")
    return {"state": state, "start": t["start"], "start_slot": t["start_slot"], "end": t["end"], "end_slot": t["end_slot"],
            "active_classes": classes, "from_plan": bool(t.get("from_plan")), "items": items, "evenings": evenings, "packing": packing,
            "sequence": trips.travel_sequence(classes, plan), "position": int(t.get("position", 0))}


def history_log(store: SkinlogStore, today: Any, days: int = 92) -> dict[str, Any]:
    """Compact log for the history card: per day morning done, evening type, last skin feelings and note."""
    cutoff = (today - timedelta(days=days)).isoformat()
    per: dict[str, dict[str, Any]] = {}
    for h in store.history:
        d = h.get("date")
        if not d or d < cutoff:
            continue
        e = per.setdefault(d, {})
        if h.get("slot") == routine.MORNING:
            e["m"] = 1
        else:
            e["e"] = h.get("evening_type") or routine.REST
    feel: dict[str, Any] = {}
    for f in store.feelings:
        d = f.get("date")
        if d and d >= cutoff:
            feel[d] = {"f": list(f.get("feelings") or []), "n": str(f.get("note") or "")[:120]}
    return {"days": per, "feelings": feel}


def snapshot(store: SkinlogStore, now: datetime) -> dict[str, Any]:
    today = now.date()
    products = evaluate_products(store, today)
    products_all = dict(products)
    trip = trip_state(store, now)
    travelling = trip["state"] == "active"
    if travelling:
        products = {pid: p for pid, p in products.items() if trip["items"].get(pid) in (trips.PACK, trips.THERE)}
    excluded = frozenset(store.profile.get("excluded_classes") or [])
    seq = list(trip["sequence"] if travelling else (store.rhythm.get("sequence") or [routine.REST]))
    pos = (int(trip["position"]) if travelling else int(store.rhythm.get("position") or 0)) % len(seq)
    feel = latest_feelings(store, today)
    irritated = routine.is_irritated(feel.get("feelings", [])) if feel else False
    etype = routine.current_type(seq, pos, irritated, excluded)
    iso = today.isoformat()
    done = {h["slot"] for h in store.history if h.get("date") == iso}
    morning = routine.build_routine(products, routine.MORNING, routine.REST, excluded)
    evening = routine.build_routine(products, routine.EVENING, etype, excluded)

    def dump(r: routine.Routine) -> dict[str, Any]:
        return {"steps": [{"product_id": s.product_id, "name": s.name, "category": s.category,
                           "wait_minutes": s.wait_minutes, "warnings": s.warnings} for s in r.steps],
                "warnings": r.warnings}

    concerns = list(store.profile.get("concerns") or [advice.UNKNOWN])
    return {
        "concerns": concerns, "advice": advice.suggest_all(concerns, products_all, excluded, irritated), "advice_list": advice.suggest_list(concerns, products_all, excluded, irritated),
        "evening_type": etype, "next_type": routine.next_type(seq, pos, excluded), "sequence": seq, "position": pos,
        "irritated": irritated, "feelings": feel.get("feelings", []) if feel else [],
        "excluded_classes": sorted(excluded),
        "morning": dump(morning), "evening": dump(evening),
        "traveling": travelling,
        "log": history_log(store, today), "done_morning": routine.MORNING in done, "done_evening": routine.EVENING in done,
    }
