import pytest


@pytest.fixture
def board(api):
    """An organization with New holding A, B, C, D from the top (D added first)."""
    org = api.org()
    deals = {}
    for name in ["D", "C", "B", "A"]:
        deals[name] = api.deal(name, org_id=org["id"])
    return deals


def positions(api, stage):
    return [d["position"] for d in api.column(stage)]


def test_new_deals_go_to_the_top(api, board):
    assert api.column_names("new") == ["A", "B", "C", "D"]
    assert positions(api, "new") == [0, 1, 2, 3]


@pytest.mark.parametrize(
    ("name", "index", "expected"),
    [
        ("D", 0, ["D", "A", "B", "C"]),  # up to the top
        ("A", 3, ["B", "C", "D", "A"]),  # down to the end
        ("A", 2, ["B", "C", "A", "D"]),  # down to the middle
        ("D", 1, ["A", "D", "B", "C"]),  # up to the middle
        ("B", 1, ["A", "B", "C", "D"]),  # where it already is
    ],
)
def test_move_within_a_column(api, board, name, index, expected):
    api.move(board[name]["id"], "new", index)
    assert api.column_names("new") == expected
    assert positions(api, "new") == [0, 1, 2, 3]


def test_reordering_adds_no_entry_and_keeps_probability(api, board):
    api.patch(f"/api/deals/{board['A']['id']}", {"probability": 42})
    moved = api.move(board["A"]["id"], "new", 3)["deal"]
    assert moved["probability"] == 42
    assert api.timeline("deals", board["A"]["id"]) == []


@pytest.mark.parametrize(
    ("index", "expected"),
    [(0, ["B", "X", "Y"]), (1, ["X", "B", "Y"]), (2, ["X", "Y", "B"])],
)
def test_move_across_columns(api, board, index, expected):
    org = board["A"]["organization_id"]
    api.deal("Y", org_id=org, stage="qualified")
    api.deal("X", org_id=org, stage="qualified")
    api.move(board["B"]["id"], "qualified", index)
    assert api.column_names("qualified") == expected
    assert positions(api, "qualified") == [0, 1, 2]
    assert api.column_names("new") == ["A", "C", "D"]
    assert positions(api, "new") == [0, 1, 2]


def test_move_into_an_empty_column(api, board):
    api.move(board["C"]["id"], "negotiation", 0)
    assert api.column_names("negotiation") == ["C"]
    assert positions(api, "negotiation") == [0]


def test_out_of_range_index(api, board, errors):
    res = api.c.post(f"/api/deals/{board['A']['id']}/move", json={"stage": "proposal", "index": 1})
    assert "index" in errors(res)
    res = api.c.post(f"/api/deals/{board['A']['id']}/move", json={"stage": "new", "index": 4})
    assert "index" in errors(res)
    res = api.c.post(f"/api/deals/{board['A']['id']}/move", json={"stage": "new", "index": -1})
    assert "index" in errors(res)
    assert api.column_names("new") == ["A", "B", "C", "D"]


def test_stage_changed_from_the_form_goes_to_the_top(api, board):
    org = board["A"]["organization_id"]
    api.deal("X", org_id=org, stage="proposal")
    api.patch(f"/api/deals/{board['C']['id']}", {"stage": "proposal"})
    assert api.column_names("proposal") == ["C", "X"]
    assert positions(api, "new") == [0, 1, 2]


def test_no_gaps_after_delete(api, board):
    api.delete(f"/api/deals/{board['B']['id']}")
    assert api.column_names("new") == ["A", "C", "D"]
    assert positions(api, "new") == [0, 1, 2]


def test_move_returns_new_totals(api, board):
    result = api.move(board["A"]["id"], "won", 0)
    totals = result["board"]["totals"]
    assert totals["count"] == 3 and totals["value_cents"] == 3_000_000
    won = next(c for c in result["board"]["columns"] if c["stage"] == "won")
    assert won["count"] == 1
