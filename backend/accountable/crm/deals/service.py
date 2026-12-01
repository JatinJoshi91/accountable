"""Deals: records, stage rules, probability, positions and moves, late, delete."""

from __future__ import annotations

from typing import Any

from sqlalchemy import (
    ColumnElement,
    Connection,
    and_,
    bindparam,
    case,
    delete,
    func,
    insert,
    select,
    update,
)

from accountable import clock
from accountable.crm.activities import service as activities_service
from accountable.crm.activities.tables import activities
from accountable.crm.contacts import service as contacts_service
from accountable.crm.contacts.tables import contacts
from accountable.crm.deals.models import Deal, DealCreate, DealDeleteImpact, DealUpdate
from accountable.crm.deals.stages import CLOSED_STAGES, DEFAULT_PROBABILITY, OPEN_STAGES, STAGES
from accountable.crm.deals.tables import deals
from accountable.crm.organizations import service as organizations_service
from accountable.crm.organizations.tables import organizations
from accountable.errors import field_error, not_found
from accountable.listing import ListParams, Page, Sort, paginate, search_clause


def late_expr() -> ColumnElement[bool]:
    return and_(deals.c.stage.in_(OPEN_STAGES), deals.c.close_date < clock.today())


def expected_expr() -> ColumnElement[int]:
    """Matches stages.expected_cents: value times probability, rounded half up to the cent."""
    return (deals.c.value_cents * deals.c.probability + 50) // 100


def stage_order_expr() -> ColumnElement[int]:
    return case({s: i for i, s in enumerate(STAGES)}, value=deals.c.stage)


def _query():
    org_name = organizations.c.name.label("organization_name")
    contact_name = contacts_service.full_name().label("contact_name")
    expected = expected_expr().label("expected_cents")
    query = (
        select(deals, org_name, contact_name, expected, late_expr().label("late"))
        .outerjoin(organizations, organizations.c.id == deals.c.organization_id)
        .outerjoin(contacts, contacts.c.id == deals.c.contact_id)
    )
    sorts = {
        "name": Sort(deals.c.name, text=True),
        "organization_name": Sort(func.coalesce(org_name, deals.c.former_organization_name), text=True),
        "contact_name": Sort(contact_name, text=True),
        "stage": Sort(stage_order_expr()),
        "value_cents": Sort(deals.c.value_cents, default_order="desc"),
        "probability": Sort(deals.c.probability, default_order="desc"),
        "expected_cents": Sort(expected, default_order="desc"),
        "close_date": Sort(deals.c.close_date),
        "created_at": Sort(deals.c.created_at, default_order="desc"),
    }
    return query, sorts


def _to_item(row: Any) -> Deal:
    return Deal.model_validate(row._mapping)


def list_deals(
    conn: Connection,
    params: ListParams,
    *,
    stage: str | None = None,
    organization_id: int | None = None,
    contact_id: int | None = None,
    late: bool | None = None,
) -> Page[Deal]:
    query, sorts = _query()
    clause = search_clause(
        params.q,
        [
            deals.c.name,
            func.coalesce(organizations.c.name, deals.c.former_organization_name),
            contacts_service.full_name(),
        ],
    )
    if clause is not None:
        query = query.where(clause)
    if stage is not None:
        query = query.where(deals.c.stage == stage)
    if organization_id is not None:
        query = query.where(deals.c.organization_id == organization_id)
    if contact_id is not None:
        query = query.where(deals.c.contact_id == contact_id)
    if late is not None:
        query = query.where(late_expr() if late else ~late_expr())
    return paginate(
        conn,
        query,
        params=params,
        sorts=sorts,
        default_sort="close_date",
        id_column=deals.c.id,
        to_item=_to_item,
    )


def all_deals(conn: Connection) -> list[Deal]:
    """Every deal, by stage and position. Used by the pipeline board."""
    query, _ = _query()
    rows = conn.execute(query.order_by(stage_order_expr(), deals.c.position, deals.c.id)).all()
    return [_to_item(r) for r in rows]


def get_deal(conn: Connection, deal_id: int) -> Deal:
    query, _ = _query()
    row = conn.execute(query.where(deals.c.id == deal_id)).first()
    if row is None:
        raise not_found("Deal")
    return _to_item(row)


# Positions. Every column is numbered 0 to n-1 from the top; these are the only
# functions that write positions, always inside the caller's write transaction.


def _column_ids(conn: Connection, stage: str, exclude: int | None = None) -> list[int]:
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    if exclude is not None:
        query = query.where(deals.c.id != exclude)
    return list(conn.execute(query).scalars())


def _write_positions(conn: Connection, ids: list[int]) -> None:
    if not ids:
        return
    conn.execute(
        update(deals)
        .where(deals.c.id == bindparam("deal_id"))
        .values(position=bindparam("new_position")),
        [{"deal_id": deal_id, "new_position": i} for i, deal_id in enumerate(ids)],
    )


