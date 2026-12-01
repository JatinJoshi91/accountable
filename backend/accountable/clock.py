"""The one source of today and now. Tests replace it with `freeze`."""

from __future__ import annotations

from datetime import date, datetime

_frozen: datetime | None = None


def now() -> datetime:
    """Local time, to the second, with no timezone."""
    if _frozen is not None:
        return _frozen
    return datetime.now().replace(microsecond=0)


def today() -> date:
    return now().date()


def freeze(moment: datetime | None) -> None:
    """Fix now() at `moment`, or pass None to go back to the real clock."""
    global _frozen
    _frozen = moment
