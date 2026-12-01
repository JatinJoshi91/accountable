from fastapi import APIRouter, Depends

from accountable import db
from accountable.crm.activities import service
from accountable.crm.activities.models import Activity, ActivityCreate, ActivityUpdate, FollowUpFilter
from accountable.listing import ListParams, Page, list_params

router = APIRouter(prefix="/activities", tags=["activities"])


@router.get("")
def list_activities(
    params: ListParams = Depends(list_params),
    contact_id: int | None = None,
    deal_id: int | None = None,
    follow_up: FollowUpFilter | None = None,
) -> Page[Activity]:
    with db.read() as conn:
        return service.list_activities(
            conn, params, contact_id=contact_id, deal_id=deal_id, follow_up=follow_up
        )


@router.post("", status_code=201)
def create_activity(data: ActivityCreate) -> Activity:
    with db.write() as conn:
        return service.create_activity(conn, data)


@router.get("/{activity_id}")
def get_activity(activity_id: int) -> Activity:
    with db.read() as conn:
        return service.get_activity(conn, activity_id)


@router.patch("/{activity_id}")
def update_activity(activity_id: int, data: ActivityUpdate) -> Activity:
    with db.write() as conn:
        return service.update_activity(conn, activity_id, data)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int) -> None:
    with db.write() as conn:
        service.delete_activity(conn, activity_id)
