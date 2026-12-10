"""SQLAlchemy ORM models for persistent NPC conversations and chat messages."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, JSONBCompat
from app.schemas.common import utc_now


class ConversationRecord(Base):
    """Persistent conversation session belonging to a single NPC."""

    __tablename__ = "npc_conversations"

    id: Mapped[str] = mapped_column(String(128), primary_key=True)
    npc_id: Mapped[str] = mapped_column(
        String(128),
        ForeignKey("npcs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    settings: Mapped[dict] = mapped_column(JSONBCompat, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )

    messages: Mapped[list[ChatMessageRecord]] = relationship(
        "ChatMessageRecord",
        back_populates="conversation",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="ChatMessageRecord.sequence_number.asc(), ChatMessageRecord.timestamp.asc()",
    )


class ChatMessageRecord(Base):
    """Persistent message within an NPC conversation."""

    __tablename__ = "npc_chat_messages"
    __table_args__ = (
        CheckConstraint(
            "sender_type IN ('player', 'npc', 'system')",
            name="ck_chat_message_sender_type",
        ),
        Index("ix_chat_messages_conv_seq", "conversation_id", "sequence_number"),
    )

    id: Mapped[str] = mapped_column(String(128), primary_key=True)
    conversation_id: Mapped[str] = mapped_column(
        String(128),
        ForeignKey("npc_conversations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    sender_type: Mapped[str] = mapped_column(String(32), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    sequence_number: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    # Column name in DB is "metadata"; attribute named message_metadata to avoid SQLAlchemy Base.metadata clash.
    message_metadata: Mapped[dict] = mapped_column(
        "metadata",
        JSONBCompat,
        nullable=False,
        default=dict,
    )

    conversation: Mapped[ConversationRecord] = relationship(
        "ConversationRecord",
        back_populates="messages",
    )

