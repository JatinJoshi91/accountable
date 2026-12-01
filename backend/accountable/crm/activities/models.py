from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, BeforeValidator, Field, StringConstraints, field_validator

from accountable.crm.deals.stages import Stage

LoggedType = Literal["note", "call", "email"]
ActivityType = Literal["note", "call", "email", "stage_change"]
FollowUpFilter = Literal["overdue", "upcoming"]


def _strip(value: Any) -> Any:
    return value.strip() if isinstance(value, str) else value


Description = Annotated[str, BeforeValidator(_strip), StringConstraints(min_length=1, max_length=5000)]


def _local(value: datetime | None) -> datetime | None:
    """Activity times are local times with no timezone; convert any that arrive with one."""
    if value is not None and value.tzinfo is not None:
        value = value.astimezone().replace(tzinfo=None)
    return value.replace(microsecond=0) if value is not None else None


class ActivityCreate(BaseModel):
    type: LoggedType
    description: Description
    contact_id: int | None = None
    deal_id: int | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None

    _occurred = field_validator("occurred_at")(_local)


class ActivityUpdate(BaseModel):
    type: LoggedType | None = None
    description: Description | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    follow_up_done: bool | None = None

    _occurred = field_validator("occurred_at")(_local)


class Activity(BaseModel):
    id: int
    type: ActivityType
    description: str | None
    occurred_at: datetime
    follow_up_date: date | None
    follow_up_done: bool
    from_stage: Stage | None
    to_stage: Stage | None
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    deal_stage: Stage | None
    overdue: bool
    upcoming: bool
    created_at: datetime
    updated_at: datetime


class FollowUps(BaseModel):
    overdue_count: int
    upcoming_count: int
    items: list[Activity] = Field(default_factory=list)
