"""NPC Goals schema (Section F)."""

from typing import Any

from pydantic import Field, model_validator

from app.schemas.common import NonEmptyStr, OptionalText, Score0To100, StrictBaseModel, generate_id


class GoalItem(StrictBaseModel):
    """Represents a structured NPC goal while accepting plain strings for convenience."""

    id: NonEmptyStr = Field(default_factory=generate_id)
    title: NonEmptyStr
    description: OptionalText = ""
    priority: Score0To100 = 50
    progress: Score0To100 = 0
    category: OptionalText = ""

    @model_validator(mode="before")
    @classmethod
    def coerce_from_str(cls, data: Any) -> Any:
        if isinstance(data, str):
            return {"title": data}
        return data


class GoalsProfile(StrictBaseModel):
    """Tracks short-term, long-term, active, and completed NPC goals."""

    long_term: list[GoalItem] = Field(default_factory=list)
    short_term: list[GoalItem] = Field(default_factory=list)
    active_goals: list[GoalItem] = Field(default_factory=list)
    completed_goals: list[GoalItem] = Field(default_factory=list)

