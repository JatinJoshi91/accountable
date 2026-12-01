"""The shared list contract, tested once through the organizations endpoint."""

import pytest

from accountable.listing import escape_like


@pytest.fixture
def orgs(api):
    names = ["beta", "Alpha", "Gamma", "delta", "Épicerie Ltd", "100% Fun", "under_score", "Zulu"]
    return [api.org(n) for n in names]


def names(res):
    return [i["name"] for i in res["items"]]


def test_response_shape_and_defaults(api, orgs):
    res = api.get("/api/organizations")
    assert set(res) == {"items", "total", "page", "page_size"}
    assert res["total"] == 8 and res["page"] == 1 and res["page_size"] == 25


def test_search_is_case_insensitive(api, orgs):
    assert names(api.get("/api/organizations?q=ALPHA")) == ["Alpha"]
    assert names(api.get("/api/organizations?q=gam")) == ["Gamma"]


def test_search_ignores_case_for_accented_letters(api, orgs):
    assert names(api.get("/api/organizations?q=%C3%A9picerie")) == ["Épicerie Ltd"]  # épicerie
    assert names(api.get("/api/organizations?q=%C3%89PICERIE")) == ["Épicerie Ltd"]  # ÉPICERIE


def test_wildcards_are_matched_literally(api, orgs):
    assert names(api.get("/api/organizations?q=%25")) == ["100% Fun"]
    assert names(api.get("/api/organizations?q=_")) == ["under_score"]


def test_blank_search_matches_everything(api, orgs):
    assert api.get("/api/organizations?q=%20%20")["total"] == 8


def test_escape_like():
    assert escape_like("a%b_c\\") == "a\\%b\\_c\\\\"


def test_sort_text_ignores_case(api, orgs):
    res = api.get("/api/organizations?sort=name&order=asc")
    assert names(res) == ["100% Fun", "Alpha", "beta", "delta", "Gamma", "under_score", "Zulu", "Épicerie Ltd"]
    desc = api.get("/api/organizations?sort=name&order=desc")
    assert names(desc) == list(reversed(names(res)))


def test_unknown_sort_falls_back_to_default(api, orgs):
    assert names(api.get("/api/organizations?sort=nope")) == names(api.get("/api/organizations?sort=name"))


def test_paging(api, orgs):
    p1 = api.get("/api/organizations?page_size=3&page=1")
    p3 = api.get("/api/organizations?page_size=3&page=3")
    assert p1["total"] == 8 and len(p1["items"]) == 3 and len(p3["items"]) == 2
    beyond = api.get("/api/organizations?page_size=3&page=9")
    assert beyond["items"] == [] and beyond["total"] == 8


def test_paging_limits(client):
    assert client.get("/api/organizations?page_size=101").status_code == 422
    assert client.get("/api/organizations?page_size=0").status_code == 422
    assert client.get("/api/organizations?page=0").status_code == 422
    assert client.get("/api/organizations?order=sideways").status_code == 422
    assert client.get("/api/organizations?page_size=100").status_code == 200


def test_ties_are_stable_across_pages(api):
    for i in range(10):
        api.org("Same", industry="X")
    seen = []
    for page in (1, 2, 3, 4):
        seen += [i["id"] for i in api.get(f"/api/organizations?sort=industry&page_size=3&page={page}")["items"]]
    assert seen == sorted(seen) and len(set(seen)) == 10
