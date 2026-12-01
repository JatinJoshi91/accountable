def deal_body(org_id, **kw):
    return {"name": "D", "organization_id": org_id, "value_cents": 100, "close_date": "2026-12-31", **kw}


def test_required_fields(api, client, errors):
    errs = errors(client.post("/api/deals", json={}))
    assert {"name", "organization_id", "value_cents"} <= set(errs)


def test_organization_required_on_create(client, errors):
    assert "organization_id" in errors(client.post("/api/deals", json=deal_body(None)))
    assert "organization_id" in errors(client.post("/api/deals", json=deal_body(99)))


def test_close_date_required_for_open_stages(api, client, errors):
    org = api.org()
    body = deal_body(org["id"])
    del body["close_date"]
    assert "close_date" in errors(client.post("/api/deals", json=body))


def test_value_and_probability_ranges(api, client, errors):
    org = api.org()
    assert "value_cents" in errors(client.post("/api/deals", json=deal_body(org["id"], value_cents=-1)))
    assert "probability" in errors(client.post("/api/deals", json=deal_body(org["id"], probability=101)))
    assert "probability" in errors(client.post("/api/deals", json=deal_body(org["id"], probability=-1)))
    assert client.post("/api/deals", json=deal_body(org["id"], value_cents=0, probability=0)).status_code == 201


def test_stage_must_be_known(api, client, errors):
    org = api.org()
    assert "stage" in errors(client.post("/api/deals", json=deal_body(org["id"], stage="maybe")))


def test_contact_must_exist(api, client, errors):
    org = api.org()
    assert "contact_id" in errors(client.post("/api/deals", json=deal_body(org["id"], contact_id=99)))


def test_edit_requires_organization_while_deal_has_one(api, client, errors):
    deal = api.deal()
    res = client.patch(f"/api/deals/{deal['id']}", json={"organization_id": None})
    assert "organization_id" in errors(res)


def test_orphaned_deal_saves_without_organization(api):
    org = api.org()
    deal = api.deal(org_id=org["id"])
    api.delete(f"/api/organizations/{org['id']}")
    saved = api.patch(f"/api/deals/{deal['id']}", {"name": "Renamed", "organization_id": None})
    assert saved["name"] == "Renamed" and saved["organization_id"] is None


def test_former_organization_name_is_read_only(api):
    deal = api.deal()
    saved = api.patch(f"/api/deals/{deal['id']}", {"former_organization_name": "Hacked"})
    assert saved["former_organization_name"] is None


def test_edit_cannot_clear_required_fields(api, client, errors):
    deal = api.deal()
    for field in ("name", "value_cents", "stage"):
        assert field in errors(client.patch(f"/api/deals/{deal['id']}", json={field: None}))
