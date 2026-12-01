"""Field types shared by the features' request models."""

from __future__ import annotations

from typing import Annotated, Any

from pydantic import AfterValidator, BeforeValidator, EmailStr, HttpUrl, StringConstraints, TypeAdapter


def _strip(value: Any) -> Any:
    return value.strip() if isinstance(value, str) else value


def _blank_to_none(value: Any) -> Any:
    value = _strip(value)
    return None if value == "" else value


_url = TypeAdapter(HttpUrl)


def _website(value: str | None) -> str | None:
    if value is None:
        return None
    if "://" not in value:
        value = f"https://{value}"
    parsed = _url.validate_python(value)
    if not parsed.host or "." not in parsed.host:
        raise ValueError("Enter a website address such as https://example.com")
    return value


RequiredText = Annotated[str, BeforeValidator(_strip), StringConstraints(min_length=1, max_length=200)]
OptionalText = Annotated[Annotated[str, StringConstraints(max_length=200)] | None, BeforeValidator(_blank_to_none)]
LongText = Annotated[Annotated[str, StringConstraints(max_length=5000)] | None, BeforeValidator(_blank_to_none)]
Email = Annotated[EmailStr | None, BeforeValidator(_blank_to_none)]
Website = Annotated[
    Annotated[str, StringConstraints(max_length=500)] | None,
    BeforeValidator(_blank_to_none),
    AfterValidator(_website),
]
