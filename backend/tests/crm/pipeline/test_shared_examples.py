"""The same stage and totals examples the frontend's optimistic board is tested with."""

import json
from datetime import date, datetime

import pytest

from accountable import clock
from accountable.db import REPO_ROOT

EXAMPLES = json.loads((REPO_ROOT / "frontend/src/features/pipeline/board-examples.json").read_text())


@pytest.mark.parametrize("example", EXAMPLES["examples"], ids=lambda e: f"{e['move']['deal']}-to-{e['move']['stage']}")
def test_example(api, example):
    clock.freeze(datetime.combine(date.fromisoformat(EXAMPLES["today"]), datetime.min.time()).replace(hour=10))
    org = api.org()
    ids = {}
    for d in EXAMPLES["deals"]:
        made = api.deal(d["name"], org_id=org["id"], stage=d["stage"], value_cents=d["value_cents"],
                        probability=d["probability"], close_date=d["close_date"])
        ids[d["name"]] = made["id"]
    move = example["move"]
    result = api.move(ids[move["deal"]], move["stage"], move["index"])
    assert {k: result["deal"][k] for k in example["deal"]} == example["deal"]
    assert result["board"]["totals"] == example["totals"]
    board = {c["stage"]: c for c in api.get("/api/pipeline")["columns"]}
    for stage, expected in example["columns"].items():
        col = board[stage]
        assert [d["name"] for d in col["deals"]] == expected["names"]
        assert (col["count"], col["value_cents"], col["expected_cents"]) == (
            expected["count"], expected["value_cents"], expected["expected_cents"],
        )