def _place(conn: Connection, deal_id: int, from_stage: str, to_stage: str, index: int) -> None:
    """Puts the deal at `index` in the `to_stage` column and renumbers the columns it touched."""
    target = _column_ids(conn, to_stage, exclude=deal_id)
    if index > len(target):
        raise field_error("index", f"Index must be between 0 and {len(target)}")
    target.insert(index, deal_id)
    _write_positions(conn, target)
    if from_stage != to_stage:
        _write_positions(conn, _column_ids(conn, from_stage, exclude=deal_id))


def _insert_at_top(conn: Connection, stage: str, values: dict[str, Any]) -> int:
    ids = _column_ids(conn, stage)
    deal_id = conn.execute(insert(deals).values(**values, stage=stage, position=0)).inserted_primary_key[0]
    _write_positions(conn, [deal_id, *ids])
    return deal_id


# Stage rules (business rule 1).


def _change_stage(
    conn: Connection,
    deal: Deal,
    to_stage: str,
    values: dict[str, Any],
    contact_id: int | None,
) -> None:
    """Adds the stage-change side effects to `values`, which the caller then writes.

    A probability or close date already in `values` was sent with the change and is kept.
    """
    if values.get("probability") is None:
        values["probability"] = DEFAULT_PROBABILITY[to_stage]
    if to_stage in CLOSED_STAGES and values.get("close_date") is None:
        values["close_date"] = clock.today()
    activities_service.log_stage_change(conn, deal.id, contact_id, deal.stage, to_stage)
    if to_stage == "won":
        contacts_service.make_customer(conn, contact_id)


def create_deal(conn: Connection, data: DealCreate) -> Deal:
    organizations_service.ensure_exists(conn, data.organization_id)
    if data.contact_id is not None:
        contacts_service.ensure_exists(conn, data.contact_id)
    close_date = data.close_date
    if close_date is None:
        if data.stage not in CLOSED_STAGES:
            raise field_error("close_date", "Enter a close date")
        close_date = clock.today()
    now = clock.now()
    deal_id = _insert_at_top(
        conn,
        data.stage,
        {
            "name": data.name,
            "organization_id": data.organization_id,
            "contact_id": data.contact_id,
            "value_cents": data.value_cents,
            "probability": (
                data.probability if data.probability is not None else DEFAULT_PROBABILITY[data.stage]
            ),
            "close_date": close_date,
            "created_at": now,
            "updated_at": now,
        },
    )
    # A deal added as Won makes its main contact a customer, with no timeline entry (business rule 4).
    if data.stage == "won":
        contacts_service.make_customer(conn, data.contact_id)
    return get_deal(conn, deal_id)


def update_deal(conn: Connection, deal_id: int, data: DealUpdate) -> Deal:
    deal = get_deal(conn, deal_id)
    values = data.model_dump(exclude_unset=True)
    for field, message in (
        ("name", "Enter a name"),
        ("value_cents", "Enter a value"),
        ("stage", "Choose a stage"),
    ):
        if field in values and values[field] is None:
            raise field_error(field, message)
    # A probability or close date sent as null is treated as left out.
    for field in ("probability", "close_date"):
        if field in values and values[field] is None:
            del values[field]

    if "organization_id" in values:
        if values["organization_id"] is None:
            if deal.organization_id is not None:
                raise field_error("organization_id", "Choose an organization")
        else:
            organizations_service.ensure_exists(conn, values["organization_id"])
    if values.get("contact_id") is not None:
        contacts_service.ensure_exists(conn, values["contact_id"])

    contact_id = values.get("contact_id", deal.contact_id)
    new_stage = values.get("stage", deal.stage)
    stage_changed = new_stage != deal.stage
    if stage_changed:
        _change_stage(conn, deal, new_stage, values, contact_id)

    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values, updated_at=clock.now()))
    if stage_changed:
        # Changed from a form, so it goes to the top of its new column.
        _place(conn, deal_id, deal.stage, new_stage, 0)
    return get_deal(conn, deal_id)


def move_deal(conn: Connection, deal_id: int, stage: str, index: int) -> Deal:
    """Moves a deal on the board: to another column, or within its own (business rules 1 and 3)."""
    deal = get_deal(conn, deal_id)
    if stage != deal.stage:
        values: dict[str, Any] = {"stage": stage}
        _change_stage(conn, deal, stage, values, deal.contact_id)
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**values, updated_at=clock.now()))
    _place(conn, deal_id, deal.stage, stage, index)
    return get_deal(conn, deal_id)


def delete_impact(conn: Connection, deal_id: int) -> DealDeleteImpact:
    deal = get_deal(conn, deal_id)
    count = conn.execute(
        select(func.count()).select_from(activities).where(activities.c.deal_id == deal_id)
    ).scalar_one()
    return DealDeleteImpact(name=deal.name, activities=count)


def delete_deal(conn: Connection, deal_id: int) -> None:
    deal = get_deal(conn, deal_id)
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    _write_positions(conn, _column_ids(conn, deal.stage))
