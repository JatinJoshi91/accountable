from __future__ import annotations

from datetime import date

from pydantic import BaseModel

from accountable.crm.activities.models import Activity, FollowUps
from accountable.crm.deals.stages import Stage
from accountable.crm.pipeline.models import OpenTotals


class MonthFigures(BaseModel):
    month: str  # YYYY-MM
    won_cents: int
    won_count: int
    lost_count: int


class FunnelStage(BaseModel):
    stage: Stage
    label: str
    count: int
    value_cents: int
    open_value_cents: int | None
    open_expected_cents: int | None


class Dashboard(BaseModel):
    today: date
    period_start: date
    months: list[MonthFigures]
    won_this_month_cents: int
    won_last_month_cents: int
    won_change_pct: float | None
    won_this_month_count: int
    lost_this_month_count: int
    won_12m_cents: int
    won_12m_count: int
    lost_12m_count: int
    win_rate: float | None
    open: OpenTotals
    funnel: list[FunnelStage]
    follow_ups: FollowUps
    recent_activity: list[Activity]
