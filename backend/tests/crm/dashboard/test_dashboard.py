from datetime import date, datetime, timedelta

import pytest

from accountable import clock
from accountable.crm.dashboard.service import month_starts


def test_month_starts_cross_the_year():
    starts = month_starts(date(2026, 2, 14))
    assert starts[0] == date(2025, 3, 1) and starts[-1] == date(2026, 2, 1) and len(starts) == 12


def test_empty_database(api):
    d = api.get("/api/dashboard")
    assert [m["month"] for m in d["months"]][0] == "2025-12"
    assert [m["month"] for m in d["months"]][-1] == "2026-11"
    assert all(m["won_cents"] == 0 for m in d["months"])
    assert d["win_rate"] is None
    assert d["won_change_pct"] is None
    assert d["open"] == {"count": 0, "value_cents": 0, "expected_cents": 0, "late": 0}
    assert [f["stage"] for f in d["funnel"]] == ["new", "qualified", "proposal", "negotiation", "won"]
    assert all(f["count"] == 0 for f in d["funnel"])
    assert d["follow_ups"] == {"overdue_count": 0, "upcoming_count": 0, "items": []}
    assert d["recent_activity"] == []


@pytest.fixture
def data(api):
    """Hand-counted deals, with today 30 Nov 2026."""
    org = api.org()
    o = org["id"]
    api.deal("Won Nov a", org_id=o, stage="won", value_cents=300_000, close_date="2026-11-03")
    api.deal("Won Nov b", org_id=o, stage="won", value_cents=200_000, close_date="2026-11-30")
    api.deal("Won Oct", org_id=o, stage="won", value_cents=400_000, close_date="2026-10-15")
    api.deal("Won Dec 2025", org_id=o, stage="won", value_cents=100_000, close_date="2025-12-01")
    api.deal("Won too old", org_id=o, stage="won", value_cents=999_999, close_date="2025-11-30")
    api.deal("Lost Nov", org_id=o, stage="lost", value_cents=50_000, close_date="2026-11-10")
    api.deal("Lost Jan", org_id=o, stage="lost", value_cents=60_000, close_date="2026-01-10")
    api.deal("Open new", org_id=o, stage="new", value_cents=100_000, close_date="2026-12-20")
    api.deal("Open neg", org_id=o, stage="negotiation", value_cents=33_333, close_date="2026-11-01")
    return org


def test_months_and_won_figures(api, data):
    d = api.get("/api/dashboard")
    by_month = {m["month"]: m for m in d["months"]}
    assert by_month["2026-11"] == {"month": "2026-11", "won_cents": 500_000, "won_count": 2, "lost_count": 1}
    assert by_month["2026-10"]["won_cents"] == 400_000
    assert by_month["2025-12"]["won_cents"] == 100_000
    assert by_month["2026-01"] == {"month": "2026-01", "won_cents": 0, "won_count": 0, "lost_count": 1}
    assert by_month["2026-06"]["won_cents"] == 0  # empty months are present
    assert d["won_this_month_cents"] == 500_000
    assert d["won_last_month_cents"] == 400_000
    assert d["won_change_pct"] == 25.0
    assert d["won_this_month_count"] == 2 and d["lost_this_month_count"] == 1
    assert d["won_12m_cents"] == 1_000_000 and d["won_12m_count"] == 4
    assert d["lost_12m_count"] == 2
    assert d["win_rate"] == round(4 / 6, 4)


def test_open_figures_and_expected_rounding(api, data):
    d = api.get("/api/dashboard")
    # 100_000 * 10% = 10_000; 33_333 * 75% = 24_999.75 -> 25_000
    assert d["open"] == {"count": 2, "value_cents": 133_333, "expected_cents": 35_000, "late": 1}


