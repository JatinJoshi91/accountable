from fastapi import APIRouter, Depends, Query

from accountable import db
from accountable.crm.activities import service as activities
from accountable.crm.activities.models import Activity
from accountable.crm.deals import service
from accountable.crm.deals.models import Deal, DealCreate, DealDeleteImpact, DealUpdate, MoveRequest
from accountable.crm.deals.stages import Stage
from accountable.crm.pipeline import service as pipeline
from accountable.crm.pipeline.models import MoveResult
from accountable.listing import ListParams, Page, list_params

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("")
def list_deals(
    params: ListParams = Depends(list_params),
    stage: Stage | None = None,
    organization_id: int | None = None,
    contact_id: int | None = None,
    late: bool | None = None,
) -> Page[Deal]:
    with db.read() as conn:
        return service.list_deals(
            conn,
            params,
            stage=stage,
            organization_id=organization_id,
            contact_id=contact_id,
            late=late,
        )


@router.post("", status_code=201)
def create_deal(data: DealCreate) -> Deal:
    with db.write() as conn:
        return service.create_deal(conn, data)


@router.get("/{deal_id}")
def get_deal(deal_id: int) -> Deal:
    with db.read() as conn:
        return service.get_deal(conn, deal_id)


@router.patch("/{deal_id}")
def update_deal(deal_id: int, data: DealUpdate) -> Deal:
    with db.write() as conn:
        return service.update_deal(conn, deal_id, data)


@router.post("/{deal_id}/move")
def move_deal(deal_id: int, data: MoveRequest) -> MoveResult:
    with db.write() as conn:
        deal = service.move_deal(conn, deal_id, data.stage, data.index)
        return MoveResult(deal=deal, board=pipeline.summary(conn))


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int) -> None:
    with db.write() as conn:
        service.delete_deal(conn, deal_id)


@router.get("/{deal_id}/delete-impact")
def delete_impact(deal_id: int) -> DealDeleteImpact:
    with db.read() as conn:
        return service.delete_impact(conn, deal_id)


@router.get("/{deal_id}/timeline")
def timeline(
    deal_id: int,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
) -> Page[Activity]:
    with db.read() as conn:
        service.get_deal(conn, deal_id)
        return activities.deal_timeline(conn, deal_id, page, page_size)
