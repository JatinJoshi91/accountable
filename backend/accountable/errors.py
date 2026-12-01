"""Errors in FastAPI's standard shape, so the frontend can show them by field."""

from __future__ import annotations

from fastapi import HTTPException


def field_error(field: str, message: str) -> HTTPException:
    return HTTPException(
        status_code=422,
        detail=[{"type": "value_error", "loc": ["body", field], "msg": message, "input": None}],
    )


def not_found(kind: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"{kind} not found")
