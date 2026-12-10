"""NPC Knowledge schema (Section D).

Explicitly separates known facts, skills, suspicions, unknown information,
secrets, and disclosure rules so knowledge is never conflated with beliefs
or willingness to share information.
"""

from datetime import datetime
from typing import Any

from pydantic import Field, model_validator

from app.schemas.common import NonEmptyStr, OptionalText, Score0To100, StrictBaseModel, StringList, generate_id


class KnownFact(StrictBaseModel):
    """A fact the NPC knows to be true (distinct from beliefs and suspicions)."""

    id: NonEmptyStr = Field(default_factory=generate_id)
    content: NonEmptyStr
    source: str | None = None
    certainty: Score0To100 = 100
    acquired_at: datetime | None = None

    @model_validator(mode="before")
    @classmethod
    def coerce_from_str(cls, data: Any) -> Any:
        if isinstance(data, str):
            return {"content": data}
        return data


class Skill(StrictBaseModel):
    """A learned capability or area of expertise."""

    name: NonEmptyStr
    proficiency: Score0To100 = 50
    category: OptionalText = ""
    description: OptionalText = ""

    @model_validator(mode="before")
    @classmethod
    def coerce_from_str(cls, data: Any) -> Any:
        if isinstance(data, str):
            return {"name": data}
        return data


class Suspicion(StrictBaseModel):
    """An unverified hypothesis or hunch (kept separate from known facts)."""

    id: NonEmptyStr = Field(default_factory=generate_id)
    subject: NonEmptyStr
    hypothesis: NonEmptyStr
    confidence: Score0To100 = 50
    basis: str | None = None

    @model_validator(mode="before")
    @classmethod
    def coerce_from_str(cls, data: Any) -> Any:
        if isinstance(data, str):
            return {"subject": "general", "hypothesis": data}
        return data


class UnknownInformation(StrictBaseModel):
    """Information explicitly tracked as unknown to this NPC."""

    id: NonEmptyStr = Field(default_factory=generate_id)
    topic: NonEmptyStr
    description: OptionalText = ""
    relevance: Score0To100 = 50

    @model_validator(mode="before")
    @classmethod
    def coerce_from_str(cls, data: Any) -> Any:
        if isinstance(data, str):
            return {"topic": data}
        return data


class Secret(StrictBaseModel):
    """Sensitive knowledge the NPC possesses and guards."""

    id: NonEmptyStr = Field(default_factory=generate_id)
    content: NonEmptyStr
    sensitivity: Score0To100 = 75
    known_by: StringList = Field(default_factory=list)

    @model_validator(mode="before")
    @classmethod
    def coerce_from_str(cls, data: Any) -> Any:
        if isinstance(data, str):
            return {"content": data}
        return data


class DisclosureRule(StrictBaseModel):
    """Policy governing willingness and conditions for sharing specific knowledge."""

    id: NonEmptyStr = Field(default_factory=generate_id)
    target_topic: NonEmptyStr = Field(
        ...,
        description="Topic, fact ID, or secret ID this disclosure policy governs.",
    )
    willingness: Score0To100 = Field(
        default=50,
        description="Baseline willingness to disclose (0 = never reveal, 100 = openly share).",
    )
    conditions: StringList = Field(
        default_factory=list,
        description="Conditions under which disclosure may occur (e.g., 'trust >= 70').",
    )
    allowed_recipients: StringList = Field(
        default_factory=list,
        description="Specific NPC IDs or roles permitted to receive this information.",
    )
    blocked_recipients: StringList = Field(
        default_factory=list,
        description="Specific NPC IDs or roles excluded from receiving this information.",
    )
    notes: OptionalText = ""


class KnowledgeProfile(StrictBaseModel):
    """Structured separation of facts, skills, suspicions, unknowns, secrets, and disclosure policy."""

    known_facts: list[KnownFact] = Field(default_factory=list)
    skills: list[Skill] = Field(default_factory=list)
    suspicions: list[Suspicion] = Field(default_factory=list)
    unknown_information: list[UnknownInformation] = Field(default_factory=list)
    secrets: list[Secret] = Field(default_factory=list)
    disclosure_rules: list[DisclosureRule] = Field(default_factory=list)

