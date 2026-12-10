"""Unit tests for modular NPC Pydantic models and validation rules."""

import pytest
from pydantic import ValidationError

from app.schemas import (
    CustomAttribute,
    DisclosureRule,
    DynamicState,
    KnowledgeProfile,
    KnownFact,
    MemoryEntry,
    MemoryStore,
    NPCCharacter,
    NPCCreate,
    NPCIdentity,
    PersonalityProfile,
    PsychologyProfile,
    Relationship,
    Secret,
    Suspicion,
    UnknownInformation,
)


def _base_identity(**overrides) -> NPCIdentity:
    data = {
        "name": "Kael",
        "age": 28,
        "species": "Synthetic",
        "role": "Navigator",
    }
    data.update(overrides)
    return NPCIdentity(**data)


def test_identity_auto_generates_unique_ids() -> None:
    npc_a = NPCCharacter(identity=_base_identity(name="Unit-A"))
    npc_b = NPCCharacter(identity=_base_identity(name="Unit-B"))
    assert npc_a.identity.id != npc_b.identity.id
    assert len(npc_a.identity.id) > 0


def test_identity_missing_required_fields_rejected() -> None:
    with pytest.raises(ValidationError):
        NPCIdentity(age=20, species="Human", role="Guard")  # missing name

    with pytest.raises(ValidationError):
        NPCIdentity(name="Aria", species="Human", role="Guard")  # missing age

    with pytest.raises(ValidationError):
        NPCIdentity(name="Aria", age=20, role="Guard")  # missing species

    with pytest.raises(ValidationError):
        NPCIdentity(name="Aria", age=20, species="Human")  # missing role


def test_identity_blank_strings_and_negative_age_rejected() -> None:
    with pytest.raises(ValidationError):
        _base_identity(name="   ")

    with pytest.raises(ValidationError):
        _base_identity(age=-1)

    with pytest.raises(ValidationError):
        _base_identity(age=True)


def test_optional_attributes_support_empty_values() -> None:
    npc = NPCCharacter(
        identity=NPCIdentity(
            name="Echo",
            age=0,
            gender=None,
            species="AI Construct",
            role="Archivist",
            background="",
            backstory=None,
        ),
        psychology=PsychologyProfile(
            values=[],
            beliefs=[],
            moral_alignment="",
            decision_style="",
        ),
    )
    assert npc.identity.gender is None
    assert npc.identity.background == ""
    assert npc.identity.backstory == ""
    assert npc.psychology.moral_alignment == ""


@pytest.mark.parametrize(
    "trait_name,bad_value",
    [
        ("courage", -1),
        ("intelligence", 101),
        ("honesty", 150.5),
        ("ambition", -0.1),
        ("humor", True),
        ("sociability", float("nan")),
    ],
)
def test_invalid_personality_values_rejected(trait_name: str, bad_value: object) -> None:
    with pytest.raises(ValidationError):
        PersonalityProfile(**{trait_name: bad_value})


def test_custom_personality_traits_and_descriptive_labels() -> None:
    profile = PersonalityProfile(
        curiosity=92,
        custom_traits={"stoicism": 88, "wanderlust": 74.5},
        descriptive_labels=["methodical", "nomadic", "observant"],
    )
    assert profile.custom_traits["stoicism"] == 88
    assert profile.custom_traits["wanderlust"] == 74.5
    assert "methodical" in profile.descriptive_labels

    with pytest.raises(ValidationError):
        PersonalityProfile(custom_traits={"stoicism": 105})

    with pytest.raises(ValidationError):
        PersonalityProfile(custom_traits={"courage": 80})  # collides with core trait


@pytest.mark.parametrize(
    "field_name,bad_value",
    [
        ("health", -5),
        ("health", 101),
        ("energy", -1),
        ("energy", 120),
        ("stress", -10),
        ("stress", 200),
        ("emotion_intensity", -1),
        ("emotion_intensity", 100.1),
    ],
)
def test_dynamic_state_range_validation(field_name: str, bad_value: float) -> None:
    with pytest.raises(ValidationError):
        DynamicState(**{field_name: bad_value})


