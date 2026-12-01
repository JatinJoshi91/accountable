def test_delete_keeps_deals_and_activities(api, client):
    contact = api.contact("Ada", last_name="Lovelace")
    deal = api.deal(contact_id=contact["id"])
    a = api.activity(deal_id=deal["id"])
    b = api.activity(contact_id=contact["id"])
    impact = api.get(f"/api/contacts/{contact['id']}/delete-impact")
    assert impact == {"name": "Ada Lovelace", "deals": 1, "activities": 2}
    api.delete(f"/api/contacts/{contact['id']}")
    assert client.get(f"/api/contacts/{contact['id']}").status_code == 404
    assert api.get(f"/api/deals/{deal['id']}")["contact_id"] is None
    assert api.get(f"/api/activities/{a['id']}")["deal_id"] == deal["id"]
    assert api.get(f"/api/activities/{a['id']}")["contact_id"] is None
    assert api.get(f"/api/activities/{b['id']}")["contact_id"] is None


def test_orphaned_deal_still_saves(api):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])
    api.delete(f"/api/contacts/{contact['id']}")
    assert api.patch(f"/api/deals/{deal['id']}", {"name": "Still fine"})["name"] == "Still fine"
    assert api.move(deal["id"], "won", 0)["deal"]["stage"] == "won"


def test_orphaned_activities_stay_on_the_dashboard(api):
    contact = api.contact()
    a = api.activity(contact_id=contact["id"], follow_up_date="2026-11-25")
    api.delete(f"/api/contacts/{contact['id']}")
    dash = api.get("/api/dashboard")
    assert a["id"] in [x["id"] for x in dash["recent_activity"]]
    item = next(x for x in dash["follow_ups"]["items"] if x["id"] == a["id"])
    assert item["overdue"] is True and item["contact_id"] is None
