def test_first_name_is_required(client, errors):
    assert "first_name" in errors(client.post("/api/contacts", json={}))
    assert "first_name" in errors(client.post("/api/contacts", json={"first_name": " "}))


def test_lengths(client, errors):
    assert "job_title" in errors(client.post("/api/contacts", json={"first_name": "A", "job_title": "x" * 201}))


def test_email_must_be_valid(client, errors):
    assert "email" in errors(client.post("/api/contacts", json={"first_name": "A", "email": "nope"}))
    assert client.post("/api/contacts", json={"first_name": "A", "email": "a@b.example"}).status_code == 201


def test_status_defaults_to_lead_and_must_be_known(api, client, errors):
    assert api.contact()["status"] == "lead"
    assert "status" in errors(client.post("/api/contacts", json={"first_name": "A", "status": "vip"}))


def test_organization_is_optional_but_must_exist(api, client, errors):
    assert api.contact()["organization_id"] is None
    assert "organization_id" in errors(client.post("/api/contacts", json={"first_name": "A", "organization_id": 99}))


def test_edit_can_remove_the_organization(api):
    org = api.org()
    c = api.contact(organization_id=org["id"])
    assert api.patch(f"/api/contacts/{c['id']}", {"organization_id": None})["organization_id"] is None


def test_edit_cannot_clear_first_name_or_status(api, client, errors):
    c = api.contact()
    assert "first_name" in errors(client.patch(f"/api/contacts/{c['id']}", json={"first_name": None}))
    assert "status" in errors(client.patch(f"/api/contacts/{c['id']}", json={"status": None}))


def test_full_name(api):
    assert api.contact("Ada", last_name="Lovelace")["name"] == "Ada Lovelace"
    assert api.contact("Cher")["name"] == "Cher"
