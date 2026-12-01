"""Activities: records, contact linking, follow-ups, stage-change entries,
the timeline query the three record types share, and the dashboard's lists."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from sqlalchemy import ColumnElement, Connection, and_, delete, func, insert, or_, select, update

from accountable import clock
from accountable.crm.activities.models import (
    Activity,
    ActivityCreate,
    ActivityUpdate,
    FollowUpFilter,
    FollowUps,
)
from accountable.crm.activities.tables import activities
from accountable.crm.contacts.tables import contacts
from accountable.crm.deals.stages import stage_change_text
from accountable.crm.deals.tables import deals
from accountable.errors import field_error, not_found
from accountable.listing import ListParams, Page, Sort, paginate, search_clause

UPCOMING_DAYS = 7


def overdue_expr() -> ColumnElement[bool]:
    return and_(
        activities.c.follow_up_date.is_not(None),
        activities.c.follow_up_done.is_(False),
        activities.c.follow_up_date < clock.today(),
    )


def upcoming_expr() -> ColumnElement[bool]:
    today = clock.today()
    return and_(
        activities.c.follow_up_date.is_not(None),
        activities.c.follow_up_done.is_(False),
        activities.c.follow_up_date.between(today, today + timedelta(days=UPCOMING_DAYS)),
    )


def _contact_name() -> ColumnElement[str]:
    return func.trim(contacts.c.first_name + " " + func.coalesce(contacts.c.last_name, ""))


def _query():
    return (
        select(
            activities,
            _contact_name().label("contact_name"),
            deals.c.name.label("deal_name"),
            deals.c.stage.label("deal_stage"),
            overdue_expr().label("overdue"),
            upcoming_expr().label("upcoming"),
        )
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
    )


def _to_item(row: Any) -> Activity:
    return Activity.model_validate(row._mapping)


SORTS = {
    "occurred_at": Sort(activities.c.occurred_at, default_order="desc"),
    "type": Sort(activities.c.type),
    "follow_up_date": Sort(activities.c.follow_up_date),
}


def list_activities(
    conn: Connection,
    params: ListParams,
    *,
    contact_id: int | None = None,
    deal_id: int | None = None,
    follow_up: FollowUpFilter | None = None,
) -> Page[Activity]:
    query = _query()
    clause = search_clause(params.q, [activities.c.description, _contact_name(), deals.c.name])
    if clause is not None:
        query = query.where(clause)
    if contact_id is not None:
        query = query.where(activities.c.contact_id == contact_id)
    if deal_id is not None:
        query = query.where(activities.c.deal_id == deal_id)
    if follow_up == "overdue":
        query = query.where(overdue_expr())
    elif follow_up == "upcoming":
        query = query.where(upcoming_expr())
    return paginate(
        conn,
        query,
        params=params,
        sorts=SORTS,
        default_sort="follow_up_date" if follow_up else "occurred_at",
        id_column=activities.c.id,
        to_item=_to_item,
    )


def _timeline(conn: Connection, where: ColumnElement[bool], page: int, page_size: int) -> Page[Activity]:
    """Newest first. Ties on time go to the entry added last."""
    query = _query().where(where)
    total = conn.execute(select(func.count()).select_from(activities).where(where)).scalar_one()
    rows = conn.execute(
        query.order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(page_size)
        .offset((page - 1) * page_size)
    ).all()
    return Page[Activity](items=[_to_item(r) for r in rows], total=total, page=page, page_size=page_size)


def contact_timeline(conn: Connection, contact_id: int, page: int, page_size: int) -> Page[Activity]:
    return _timeline(conn, activities.c.contact_id == contact_id, page, page_size)


def deal_timeline(conn: Connection, deal_id: int, page: int, page_size: int) -> Page[Activity]:
    return _timeline(conn, activities.c.deal_id == deal_id, page, page_size)


def organization_timeline(conn: Connection, org_id: int, page: int, page_size: int) -> Page[Activity]:
    """Activities whose contact or deal belongs to the organization, each once."""
    org_contacts = select(contacts.c.id).where(contacts.c.organization_id == org_id)
    org_deals = select(deals.c.id).where(deals.c.organization_id == org_id)
    where = or_(activities.c.contact_id.in_(org_contacts), activities.c.deal_id.in_(org_deals))
    return _timeline(conn, where, page, page_size)


def get_activity(conn: Connection, activity_id: int) -> Activity:
    row = conn.execute(_query().where(activities.c.id == activity_id)).first()
    if row is None:
        raise not_found("Activity")
    return _to_item(row)


def create_activity(conn: Connection, data: ActivityCreate) -> Activity:
    if data.contact_id is None and data.deal_id is None:
        raise field_error("contact_id", "Choose a contact or a deal")
    contact_id = data.contact_id
    if contact_id is not None:
        found = conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).scalar()
        if found is None:
            raise field_error("contact_id", "That contact no longer exists")
    if data.deal_id is not None:
        deal = conn.execute(select(deals.c.contact_id).where(deals.c.id == data.deal_id)).first()
        if deal is None:
            raise field_error("deal_id", "That deal no longer exists")
        # Business rule 5: logged on a deal, it is linked to the deal's main contact as it is now.
        if contact_id is None:
            contact_id = deal.contact_id
    now = clock.now()
    activity_id = conn.execute(
        insert(activities).values(
            type=data.type,
            description=data.description,
            contact_id=contact_id,
            deal_id=data.deal_id,
            occurred_at=data.occurred_at or now,
            follow_up_date=data.follow_up_date,
            follow_up_done=False,
            created_at=now,
            updated_at=now,
        )
    ).inserted_primary_key[0]
    return get_activity(conn, activity_id)


def update_activity(conn: Connection, activity_id: int, data: ActivityUpdate) -> Activity:
    current = get_activity(conn, activity_id)
    if current.type == "stage_change":
        raise field_error("type", "Stage changes are recorded automatically and can't be edited")
    values = data.model_dump(exclude_unset=True)
    for field, message in (
        ("type", "Choose a type"),
        ("description", "Enter a description"),
        ("occurred_at", "Enter when it happened"),
        ("follow_up_done", "Choose done or not done"),
    ):
        if field in values and values[field] is None:
            raise field_error(field, message)
    conn.execute(
        update(activities).where(activities.c.id == activity_id).values(**values, updated_at=clock.now())
    )
    return get_activity(conn, activity_id)


def delete_activity(conn: Connection, activity_id: int) -> None:
    get_activity(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))


def log_stage_change(
    conn: Connection, deal_id: int, contact_id: int | None, from_stage: str, to_stage: str
) -> None:
    now = clock.now()
    conn.execute(
        insert(activities).values(
            type="stage_change",
            description=stage_change_text(from_stage, to_stage),
            contact_id=contact_id,
            deal_id=deal_id,
            occurred_at=now,
            from_stage=from_stage,
            to_stage=to_stage,
            follow_up_done=False,
            created_at=now,
            updated_at=now,
        )
    )


def follow_ups(conn: Connection) -> FollowUps:
    """Open follow-ups for the dashboard: overdue oldest first, then the next 7 days soonest first.

    Follow-ups whose contact and deal were both deleted are included.
    """
    overdue = conn.execute(
        _query().where(overdue_expr()).order_by(activities.c.follow_up_date, activities.c.id)
    ).all()
    upcoming = conn.execute(
        _query().where(upcoming_expr()).order_by(activities.c.follow_up_date, activities.c.id)
    ).all()
    return FollowUps(
        overdue_count=len(overdue),
        upcoming_count=len(upcoming),
        items=[_to_item(r) for r in [*overdue, *upcoming]],
    )


def recent(conn: Connection, limit: int = 8) -> list[Activity]:
    rows = conn.execute(
        _query().order_by(activities.c.occurred_at.desc(), activities.c.id.desc()).limit(limit)
    ).all()
    return [_to_item(r) for r in rows]
