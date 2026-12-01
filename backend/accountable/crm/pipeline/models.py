from __future__ import annotations

from pydantic import BaseModel

from accountable.crm.deals.models import Deal
from accountable.crm.deals.stages import Stage


class ColumnStats(BaseModel):
    stage: Stage
    label: str
    probability: int
    count: int
    value_cents: int
    expected_cents: int


class OpenTotals(BaseModel):
    """Totals over open deals; Won and Lost are left out."""

    count: int
    value_cents: int
    expected_cents: int
    late: int


class Column(ColumnStats):
    deals: list[Deal]


class Board(BaseModel):
    columns: list[Column]
    totals: OpenTotals


class BoardSummary(BaseModel):
    columns: list[ColumnStats]
    totals: OpenTotals


class MoveResult(BaseModel):
    deal: Deal
    board: BoardSummary
