from datetime import timedelta


def test_cards_in_order_with_column_and_open_totals(api, today):
    org = api.org("Acme")
    api.deal("N2", org_id=org["id"], value_cents=10_000)
    api.deal("N1", org_id=org["id"], value_cents=20_001)
    api.deal("P1", org_id=org["id"], value_cents=40_000, stage="proposal", probability=33)
    api.deal("W1", org_id=org["id"], value_cents=99_000, stage="won")
    api.deal("L1", org_id=org["id"], value_cents=77_000, stage="lost")
    board = api.get("/api/pipeline")
    cols = {c["stage"]: c for c in board["columns"]}
    assert [c["stage"] for c in board["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert [d["name"] for d in cols["new"]["deals"]] == ["N1", "N2"]
    assert cols["new"]["count"] == 2 and cols["new"]["value_cents"] == 30_001
    # 20_001 * 10% = 2000.1 -> 2000; 10_000 * 10% = 1000
    assert cols["new"]["expected_cents"] == 3_000
    assert cols["new"]["label"] == "New" and cols["new"]["probability"] == 10
    assert cols["proposal"]["expected_cents"] == 13_200
    assert cols["qualified"]["count"] == 0 and cols["qualified"]["deals"] == []
    assert cols["won"]["value_cents"] == 99_000 and cols["lost"]["count"] == 1
    assert board["totals"] == {"count": 3, "value_cents": 70_001, "expected_cents": 16_200, "late": 0}


def test_expected_rounds_half_up_to_the_cent(api):
    api.deal("Half", value_cents=5, probability=10)  # 0.5 cents -> 1
    api.deal("Under", value_cents=4, probability=10)  # 0.4 cents -> 0
    totals = api.get("/api/pipeline")["totals"]
    assert totals["expected_cents"] == 1


def test_late_edges(api, today):
    yesterday = api.deal("Yesterday", close_date=str(today - timedelta(days=1)))
    api.deal("Today", close_date=str(today))
    api.deal("Closed late", close_date=str(today - timedelta(days=9)), stage="lost")
    api.deal("Won", close_date=str(today - timedelta(days=9)), stage="won")
    board = api.get("/api/pipeline")
    late = {d["name"]: d["late"] for c in board["columns"] for d in c["deals"]}
    assert late == {"Yesterday": True, "Today": False, "Closed late": False, "Won": False}
    assert board["totals"]["late"] == 1
    api.move(yesterday["id"], "won", 0)
    assert api.get("/api/pipeline")["totals"]["late"] == 0


def test_move_returns_new_totals(api):
    deal = api.deal(value_cents=10_000)
    result = api.move(deal["id"], "negotiation", 0)
    neg = next(c for c in result["board"]["columns"] if c["stage"] == "negotiation")
    assert neg["count"] == 1 and neg["expected_cents"] == 7_500
    assert result["board"]["totals"]["expected_cents"] == 7_500
    assert result["deal"]["stage"] == "negotiation"
