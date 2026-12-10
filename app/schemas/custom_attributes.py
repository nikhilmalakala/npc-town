"""Structured flexible custom attributes schema supporting numeric, boolean, categorical, and text types."""

from __future__ import annotations

import math
from typing import Any, Literal

from pydantic import Field, model_validator

from app.schemas.common import NonEmptyStr, OptionalText, StrictBaseModel, StringList, generate_id

CustomAttributeType = Literal["numeric", "boolean", "categorical", "text"]


def _is_valid_number(val: Any) -> bool:
    return isinstance(val, (int, float)) and not isinstance(val, bool) and math.isfinite(val)


class CustomAttribute(StrictBaseModel):
    """Flexible developer-defined attribute with category, type, bounds, and interpretation."""

    id: NonEmptyStr = Field(default_factory=generate_id)
    name: NonEmptyStr = Field(..., description="Display name of the attribute.")
    category: NonEmptyStr = Field(
        default="custom",
        description="Attribute category (e.g., personality, emotional, social, physical, fortune).",
    )
    description: OptionalText = Field(
        default="",
        description="Explanation of what this attribute represents and how it should be interpreted.",
    )
    attribute_type: CustomAttributeType = Field(
        default="numeric",
        description="Data type of the attribute value.",
    )
    value: int | float | bool | str = Field(..., description="Current attribute value.")
    min_value: int | float | None = Field(
        default=None,
        description="Optional minimum allowed value for numeric attributes.",
    )
    max_value: int | float | None = Field(
        default=None,
        description="Optional maximum allowed value for numeric attributes.",
    )
    options: StringList = Field(
        default_factory=list,
        description="Allowed options when attribute_type is 'categorical'.",
    )

    @model_validator(mode="after")
    def validate_attribute_semantics(self) -> "CustomAttribute":
        """Validate value type, numeric bounds, and categorical options."""
        if self.min_value is not None and not _is_valid_number(self.min_value):
            raise ValueError("min_value must be a finite number.")
        if self.max_value is not None and not _is_valid_number(self.max_value):
            raise ValueError("max_value must be a finite number.")
        if (
            self.min_value is not None
            and self.max_value is not None
            and self.min_value > self.max_value
        ):
            raise ValueError("min_value cannot be greater than max_value.")

        if self.attribute_type == "numeric":
            if not _is_valid_number(self.value):
                raise ValueError("Numeric custom attribute value must be a finite number.")
            if self.min_value is not None and self.value < self.min_value:
                raise ValueError(
                    f"Value {self.value} for '{self.name}' is below minimum {self.min_value}."
                )
            if self.max_value is not None and self.value > self.max_value:
                raise ValueError(
                    f"Value {self.value} for '{self.name}' exceeds maximum {self.max_value}."
                )
        elif self.attribute_type == "boolean":
            if not isinstance(self.value, bool):
                raise ValueError("Boolean custom attribute value must be a boolean.")
        elif self.attribute_type == "categorical":
            if not isinstance(self.value, str) or not self.value.strip():
                raise ValueError("Categorical custom attribute value must be a non-empty string.")
            if self.options and self.value not in self.options:
                raise ValueError(
                    f"Value '{self.value}' for '{self.name}' must be one of {self.options}."
                )
        elif self.attribute_type == "text":
            if not isinstance(self.value, str):
                raise ValueError("Text custom attribute value must be a string.")

        return self

