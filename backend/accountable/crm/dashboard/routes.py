from fastapi import APIRouter

from accountable import db
from accountable.crm.dashboard import service
from accountable.crm.dashboard.models import Dashboard

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("")
def get_dashboard() -> Dashboard:
    with db.read() as conn:
        return service.dashboard(conn)
