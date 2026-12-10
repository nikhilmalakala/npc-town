"""NPC Relationships schema (Section I)."""

from pydantic import Field

from app.schemas.common import NonEmptyStr, Score0To100, StrictBaseModel, StringList, generate_id


class Relationship(StrictBaseModel):
    """Independently identifiable relationship between this NPC and another NPC."""

    id: NonEmptyStr = Field(
        default_factory=generate_id,
        description="Unique identifier for this relationship record.",
    )
    target_npc_id: NonEmptyStr = Field(
        ...,
        description="Identifier of the other NPC involved in this relationship.",
    )
    relationship_type: NonEmptyStr = Field(
        ...,
        description="Category of relationship (e.g., ally, rival, mentor, business_partner).",
    )
    trust: Score0To100 = 50
    affection: Score0To100 = 50
    hostility: Score0To100 = 0
    loyalty: Score0To100 = 50
    shared_experiences: StringList = Field(default_factory=list)
    relevant_history: StringList = Field(default_factory=list)


class RelationshipUpdate(StrictBaseModel):
    """Partial update payload for modifying an existing NPC relationship."""

    relationship_type: NonEmptyStr | None = None
    trust: Score0To100 | None = None
    affection: Score0To100 | None = None
    hostility: Score0To100 | None = None
    loyalty: Score0To100 | None = None
    shared_experiences: StringList | None = None
    relevant_history: StringList | None = None

