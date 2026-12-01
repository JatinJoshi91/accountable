"""The pipeline board: cards in order, column figures and totals over open deals."""

from __future__ import annotations

from sqlalchemy import Connection, case, func, select

from accountable.crm.deals import service as deals_service
from accountable.crm.deals.stages import DEFAULT_PROBABILITY, LABELS, OPEN_STAGES, STAGES
from accountable.crm.deals.tables import deals
from accountable.crm.pipeline.models import Board, BoardSummary, Column, ColumnStats, OpenTotals


def summary(conn: Connection) -> BoardSummary:
    rows = conn.execute(
        select(
            deals.c.stage,
            func.count().label("n"),
            func.sum(deals.c.value_cents).label("value"),
            func.sum(deals_service.expected_expr()).label("expected"),
            func.sum(case((deals_service.late_expr(), 1), else_=0)).label("late"),
        ).group_by(deals.c.stage)
    ).all()
    by_stage = {r.stage: r for r in rows}
    columns = []
    for stage in STAGES:
        r = by_stage.get(stage)
        columns.append(
            ColumnStats(
                stage=stage,
                label=LABELS[stage],
                probability=DEFAULT_PROBABILITY[stage],
                count=r.n if r else 0,
                value_cents=r.value if r else 0,
                expected_cents=r.expected if r else 0,
            )
        )
    open_cols = [c for c in columns if c.stage in OPEN_STAGES]
    totals = OpenTotals(
        count=sum(c.count for c in open_cols),
        value_cents=sum(c.value_cents for c in open_cols),
        expected_cents=sum(c.expected_cents for c in open_cols),
        late=sum(by_stage[s].late for s in OPEN_STAGES if s in by_stage),
    )
    return BoardSummary(columns=columns, totals=totals)


def board(conn: Connection) -> Board:
    stats = summary(conn)
    cards = deals_service.all_deals(conn)
    columns = [
        Column(**c.model_dump(), deals=[d for d in cards if d.stage == c.stage]) for c in stats.columns
    ]
    return Board(columns=columns, totals=stats.totals)
