def test_delete_keeps_activities(api, client):
    contact = api.contact()
    deal = api.deal("Big one", contact_id=contact["id"])
    api.move(deal["id"], "qualified", 0)
    a = api.activity(deal_id=deal["id"], follow_up_date="2026-12-01")
    assert api.get(f"/api/deals/{deal['id']}/delete-impact") == {"name": "Big one", "activities": 2}
    api.delete(f"/api/deals/{deal['id']}")
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    kept = api.get(f"/api/activities/{a['id']}")
    assert kept["deal_id"] is None and kept["contact_id"] == contact["id"]
    assert len(api.timeline("contacts", contact["id"])) == 2


def test_orphaned_activities_stay_on_the_dashboard(api):
    deal = api.deal()
    a = api.activity(deal_id=deal["id"], follow_up_date="2026-12-01")
    api.delete(f"/api/deals/{deal['id']}")
    dash = api.get("/api/dashboard")
    assert a["id"] in [x["id"] for x in dash["recent_activity"]]
    assert a["id"] in [x["id"] for x in dash["follow_ups"]["items"]]


def test_delete_impact_of_missing_deal_is_404(client):
    assert client.get("/api/deals/9/delete-impact").status_code == 404
