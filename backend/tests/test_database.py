import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select

from accountable import db, seed


def count(table_name: str) -> int:
    db.load_tables()
    table = db.metadata.tables[table_name]
    with db.read() as conn:
        return conn.execute(select(func.count()).select_from(table)).scalar_one()


def restart():
    """A fresh app process: new engines, then startup again."""
    from accountable.main import app

    db.dispose_all()
    return TestClient(app)


def test_new_file_is_seeded(seeded_client, temp_db):
    assert temp_db.exists()
    assert seeded_client.get("/api/organizations").json()["total"] == 25


def test_existing_data_is_not_reseeded(seeded_client):
    seeded_client.post("/api/organizations", json={"name": "Mine"})
    with restart() as c:
        assert c.get("/api/organizations").json()["total"] == 26


def test_emptied_data_is_not_reseeded(seeded_client):
    from accountable.crm.tables import activities, contacts, deals, organizations

    with db.write() as conn:
        for t in (activities, deals, contacts, organizations):
            conn.execute(delete(t))
    with restart() as c:
        assert c.get("/api/organizations").json()["total"] == 0


def test_changes_survive_a_restart(client):
    org = client.post("/api/organizations", json={"name": "Kept"}).json()
    client.patch(f"/api/organizations/{org['id']}", json={"industry": "Retail"})
    with restart() as c:
        assert c.get(f"/api/organizations/{org['id']}").json()["industry"] == "Retail"


def test_foreign_keys_and_wal_are_on(client):
    with db.read() as conn:
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
        assert conn.exec_driver_sql("PRAGMA journal_mode").scalar() == "wal"


def test_reset_works_with_an_open_connection(seeded_client):
    seeded_client.post("/api/organizations", json={"name": "Temporary"})
    with db.get_engine().connect() as other:
        other.exec_driver_sql("SELECT count(*) FROM organizations").scalar()  # held open
        seed.reset()
    assert count("organizations") == 25
    assert seeded_client.get("/api/organizations?q=Temporary").json()["total"] == 0


def test_failed_reset_leaves_data_unchanged(client, monkeypatch):
    client.post("/api/organizations", json={"name": "Precious"})

    def broken(_conn):
        raise RuntimeError("disk full")

    monkeypatch.setattr(seed, "load", broken)
    with pytest.raises(RuntimeError):
        seed.reset()
    assert client.get("/api/organizations").json()["items"][0]["name"] == "Precious"


def test_failed_first_start_leaves_no_empty_database(temp_db, monkeypatch):
    def broken(_conn):
        raise RuntimeError("boom")

    monkeypatch.setattr(seed, "load", broken)
    with pytest.raises(RuntimeError):
        seed.ensure_database()
    with db.read() as conn:
        assert not db.has_schema(conn)
    monkeypatch.undo()
    seed.ensure_database()
    assert count("organizations") == 25


def test_seed_command(temp_db, capsys):
    seed.main(["--reset"])
    assert "25 organizations, 60 contacts, 40 deals, 150 activities" in capsys.readouterr().out
    assert count("deals") == 40
