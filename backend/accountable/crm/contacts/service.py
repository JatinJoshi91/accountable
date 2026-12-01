"""Contacts: records, status filter, timeline and delete."""

from __future__ import annotations

from typing import Any

from sqlalchemy import ColumnElement, Connection, delete, func, insert, select, update

from accountable import clock
from accountable.crm.activities.tables import activities
from accountable.crm.contacts.models import (
    Contact,
    ContactCreate,
    ContactDeleteImpact,
    ContactUpdate,
    Status,
)
from accountable.crm.contacts.tables import contacts
from accountable.crm.deals.tables import deals
from accountable.crm.organizations import service as organizations_service
from accountable.crm.organizations.tables import organizations
from accountable.errors import field_error, not_found
from accountable.listing import ListParams, Page, Sort, paginate, search_clause


def full_name(table=contacts) -> ColumnElement[str]:
    """First and last name, as one string."""
    return func.trim(table.c.first_name + " " + func.coalesce(table.c.last_name, ""))


def _query():
    name = full_name().label("name")
    org_name = organizations.c.name.label("organization_name")
    query = select(contacts, name, org_name).outerjoin(
        organizations, organizations.c.id == contacts.c.organization_id
    )
    sorts = {
        "name": Sort(name, text=True),
        "organization_name": Sort(org_name, text=True),
        "job_title": Sort(contacts.c.job_title, text=True),
        "email": Sort(contacts.c.email, text=True),
        "phone": Sort(contacts.c.phone),
        "status": Sort(contacts.c.status),
        "created_at": Sort(contacts.c.created_at, default_order="desc"),
    }
    return query, sorts


def _to_item(row: Any) -> Contact:
    return Contact.model_validate(row._mapping)


def list_contacts(
    conn: Connection,
    params: ListParams,
    *,
    status: Status | None = None,
    organization_id: int | None = None,
) -> Page[Contact]:
    query, sorts = _query()
    clause = search_clause(
        params.q,
        [
            full_name(),
            contacts.c.email,
            contacts.c.phone,
            contacts.c.job_title,
            organizations.c.name,
        ],
    )
    if clause is not None:
        query = query.where(clause)
    if status is not None:
        query = query.where(contacts.c.status == status)
    if organization_id is not None:
        query = query.where(contacts.c.organization_id == organization_id)
    return paginate(
        conn,
        query,
        params=params,
        sorts=sorts,
        default_sort="name",
        id_column=contacts.c.id,
        to_item=_to_item,
    )


def get_contact(conn: Connection, contact_id: int) -> Contact:
    query, _ = _query()
    row = conn.execute(query.where(contacts.c.id == contact_id)).first()
    if row is None:
        raise not_found("Contact")
    return _to_item(row)


def ensure_exists(conn: Connection, contact_id: int, field: str = "contact_id") -> None:
    found = conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).scalar()
    if found is None:
        raise field_error(field, "That contact no longer exists")


def create_contact(conn: Connection, data: ContactCreate) -> Contact:
    if data.organization_id is not None:
        organizations_service.ensure_exists(conn, data.organization_id)
    now = clock.now()
    contact_id = conn.execute(
        insert(contacts).values(**data.model_dump(), created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return get_contact(conn, contact_id)


def update_contact(conn: Connection, contact_id: int, data: ContactUpdate) -> Contact:
    get_contact(conn, contact_id)
    values = data.model_dump(exclude_unset=True)
    if "first_name" in values and values["first_name"] is None:
        raise field_error("first_name", "Enter a first name")
    if "status" in values and values["status"] is None:
        raise field_error("status", "Choose a status")
    if values.get("organization_id") is not None:
        organizations_service.ensure_exists(conn, values["organization_id"])
    conn.execute(
        update(contacts).where(contacts.c.id == contact_id).values(**values, updated_at=clock.now())
    )
    return get_contact(conn, contact_id)


def make_customer(conn: Connection, contact_id: int | None) -> None:
    if contact_id is None:
        return
    conn.execute(
        update(contacts)
        .where(contacts.c.id == contact_id, contacts.c.status != "customer")
        .values(status="customer", updated_at=clock.now())
    )


def delete_impact(conn: Connection, contact_id: int) -> ContactDeleteImpact:
    contact = get_contact(conn, contact_id)
    deal_count = conn.execute(
        select(func.count()).select_from(deals).where(deals.c.contact_id == contact_id)
    ).scalar_one()
    activity_count = conn.execute(
        select(func.count()).select_from(activities).where(activities.c.contact_id == contact_id)
    ).scalar_one()
    return ContactDeleteImpact(name=contact.name, deals=deal_count, activities=activity_count)


def delete_contact(conn: Connection, contact_id: int) -> None:
    get_contact(conn, contact_id)
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
