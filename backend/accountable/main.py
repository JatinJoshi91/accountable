"""FastAPI app: includes each feature's router; creates and seeds a new database on startup."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from accountable import seed
from accountable.crm.activities.routes import router as activities_router
from accountable.crm.contacts.routes import router as contacts_router
from accountable.crm.dashboard.routes import router as dashboard_router
from accountable.crm.deals.routes import router as deals_router
from accountable.crm.organizations.routes import router as organizations_router
from accountable.crm.pipeline.routes import router as pipeline_router


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    seed.ensure_database()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)

for router in (
    organizations_router,
    contacts_router,
    deals_router,
    activities_router,
    pipeline_router,
    dashboard_router,
):
    app.include_router(router, prefix="/api")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
