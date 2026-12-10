"""REST API endpoints for NPC conversations, chat messages, and LLM status."""

from fastapi import APIRouter, Depends, status

from app.api.dependencies import get_conversation_service
from app.chat.conversation_service import ConversationService
from app.chat.schemas import (
    ChatMessageSchema,
    ConversationCreate,
    ConversationDetailSchema,
    ConversationSchema,
    ConversationUpdate,
    LLMStatusResponse,
    SendMessageRequest,
    SendMessageResponse,
)
from app.core.config import get_llm_settings
from app.schemas import NPCDeleteResponse

router = APIRouter(tags=["NPC Chat"])


@router.get(
    "/chat/status",
    response_model=LLMStatusResponse,
    status_code=status.HTTP_200_OK,
    summary="Inspect backend LLM provider configuration status",
)
def get_chat_status() -> LLMStatusResponse:
    """Report whether an LLM provider is configured without exposing credentials."""
    cfg = get_llm_settings()
    if not cfg.is_configured:
        return LLMStatusResponse(
            configured=False,
            provider=cfg.provider or None,
            model=cfg.model or None,
            base_url_configured=bool(cfg.base_url),
            detail=(
                "No LLM provider configured. Set LLM_PROVIDER, LLM_API_KEY, and LLM_MODEL "
                "(and LLM_BASE_URL if using openai_compatible) on the backend."
            ),
        )
    return LLMStatusResponse(
        configured=True,
        provider=cfg.provider,
        model=cfg.model,
        base_url_configured=bool(cfg.base_url),
        detail=f"LLM provider '{cfg.provider}' configured with model '{cfg.model}'.",
    )


@router.post(
    "/npcs/{npc_id}/conversations",
    response_model=ConversationDetailSchema,
    status_code=status.HTTP_201_CREATED,
    summary="Start a new conversation with an NPC",
)
def create_conversation(
    npc_id: str,
    payload: ConversationCreate = ConversationCreate(),
    service: ConversationService = Depends(get_conversation_service),
) -> ConversationDetailSchema:
    """Create a persistent conversation bound to the specified NPC."""
    return service.create_conversation(npc_id, payload)


@router.get(
    "/npcs/{npc_id}/conversations",
    response_model=list[ConversationSchema],
    status_code=status.HTTP_200_OK,
    summary="List conversations for an NPC",
)
def list_npc_conversations(
    npc_id: str,
    service: ConversationService = Depends(get_conversation_service),
) -> list[ConversationSchema]:
    """Retrieve all conversations belonging to the specified NPC."""
    return service.list_conversations(npc_id)


@router.get(
    "/conversations/{conversation_id}",
    response_model=ConversationDetailSchema,
    status_code=status.HTTP_200_OK,
    summary="Retrieve a conversation and its message history",
)
def get_conversation(
    conversation_id: str,
    service: ConversationService = Depends(get_conversation_service),
) -> ConversationDetailSchema:
    """Retrieve a conversation with all persisted messages in order."""
    return service.get_conversation(conversation_id)


@router.patch(
    "/conversations/{conversation_id}",
    response_model=ConversationDetailSchema,
    status_code=status.HTTP_200_OK,
    summary="Rename a conversation or update its generation settings",
)
def update_conversation(
    conversation_id: str,
    payload: ConversationUpdate,
    service: ConversationService = Depends(get_conversation_service),
) -> ConversationDetailSchema:
    """Update a conversation's title or cognitive generation settings."""
    return service.update_conversation(conversation_id, payload)


@router.delete(
    "/conversations/{conversation_id}",
    response_model=NPCDeleteResponse,
    status_code=status.HTTP_200_OK,
    summary="Delete a conversation and its messages",
)
def delete_conversation(
    conversation_id: str,
    service: ConversationService = Depends(get_conversation_service),
) -> NPCDeleteResponse:
    """Delete a conversation and cascade-remove all its messages."""
    service.delete_conversation(conversation_id)
    return NPCDeleteResponse(detail="Conversation deleted successfully.", id=conversation_id)


@router.post(
    "/conversations/{conversation_id}/messages",
    response_model=SendMessageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Send a message to the NPC and generate a character-conditioned reply",
)
def send_message(
    conversation_id: str,
    payload: SendMessageRequest,
    service: ConversationService = Depends(get_conversation_service),
) -> SendMessageResponse:
    """Process a player message through context building, memory retrieval, and LLM generation."""
    return service.send_message(conversation_id, payload)


@router.get(
    "/conversations/{conversation_id}/messages",
    response_model=list[ChatMessageSchema],
    status_code=status.HTTP_200_OK,
    summary="Retrieve ordered message history for a conversation",
)
def get_conversation_messages(
    conversation_id: str,
    service: ConversationService = Depends(get_conversation_service),
) -> list[ChatMessageSchema]:
    """Retrieve all messages in a conversation in chronological sequence order."""
    return service.get_messages(conversation_id)

