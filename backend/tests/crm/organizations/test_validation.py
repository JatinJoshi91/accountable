def test_name_is_required(client, errors):
    assert "name" in errors(client.post("/api/organizations", json={}))
    assert "name" in errors(client.post("/api/organizations", json={"name": "   "}))


def test_name_max_length(client, errors):
    assert "name" in errors(client.post("/api/organizations", json={"name": "x" * 201}))
    assert client.post("/api/organizations", json={"name": "x" * 200}).status_code == 201


def test_website_must_be_a_web_address(client, errors):
    assert "website" in errors(client.post("/api/organizations", json={"name": "A", "website": "not a url"}))


def test_website_without_scheme_gets_https(api):
    assert api.org(website="acme.example")["website"] == "https://acme.example"


def test_blank_optional_fields_are_stored_as_empty(api):
    org = api.org(website="", industry="  ", notes="")
    assert org["website"] is None and org["industry"] is None and org["notes"] is None


def test_edit_cannot_clear_the_name(api, client, errors):
    org = api.org()
    assert "name" in errors(client.patch(f"/api/organizations/{org['id']}", json={"name": None}))
    assert "name" in errors(client.patch(f"/api/organizations/{org['id']}", json={"name": ""}))


def test_edit_changes_only_sent_fields(api):
    org = api.org(industry="Retail", notes="Hello")
    updated = api.patch(f"/api/organizations/{org['id']}", {"industry": "Software"})
    assert updated["industry"] == "Software" and updated["notes"] == "Hello"


def test_missing_organization_is_404(client):
    assert client.get("/api/organizations/999").status_code == 404
    assert client.patch("/api/organizations/999", json={"name": "X"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404
