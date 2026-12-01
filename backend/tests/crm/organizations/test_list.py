def names(res):
    return [i["name"] for i in res["items"]]


def test_search_fields(api):
    api.org("Acme", website="https://acme.example", industry="Retail")
    api.org("Bolt", website="https://zap.example", industry="Software")
    assert names(api.get("/api/organizations?q=zap")) == ["Bolt"]
    assert names(api.get("/api/organizations?q=retail")) == ["Acme"]
    assert names(api.get("/api/organizations?q=bol")) == ["Bolt"]


def test_counts_and_open_value(api):
    org = api.org("Acme")
    api.contact(organization_id=org["id"])
    api.contact(organization_id=org["id"])
    api.deal(org_id=org["id"], value_cents=1000)
    api.deal(org_id=org["id"], value_cents=2000, stage="proposal")
    api.deal(org_id=org["id"], value_cents=5000, stage="won")
    row = api.get("/api/organizations")["items"][0]
    assert row["contact_count"] == 2
    assert row["deal_count"] == 3
    assert row["open_deal_count"] == 2
    assert row["open_value_cents"] == 3000


def test_sorts(api):
    a = api.org("A", industry="Retail", website="https://z.example")
    b = api.org("B", industry="Banking", website="https://a.example")
    c = api.org("C")
    api.contact(organization_id=b["id"])
    api.deal(org_id=a["id"], value_cents=10)
    api.deal(org_id=a["id"], value_cents=10)
    api.deal(org_id=c["id"], value_cents=500)
    assert names(api.get("/api/organizations")) == ["A", "B", "C"]  # default: name
    assert names(api.get("/api/organizations?sort=industry&order=asc")) == ["C", "B", "A"]
    assert names(api.get("/api/organizations?sort=industry&order=desc")) == ["A", "B", "C"]
    assert names(api.get("/api/organizations?sort=website&order=asc")) == ["C", "B", "A"]
    assert names(api.get("/api/organizations?sort=contact_count&order=desc")) == ["B", "A", "C"]
    assert names(api.get("/api/organizations?sort=open_deal_count&order=desc")) == ["A", "C", "B"]
    assert names(api.get("/api/organizations?sort=open_value_cents&order=desc")) == ["C", "A", "B"]
    assert names(api.get("/api/organizations?sort=open_value_cents&order=asc")) == ["B", "A", "C"]
