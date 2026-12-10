"""FastAPI dependencies."""

from fastapi import Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.repositories import NPCRepository


def get_npc_repository(db: Session = Depends(get_db)) -> NPCRepository:
    """Provide an NPCRepository bound to the current request's database session."""
    return NPCRepository(db)

