import pytest


def names(res):
    return [i["name"] for i in res["items"]]


@pytest.fixture
def people(api):
    acme = api.org("Acme")
    api.contact("Ada", last_name="Lovelace", email="ada@calc.example", phone="+1 555 0101",
                job_title="Engineer", organization_id=acme["id"], status="customer")
    api.contact("Bob", last_name="Builder", email="bob@build.example", phone="+1 555 0202",
                job_title="Foreman", status="qualified")
    api.contact("Cleo", last_name="Patra", status="lead")
    api.contact("Dan", status="lead")


def test_search_fields(api, people):
    assert names(api.get("/api/contacts?q=lovelace")) == ["Ada Lovelace"]
    assert names(api.get("/api/contacts?q=ada lov")) == ["Ada Lovelace"]
    assert names(api.get("/api/contacts?q=build.example")) == ["Bob Builder"]
    assert names(api.get("/api/contacts?q=0202")) == ["Bob Builder"]
    assert names(api.get("/api/contacts?q=foreman")) == ["Bob Builder"]
    assert names(api.get("/api/contacts?q=ACME")) == ["Ada Lovelace"]


def test_status_filter(api, people, client):
    assert names(api.get("/api/contacts?status=lead")) == ["Cleo Patra", "Dan"]
    assert names(api.get("/api/contacts?status=customer")) == ["Ada Lovelace"]
    assert names(api.get("/api/contacts?status=qualified&q=bob")) == ["Bob Builder"]
    assert client.get("/api/contacts?status=vip").status_code == 422


def test_sorts(api, people):
    assert names(api.get("/api/contacts")) == ["Ada Lovelace", "Bob Builder", "Cleo Patra", "Dan"]
    assert names(api.get("/api/contacts?sort=name&order=desc")) == ["Dan", "Cleo Patra", "Bob Builder", "Ada Lovelace"]
    assert names(api.get("/api/contacts?sort=organization_name&order=desc"))[0] == "Ada Lovelace"
    assert names(api.get("/api/contacts?sort=job_title&order=desc"))[:2] == ["Bob Builder", "Ada Lovelace"]
    assert names(api.get("/api/contacts?sort=email&order=desc"))[:2] == ["Bob Builder", "Ada Lovelace"]
    assert names(api.get("/api/contacts?sort=phone&order=desc"))[:2] == ["Bob Builder", "Ada Lovelace"]
    assert names(api.get("/api/contacts?sort=status&order=asc")) == ["Ada Lovelace", "Cleo Patra", "Dan", "Bob Builder"]


def test_organization_name_in_rows(api, people):
    row = api.get("/api/contacts?q=ada")["items"][0]
    assert row["organization_name"] == "Acme"
