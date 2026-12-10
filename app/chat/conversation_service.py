"""Service layer orchestrating NPC conversations, context building, LLM generation, and persistence."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.chat.character_prompt import build_character_messages
from app.chat.context_builder import build_character_context
from app.chat.memory_integration import evaluate_and_store_memory
from app.chat.models import ChatMessageRecord, ConversationRecord
from app.chat.response_generator import ConfiguredLLMProvider, LLMProviderProtocol
from app.chat.schemas import (
    ChatMessageSchema,
    ConversationCreate,
    ConversationDetailSchema,
    ConversationSchema,
    ConversationSettings,
    ConversationUpdate,
    ResponseLengthOption,
    SendMessageRequest,
    SendMessageResponse,
)
from app.repositories import NPCNotFoundError, NPCRepository
from app.schemas import DynamicStateUpdate
from app.schemas.common import generate_id, utc_now

_MAX_TOKENS_BY_LENGTH: dict[ResponseLengthOption, int] = {
    "concise": 350,
    "balanced": 650,
    "detailed": 1100,
}


class ConversationNotFoundError(Exception):
    """Raised when a conversation record cannot be found."""


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _msg_record_to_schema(rec: ChatMessageRecord) -> ChatMessageSchema:
    return ChatMessageSchema(
        id=rec.id,
        conversation_id=rec.conversation_id,
        sender_type=rec.sender_type,  # type: ignore[arg-type]
        content=rec.content,
        timestamp=_ensure_utc(rec.timestamp),
        metadata=dict(rec.message_metadata or {}),
    )


def _effective_temperature(settings: ConversationSettings) -> float:
    if settings.character_consistency == "strict":
        return round(min(1.0, max(0.0, settings.creativity * 0.75)), 3)
    if settings.character_consistency == "flexible":
        return round(min(1.0, max(0.0, settings.creativity * 1.15)), 3)
    return round(settings.creativity, 3)


class ConversationService:
    """Coordinates persistent conversations, character context, memory, and LLM responses."""

    def __init__(
        self,
        db: Session,
        llm_provider: LLMProviderProtocol | None = None,
    ) -> None:
        self.db = db
        self.npc_repo = NPCRepository(db)
        self.llm_provider = llm_provider or ConfiguredLLMProvider()

    def _get_conv_or_raise(self, conversation_id: str) -> ConversationRecord:
        stmt = (
            select(ConversationRecord)
            .where(ConversationRecord.id == conversation_id)
            .options(selectinload(ConversationRecord.messages))
            .execution_options(populate_existing=True)
        )
        conv = self.db.scalar(stmt)
        if conv is None:
            raise ConversationNotFoundError(
                f"Conversation '{conversation_id}' not found."
            )
        return conv

    def create_conversation(
        self,
        npc_id: str,
        payload: ConversationCreate,
    ) -> ConversationDetailSchema:
        """Create a new conversation bound to an existing NPC."""
        npc = self.npc_repo.get(npc_id)
        now = utc_now()
        title = payload.title.strip() if payload.title.strip() else f"Chat with {npc.identity.name}"

        conv = ConversationRecord(
            id=generate_id(),
            npc_id=npc_id,
            title=title,
            settings=payload.settings.model_dump(mode="json"),
            created_at=now,
            updated_at=now,
        )
        self.db.add(conv)
        self.db.commit()
        return self.get_conversation(conv.id)

    def list_conversations(self, npc_id: str) -> list[ConversationSchema]:
        """List all conversations belonging to a specific NPC."""
        # Ensure NPC exists (raises NPCNotFoundError -> 404 if missing)
        self.npc_repo.get(npc_id)

        stmt = (
            select(ConversationRecord)
            .where(ConversationRecord.npc_id == npc_id)
            .options(selectinload(ConversationRecord.messages))
            .execution_options(populate_existing=True)
            .order_by(ConversationRecord.updated_at.desc(), ConversationRecord.created_at.desc())
        )
        records = self.db.scalars(stmt).all()
        return [
            ConversationSchema(
                id=rec.id,
                npc_id=rec.npc_id,
                title=rec.title,
                settings=ConversationSettings.model_validate(rec.settings or {}),
                created_at=_ensure_utc(rec.created_at),
                updated_at=_ensure_utc(rec.updated_at),
                message_count=len(rec.messages),
            )
            for rec in records
        ]

    def get_conversation(self, conversation_id: str) -> ConversationDetailSchema:
        """Retrieve a conversation and its ordered message history."""
        rec = self._get_conv_or_raise(conversation_id)
        return ConversationDetailSchema(
            id=rec.id,
            npc_id=rec.npc_id,
            title=rec.title,
            settings=ConversationSettings.model_validate(rec.settings or {}),
            created_at=_ensure_utc(rec.created_at),
            updated_at=_ensure_utc(rec.updated_at),
            message_count=len(rec.messages),
            messages=[_msg_record_to_schema(m) for m in rec.messages],
        )

    def update_conversation(
        self,
        conversation_id: str,
        payload: ConversationUpdate,
    ) -> ConversationDetailSchema:
        """Rename a conversation and/or update its generation settings."""
        rec = self._get_conv_or_raise(conversation_id)
        if payload.title is not None:
            rec.title = payload.title
        if payload.settings is not None:
            current = ConversationSettings.model_validate(rec.settings or {})
            merged = current.model_copy(
                update=payload.settings.model_dump(exclude_unset=True, exclude_none=True)
            )
            rec.settings = merged.model_dump(mode="json")

        rec.updated_at = utc_now()
        self.db.commit()
        return self.get_conversation(conversation_id)

    def delete_conversation(self, conversation_id: str) -> None:
        """Delete a conversation and cascade-remove all its messages."""
        rec = self._get_conv_or_raise(conversation_id)
        self.db.delete(rec)
        self.db.commit()

    def get_messages(self, conversation_id: str) -> list[ChatMessageSchema]:
        """Retrieve ordered messages for a conversation."""
        rec = self._get_conv_or_raise(conversation_id)
        return [_msg_record_to_schema(m) for m in rec.messages]

    def send_message(
        self,
        conversation_id: str,
        request: SendMessageRequest,
    ) -> SendMessageResponse:
        """Run the 8-step character-conditioned response pipeline and persist the turn."""
        # 1 & 2. Validate incoming message (handled by Pydantic) and load conversation + NPC.
        conv = self._get_conv_or_raise(conversation_id)
        try:
            npc = self.npc_repo.get(conv.npc_id)
        except NPCNotFoundError as exc:
            raise NPCNotFoundError(
                f"Conversation '{conversation_id}' references missing NPC '{conv.npc_id}'."
            ) from exc

        base_settings = ConversationSettings.model_validate(conv.settings or {})
        effective_settings = (
            base_settings.model_copy(
                update=request.settings_override.model_dump(exclude_unset=True, exclude_none=True)
            )
            if request.settings_override is not None
            else base_settings
        )

        # 3. Retrieve relevant conversation history.
        history = [_msg_record_to_schema(m) for m in conv.messages]

        # 4 & 5. Build character context + retrieve NPC-scoped memories.
        ctx = build_character_context(
            npc=npc,
            user_message=request.content,
            history=history,
            settings=effective_settings,
            player_id=request.player_id,
        )
        prompt_messages = build_character_messages(ctx, request.content)

        # 6. Generate response using configured LLM provider (before mutating DB!).
        temperature = _effective_temperature(effective_settings)
        max_tokens = _MAX_TOKENS_BY_LENGTH.get(effective_settings.response_length, 650)
        generation = self.llm_provider.generate(
            prompt_messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )

        # 7. Validate and persist player message, NPC response, and selective memory/state updates.
        inspector = ctx.to_inspector_snapshot(
            provider=generation.provider or self.llm_provider.provider_name,
            model=generation.model or self.llm_provider.model_name,
        )
        inspector.decision_summary = generation.decision_summary

        max_seq = self.db.scalar(
            select(func.coalesce(func.max(ChatMessageRecord.sequence_number), 0)).where(
                ChatMessageRecord.conversation_id == conversation_id
            )
        )
        next_seq = int(max_seq or 0) + 1

        player_ts = utc_now()
        npc_ts = utc_now()

        player_record = ChatMessageRecord(
            id=generate_id(),
            conversation_id=conversation_id,
            sender_type="player",
            content=request.content,
            sequence_number=next_seq,
            timestamp=player_ts,
            message_metadata={"player_id": request.player_id},
        )
        npc_record = ChatMessageRecord(
            id=generate_id(),
            conversation_id=conversation_id,
            sender_type="npc",
            content=generation.reply,
            sequence_number=next_seq + 1,
            timestamp=npc_ts,
            message_metadata={
                "provider": inspector.generation_settings["provider"],
                "model": inspector.generation_settings["model"],
                "usage": generation.usage,
                "context_inspector": inspector.model_dump(mode="json"),
            },
        )

        self.db.add(player_record)
        self.db.add(npc_record)
        conv.updated_at = npc_ts
        self.db.commit()

        # Selective memory storage (non-destructive; never mutates persistent profile).
        memory_stored = evaluate_and_store_memory(
            repo=self.npc_repo,
            npc=npc,
            memory_candidate=generation.memory_candidate,
            memory_usage=effective_settings.memory_usage,
            player_id=request.player_id,
        )

        # Apply subtle bounded dynamic state update if an emotional shift was reported.
        self._apply_optional_emotional_shift(npc.identity.id, npc.dynamic_state, generation.decision_summary.emotional_shift)

        # 8. Return structured response.
        return SendMessageResponse(
            conversation_id=conversation_id,
            player_message=_msg_record_to_schema(player_record),
            npc_message=_msg_record_to_schema(npc_record),
            context_inspector=inspector,
            memory_stored=memory_stored,
            generated_at=npc_ts,
        )

    def _apply_optional_emotional_shift(
        self,
        npc_id: str,
        current_state: object,
        shift: dict,
    ) -> None:
        if not shift:
            return
        emotion = shift.get("emotion")
        intensity_delta = shift.get("intensity_delta", 0)
        stress_delta = shift.get("stress_delta", 0)

        patch_data: dict[str, object] = {}
        if isinstance(emotion, str) and emotion.strip():
            patch_data["current_emotion"] = emotion.strip()

        if isinstance(intensity_delta, (int, float)) and not isinstance(intensity_delta, bool):
            if intensity_delta != 0:
                base_intensity = getattr(current_state, "emotion_intensity", 0)
                patch_data["emotion_intensity"] = max(
                    0.0, min(100.0, float(base_intensity) + float(intensity_delta))
                )

        if isinstance(stress_delta, (int, float)) and not isinstance(stress_delta, bool):
            if stress_delta != 0:
                base_stress = getattr(current_state, "stress", 0)
                patch_data["stress"] = max(
                    0.0, min(100.0, float(base_stress) + float(stress_delta))
                )

        if patch_data:
            self.npc_repo.update_state(npc_id, DynamicStateUpdate(**patch_data))

