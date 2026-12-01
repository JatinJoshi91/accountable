"""Organizations: records, counts and open value, timeline and delete."""

from __future__ import annotations

from typing import Any

from sqlalchemy import Connection, case, delete, func, insert, select, update

from accountable import clock
from accountable.crm.contacts.tables import contacts
from accountable.crm.deals.stages import OPEN_STAGES
from accountable.crm.deals.tables import deals
from accountable.crm.organizations.models import (
    Organization,
    OrganizationCreate,
    OrganizationDeleteImpact,
    OrganizationUpdate,
)
from accountable.crm.organizations.tables import organizations
from accountable.errors import field_error, not_found
from accountable.listing import ListParams, Page, Sort, paginate, search_clause


def _query():
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("n"))
        .where(contacts.c.organization_id.is_not(None))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    is_open = deals.c.stage.in_(OPEN_STAGES)
    deal_counts = (
        select(
            deals.c.organization_id,
            func.count().label("n"),
            func.sum(case((is_open, 1), else_=0)).label("open_n"),
            func.sum(case((is_open, deals.c.value_cents), else_=0)).label("open_value"),
        )
        .where(deals.c.organization_id.is_not(None))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    contact_count = func.coalesce(contact_counts.c.n, 0).label("contact_count")
    deal_count = func.coalesce(deal_counts.c.n, 0).label("deal_count")
    open_deal_count = func.coalesce(deal_counts.c.open_n, 0).label("open_deal_count")
    open_value = func.coalesce(deal_counts.c.open_value, 0).label("open_value_cents")
    query = (
        select(organizations, contact_count, deal_count, open_deal_count, open_value)
        .outerjoin(contact_counts, contact_counts.c.organization_id == organizations.c.id)
        .outerjoin(deal_counts, deal_counts.c.organization_id == organizations.c.id)
    )
    sorts = {
        "name": Sort(organizations.c.name, text=True),
        "industry": Sort(organizations.c.industry, text=True),
        "website": Sort(organizations.c.website, text=True),
        "contact_count": Sort(contact_count, default_order="desc"),
        "open_deal_count": Sort(open_deal_count, default_order="desc"),
        "open_value_cents": Sort(open_value, default_order="desc"),
        "created_at": Sort(organizations.c.created_at, default_order="desc"),
    }
    return query, sorts


def _to_item(row: Any) -> Organization:
    return Organization.model_validate(row._mapping)


def list_organizations(conn: Connection, params: ListParams) -> Page[Organization]:
    query, sorts = _query()
    clause = search_clause(
        params.q, [organizations.c.name, organizations.c.website, organizations.c.industry]
    )
    if clause is not None:
        query = query.where(clause)
    return paginate(
        conn,
        query,
        params=params,
        sorts=sorts,
        default_sort="name",
        id_column=organizations.c.id,
        to_item=_to_item,
    )


def get_organization(conn: Connection, org_id: int) -> Organization:
    query, _ = _query()
    row = conn.execute(query.where(organizations.c.id == org_id)).first()
    if row is None:
        raise not_found("Organization")
    return _to_item(row)


def ensure_exists(conn: Connection, org_id: int, field: str = "organization_id") -> str:
    name = conn.execute(select(organizations.c.name).where(organizations.c.id == org_id)).scalar()
    if name is None:
        raise field_error(field, "That organization no longer exists")
    return name


def create_organization(conn: Connection, data: OrganizationCreate) -> Organization:
    now = clock.now()
    org_id = conn.execute(
        insert(organizations).values(**data.model_dump(), created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return get_organization(conn, org_id)


def update_organization(conn: Connection, org_id: int, data: OrganizationUpdate) -> Organization:
    get_organization(conn, org_id)
    values = data.model_dump(exclude_unset=True)
    if "name" in values and values["name"] is None:
        raise field_error("name", "Enter a name")
    conn.execute(
        update(organizations)
        .where(organizations.c.id == org_id)
        .values(**values, updated_at=clock.now())
    )
    return get_organization(conn, org_id)


def delete_impact(conn: Connection, org_id: int) -> OrganizationDeleteImpact:
    org = get_organization(conn, org_id)
    return OrganizationDeleteImpact(name=org.name, contacts=org.contact_count, deals=org.deal_count)


def delete_organization(conn: Connection, org_id: int) -> None:
    org = get_organization(conn, org_id)
    # Keep the name on its deals for the audit trail; the foreign keys clear the links.
    conn.execute(
        update(deals)
        .where(deals.c.organization_id == org_id)
        .values(former_organization_name=org.name, updated_at=clock.now())
    )
    conn.execute(delete(organizations).where(organizations.c.id == org_id))
