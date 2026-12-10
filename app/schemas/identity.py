"""NPC Identity schema (Section A)."""

from pydantic import Field

from app.schemas.common import NonEmptyStr, NonNegativeAge, OptionalText, StrictBaseModel, generate_id


class NPCIdentity(StrictBaseModel):
    """Core identifying attributes of an NPC, decoupled from any genre or species."""

    id: NonEmptyStr = Field(
        default_factory=generate_id,
        description="Unique identifier for the NPC. Auto-generated UUID4 if omitted.",
    )
    name: NonEmptyStr = Field(..., description="Display or given name of the NPC.")
    age: NonNegativeAge = Field(..., description="Age of the NPC (must be >= 0).")
    gender: str | None = Field(
        default=None,
        description="Optional gender identity; may be null or empty.",
    )
    species: NonEmptyStr = Field(
        ...,
        description="Species, lineage, or entity classification (e.g., Human, Android, Synthetic).",
    )
    role: NonEmptyStr = Field(
        ...,
        description="Primary occupation, social role, or function.",
    )
    background: OptionalText = Field(
        default="",
        description="Brief summary of upbringing, origin, or life experience.",
    )
    backstory: OptionalText = Field(
        default="",
        description="Extended narrative history of the character.",
    )
    character_description: OptionalText = Field(
        default="",
        description="General overview and defining description of the character.",
    )
    childhood_upbringing: OptionalText = Field(
        default="",
        description="Formative childhood environment and upbringing.",
    )
    family_and_important_people: OptionalText = Field(
        default="",
        description="Key family members, mentors, allies, or formative figures.",
    )
    past_experiences: OptionalText = Field(
        default="",
        description="Notable past experiences shaping the character's worldview.",
    )
    important_life_events: OptionalText = Field(
        default="",
        description="Defining turning points or life milestones.",
    )
    ambitions_and_motivations: OptionalText = Field(
        default="",
        description="Long-form narrative summary of core ambitions and motivations.",
    )


class NPCIdentityUpdate(StrictBaseModel):
    """Identity payload for PUT updates where omitting id preserves the target NPC id."""

    id: NonEmptyStr | None = Field(
        default=None,
        description="Optional NPC id; if provided, must match the path npc_id.",
    )
    name: NonEmptyStr = Field(..., description="Display or given name of the NPC.")
    age: NonNegativeAge = Field(..., description="Age of the NPC (must be >= 0).")
    gender: str | None = Field(
        default=None,
        description="Optional gender identity; may be null or empty.",
    )
    species: NonEmptyStr = Field(
        ...,
        description="Species, lineage, or entity classification.",
    )
    role: NonEmptyStr = Field(
        ...,
        description="Primary occupation, social role, or function.",
    )
    background: OptionalText = Field(
        default="",
        description="Brief summary of upbringing, origin, or life experience.",
    )
    backstory: OptionalText = Field(
        default="",
        description="Extended narrative history of the character.",
    )
    character_description: OptionalText = Field(
        default="",
        description="General overview and defining description of the character.",
    )
    childhood_upbringing: OptionalText = Field(
        default="",
        description="Formative childhood environment and upbringing.",
    )
    family_and_important_people: OptionalText = Field(
        default="",
        description="Key family members, mentors, allies, or formative figures.",
    )
    past_experiences: OptionalText = Field(
        default="",
        description="Notable past experiences shaping the character's worldview.",
    )
    important_life_events: OptionalText = Field(
        default="",
        description="Defining turning points or life milestones.",
    )
    ambitions_and_motivations: OptionalText = Field(
        default="",
        description="Long-form narrative summary of core ambitions and motivations.",
    )
