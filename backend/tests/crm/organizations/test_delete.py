def test_delete_keeps_contacts_and_deals_and_copies_the_name(api, client):
    org = api.org("Acme Ltd")
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(org_id=org["id"], contact_id=contact["id"])
    impact = api.get(f"/api/organizations/{org['id']}/delete-impact")
    assert impact == {"name": "Acme Ltd", "contacts": 1, "deals": 1}
    api.delete(f"/api/organizations/{org['id']}")
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    kept_contact = api.get(f"/api/contacts/{contact['id']}")
    kept_deal = api.get(f"/api/deals/{deal['id']}")
    assert kept_contact["organization_id"] is None
    assert kept_deal["organization_id"] is None
    assert kept_deal["former_organization_name"] == "Acme Ltd"
    assert kept_deal["contact_id"] == contact["id"]


def test_orphaned_deal_still_found_by_its_former_name(api):
    org = api.org("Acme Ltd")
    api.deal("Big one", org_id=org["id"])
    api.delete(f"/api/organizations/{org['id']}")
    assert [d["name"] for d in api.get("/api/deals?q=acme")["items"]] == ["Big one"]


def test_orphaned_activities_stay_in_recent_activity_and_follow_ups(api):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    a = api.activity(contact_id=contact["id"], follow_up_date="2026-12-01")
    api.delete(f"/api/organizations/{org['id']}")
    dash = api.get("/api/dashboard")
    assert a["id"] in [x["id"] for x in dash["recent_activity"]]
    assert a["id"] in [x["id"] for x in dash["follow_ups"]["items"]]


def test_counts_for_empty_organization(api):
    org = api.org("Empty")
    assert api.get(f"/api/organizations/{org['id']}/delete-impact") == {"name": "Empty", "contacts": 0, "deals": 0}
