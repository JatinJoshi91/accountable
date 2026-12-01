from __future__ import annotations

from collections.abc import Iterator
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from accountable import clock, db

FIXED_NOW = datetime(2026, 11, 30, 10, 0, 0)
TODAY = FIXED_NOW.date()


@pytest.fixture(autouse=True)
def temp_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Path]:
    """Every test gets its own database file and a fixed clock."""
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    clock.freeze(FIXED_NOW)
    yield path
    clock.freeze(None)
    db.dispose_all()


@pytest.fixture
def empty_schema(temp_db: Path) -> None:
    """Creates the tables with no sample data, so the app won't seed on startup."""
    with db.write() as conn:
        db.create_schema(conn)


@pytest.fixture
def client(empty_schema: None) -> Iterator[TestClient]:
    """The app on an empty database."""
    from accountable.main import app

    with TestClient(app) as c:
        yield c


@pytest.fixture
def seeded_client(temp_db: Path) -> Iterator[TestClient]:
    """The app on a new database, which it seeds on startup."""
    from accountable.main import app

    with TestClient(app) as c:
        yield c


class Api:
    """Small helpers that create records through the API and fail loudly if they can't."""

    def __init__(self, client: TestClient) -> None:
        self.c = client

    def ok(self, method: str, path: str, json: Any = None, status: int | None = None) -> Any:
        res = self.c.request(method, path, json=json)
        expected = status or (201 if method == "POST" and not path.endswith("/move") else 200)
        assert res.status_code == expected, f"{method} {path}: {res.status_code} {res.text}"
        return res.json() if res.status_code != 204 else None

    def org(self, name: str = "Acme Ltd", **kw: Any) -> dict:
        return self.ok("POST", "/api/organizations", {"name": name, **kw})

    def contact(self, first_name: str = "Ada", **kw: Any) -> dict:
        return self.ok("POST", "/api/contacts", {"first_name": first_name, **kw})

    def deal(self, name: str = "Deal", org_id: int | None = None, **kw: Any) -> dict:
        if org_id is None:
            org_id = self.org()["id"]
        body = {
            "name": name,
            "organization_id": org_id,
            "value_cents": 1_000_000,
            "close_date": str(TODAY + timedelta(days=30)),
            **kw,
        }
        return self.ok("POST", "/api/deals", body)

    def activity(self, **kw: Any) -> dict:
        body = {"type": "note", "description": "Talked", **kw}
        return self.ok("POST", "/api/activities", body)

    def get(self, path: str) -> Any:
        return self.ok("GET", path)

    def patch(self, path: str, json: Any) -> Any:
        return self.ok("PATCH", path, json)

    def delete(self, path: str) -> None:
        self.ok("DELETE", path, status=204)

    def move(self, deal_id: int, stage: str, index: int) -> dict:
        return self.ok("POST", f"/api/deals/{deal_id}/move", {"stage": stage, "index": index})

    def column(self, stage: str) -> list[dict]:
        board = self.get("/api/pipeline")
        return next(c for c in board["columns"] if c["stage"] == stage)["deals"]

    def column_names(self, stage: str) -> list[str]:
        return [d["name"] for d in self.column(stage)]

    def timeline(self, kind: str, record_id: int) -> list[dict]:
        return self.get(f"/api/{kind}/{record_id}/timeline?page_size=100")["items"]


@pytest.fixture
def api(client: TestClient) -> Api:
    return Api(client)


def field_errors(res: Any) -> dict[str, str]:
    """Maps each field in a 422 response to its message."""
    assert res.status_code == 422, res.text
    return {e["loc"][-1]: e["msg"] for e in res.json()["detail"]}


@pytest.fixture
def errors():
    return field_errors


@pytest.fixture
def today() -> date:
    return TODAY
