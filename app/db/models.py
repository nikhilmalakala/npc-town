"""PostgreSQL-compatible SQLAlchemy ORM models.

Persistent NPC attributes (`npcs`), mutable runtime state (`npc_dynamic_states`),
episodic/learned memory (`npc_memories`), and inter-NPC relationships
(`npc_relationships`) are stored in separate tables so persistent character traits
remain structurally decoupled from dynamic state.
"""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, JSONBCompat
from app.schemas.common import utc_now


class NPCRecord(Base):
    """Persistent NPC identity, profile sections, and lifecycle metadata."""

    __tablename__ = "npcs"
    __table_args__ = (
        CheckConstraint("age >= 0", name="ck_npcs_age_non_negative"),
    )

    id: Mapped[str] = mapped_column(String(128), primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    age: Mapped[float] = mapped_column(Float, nullable=False)
    gender: Mapped[str | None] = mapped_column(String(128), nullable=True)
    species: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    role: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    background: Mapped[str] = mapped_column(Text, nullable=False, default="")
    backstory: Mapped[str] = mapped_column(Text, nullable=False, default="")

    personality: Mapped[dict] = mapped_column(JSONBCompat, nullable=False)
    psychology: Mapped[dict] = mapped_column(JSONBCompat, nullable=False)
    knowledge: Mapped[dict] = mapped_column(JSONBCompat, nullable=False)
    behaviour: Mapped[dict] = mapped_column(JSONBCompat, nullable=False)
    goals: Mapped[dict] = mapped_column(JSONBCompat, nullable=False)
    narrative: Mapped[dict] = mapped_column(JSONBCompat, nullable=False, default=dict)
    custom_attributes: Mapped[list] = mapped_column(JSONBCompat, nullable=False, default=list)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    last_updated: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)

    dynamic_state: Mapped[NPCDynamicStateRecord] = relationship(
        "NPCDynamicStateRecord",
        back_populates="npc",
        uselist=False,
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    memories: Mapped[list[NPCMemoryRecord]] = relationship(
        "NPCMemoryRecord",
        back_populates="npc",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="NPCMemoryRecord.timestamp",
    )
    relationships: Mapped[list[NPCRelationshipRecord]] = relationship(
        "NPCRelationshipRecord",
        back_populates="npc",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="NPCRelationshipRecord.created_at",
    )


class NPCDynamicStateRecord(Base):
    """Volatile runtime state table separated from persistent NPC profile."""

    __tablename__ = "npc_dynamic_states"
    __table_args__ = (
        CheckConstraint(
            "emotion_intensity >= 0 AND emotion_intensity <= 100",
            name="ck_state_emotion_intensity_range",
        ),
        CheckConstraint("health >= 0 AND health <= 100", name="ck_state_health_range"),
        CheckConstraint("energy >= 0 AND energy <= 100", name="ck_state_energy_range"),
        CheckConstraint("stress >= 0 AND stress <= 100", name="ck_state_stress_range"),
    )

    npc_id: Mapped[str] = mapped_column(
        String(128),
        ForeignKey("npcs.id", ondelete="CASCADE"),
        primary_key=True,
    )
    current_emotion: Mapped[str] = mapped_column(String(128), nullable=False, default="neutral")
    emotion_intensity: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    mood: Mapped[str] = mapped_column(String(128), nullable=False, default="neutral")
    health: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    energy: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    stress: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    current_activity: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    current_location: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )

    npc: Mapped[NPCRecord] = relationship("NPCRecord", back_populates="dynamic_state")


class NPCMemoryRecord(Base):
    """Normalized episodic and learned memory entries for each NPC."""

    __tablename__ = "npc_memories"
    __table_args__ = (
        CheckConstraint("importance >= 0 AND importance <= 100", name="ck_memory_importance_range"),
        CheckConstraint(
            "emotional_valence >= -100 AND emotional_valence <= 100",
            name="ck_memory_valence_range",
        ),
        Index("ix_npc_memories_npc_bucket", "npc_id", "memory_type"),
    )

    id: Mapped[str] = mapped_column(String(128), primary_key=True)
    npc_id: Mapped[str] = mapped_column(
        String(128),
        ForeignKey("npcs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    memory_type: Mapped[str] = mapped_column(String(32), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    details: Mapped[str] = mapped_column(Text, nullable=False, default="")
    importance: Mapped[float] = mapped_column(Float, nullable=False, default=50.0)
    emotional_valence: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    involved_npc_ids: Mapped[list] = mapped_column(JSONBCompat, nullable=False, default=list)
    location: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    tags: Mapped[list] = mapped_column(JSONBCompat, nullable=False, default=list)

    npc: Mapped[NPCRecord] = relationship("NPCRecord", back_populates="memories")


class NPCRelationshipRecord(Base):
    """Independently identifiable directed relationship records between NPCs."""

    __tablename__ = "npc_relationships"
    __table_args__ = (
        CheckConstraint("npc_id <> target_npc_id", name="ck_relationship_no_self_link"),
        CheckConstraint("trust >= 0 AND trust <= 100", name="ck_relationship_trust_range"),
        CheckConstraint("affection >= 0 AND affection <= 100", name="ck_relationship_affection_range"),
        CheckConstraint("hostility >= 0 AND hostility <= 100", name="ck_relationship_hostility_range"),
        CheckConstraint("loyalty >= 0 AND loyalty <= 100", name="ck_relationship_loyalty_range"),
        Index("ix_npc_relationships_pair", "npc_id", "target_npc_id"),
    )

    id: Mapped[str] = mapped_column(String(128), primary_key=True)
    npc_id: Mapped[str] = mapped_column(
        String(128),
        ForeignKey("npcs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    target_npc_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    relationship_type: Mapped[str] = mapped_column(String(128), nullable=False)
    trust: Mapped[float] = mapped_column(Float, nullable=False, default=50.0)
    affection: Mapped[float] = mapped_column(Float, nullable=False, default=50.0)
    hostility: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    loyalty: Mapped[float] = mapped_column(Float, nullable=False, default=50.0)
    shared_experiences: Mapped[list] = mapped_column(JSONBCompat, nullable=False, default=list)
    relevant_history: Mapped[list] = mapped_column(JSONBCompat, nullable=False, default=list)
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

    npc: Mapped[NPCRecord] = relationship("NPCRecord", back_populates="relationships")