def test_funnel_counts_value_reaching_each_stage(api, data):
    d = api.get("/api/dashboard")
    f = {s["stage"]: s for s in d["funnel"]}
    # All deals were created today, inside the window. Lost deals are left out.
    assert (f["new"]["count"], f["new"]["value_cents"]) == (7, 2_133_332)
    assert (f["qualified"]["count"], f["qualified"]["value_cents"]) == (6, 2_033_332)
    assert (f["negotiation"]["count"], f["negotiation"]["value_cents"]) == (6, 2_033_332)
    assert (f["won"]["count"], f["won"]["value_cents"]) == (5, 1_999_999)
    # The figures under the bars cover every open deal, matching the pipeline.
    assert f["new"]["open_value_cents"] == 100_000 and f["new"]["open_expected_cents"] == 10_000
    assert f["negotiation"]["open_value_cents"] == 33_333
    assert f["won"]["open_value_cents"] is None


def test_funnel_leaves_out_deals_created_before_the_window(api, data):
    clock.freeze(datetime(2027, 11, 30, 10, 0))
    d = api.get("/api/dashboard")
    assert all(s["count"] == 0 for s in d["funnel"])
    assert d["open"]["count"] == 2  # but the open figures still cover them


def test_change_from_zero(api):
    api.deal(stage="won", value_cents=100, close_date="2026-11-02")
    d = api.get("/api/dashboard")
    assert d["won_last_month_cents"] == 0 and d["won_change_pct"] is None


def test_win_rate_with_only_losses(api):
    api.deal(stage="lost", close_date="2026-11-02")
    assert api.get("/api/dashboard")["win_rate"] == 0


def test_follow_up_order_and_edges(api, today):
    c = api.contact()
    made = {}
    for days in (-1, -5, 7, 0, 8, 3):
        made[days] = api.activity(contact_id=c["id"], follow_up_date=str(today + timedelta(days=days)))
    done = api.activity(contact_id=c["id"], follow_up_date=str(today - timedelta(days=2)))
    api.patch(f"/api/activities/{done['id']}", {"follow_up_done": True})
    fu = api.get("/api/dashboard")["follow_ups"]
    assert fu["overdue_count"] == 2 and fu["upcoming_count"] == 3
    # Overdue oldest first, then the next 7 days soonest first; day 8 and done ones left out.
    assert [a["id"] for a in fu["items"]] == [made[d]["id"] for d in (-5, -1, 0, 3, 7)]


def test_new_follow_up_and_won_deal_show_straight_away(api):
    before = api.get("/api/dashboard")
    deal = api.deal(value_cents=12_345)
    api.activity(deal_id=deal["id"], follow_up_date="2026-12-02")
    api.move(deal["id"], "won", 0)
    after = api.get("/api/dashboard")
    assert after["won_this_month_cents"] == before["won_this_month_cents"] + 12_345
    assert after["follow_ups"]["upcoming_count"] == before["follow_ups"]["upcoming_count"] + 1
    assert after["recent_activity"][0]["description"] == "Moved from New to Won"


def test_recent_activity_newest_first_limited(api):
    c = api.contact()
    for day in range(1, 12):
        api.activity(contact_id=c["id"], occurred_at=f"2026-11-{day:02d}T09:00:00", description=f"d{day}")
    recent = api.get("/api/dashboard")["recent_activity"]
    assert [a["description"] for a in recent] == [f"d{d}" for d in range(11, 3, -1)]


def test_year_change_buckets(api):
    clock.freeze(datetime(2027, 1, 15, 9, 0))
    api.deal(stage="won", value_cents=100, close_date="2026-12-31")
    api.deal(stage="won", value_cents=200, close_date="2027-01-01")
    d = api.get("/api/dashboard")
    assert d["months"][-1] == {"month": "2027-01", "won_cents": 200, "won_count": 1, "lost_count": 0}
    assert d["months"][-2]["month"] == "2026-12" and d["months"][-2]["won_cents"] == 100
    assert d["months"][0]["month"] == "2026-02"
