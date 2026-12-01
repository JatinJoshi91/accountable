"""Pipeline stages: order, labels and default probabilities."""

from __future__ import annotations

from typing import Literal

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]

STAGES: tuple[Stage, ...] = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES: tuple[Stage, ...] = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES: tuple[Stage, ...] = ("won", "lost")
FUNNEL_STAGES: tuple[Stage, ...] = ("new", "qualified", "proposal", "negotiation", "won")

LABELS: dict[str, str] = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

DEFAULT_PROBABILITY: dict[str, int] = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}


def expected_cents(value_cents: int, probability: int) -> int:
    """Value times probability, rounded half up to the cent. The frontend does the same."""
    return (value_cents * probability + 50) // 100


def stage_change_text(from_stage: str, to_stage: str) -> str:
    return f"Moved from {LABELS[from_stage]} to {LABELS[to_stage]}"
