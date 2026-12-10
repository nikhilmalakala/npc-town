"""Modular Pydantic data models for the Universal Autonomous NPC Intelligence Engine."""

from app.schemas.behaviour import BehaviourProfile
from app.schemas.custom_attributes import CustomAttribute, CustomAttributeType
from app.schemas.dynamic_state import DynamicState, DynamicStateUpdate
from app.schemas.goals import GoalItem, GoalsProfile
from app.schemas.identity import NPCIdentity, NPCIdentityUpdate
from app.schemas.knowledge import (
    DisclosureRule,
    KnowledgeProfile,
    KnownFact,
    Secret,
    Skill,
    Suspicion,
    UnknownInformation,
)
from app.schemas.memory import MemoryAppendRequest, MemoryBucket, MemoryEntry, MemoryStore, MemoryUpdate
from app.schemas.metadata import NPCMetadata
from app.schemas.npc import (
    NPCCharacter,
    NPCCreate,
    NPCDeleteResponse,
    NPCUpdate,
    PersistentCharacterProfile,
)
from app.schemas.personality import CORE_PERSONALITY_TRAITS, PersonalityProfile
from app.schemas.psychology import PsychologyProfile
from app.schemas.relationships import Relationship, RelationshipUpdate

__all__ = [
    "BehaviourProfile",
    "CORE_PERSONALITY_TRAITS",
    "CustomAttribute",
    "CustomAttributeType",
    "DisclosureRule",
    "DynamicState",
    "DynamicStateUpdate",
    "GoalItem",
    "GoalsProfile",
    "KnowledgeProfile",
    "KnownFact",
    "MemoryAppendRequest",
    "MemoryBucket",
    "MemoryEntry",
    "MemoryStore",
    "MemoryUpdate",
    "NPCCharacter",
    "NPCCreate",
    "NPCDeleteResponse",
    "NPCIdentity",
    "NPCIdentityUpdate",
    "NPCMetadata",
    "NPCUpdate",
    "PersistentCharacterProfile",
    "PersonalityProfile",
    "PsychologyProfile",
    "Relationship",
    "RelationshipUpdate",
    "Secret",
    "Skill",
    "Suspicion",
    "UnknownInformation",
]
