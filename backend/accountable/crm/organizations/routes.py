from fastapi import APIRouter, Depends, Query

from accountable import db
from accountable.crm.activities import service as activities
from accountable.crm.activities.models import Activity
from accountable.crm.organizations import service
from accountable.crm.organizations.models import (
    Organization,
    OrganizationCreate,
    OrganizationDeleteImpact,
    OrganizationUpdate,
)
from accountable.listing import ListParams, Page, list_params

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("")
def list_organizations(params: ListParams = Depends(list_params)) -> Page[Organization]:
    with db.read() as conn:
        return service.list_organizations(conn, params)


@router.post("", status_code=201)
def create_organization(data: OrganizationCreate) -> Organization:
    with db.write() as conn:
        return service.create_organization(conn, data)


@router.get("/{org_id}")
def get_organization(org_id: int) -> Organization:
    with db.read() as conn:
        return service.get_organization(conn, org_id)


@router.patch("/{org_id}")
def update_organization(org_id: int, data: OrganizationUpdate) -> Organization:
    with db.write() as conn:
        return service.update_organization(conn, org_id, data)


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int) -> None:
    with db.write() as conn:
        service.delete_organization(conn, org_id)


@router.get("/{org_id}/delete-impact")
def delete_impact(org_id: int) -> OrganizationDeleteImpact:
    with db.read() as conn:
        return service.delete_impact(conn, org_id)


@router.get("/{org_id}/timeline")
def timeline(
    org_id: int,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
) -> Page[Activity]:
    with db.read() as conn:
        service.get_organization(conn, org_id)
        return activities.organization_timeline(conn, org_id, page, page_size)
