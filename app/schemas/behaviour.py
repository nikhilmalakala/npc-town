"""NPC Behaviour schema (Section E)."""

from pydantic import Field

from app.schemas.common import OptionalText, Score0To100, StrictBaseModel, StringList


class BehaviourProfile(StrictBaseModel):
    """Behavioral tendencies governing communication, conflict, and adaptability."""

    communication_style: OptionalText = Field(
        default="",
        description="Characteristic manner of speaking or communicating (e.g., Diplomatic, Blunt).",
    )
    conflict_response: OptionalText = Field(
        default="",
        description="Default reaction when confronted with conflict (e.g., Negotiate, De-escalate, Confront).",
    )
    deception_tendency: Score0To100 = Field(
        default=50,
        description="Propensity to use misleading or selective truth (0-100).",
    )
    forgiveness_level: Score0To100 = Field(
        default=50,
        description="Tendency to forgive past offenses (0-100).",
    )
    adaptability: Score0To100 = Field(
        default=50,
        description="Capacity to adjust plans and behavior under changing circumstances (0-100).",
    )
    goal_priority: StringList = Field(
        default_factory=list,
        description="Ordered list of goal categories or identifiers by priority.",
    )

