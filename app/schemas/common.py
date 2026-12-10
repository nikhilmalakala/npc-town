"""Shared Pydantic types, validators, and base model configuration."""

from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Annotated, Any
from uuid import uuid4

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field


def utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


def generate_id() -> str:
    """Generate a unique UUID4 string identifier."""
    return str(uuid4())


def _reject_bool_and_non_finite(value: Any) -> Any:
    """Reject booleans and non-finite floats before numeric range checks."""
    if isinstance(value, bool):
        raise ValueError("Boolean values are not valid numeric scores or ages.")
    if isinstance(value, float) and not math.isfinite(value):
        raise ValueError("Numeric values must be finite.")
    return value


def _require_non_empty_str(value: str) -> str:
    """Ensure required string fields are non-empty after trimming whitespace."""
    stripped = value.strip()
    if not stripped:
        raise ValueError("Value must be a non-empty string.")
    return stripped


def _none_to_empty_str(value: Any) -> Any:
    """Convert None to empty string for optional text fields."""
    if value is None:
        return ""
    return value


def _coerce_single_str_to_list(value: Any) -> Any:
    """Normalize None to [] and a single string to a one-element list."""
    if value is None:
        return []
    if isinstance(value, str):
        stripped = value.strip()
        return [stripped] if stripped else []
    return value


Score0To100 = Annotated[
    int | float,
    BeforeValidator(_reject_bool_and_non_finite),
    Field(ge=0, le=100, description="Numeric score constrained between 0 and 100."),
]

SignedScore100 = Annotated[
    int | float,
    BeforeValidator(_reject_bool_and_non_finite),
    Field(ge=-100, le=100, description="Signed score constrained between -100 and 100."),
]

NonNegativeAge = Annotated[
    int | float,
    BeforeValidator(_reject_bool_and_non_finite),
    Field(ge=0, description="Non-negative character age."),
]

NonEmptyStr = Annotated[
    str,
    AfterValidator(_require_non_empty_str),
]

OptionalText = Annotated[
    str,
    BeforeValidator(_none_to_empty_str),
]

StringList = Annotated[
    list[NonEmptyStr],
    BeforeValidator(_coerce_single_str_to_list),
]


class StrictBaseModel(BaseModel):
    """Base schema enforcing strict field checking and clean serialization."""

    model_config = ConfigDict(
        extra="forbid",
        from_attributes=True,
        str_strip_whitespace=True,
    )

