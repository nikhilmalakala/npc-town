"""NPC Psychology schema (Section C)."""

from pydantic import Field

from app.schemas.common import OptionalText, Score0To100, StrictBaseModel, StringList


class PsychologyProfile(StrictBaseModel):
    """Internal cognitive dispositions, values, beliefs, fears, and decision tendencies."""

    values: StringList = Field(
        default_factory=list,
        description="Core principles or priorities the NPC cares about.",
    )
    beliefs: StringList = Field(
        default_factory=list,
        description="Subjective convictions or worldview statements (kept separate from verified facts).",
    )
    motivations: StringList = Field(
        default_factory=list,
        description="Underlying drivers behind the NPC's choices.",
    )
    fears: StringList = Field(
        default_factory=list,
        description="Threats, outcomes, or situations the NPC seeks to avoid.",
    )
    strengths: StringList = Field(
        default_factory=list,
        description="Psychological or behavioral strengths.",
    )
    weaknesses: StringList = Field(
        default_factory=list,
        description="Psychological vulnerabilities or blind spots.",
    )
    moral_alignment: OptionalText = Field(
        default="",
        description="Ethical orientation (e.g., Neutral, Lawful Good, Utilitarian).",
    )
    decision_style: OptionalText = Field(
        default="",
        description="Characteristic approach to making decisions (e.g., Cautious, Impulsive, Analytical).",
    )
    risk_tolerance: Score0To100 = Field(
        default=50,
        description="Willingness to accept uncertainty or danger (0-100).",
    )
    emotional_control: Score0To100 = Field(
        default=50,
        description="Ability to regulate outward emotional reactions (0-100).",
    )

