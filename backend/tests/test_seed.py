from collections import Counter
from datetime import datetime, timedelta

import pytest

from accountable import seed

DATES = [
    datetime(2026, 11, 30, 10, 0),
    datetime(2026, 12, 1, 0, 5),  # the 1st of a month, just after midnight
    datetime(2027, 1, 1, 8, 0),  # new year
    datetime(2028, 2, 29, 23, 59),  # leap day
    datetime(2026, 7, 15, 14, 30),
]


def build(now: datetime):
    return seed.build(now.date(), now)


@pytest.mark.parametrize("now", DATES)
def test_counts_and_spread(now):
    data = build(now)
    today = now.date()
    assert {k: len(v) for k, v in data.items()} == {
        "organizations": 25, "contacts": 60, "deals": 40, "activities": 150,
    }
    assert len({o["industry"] for o in data["organizations"]}) == 8
    assert all(o["website"].endswith(".example") for o in data["organizations"])
    statuses = Counter(c["status"] for c in data["contacts"])
    assert statuses == {"lead": 25, "qualified": 15, "customer": 20}
    assert sum(1 for c in data["contacts"] if c["organization_id"] is None) == 5
    stages = Counter(d["stage"] for d in data["deals"])
    assert stages == {"new": 6, "qualified": 6, "proposal": 6, "negotiation": 5, "won": 12, "lost": 5}
    values = [d["value_cents"] for d in data["deals"]]
    assert min(values) >= 200_000 and max(values) <= 15_000_000

    closed = [d for d in data["deals"] if d["stage"] in ("won", "lost")]
    assert all(d["close_date"] <= today for d in closed)
    oldest = min(d["close_date"] for d in closed)
    assert (today - oldest).days <= 366
    won_months = {d["close_date"].strftime("%Y-%m") for d in closed if d["stage"] == "won"}
    assert len(won_months) >= 10, "won deals spread over the past year"
    assert today.strftime("%Y-%m") in won_months, "something won this month"

    open_deals = [d for d in data["deals"] if d["stage"] not in ("won", "lost")]
    late = [d for d in open_deals if d["close_date"] < today]
    assert len(late) == 4
    assert all(d["close_date"] <= today + timedelta(days=123) for d in open_deals)


@pytest.mark.parametrize("now", DATES)
def test_customer_rule(now):
    data = build(now)
    contacts = {c["id"]: c for c in data["contacts"]}
    won = [d for d in data["deals"] if d["stage"] == "won"]
    assert all(contacts[d["contact_id"]]["status"] == "customer" for d in won)
    won_orgs = {d["organization_id"] for d in won}
    customers = [c for c in data["contacts"] if c["status"] == "customer"]
    assert all(c["organization_id"] in won_orgs for c in customers)


@pytest.mark.parametrize("now", DATES)
def test_follow_ups(now):
    data = build(now)
    today = now.date()
    open_fu = [a for a in data["activities"] if a["follow_up_date"] and not a["follow_up_done"]]
    assert len(open_fu) == 12
    assert sum(1 for a in open_fu if a["follow_up_date"] < today) == 4
    assert sum(1 for a in open_fu if today <= a["follow_up_date"] <= today + timedelta(days=7)) == 6
    assert any(a["follow_up_done"] for a in data["activities"])


@pytest.mark.parametrize("now", DATES)
def test_stage_history_matches_current_stage(now):
    data = build(now)
    by_deal: dict[int, list[dict]] = {}
    for a in sorted(data["activities"], key=lambda a: (a["occurred_at"], a["id"])):
        if a["type"] == "stage_change":
            by_deal.setdefault(a["deal_id"], []).append(a)
    for d in data["deals"]:
        history = by_deal.get(d["id"], [])
        if d["stage"] == "new":
            assert history == []
            continue
        assert history[0]["from_stage"] == "new"
        for prev, nxt in zip(history, history[1:], strict=False):
            assert prev["to_stage"] == nxt["from_stage"]
        assert history[-1]["to_stage"] == d["stage"]
        assert all(h["contact_id"] == d["contact_id"] for h in history)
        if d["stage"] in ("won", "lost"):
            assert history[-1]["occurred_at"].date() == d["close_date"]


@pytest.mark.parametrize("now", DATES)
def test_activity_mix_and_times(now):
    data = build(now)
    types = Counter(a["type"] for a in data["activities"])
    assert 80 <= types["stage_change"] <= 100
    assert all(types[t] >= 10 for t in ("note", "call", "email"))
    assert all(a["occurred_at"] <= now for a in data["activities"])
    oldest = min(a["occurred_at"] for a in data["activities"])
    assert now - oldest <= timedelta(days=366)
    for a in data["activities"]:
        assert a["contact_id"] is not None or a["deal_id"] is not None
        if a["type"] == "stage_change":
            assert a["follow_up_date"] is None
    assert all(d["created_at"] <= now for d in data["deals"])
    assert all(c["created_at"] <= now for c in data["contacts"])


def test_deal_activity_linked_to_the_deals_contact():
    data = build(DATES[0])
    contact_of = {d["id"]: d["contact_id"] for d in data["deals"]}
    for a in data["activities"]:
        if a["deal_id"] is not None:
            assert a["contact_id"] == contact_of[a["deal_id"]]


def test_positions_number_each_column_from_zero():
    data = build(DATES[0])
    columns: dict[str, list[int]] = {}
    for d in data["deals"]:
        columns.setdefault(d["stage"], []).append(d["position"])
    for positions in columns.values():
        assert sorted(positions) == list(range(len(positions)))


def test_repeatable():
    assert build(DATES[0]) == build(DATES[0])


def test_loaded_data_matches_through_the_api(seeded_client):
    d = seeded_client.get("/api/dashboard").json()
    assert d["follow_ups"]["overdue_count"] == 4 and d["follow_ups"]["upcoming_count"] == 6
    assert d["open"]["late"] == 4 and d["open"]["count"] == 23
    assert d["won_12m_count"] == 12 and d["lost_12m_count"] == 5
    assert d["won_this_month_cents"] > 0
    assert len(d["recent_activity"]) == 8
