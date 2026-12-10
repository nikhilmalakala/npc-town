"""NPC Memory schema (Section H)."""

from datetime import datetime
from typing import Any, Literal

from pydantic import Field, model_validator

from app.schemas.common import (
    NonEmptyStr,
    OptionalText,
    Score0To100,
    SignedScore100,
    StrictBaseModel,
    StringList,
    generate_id,
    utc_now,
)

MemoryBucket = Literal["short_term", "long_term", "important_events", "learned_information"]


class MemoryEntry(StrictBaseModel):
    """A single episodic or learned memory record."""

    id: NonEmptyStr = Field(default_factory=generate_id)
    summary: NonEmptyStr
    details: OptionalText = ""
    importance: Score0To100 = 50
    emotional_valence: SignedScore100 = 0
    timestamp: datetime = Field(default_factory=utc_now)
    involved_npc_ids: StringList = Field(default_factory=list)
    location: OptionalText = ""
    tags: StringList = Field(default_factory=list)

    @model_validator(mode="before")
    @classmethod
    def coerce_from_str(cls, data: Any) -> Any:
        if isinstance(data, str):
            return {"summary": data}
        return data


class MemoryStore(StrictBaseModel):
    """Categorized memory buckets for an NPC."""

    short_term: list[MemoryEntry] = Field(default_factory=list)
    long_term: list[MemoryEntry] = Field(default_factory=list)
    important_events: list[MemoryEntry] = Field(default_factory=list)
    learned_information: list[MemoryEntry] = Field(default_factory=list)


class MemoryAppendRequest(StrictBaseModel):
    """Request payload for appending a memory record to a specific memory bucket."""

    memory_type: MemoryBucket
    entry: MemoryEntry


class MemoryUpdate(StrictBaseModel):
    """Partial update payload for editing an existing NPC memory entry."""

    memory_type: MemoryBucket | None = None
    summary: NonEmptyStr | None = None
    details: OptionalText | None = None
    importance: Score0To100 | None = None
    emotional_valence: SignedScore100 | None = None
    involved_npc_ids: StringList | None = None
    location: OptionalText | None = None
    tags: StringList | None = None

