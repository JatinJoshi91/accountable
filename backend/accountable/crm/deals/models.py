from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, Field

from accountable.crm.deals.stages import Stage
from accountable.fields import RequiredText

MAX_VALUE_CENTS = 100_000_000_000  # US$1 billion


class DealCreate(BaseModel):
    name: RequiredText
    organization_id: int
    contact_id: int | None = None
    stage: Stage = "new"
    value_cents: int = Field(ge=0, le=MAX_VALUE_CENTS)
    probability: int | None = Field(None, ge=0, le=100)
    close_date: date | None = None


class DealUpdate(BaseModel):
    """Fields left out are unchanged. `former_organization_name` is read-only, so it isn't here."""

    name: RequiredText | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage | None = None
    value_cents: int | None = Field(None, ge=0, le=MAX_VALUE_CENTS)
    probability: int | None = Field(None, ge=0, le=100)
    close_date: date | None = None


class Deal(BaseModel):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    former_organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    stage: Stage
    value_cents: int
    probability: int
    expected_cents: int
    close_date: date
    position: int
    late: bool
    created_at: datetime
    updated_at: datetime


class MoveRequest(BaseModel):
    stage: Stage
    index: int = Field(ge=0)


class DealDeleteImpact(BaseModel):
    name: str
    activities: int
