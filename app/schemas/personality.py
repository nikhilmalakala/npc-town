"""NPC Personality schema (Section B)."""

from pydantic import Field, field_validator

from app.schemas.common import NonEmptyStr, Score0To100, StrictBaseModel, StringList

CORE_PERSONALITY_TRAITS: frozenset[str] = frozenset(
    {
        "courage",
        "intelligence",
        "honesty",
        "confidence",
        "aggression",
        "compassion",
        "curiosity",
        "patience",
        "loyalty",
        "ambition",
        "selfishness",
        "trustfulness",
        "manipulativeness",
        "humor",
        "sociability",
    }
)


class PersonalityProfile(StrictBaseModel):
    """Configurable personality traits (0-100), custom traits, and descriptive labels."""

    courage: Score0To100 = 50
    intelligence: Score0To100 = 50
    honesty: Score0To100 = 50
    confidence: Score0To100 = 50
    aggression: Score0To100 = 50
    compassion: Score0To100 = 50
    curiosity: Score0To100 = 50
    patience: Score0To100 = 50
    loyalty: Score0To100 = 50
    ambition: Score0To100 = 50
    selfishness: Score0To100 = 50
    trustfulness: Score0To100 = 50
    manipulativeness: Score0To100 = 50
    humor: Score0To100 = 50
    sociability: Score0To100 = 50

    custom_traits: dict[NonEmptyStr, Score0To100] = Field(
        default_factory=dict,
        description="Extensible user-defined traits scored from 0 to 100.",
    )
    descriptive_labels: StringList = Field(
        default_factory=list,
        description="Free-form descriptive personality labels (e.g., 'pragmatic', 'guarded').",
    )

    @field_validator("custom_traits")
    @classmethod
    def validate_custom_traits_no_core_collision(
        cls,
        value: dict[str, int | float],
    ) -> dict[str, int | float]:
        """Prevent custom trait keys from colliding with built-in core trait names."""
        normalized: dict[str, int | float] = {}
        seen_lower: set[str] = set()
        for key, score in value.items():
            lower_key = key.lower()
            if lower_key in CORE_PERSONALITY_TRAITS:
                raise ValueError(
                    f"Custom trait '{key}' conflicts with built-in core personality trait '{lower_key}'."
                )
            if lower_key in seen_lower:
                raise ValueError(
                    f"Duplicate custom trait '{key}' (case-insensitive collision)."
                )
            seen_lower.add(lower_key)
            normalized[key] = score
        return normalized

