"""Pydantic schemas for NPC Chat conversations, messages, settings, and context inspection."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import Field

from app.schemas.common import NonEmptyStr, OptionalText, StrictBaseModel, utc_now

SenderType = Literal["player", "npc", "system"]
ResponseLengthOption = Literal["concise", "balanced", "detailed"]
MemoryUsageOption = Literal["off", "minimal", "balanced", "deep"]
CharacterConsistencyOption = Literal["flexible", "balanced", "strict"]


class ConversationSettings(StrictBaseModel):
    """Per-conversation generation and cognitive configuration."""

    creativity: float = Field(
        default=0.7,
        ge=0.0,
        le=1.0,
        description="Response creativity / sampling temperature (0.0 to 1.0).",
    )
    response_length: ResponseLengthOption = Field(
        default="balanced",
        description="Target length of NPC responses.",
    )
    memory_usage: MemoryUsageOption = Field(
        default="balanced",
        description="Depth of NPC memory retrieval and post-turn memory storage.",
    )
    character_consistency: CharacterConsistencyOption = Field(
        default="strict",
        description="Strictness of adherence to character traits, knowledge, and disclosure rules.",
    )


class ConversationSettingsUpdate(StrictBaseModel):
    """Partial update for conversation settings."""

    creativity: float | None = Field(default=None, ge=0.0, le=1.0)
    response_length: ResponseLengthOption | None = None
    memory_usage: MemoryUsageOption | None = None
    character_consistency: CharacterConsistencyOption | None = None


class ConversationCreate(StrictBaseModel):
    """Request payload for starting a new conversation with an NPC."""

    title: OptionalText = ""
    settings: ConversationSettings = Field(default_factory=ConversationSettings)


class ConversationUpdate(StrictBaseModel):
    """Request payload for renaming a conversation or updating its settings."""

    title: NonEmptyStr | None = None
    settings: ConversationSettingsUpdate | None = None


class ChatMessageSchema(StrictBaseModel):
    """Serialized chat message returned by conversation APIs."""

    id: str
    conversation_id: str
    sender_type: SenderType
    content: str
    timestamp: datetime
    metadata: dict[str, Any] = Field(default_factory=dict)


class ConversationSchema(StrictBaseModel):
    """Conversation metadata without full message list."""

    id: str
    npc_id: str
    title: str
    settings: ConversationSettings = Field(default_factory=ConversationSettings)
    created_at: datetime
    updated_at: datetime
    message_count: int = 0


class ConversationDetailSchema(ConversationSchema):
    """Conversation metadata paired with ordered message history."""

    messages: list[ChatMessageSchema] = Field(default_factory=list)


class SendMessageRequest(StrictBaseModel):
    """Incoming player message payload for POST /conversations/{conversation_id}/messages."""

    content: NonEmptyStr = Field(..., description="Natural-language message sent to the NPC.")
    player_id: NonEmptyStr = Field(
        default="player",
        description="Optional identifier used to look up player-specific memories and relationships.",
    )
    settings_override: ConversationSettingsUpdate | None = Field(
        default=None,
        description="Optional per-turn override of conversation settings.",
    )


class DecisionSummary(StrictBaseModel):
    """Structured character decision summary (no private LLM chain-of-thought)."""

    tone: str = ""
    behavioral_stance: str = ""
    knowledge_used: list[str] = Field(default_factory=list)
    knowledge_withheld: list[str] = Field(default_factory=list)
    uncertainty_acknowledged: bool = False
    goals_considered: list[str] = Field(default_factory=list)
    emotional_shift: dict[str, Any] = Field(default_factory=dict)


class CharacterContextSnapshot(StrictBaseModel):
    """Developer-inspectable context snapshot showing what influenced a response."""

    npc_id: str
    npc_name: str
    personality_attributes_used: dict[str, Any] = Field(default_factory=dict)
    custom_attributes_used: list[dict[str, Any]] = Field(default_factory=list)
    relevant_knowledge: dict[str, Any] = Field(default_factory=dict)
    relevant_memories: list[dict[str, Any]] = Field(default_factory=list)
    current_emotional_state: dict[str, Any] = Field(default_factory=dict)
    relevant_relationships: list[dict[str, Any]] = Field(default_factory=list)
    influencing_goals: list[dict[str, Any]] = Field(default_factory=list)
    generation_settings: dict[str, Any] = Field(default_factory=dict)
    decision_summary: DecisionSummary = Field(default_factory=DecisionSummary)


class SendMessageResponse(StrictBaseModel):
    """Response returned after generating and persisting an NPC turn."""

    conversation_id: str
    player_message: ChatMessageSchema
    npc_message: ChatMessageSchema
    context_inspector: CharacterContextSnapshot
    memory_stored: dict[str, Any] | None = None
    generated_at: datetime = Field(default_factory=utc_now)


class LLMStatusResponse(StrictBaseModel):
    """Safe LLM provider status exposed to the frontend without credentials."""

    configured: bool
    provider: str | None = None
    model: str | None = None
    base_url_configured: bool = False
    detail: str

