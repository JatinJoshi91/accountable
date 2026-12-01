from fastapi import APIRouter

from accountable import db
from accountable.crm.pipeline import service
from accountable.crm.pipeline.models import Board

router = APIRouter(prefix="/pipeline", tags=["pipeline"])


@router.get("")
def get_pipeline() -> Board:
    with db.read() as conn:
        return service.board(conn)
