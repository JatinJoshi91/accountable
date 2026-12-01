def test_newest_first_and_paged(api):
    contact = api.contact()
    ids = [
        api.activity(contact_id=contact["id"], occurred_at=f"2026-11-{day:02d}T09:00:00")["id"]
        for day in range(1, 26)
    ]
    page1 = api.get(f"/api/contacts/{contact['id']}/timeline")
    assert page1["total"] == 25 and page1["page_size"] == 20
    assert [a["id"] for a in page1["items"]] == list(reversed(ids))[:20]
    page2 = api.get(f"/api/contacts/{contact['id']}/timeline?page=2")
    assert [a["id"] for a in page2["items"]] == list(reversed(ids))[20:]


def test_same_time_newest_added_first(api):
    contact = api.contact()
    a = api.activity(contact_id=contact["id"], occurred_at="2026-11-01T09:00:00")
    b = api.activity(contact_id=contact["id"], occurred_at="2026-11-01T09:00:00")
    assert [x["id"] for x in api.timeline("contacts", contact["id"])] == [b["id"], a["id"]]


def test_deal_activity_appears_on_its_contact(api):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])
    a = api.activity(deal_id=deal["id"])
    assert [x["id"] for x in api.timeline("contacts", contact["id"])] == [a["id"]]
    assert [x["id"] for x in api.timeline("deals", deal["id"])] == [a["id"]]


def test_organization_timeline_combines_both_routes_without_duplicates(api):
    org, other = api.org("Acme"), api.org("Other")
    contact = api.contact(organization_id=org["id"])
    outsider = api.contact("Out", organization_id=other["id"])
    deal = api.deal(org_id=org["id"], contact_id=outsider["id"])
    own_deal = api.deal(org_id=org["id"], contact_id=contact["id"])
    via_contact = api.activity(contact_id=contact["id"], occurred_at="2026-11-01T09:00:00")
    via_deal = api.activity(deal_id=deal["id"], occurred_at="2026-11-02T09:00:00")
    both = api.activity(deal_id=own_deal["id"], occurred_at="2026-11-03T09:00:00")
    api.activity(contact_id=outsider["id"])  # not this organization's
    ids = [x["id"] for x in api.timeline("organizations", org["id"])]
    assert ids == [both["id"], via_deal["id"], via_contact["id"]]


def test_timeline_of_missing_record_is_404(client):
    for kind in ("organizations", "contacts", "deals"):
        assert client.get(f"/api/{kind}/9/timeline").status_code == 404
