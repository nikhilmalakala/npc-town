"""Main composite NPC schemas combining all modular character sections."""

from pydantic import Field, model_validator

from app.schemas.behaviour import BehaviourProfile
from app.schemas.common import StrictBaseModel
from app.schemas.custom_attributes import CustomAttribute
from app.schemas.dynamic_state import DynamicState
from app.schemas.goals import GoalsProfile
from app.schemas.identity import NPCIdentity, NPCIdentityUpdate
from app.schemas.knowledge import KnowledgeProfile
from app.schemas.memory import MemoryStore
from app.schemas.metadata import NPCMetadata
from app.schemas.personality import PersonalityProfile
from app.schemas.psychology import PsychologyProfile
from app.schemas.relationships import Relationship


class PersistentCharacterProfile(StrictBaseModel):
    """Persistent character attributes separated from volatile dynamic state."""

    identity: NPCIdentity
    personality: PersonalityProfile = Field(default_factory=PersonalityProfile)
    psychology: PsychologyProfile = Field(default_factory=PsychologyProfile)
    knowledge: KnowledgeProfile = Field(default_factory=KnowledgeProfile)
    behaviour: BehaviourProfile = Field(default_factory=BehaviourProfile)
    goals: GoalsProfile = Field(default_factory=GoalsProfile)
    custom_attributes: list[CustomAttribute] = Field(default_factory=list)


class _NPCValidationMixin(StrictBaseModel):
    """Shared cross-section invariants for NPC models."""

    identity: NPCIdentity
    personality: PersonalityProfile = Field(default_factory=PersonalityProfile)
    psychology: PsychologyProfile = Field(default_factory=PsychologyProfile)
    knowledge: KnowledgeProfile = Field(default_factory=KnowledgeProfile)
    behaviour: BehaviourProfile = Field(default_factory=BehaviourProfile)
    goals: GoalsProfile = Field(default_factory=GoalsProfile)
    custom_attributes: list[CustomAttribute] = Field(default_factory=list)
    dynamic_state: DynamicState = Field(default_factory=DynamicState)
    memory: MemoryStore = Field(default_factory=MemoryStore)
    relationships: list[Relationship] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_cross_section_invariants(self) -> "_NPCValidationMixin":
        """Enforce unique relationship IDs, memory IDs, custom attributes, and no self-relationships."""
        seen_rel_ids: set[str] = set()
        for rel in self.relationships:
            if rel.target_npc_id == self.identity.id:
                raise ValueError(
                    f"NPC '{self.identity.id}' cannot have a relationship targeting itself."
                )
            if rel.id in seen_rel_ids:
                raise ValueError(f"Duplicate relationship id '{rel.id}' within NPC.")
            seen_rel_ids.add(rel.id)

        seen_mem_ids: set[str] = set()
        for bucket in (
            self.memory.short_term,
            self.memory.long_term,
            self.memory.important_events,
            self.memory.learned_information,
        ):
            for entry in bucket:
                if entry.id in seen_mem_ids:
                    raise ValueError(f"Duplicate memory entry id '{entry.id}' within NPC.")
                seen_mem_ids.add(entry.id)

        seen_attr_ids: set[str] = set()
        seen_attr_keys: set[tuple[str, str]] = set()
        for attr in self.custom_attributes:
            if attr.id in seen_attr_ids:
                raise ValueError(f"Duplicate custom attribute id '{attr.id}' within NPC.")
            seen_attr_ids.add(attr.id)
            key = (attr.category.lower(), attr.name.lower())
            if key in seen_attr_keys:
                raise ValueError(
                    f"Duplicate custom attribute '{attr.name}' in category '{attr.category}'."
                )
            seen_attr_keys.add(key)

        return self


class NPCCreate(_NPCValidationMixin):
    """Request payload for creating a new NPC."""

    metadata: NPCMetadata | None = Field(
        default=None,
        description="Optional metadata override (is_active, etc.). Timestamps are managed by the server.",
    )


class NPCUpdate(_NPCValidationMixin):
    """Request payload for full NPC replacement via PUT /npcs/{npc_id}."""

    identity: NPCIdentityUpdate
    metadata: NPCMetadata | None = Field(
        default=None,
        description="Optional metadata update (e.g., toggling is_active).",
    )


class NPCCharacter(_NPCValidationMixin):
    """Main composite NPC model combining all persistent, dynamic, relational, and metadata sections."""

    metadata: NPCMetadata = Field(default_factory=NPCMetadata)

    @property
    def persistent_profile(self) -> PersistentCharacterProfile:
        """Return only the persistent character sections without dynamic state."""
        return PersistentCharacterProfile(
            identity=self.identity,
            personality=self.personality,
            psychology=self.psychology,
            knowledge=self.knowledge,
            behaviour=self.behaviour,
            goals=self.goals,
            custom_attributes=self.custom_attributes,
        )


class NPCDeleteResponse(StrictBaseModel):
    """Confirmation payload returned when an NPC is deleted."""

    detail: str
    id: str
