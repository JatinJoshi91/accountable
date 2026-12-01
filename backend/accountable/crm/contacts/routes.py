from fastapi import APIRouter, Depends, Query

from accountable import db
from accountable.crm.activities import service as activities
from accountable.crm.activities.models import Activity
from accountable.crm.contacts import service
from accountable.crm.contacts.models import (
    Contact,
    ContactCreate,
    ContactDeleteImpact,
    ContactUpdate,
    Status,
)
from accountable.listing import ListParams, Page, list_params

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("")
def list_contacts(
    params: ListParams = Depends(list_params),
    status: Status | None = None,
    organization_id: int | None = None,
) -> Page[Contact]:
    with db.read() as conn:
        return service.list_contacts(conn, params, status=status, organization_id=organization_id)


@router.post("", status_code=201)
def create_contact(data: ContactCreate) -> Contact:
    with db.write() as conn:
        return service.create_contact(conn, data)


@router.get("/{contact_id}")
def get_contact(contact_id: int) -> Contact:
    with db.read() as conn:
        return service.get_contact(conn, contact_id)


@router.patch("/{contact_id}")
def update_contact(contact_id: int, data: ContactUpdate) -> Contact:
    with db.write() as conn:
        return service.update_contact(conn, contact_id, data)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int) -> None:
    with db.write() as conn:
        service.delete_contact(conn, contact_id)


@router.get("/{contact_id}/delete-impact")
def delete_impact(contact_id: int) -> ContactDeleteImpact:
    with db.read() as conn:
        return service.delete_impact(conn, contact_id)


@router.get("/{contact_id}/timeline")
def timeline(
    contact_id: int,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
) -> Page[Activity]:
    with db.read() as conn:
        service.get_contact(conn, contact_id)
        return activities.contact_timeline(conn, contact_id, page, page_size)
