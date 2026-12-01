"""The shared list contract: search, sort and paging parameters, query building
and the `{ items, total, page, page_size }` response."""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from typing import Any, Literal

from fastapi import Query
from pydantic import BaseModel
from sqlalchemy import ColumnElement, Connection, Select, func, or_, select

DEFAULT_PAGE_SIZE = 25
MAX_PAGE_SIZE = 100


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int


@dataclass(frozen=True)
class ListParams:
    q: str | None = None
    sort: str | None = None
    order: Literal["asc", "desc"] | None = None
    page: int = 1
    page_size: int = DEFAULT_PAGE_SIZE


def list_params(
    q: str | None = Query(None, max_length=200),
    sort: str | None = Query(None),
    order: Literal["asc", "desc"] | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(DEFAULT_PAGE_SIZE, ge=1, le=MAX_PAGE_SIZE),
) -> ListParams:
    return ListParams(q=q, sort=sort, order=order, page=page, page_size=page_size)


def fold(expr: ColumnElement[Any]) -> ColumnElement[Any]:
    """Case-folds text for any alphabet (registered on each connection in db.py)."""
    return func.unicode_lower(expr)


def escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def search_clause(q: str | None, fields: Sequence[ColumnElement[Any]]) -> ColumnElement[bool] | None:
    """Matches when any field contains the search term, ignoring case."""
    term = (q or "").strip()
    if not term:
        return None
    pattern = f"%{escape_like(term.casefold())}%"
    return or_(*[fold(f).like(pattern, escape="\\") for f in fields])


@dataclass(frozen=True)
class Sort:
    """A sortable column. Text columns are compared case-insensitively."""

    expr: ColumnElement[Any]
    text: bool = False
    default_order: Literal["asc", "desc"] = "asc"


def paginate[T](
    conn: Connection,
    query: Select[Any],
    *,
    params: ListParams,
    sorts: Mapping[str, Sort],
    default_sort: str,
    id_column: ColumnElement[Any],
    to_item: Callable[[Any], T],
) -> Page[T]:
    """Counts the rows of `query`, then returns one sorted page of them.

    An unknown sort column falls back to the default. Ties are broken by id, so
    paging through equal values is stable.
    """
    sort = sorts.get(params.sort or "", sorts[default_sort])
    order = params.order or sort.default_order
    key = fold(sort.expr) if sort.text else sort.expr
    ordering = [key.desc() if order == "desc" else key.asc(), id_column.asc()]

    total = conn.execute(select(func.count()).select_from(query.order_by(None).subquery())).scalar_one()
    rows = conn.execute(
        query.order_by(*ordering).limit(params.page_size).offset((params.page - 1) * params.page_size)
    ).all()
    return Page[T](
        items=[to_item(r) for r in rows],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )
