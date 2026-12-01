"""Every dashboard figure, from aggregate queries."""

from __future__ import annotations

from datetime import date, datetime, time

from sqlalchemy import Connection, case, func, select

from accountable import clock
from accountable.crm.activities import service as activities_service
from accountable.crm.dashboard.models import Dashboard, FunnelStage, MonthFigures
from accountable.crm.deals.stages import FUNNEL_STAGES, LABELS, OPEN_STAGES
from accountable.crm.deals.tables import deals
from accountable.crm.pipeline import service as pipeline_service

MONTHS = 12


def month_starts(today: date, count: int = MONTHS) -> list[date]:
    """The first day of each month in the rolling window that ends with today's month."""
    starts = []
    year, month = today.year, today.month
    for _ in range(count):
        starts.append(date(year, month, 1))
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    return list(reversed(starts))


def _months(conn: Connection, start: date, today: date) -> list[MonthFigures]:
    month = func.strftime("%Y-%m", deals.c.close_date).label("month")
    is_won = deals.c.stage == "won"
    rows = conn.execute(
        select(
            month,
            func.sum(case((is_won, deals.c.value_cents), else_=0)).label("won_cents"),
            func.sum(case((is_won, 1), else_=0)).label("won_count"),
            func.sum(case((deals.c.stage == "lost", 1), else_=0)).label("lost_count"),
        )
        .where(deals.c.stage.in_(("won", "lost")), deals.c.close_date >= start)
        .group_by(month)
    ).all()
    by_month = {r.month: r for r in rows}
    figures = []
    for first in month_starts(today):
        key = first.strftime("%Y-%m")
        r = by_month.get(key)
        figures.append(
            MonthFigures(
                month=key,
                won_cents=r.won_cents if r else 0,
                won_count=r.won_count if r else 0,
                lost_count=r.lost_count if r else 0,
            )
        )
    return figures


def _funnel(conn: Connection, start: date, open_columns: dict) -> list[FunnelStage]:
    """For each stage from New to Won, the deals created in the window whose stage is
    that stage or later. Lost deals are left out."""
    rows = conn.execute(
        select(deals.c.stage, func.count().label("n"), func.sum(deals.c.value_cents).label("value"))
        .where(deals.c.stage != "lost", deals.c.created_at >= datetime.combine(start, time.min))
        .group_by(deals.c.stage)
    ).all()
    by_stage = {r.stage: r for r in rows}
    funnel = []
    for i, stage in enumerate(FUNNEL_STAGES):
        reaching = [by_stage[s] for s in FUNNEL_STAGES[i:] if s in by_stage]
        col = open_columns.get(stage)
        funnel.append(
            FunnelStage(
                stage=stage,
                label=LABELS[stage],
                count=sum(r.n for r in reaching),
                value_cents=sum(r.value for r in reaching),
                open_value_cents=col.value_cents if col else None,
                open_expected_cents=col.expected_cents if col else None,
            )
        )
    return funnel


def dashboard(conn: Connection) -> Dashboard:
    today = clock.today()
    starts = month_starts(today)
    start = starts[0]
    months = _months(conn, start, today)
    this_month, last_month = months[-1], months[-2]
    board = pipeline_service.summary(conn)
    open_columns = {c.stage: c for c in board.columns if c.stage in OPEN_STAGES}

    won_12m = sum(m.won_count for m in months)
    lost_12m = sum(m.lost_count for m in months)
    closed = won_12m + lost_12m
    change = None
    if last_month.won_cents > 0:
        change = round((this_month.won_cents - last_month.won_cents) / last_month.won_cents * 100, 1)

    return Dashboard(
        today=today,
        period_start=start,
        months=months,
        won_this_month_cents=this_month.won_cents,
        won_last_month_cents=last_month.won_cents,
        won_change_pct=change,
        won_this_month_count=this_month.won_count,
        lost_this_month_count=this_month.lost_count,
        won_12m_cents=sum(m.won_cents for m in months),
        won_12m_count=won_12m,
        lost_12m_count=lost_12m,
        win_rate=round(won_12m / closed, 4) if closed else None,
        open=board.totals,
        funnel=_funnel(conn, start, open_columns),
        follow_ups=activities_service.follow_ups(conn),
        recent_activity=activities_service.recent(conn),
    )
