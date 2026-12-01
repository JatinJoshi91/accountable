from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel

from accountable.fields import LongText, OptionalText, RequiredText, Website


class OrganizationCreate(BaseModel):
    name: RequiredText
    website: Website = None
    industry: OptionalText = None
    notes: LongText = None


class OrganizationUpdate(BaseModel):
    name: RequiredText | None = None
    website: Website = None
    industry: OptionalText = None
    notes: LongText = None


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    deal_count: int
    open_deal_count: int
    open_value_cents: int
    created_at: datetime
    updated_at: datetime


class OrganizationRef(BaseModel):
    id: int
    name: str


class OrganizationDeleteImpact(BaseModel):
    name: str
    contacts: int
    deals: int
