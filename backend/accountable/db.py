"""Engine, shared table metadata, connections and transactions.

The SQLite PRAGMAs and the BEGIN statements below are the only SQL not written
with SQLAlchemy Core.
"""

from __future__ import annotations

import os
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import Connection, Engine, MetaData, create_engine, event

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = REPO_ROOT / "data" / "accountable.db"

metadata = MetaData()

_engines: dict[str, Engine] = {}


def db_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or DEFAULT_DB)


def _fold(value: object) -> object:
    return value.casefold() if isinstance(value, str) else value


def _configure(engine: Engine) -> None:
    @event.listens_for(engine, "connect")
    def on_connect(dbapi_connection, _record) -> None:  # noqa: ANN001
        # Let SQLAlchemy's "begin" event below control transactions, so that
        # schema changes are transactional too.
        dbapi_connection.isolation_level = None
        # SQLite's lower() only folds ASCII letters; this folds every alphabet.
        dbapi_connection.create_function("unicode_lower", 1, _fold, deterministic=True)
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=10000")
        cursor.close()

    @event.listens_for(engine, "begin")
    def on_begin(conn: Connection) -> None:
        if conn.get_execution_options().get("immediate"):
            conn.exec_driver_sql("BEGIN IMMEDIATE")
        else:
            conn.exec_driver_sql("BEGIN")


def get_engine() -> Engine:
    path = db_path()
    key = str(path)
    if key not in _engines:
        path.parent.mkdir(parents=True, exist_ok=True)
        engine = create_engine(f"sqlite:///{path}")
        _configure(engine)
        _engines[key] = engine
    return _engines[key]


def dispose_all() -> None:
    for engine in _engines.values():
        engine.dispose()
    _engines.clear()


@contextmanager
def read() -> Iterator[Connection]:
    with get_engine().connect() as conn:
        with conn.begin():
            yield conn


@contextmanager
def write() -> Iterator[Connection]:
    """A write transaction that takes SQLite's write lock up front."""
    with get_engine().connect() as raw:
        conn = raw.execution_options(immediate=True)
        with conn.begin():
            yield conn


def load_tables() -> None:
    """Import every feature's tables so they are registered on `metadata`."""
    from accountable.crm import tables  # noqa: F401


def create_schema(conn: Connection) -> None:
    load_tables()
    metadata.create_all(conn)


def has_schema(conn: Connection) -> bool:
    from sqlalchemy import inspect

    return inspect(conn).has_table("organizations")
