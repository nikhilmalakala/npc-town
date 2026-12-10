"""NPC Dynamic State schema (Section G)."""

from pydantic import Field

from app.schemas.common import OptionalText, Score0To100, StrictBaseModel


class DynamicState(StrictBaseModel):
    """Mutable real-time state kept separate from persistent character traits."""

    current_emotion: OptionalText = Field(
        default="neutral",
        description="Primary immediate emotional state (e.g., calm, anxious, excited).",
    )
    emotion_intensity: Score0To100 = Field(
        default=0,
        description="Intensity of the current emotion (0-100).",
    )
    mood: OptionalText = Field(
        default="neutral",
        description="Longer-lasting affective baseline (e.g., optimistic, guarded).",
    )
    health: Score0To100 = Field(
        default=100,
        description="Current physical/structural condition (0-100).",
    )
    energy: Score0To100 = Field(
        default=100,
        description="Current stamina or operational energy (0-100).",
    )
    stress: Score0To100 = Field(
        default=0,
        description="Current cognitive/emotional stress load (0-100).",
    )
    current_activity: OptionalText = Field(
        default="",
        description="Action or task the NPC is currently engaged in.",
    )
    current_location: OptionalText = Field(
        default="",
        description="Current spatial or logical location of the NPC.",
    )


class DynamicStateUpdate(StrictBaseModel):
    """Partial update schema for PATCH /npcs/{npc_id}/state."""

    current_emotion: OptionalText | None = None
    emotion_intensity: Score0To100 | None = None
    mood: OptionalText | None = None
    health: Score0To100 | None = None
    energy: Score0To100 | None = None
    stress: Score0To100 | None = None
    current_activity: OptionalText | None = None
    current_location: OptionalText | None = None

