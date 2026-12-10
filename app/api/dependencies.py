"""FastAPI dependencies."""

from fastapi import Depends
from sqlalchemy.orm import Session

from app.chat.conversation_service import ConversationService
from app.db.session import get_db
from app.repositories import NPCRepository


def get_npc_repository(db: Session = Depends(get_db)) -> NPCRepository:
    """Provide an NPCRepository bound to the current request's database session."""
    return NPCRepository(db)


def get_conversation_service(db: Session = Depends(get_db)) -> ConversationService:
    """Provide a ConversationService bound to the current request's database session."""
    return ConversationService(db)
