def test_logged_on_a_deal_links_its_main_contact(api):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])
    a = api.activity(deal_id=deal["id"], type="call", description="Discovery call")
    assert a["contact_id"] == contact["id"] and a["deal_id"] == deal["id"]
    assert a["contact_name"] == "Ada" and a["deal_name"] == "Deal"


def test_logged_on_a_deal_with_no_contact(api):
    deal = api.deal()
    a = api.activity(deal_id=deal["id"])
    assert a["contact_id"] is None and a["deal_id"] == deal["id"]


def test_later_contact_change_leaves_history(api):
    first, second = api.contact("First"), api.contact("Second")
    deal = api.deal(contact_id=first["id"])
    a = api.activity(deal_id=deal["id"])
    api.patch(f"/api/deals/{deal['id']}", {"contact_id": second["id"]})
    assert api.get(f"/api/activities/{a['id']}")["contact_id"] == first["id"]
    assert api.activity(deal_id=deal["id"])["contact_id"] == second["id"]


def test_occurred_at_defaults_to_now(api):
    a = api.activity(contact_id=api.contact()["id"])
    assert a["occurred_at"] == "2026-11-30T10:00:00"


def test_occurred_at_is_kept_as_sent(api):
    a = api.activity(contact_id=api.contact()["id"], occurred_at="2026-11-29T15:30:00")
    assert a["occurred_at"] == "2026-11-29T15:30:00"


def test_edit(api):
    a = api.activity(contact_id=api.contact()["id"], follow_up_date="2026-12-03")
    saved = api.patch(
        f"/api/activities/{a['id']}",
        {"type": "email", "description": "Sent it", "occurred_at": "2026-11-28T09:00:00", "follow_up_date": None},
    )
    assert saved["type"] == "email" and saved["description"] == "Sent it"
    assert saved["occurred_at"] == "2026-11-28T09:00:00" and saved["follow_up_date"] is None


def test_mark_done(api):
    a = api.activity(contact_id=api.contact()["id"], follow_up_date="2026-11-20")
    assert a["overdue"] is True
    done = api.patch(f"/api/activities/{a['id']}", {"follow_up_done": True})
    assert done["follow_up_done"] is True and done["overdue"] is False
    undone = api.patch(f"/api/activities/{a['id']}", {"follow_up_done": False})
    assert undone["overdue"] is True


def test_delete(api, client):
    a = api.activity(contact_id=api.contact()["id"])
    api.delete(f"/api/activities/{a['id']}")
    assert client.get(f"/api/activities/{a['id']}").status_code == 404


def test_stage_change_entries_can_be_deleted(api):
    deal = api.deal()
    api.move(deal["id"], "qualified", 0)
    entry = api.timeline("deals", deal["id"])[0]
    api.delete(f"/api/activities/{entry['id']}")
    assert api.timeline("deals", deal["id"]) == []


def test_orphaned_activity_stays_editable(api):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])
    a = api.activity(deal_id=deal["id"], follow_up_date="2026-12-02")
    api.delete(f"/api/contacts/{contact['id']}")
    api.delete(f"/api/deals/{deal['id']}")
    orphan = api.get(f"/api/activities/{a['id']}")
    assert orphan["contact_id"] is None and orphan["deal_id"] is None
    saved = api.patch(f"/api/activities/{a['id']}", {"description": "Still here", "follow_up_done": True})
    assert saved["description"] == "Still here" and saved["follow_up_done"] is True


def test_overdue_and_upcoming_edges(api, today):
    from datetime import timedelta

    contact = api.contact()
    made = {}
    for days in (-1, 0, 7, 8):
        made[days] = api.activity(contact_id=contact["id"], follow_up_date=str(today + timedelta(days=days)))
    assert (made[-1]["overdue"], made[-1]["upcoming"]) == (True, False)
    assert (made[0]["overdue"], made[0]["upcoming"]) == (False, True)
    assert (made[7]["overdue"], made[7]["upcoming"]) == (False, True)
    assert (made[8]["overdue"], made[8]["upcoming"]) == (False, False)
    overdue = api.get("/api/activities?follow_up=overdue")["items"]
    upcoming = api.get("/api/activities?follow_up=upcoming")["items"]
    assert [a["id"] for a in overdue] == [made[-1]["id"]]
    assert [a["id"] for a in upcoming] == [made[0]["id"], made[7]["id"]]


def test_list_filters(api):
    c1, c2 = api.contact("One"), api.contact("Two")
    deal = api.deal(contact_id=c1["id"])
    a1 = api.activity(contact_id=c1["id"])
    a2 = api.activity(deal_id=deal["id"])
    api.activity(contact_id=c2["id"])
    by_contact = api.get(f"/api/activities?contact_id={c1['id']}")["items"]
    assert {a["id"] for a in by_contact} == {a1["id"], a2["id"]}
    by_deal = api.get(f"/api/activities?deal_id={deal['id']}")["items"]
    assert [a["id"] for a in by_deal] == [a2["id"]]
    assert api.get("/api/activities")["total"] == 3