def test_knowledge_separation_and_disclosure_rules() -> None:
    psychology = PsychologyProfile(beliefs=["All factions act out of self-interest."])
    knowledge = KnowledgeProfile(
        known_facts=[KnownFact(content="Dock 7 closes at midnight.", source="harbor_notice")],
        suspicions=[Suspicion(subject="dockmaster", hypothesis="Accepts off-book bribes.")],
        unknown_information=[UnknownInformation(topic="vault_code")],
        secrets=[Secret(content="Carries an encrypted diplomatic pouch.", sensitivity=95)],
        disclosure_rules=[
            DisclosureRule(
                target_topic="diplomatic pouch",
                willingness=0,
                conditions=["never_under_duress"],
            )
        ],
    )
    assert not hasattr(knowledge, "beliefs")
    assert len(psychology.beliefs) == 1
    assert knowledge.known_facts[0].content != knowledge.suspicions[0].hypothesis
    assert knowledge.disclosure_rules[0].willingness == 0


def test_persistent_profile_separated_from_dynamic_state() -> None:
    npc = NPCCharacter(
        identity=_base_identity(),
        dynamic_state=DynamicState(health=42, stress=80, current_emotion="tense"),
    )
    persistent = npc.persistent_profile
    assert persistent.identity.name == "Kael"
    assert not hasattr(persistent, "dynamic_state")


def test_self_relationship_and_duplicate_ids_rejected() -> None:
    with pytest.raises(ValidationError):
        NPCCreate(
            identity=_base_identity(id="npc-1"),
            relationships=[
                Relationship(
                    target_npc_id="npc-1",
                    relationship_type="self",
                )
            ],
        )

    with pytest.raises(ValidationError):
        NPCCreate(
            identity=_base_identity(id="npc-1"),
            relationships=[
                Relationship(id="rel-dup", target_npc_id="npc-2", relationship_type="ally"),
                Relationship(id="rel-dup", target_npc_id="npc-3", relationship_type="rival"),
            ],
        )

    with pytest.raises(ValidationError):
        NPCCreate(
            identity=_base_identity(id="npc-1"),
            memory=MemoryStore(
                short_term=[MemoryEntry(id="mem-dup", summary="Saw a ship dock.")],
                long_term=[MemoryEntry(id="mem-dup", summary="Learned celestial navigation.")],
            ),
        )


def test_private_chain_of_thought_field_rejected() -> None:
    with pytest.raises(ValidationError):
        NPCCreate(
            identity=_base_identity(),
            chain_of_thought="hidden private reasoning",  # type: ignore[call-arg]
        )


def test_flexible_custom_attributes_types_and_validation() -> None:
    attrs = [
        CustomAttribute(
            name="Luck",
            category="fortune",
            description="Modifier affecting probability-based events.",
            attribute_type="numeric",
            value=14,
            min_value=-20,
            max_value=20,
        ),
        CustomAttribute(
            name="Night Vision",
            category="physical",
            description="Can perceive clearly in low-light environments.",
            attribute_type="boolean",
            value=True,
        ),
        CustomAttribute(
            name="Temperament",
            category="emotional",
            description="Baseline emotional reactivity category.",
            attribute_type="categorical",
            value="Stoic",
            options=["Stoic", "Volatile", "Melancholic"],
        ),
        CustomAttribute(
            name="Speech Catchphrase",
            category="social",
            description="Signature phrase used during negotiations.",
            attribute_type="text",
            value="Every ledger balances eventually.",
        ),
    ]
    npc = NPCCreate(identity=_base_identity(), custom_attributes=attrs)
    assert len(npc.custom_attributes) == 4
    assert npc.custom_attributes[0].min_value == -20

    # Out of custom bounds -> rejected
    with pytest.raises(ValidationError):
        CustomAttribute(
            name="Luck",
            category="fortune",
            attribute_type="numeric",
            value=25,
            min_value=-20,
            max_value=20,
        )

    # Boolean given string -> rejected
    with pytest.raises(ValidationError):
        CustomAttribute(
            name="Night Vision",
            category="physical",
            attribute_type="boolean",
            value="yes",
        )

    # Categorical value outside options -> rejected
    with pytest.raises(ValidationError):
        CustomAttribute(
            name="Temperament",
            category="emotional",
            attribute_type="categorical",
            value="Chaotic",
            options=["Stoic", "Volatile"],
        )

    # Duplicate category + name -> rejected
    with pytest.raises(ValidationError):
        NPCCreate(
            identity=_base_identity(),
            custom_attributes=[
                CustomAttribute(name="Luck", category="fortune", attribute_type="numeric", value=5),
                CustomAttribute(name="luck", category="Fortune", attribute_type="numeric", value=8),
            ],
        )

