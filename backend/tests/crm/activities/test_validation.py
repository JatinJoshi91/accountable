def test_description_and_type_required(api, client, errors):
    c = api.contact()
    errs = errors(client.post("/api/activities", json={"contact_id": c["id"]}))
    assert {"type", "description"} <= set(errs)
    assert "description" in errors(
        client.post("/api/activities", json={"type": "note", "description": "  ", "contact_id": c["id"]})
    )


def test_stage_change_cannot_be_created_by_hand(api, client, errors):
    c = api.contact()
    res = client.post("/api/activities", json={"type": "stage_change", "description": "x", "contact_id": c["id"]})
    assert "type" in errors(res)


def test_stage_change_cannot_be_edited(api, client, errors):
    deal = api.deal()
    api.move(deal["id"], "qualified", 0)
    entry = api.timeline("deals", deal["id"])[0]
    assert entry["type"] == "stage_change"
    assert "type" in errors(client.patch(f"/api/activities/{entry['id']}", json={"description": "x"}))
    assert "type" in errors(client.patch(f"/api/activities/{entry['id']}", json={"follow_up_date": "2026-12-05"}))


def test_stage_change_has_no_follow_up(api):
    deal = api.deal()
    api.move(deal["id"], "qualified", 0)
    entry = api.timeline("deals", deal["id"])[0]
    assert entry["follow_up_date"] is None


def test_new_activity_needs_contact_or_deal(client, errors):
    assert "contact_id" in errors(client.post("/api/activities", json={"type": "note", "description": "x"}))


def test_linked_records_must_exist(client, errors):
    assert "contact_id" in errors(
        client.post("/api/activities", json={"type": "note", "description": "x", "contact_id": 9})
    )
    assert "deal_id" in errors(client.post("/api/activities", json={"type": "note", "description": "x", "deal_id": 9}))


def test_type_cannot_be_changed_to_stage_change(api, client, errors):
    a = api.activity(contact_id=api.contact()["id"])
    assert "type" in errors(client.patch(f"/api/activities/{a['id']}", json={"type": "stage_change"}))


def test_description_max_length(api, client, errors):
    c = api.contact()
    res = client.post("/api/activities", json={"type": "note", "description": "x" * 5001, "contact_id": c["id"]})
    assert "description" in errors(res)
