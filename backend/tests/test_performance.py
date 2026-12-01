"""With 5,000 organizations and contacts, 500 deals and 5,000 activities, list,
dashboard and pipeline responses stay under 500ms."""

import random
import time
from datetime import datetime, timedelta

import pytest
from sqlalchemy import insert

from accountable import db
from accountable.crm.deals.stages import DEFAULT_PROBABILITY, STAGES

LIMIT_SECONDS = 0.5
NOW = datetime(2026, 11, 30, 10, 0)


@pytest.fixture
def big(client):
    from accountable.crm.tables import activities, contacts, deals, organizations

    rng = random.Random(1)
    with db.write() as conn:
        conn.execute(
            insert(organizations),
            [
                {"name": f"Company {i:05d}", "website": f"https://c{i}.example", "industry": f"Industry {i % 9}",
                 "created_at": NOW, "updated_at": NOW}
                for i in range(5000)
            ],
        )
        conn.execute(
            insert(contacts),
            [
                {"first_name": f"First{i}", "last_name": f"Last{i}", "email": f"p{i}@c.example",
                 "phone": f"+1 555 {i:04d}", "job_title": "Buyer", "organization_id": rng.randint(1, 5000),
                 "status": rng.choice(["lead", "qualified", "customer"]), "created_at": NOW, "updated_at": NOW}
                for i in range(5000)
            ],
        )
        position = dict.fromkeys(STAGES, 0)
        rows = []
        for i in range(500):
            stage = STAGES[i % 6]
            rows.append(
                {"name": f"Deal {i}", "organization_id": rng.randint(1, 5000), "contact_id": rng.randint(1, 5000),
                 "stage": stage, "value_cents": rng.randint(1, 10_000_000), "probability": DEFAULT_PROBABILITY[stage],
                 "close_date": (NOW - timedelta(days=rng.randint(-120, 360))).date(), "position": position[stage],
                 "created_at": NOW - timedelta(days=rng.randint(0, 360)), "updated_at": NOW}
            )
            position[stage] += 1
        conn.execute(insert(deals), rows)
        conn.execute(
            insert(activities),
            [
                {"type": "note", "description": f"Note {i}", "contact_id": rng.randint(1, 5000),
                 "deal_id": rng.randint(1, 500), "occurred_at": NOW - timedelta(minutes=i * 50),
                 "follow_up_date": (NOW + timedelta(days=rng.randint(-20, 20))).date() if i % 10 == 0 else None,
                 "follow_up_done": False, "created_at": NOW, "updated_at": NOW}
                for i in range(5000)
            ],
        )
    return client


PATHS = [
    "/api/organizations",
    "/api/organizations?sort=open_value_cents&order=desc",
    "/api/organizations?q=company 04&page=3",
    "/api/contacts",
    "/api/contacts?q=last49&sort=organization_name",
    "/api/contacts?status=customer&page=20",
    "/api/deals",
    "/api/deals?sort=expected_cents&order=desc&q=deal",
    "/api/deals?late=true",
    "/api/activities",
    "/api/activities?follow_up=overdue",
    "/api/organizations/42/timeline",
    "/api/contacts/42/timeline",
    "/api/deals/42/timeline",
    "/api/pipeline",
    "/api/dashboard",
]


@pytest.mark.parametrize("path", PATHS)
def test_response_time(big, path):
    big.get(path)  # warm up
    start = time.perf_counter()
    res = big.get(path)
    elapsed = time.perf_counter() - start
    assert res.status_code == 200
    assert elapsed < LIMIT_SECONDS, f"{path} took {elapsed * 1000:.0f}ms"


def test_move_on_a_full_board(big):
    start = time.perf_counter()
    res = big.post("/api/deals/1/move", json={"stage": "proposal", "index": 40})
    elapsed = time.perf_counter() - start
    assert res.status_code == 200
    assert elapsed < LIMIT_SECONDS, f"move took {elapsed * 1000:.0f}ms"
