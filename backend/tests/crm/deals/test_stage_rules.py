from datetime import timedelta

import pytest

from accountable.crm.deals import service
from accountable.errors import field_error

DEFAULTS = {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0}


@pytest.mark.parametrize("stage", DEFAULTS)
def test_new_deal_takes_stage_default_probability(api, stage):
    assert api.deal(stage=stage)["probability"] == DEFAULTS[stage]


@pytest.mark.parametrize("stage", DEFAULTS)
def test_moving_sets_default_probability(api, stage):
    deal = api.deal(stage="new" if stage != "new" else "qualified")
    moved = api.move(deal["id"], stage, 0)["deal"]
    assert moved["probability"] == DEFAULTS[stage]


def test_hand_set_probability_survives_saves_until_stage_changes(api):
    deal = api.deal(probability=40)
    assert deal["probability"] == 40
    saved = api.patch(f"/api/deals/{deal['id']}", {"name": "Renamed"})
    assert saved["probability"] == 40
    saved = api.patch(f"/api/deals/{deal['id']}", {"probability": 60, "value_cents": 5})
    assert saved["probability"] == 60
    assert api.move(deal["id"], "new", 0)["deal"]["probability"] == 60  # reorder only
    assert api.move(deal["id"], "proposal", 0)["deal"]["probability"] == 50


def test_stage_change_adds_one_worded_entry_linked_to_deal_and_contact(api):
    contact = api.contact("Ada", last_name="Lovelace")
    deal = api.deal(stage="proposal", contact_id=contact["id"])
    api.move(deal["id"], "negotiation", 0)
    entries = api.timeline("deals", deal["id"])
    assert len(entries) == 1
    entry = entries[0]
    assert entry["type"] == "stage_change"
    assert entry["description"] == "Moved from Proposal to Negotiation"
    assert (entry["from_stage"], entry["to_stage"]) == ("proposal", "negotiation")
    assert entry["deal_id"] == deal["id"] and entry["contact_id"] == contact["id"]
    assert entry["occurred_at"] == "2026-11-30T10:00:00"
    assert [e["id"] for e in api.timeline("contacts", contact["id"])] == [entry["id"]]


def test_stage_change_from_the_form_adds_an_entry(api):
    deal = api.deal()
    api.patch(f"/api/deals/{deal['id']}", {"stage": "qualified"})
    assert api.timeline("deals", deal["id"])[0]["description"] == "Moved from New to Qualified"


def test_saving_without_stage_change_adds_no_entry(api):
    deal = api.deal()
    api.patch(f"/api/deals/{deal['id']}", {"stage": "new", "name": "Same stage"})
    assert api.timeline("deals", deal["id"]) == []


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_closing_sets_close_date_to_today(api, today, stage):
    deal = api.deal(close_date=str(today + timedelta(days=40)))
    assert api.move(deal["id"], stage, 0)["deal"]["close_date"] == str(today)


def test_reopening_keeps_close_date_and_customer(api, today):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"], close_date=str(today + timedelta(days=40)))
    api.move(deal["id"], "won", 0)
    reopened = api.move(deal["id"], "negotiation", 0)["deal"]
    assert reopened["close_date"] == str(today)
    assert reopened["probability"] == 75
    assert api.get(f"/api/contacts/{contact['id']}")["status"] == "customer"
    assert api.timeline("deals", deal["id"])[0]["description"] == "Moved from Won to Negotiation"


def test_won_makes_main_contact_a_customer(api):
    contact = api.contact(status="qualified")
    deal = api.deal(contact_id=contact["id"])
    api.move(deal["id"], "won", 0)
    assert api.get(f"/api/contacts/{contact['id']}")["status"] == "customer"


def test_lost_leaves_contact_status(api):
    contact = api.contact(status="qualified")
    deal = api.deal(contact_id=contact["id"])
    api.move(deal["id"], "lost", 0)
    assert api.get(f"/api/contacts/{contact['id']}")["status"] == "qualified"


def test_won_works_with_no_contact(api):
    deal = api.deal()
    moved = api.move(deal["id"], "won", 0)["deal"]
    assert moved["stage"] == "won" and moved["contact_id"] is None
    assert api.timeline("deals", deal["id"])[0]["contact_id"] is None


def test_won_uses_the_contact_saved_with_the_change(api):
    old, new = api.contact("Old"), api.contact("New")
    deal = api.deal(contact_id=old["id"])
    api.patch(f"/api/deals/{deal['id']}", {"stage": "won", "contact_id": new["id"]})
    assert api.get(f"/api/contacts/{new['id']}")["status"] == "customer"
    assert api.get(f"/api/contacts/{old['id']}")["status"] == "lead"


def test_probability_and_close_date_sent_with_stage_change_are_kept(api, today):
    deal = api.deal()
    saved = api.patch(
        f"/api/deals/{deal['id']}", {"stage": "won", "probability": 90, "close_date": "2026-11-15"}
    )
    assert saved["probability"] == 90 and saved["close_date"] == "2026-11-15"


def test_omitted_probability_and_close_date_follow_the_rules(api, today):
    deal = api.deal(probability=33)
    saved = api.patch(f"/api/deals/{deal['id']}", {"stage": "lost", "close_date": "2026-11-20"})
    assert saved["probability"] == 0 and saved["close_date"] == "2026-11-20"
    deal = api.deal(probability=33)
    saved = api.patch(f"/api/deals/{deal['id']}", {"stage": "won", "probability": 95})
    assert saved["probability"] == 95 and saved["close_date"] == str(today)


def test_null_probability_with_stage_change_takes_the_default(api):
    deal = api.deal(probability=33)
    saved = api.patch(f"/api/deals/{deal['id']}", {"stage": "proposal", "probability": None})
    assert saved["probability"] == 50


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_adding_a_closed_deal_has_no_entry_and_defaults_close_date(api, client, today, stage):
    contact = api.contact()
    org = api.org()
    res = client.post(
        "/api/deals",
        json={"name": "D", "organization_id": org["id"], "value_cents": 1, "stage": stage, "contact_id": contact["id"]},
    )
    deal = res.json()
    assert res.status_code == 201
    assert deal["close_date"] == str(today) and deal["probability"] == DEFAULTS[stage]
    assert api.timeline("deals", deal["id"]) == []
    status = api.get(f"/api/contacts/{contact['id']}")["status"]
    assert status == ("customer" if stage == "won" else "lead")


def test_added_closed_deal_keeps_a_chosen_close_date(api):
    assert api.deal(stage="won", close_date="2026-10-01")["close_date"] == "2026-10-01"


def test_failure_rolls_everything_back(api, monkeypatch):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])

    def broken_place(*_args, **_kwargs):
        raise field_error("index", "broken")

    monkeypatch.setattr(service, "_place", broken_place)
    res = api.c.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0})
    assert res.status_code == 422
    after = api.get(f"/api/deals/{deal['id']}")
    assert after["stage"] == "new" and after["probability"] == 10
    assert api.timeline("deals", deal["id"]) == []
    assert api.get(f"/api/contacts/{contact['id']}")["status"] == "lead"


def test_late_flag(api, today):
    late = api.deal(close_date=str(today - timedelta(days=1)))
    due_today = api.deal(close_date=str(today))
    assert late["late"] is True and due_today["late"] is False
    assert api.move(late["id"], "won", 0)["deal"]["late"] is False
