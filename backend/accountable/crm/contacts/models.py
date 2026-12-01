from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from accountable.fields import Email, OptionalText, RequiredText

Status = Literal["lead", "qualified", "customer"]


class ContactCreate(BaseModel):
    first_name: RequiredText
    last_name: OptionalText = None
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactUpdate(BaseModel):
    first_name: RequiredText | None = None
    last_name: OptionalText = None
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: Status | None = None


class Contact(BaseModel):
    id: int
    first_name: str
    last_name: str | None
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status
    created_at: datetime
    updated_at: datetime


class ContactDeleteImpact(BaseModel):
    name: str
    deals: int
    activities: int
