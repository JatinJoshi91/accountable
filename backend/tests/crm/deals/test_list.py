from datetime import timedelta

import pytest


def names(res):
    return [i["name"] for i in res["items"]]


@pytest.fixture
def pipeline(api, today):
    acme, bolt = api.org("Acme"), api.org("Bolt")
    ada = api.contact("Ada", last_name="Lovelace")
    api.deal("Alpha", org_id=acme["id"], contact_id=ada["id"], value_cents=500_000,
             close_date=str(today + timedelta(days=10)), stage="proposal")
    api.deal("Bravo", org_id=bolt["id"], value_cents=100_000, close_date=str(today - timedelta(days=2)))
    api.deal("Charlie", org_id=bolt["id"], value_cents=300_000, close_date=str(today + timedelta(days=5)),
             stage="won")
    return {"acme": acme, "bolt": bolt, "ada": ada}


def test_search_fields(api, pipeline):
    assert names(api.get("/api/deals?q=alp")) == ["Alpha"]
    assert names(api.get("/api/deals?q=bolt")) == ["Bravo", "Charlie"]
    assert names(api.get("/api/deals?q=lovelace")) == ["Alpha"]


def test_filters(api, pipeline):
    assert names(api.get("/api/deals?stage=won")) == ["Charlie"]
    assert names(api.get(f"/api/deals?organization_id={pipeline['bolt']['id']}")) == ["Bravo", "Charlie"]
    assert names(api.get(f"/api/deals?contact_id={pipeline['ada']['id']}")) == ["Alpha"]
    assert names(api.get("/api/deals?late=true")) == ["Bravo"]
    assert names(api.get("/api/deals?late=false")) == ["Charlie", "Alpha"]


def test_default_sort_is_close_date(api, pipeline):
    assert names(api.get("/api/deals")) == ["Bravo", "Charlie", "Alpha"]


@pytest.mark.parametrize(
    ("sort", "asc"),
    [
        ("name", ["Alpha", "Bravo", "Charlie"]),
        ("organization_name", ["Alpha", "Bravo", "Charlie"]),
        ("stage", ["Bravo", "Alpha", "Charlie"]),
        ("value_cents", ["Bravo", "Charlie", "Alpha"]),
        ("probability", ["Bravo", "Alpha", "Charlie"]),
        ("expected_cents", ["Bravo", "Alpha", "Charlie"]),
        ("close_date", ["Bravo", "Charlie", "Alpha"]),
    ],
)
def test_sorts_both_ways(api, pipeline, sort, asc):
    assert names(api.get(f"/api/deals?sort={sort}&order=asc")) == asc
    desc = names(api.get(f"/api/deals?sort={sort}&order=desc"))
    if sort == "organization_name":
        assert desc == ["Bravo", "Charlie", "Alpha"]  # Bolt ties keep id order
    else:
        assert desc == list(reversed(asc))


def test_contact_sort(api, pipeline):
    assert names(api.get("/api/deals?sort=contact_name&order=desc"))[0] == "Alpha"


def test_row_fields(api, pipeline):
    alpha = api.get("/api/deals?q=alpha")["items"][0]
    assert alpha["organization_name"] == "Acme"
    assert alpha["contact_name"] == "Ada Lovelace"
    assert alpha["expected_cents"] == 250_000
    assert alpha["late"] is False
