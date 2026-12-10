"""SQLAlchemy repository for managing NPC records, state, memory, and relationships."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.db.models import (
    NPCDynamicStateRecord,
    NPCMemoryRecord,
    NPCRecord,
    NPCRelationshipRecord,
)
from app.schemas import (
    BehaviourProfile,
    CustomAttribute,
    DynamicState,
    DynamicStateUpdate,
    GoalsProfile,
    KnowledgeProfile,
    MemoryBucket,
    MemoryEntry,
    MemoryStore,
    MemoryUpdate,
    NPCCharacter,
    NPCCreate,
    NPCIdentity,
    NPCMetadata,
    NPCUpdate,
    PersonalityProfile,
    PsychologyProfile,
    Relationship,
    RelationshipUpdate,
)
from app.schemas.common import utc_now

MEMORY_BUCKETS: tuple[MemoryBucket, ...] = (
    "short_term",
    "long_term",
    "important_events",
    "learned_information",
)


class NPCNotFoundError(Exception):
    """Raised when an NPC or sub-resource cannot be found."""


class NPCAlreadyExistsError(Exception):
    """Raised when attempting to create an NPC with an existing ID."""


class NPCConflictError(Exception):
    """Raised on conflicting IDs or constraint violations."""


def _ensure_utc(dt: datetime) -> datetime:
    """Ensure datetime retrieved from SQLite/PostgreSQL is timezone-aware UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _age_to_number(age: float) -> int | float:
    """Preserve integer representation when age is a whole number."""
    return int(age) if float(age).is_integer() else age


def _extract_narrative(identity: NPCIdentity) -> dict[str, str]:
    """Extract extended narrative fields stored in the NPCRecord.narrative JSON column."""
    return {
        "character_description": identity.character_description,
        "childhood_upbringing": identity.childhood_upbringing,
        "family_and_important_people": identity.family_and_important_people,
        "past_experiences": identity.past_experiences,
        "important_life_events": identity.important_life_events,
        "ambitions_and_motivations": identity.ambitions_and_motivations,
    }


def _record_to_schema(record: NPCRecord) -> NPCCharacter:
    """Convert an ORM NPCRecord (with loaded relations) into an NPCCharacter schema."""
    narrative = record.narrative or {}
    identity = NPCIdentity(
        id=record.id,
        name=record.name,
        age=_age_to_number(record.age),
        gender=record.gender,
        species=record.species,
        role=record.role,
        background=record.background,
        backstory=record.backstory,
        character_description=narrative.get("character_description", ""),
        childhood_upbringing=narrative.get("childhood_upbringing", ""),
        family_and_important_people=narrative.get("family_and_important_people", ""),
        past_experiences=narrative.get("past_experiences", ""),
        important_life_events=narrative.get("important_life_events", ""),
        ambitions_and_motivations=narrative.get("ambitions_and_motivations", ""),
    )

    state_rec = record.dynamic_state
    dynamic_state = (
        DynamicState(
            current_emotion=state_rec.current_emotion,
            emotion_intensity=state_rec.emotion_intensity,
            mood=state_rec.mood,
            health=state_rec.health,
            energy=state_rec.energy,
            stress=state_rec.stress,
            current_activity=state_rec.current_activity,
            current_location=state_rec.current_location,
        )
        if state_rec is not None
        else DynamicState()
    )

    buckets: dict[str, list[MemoryEntry]] = {bucket: [] for bucket in MEMORY_BUCKETS}
    for mem in record.memories:
        buckets[mem.memory_type].append(
            MemoryEntry(
                id=mem.id,
                summary=mem.summary,
                details=mem.details,
                importance=mem.importance,
                emotional_valence=mem.emotional_valence,
                timestamp=_ensure_utc(mem.timestamp),
                involved_npc_ids=list(mem.involved_npc_ids),
                location=mem.location,
                tags=list(mem.tags),
            )
        )

    relationships = [
        Relationship(
            id=rel.id,
            target_npc_id=rel.target_npc_id,
            relationship_type=rel.relationship_type,
            trust=rel.trust,
            affection=rel.affection,
            hostility=rel.hostility,
            loyalty=rel.loyalty,
            shared_experiences=list(rel.shared_experiences),
            relevant_history=list(rel.relevant_history),
        )
        for rel in record.relationships
    ]

    metadata = NPCMetadata(
        created_at=_ensure_utc(record.created_at),
        last_updated=_ensure_utc(record.last_updated),
        is_active=record.is_active,
    )

    custom_attributes = [
        CustomAttribute.model_validate(item) for item in (record.custom_attributes or [])
    ]

    return NPCCharacter(
        identity=identity,
        personality=PersonalityProfile.model_validate(record.personality),
        psychology=PsychologyProfile.model_validate(record.psychology),
        knowledge=KnowledgeProfile.model_validate(record.knowledge),
        behaviour=BehaviourProfile.model_validate(record.behaviour),
        goals=GoalsProfile.model_validate(record.goals),
        custom_attributes=custom_attributes,
        dynamic_state=dynamic_state,
        memory=MemoryStore(**buckets),
        relationships=relationships,
        metadata=metadata,
    )


def _build_memory_records(npc_id: str, memory: MemoryStore) -> list[NPCMemoryRecord]:
    """Flatten categorized MemoryStore into ORM NPCMemoryRecord instances."""
    records: list[NPCMemoryRecord] = []
    for bucket in MEMORY_BUCKETS:
        for entry in getattr(memory, bucket):
            records.append(
                NPCMemoryRecord(
                    id=entry.id,
                    npc_id=npc_id,
                    memory_type=bucket,
                    summary=entry.summary,
                    details=entry.details,
                    importance=float(entry.importance),
                    emotional_valence=float(entry.emotional_valence),
                    timestamp=entry.timestamp,
                    involved_npc_ids=list(entry.involved_npc_ids),
                    location=entry.location,
                    tags=list(entry.tags),
                )
            )
    return records


def _build_relationship_records(
    npc_id: str,
    relationships: list[Relationship],
    now: datetime,
) -> list[NPCRelationshipRecord]:
    """Convert Relationship schemas into ORM NPCRelationshipRecord instances."""
    return [
        NPCRelationshipRecord(
            id=rel.id,
            npc_id=npc_id,
            target_npc_id=rel.target_npc_id,
            relationship_type=rel.relationship_type,
            trust=float(rel.trust),
            affection=float(rel.affection),
            hostility=float(rel.hostility),
            loyalty=float(rel.loyalty),
            shared_experiences=list(rel.shared_experiences),
            relevant_history=list(rel.relevant_history),
            created_at=now,
            updated_at=now,
        )
        for rel in relationships
    ]


class NPCRepository:
    """Data-access repository for NPC CRUD and sub-resource operations."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def _get_record_or_raise(self, npc_id: str) -> NPCRecord:
        stmt = (
            select(NPCRecord)
            .where(NPCRecord.id == npc_id)
            .options(
                selectinload(NPCRecord.dynamic_state),
                selectinload(NPCRecord.memories),
                selectinload(NPCRecord.relationships),
            )
            .execution_options(populate_existing=True)
        )
        record = self.db.scalar(stmt)
        if record is None:
            raise NPCNotFoundError(f"NPC '{npc_id}' not found.")
        return record

    def create(self, payload: NPCCreate) -> NPCCharacter:
        """Persist a new NPC and its dynamic state, memories, and relationships."""
        npc_id = payload.identity.id
        existing = self.db.scalar(select(NPCRecord.id).where(NPCRecord.id == npc_id))
        if existing is not None:
            raise NPCAlreadyExistsError(f"NPC with id '{npc_id}' already exists.")

        now = utc_now()
        is_active = payload.metadata.is_active if payload.metadata is not None else True

        record = NPCRecord(
            id=npc_id,
            name=payload.identity.name,
            age=float(payload.identity.age),
            gender=payload.identity.gender,
            species=payload.identity.species,
            role=payload.identity.role,
            background=payload.identity.background,
            backstory=payload.identity.backstory,
            personality=payload.personality.model_dump(mode="json"),
            psychology=payload.psychology.model_dump(mode="json"),
            knowledge=payload.knowledge.model_dump(mode="json"),
            behaviour=payload.behaviour.model_dump(mode="json"),
            goals=payload.goals.model_dump(mode="json"),
            narrative=_extract_narrative(payload.identity),
            custom_attributes=[attr.model_dump(mode="json") for attr in payload.custom_attributes],
            created_at=now,
            last_updated=now,
            is_active=is_active,
        )

        record.dynamic_state = NPCDynamicStateRecord(
            npc_id=npc_id,
            current_emotion=payload.dynamic_state.current_emotion,
            emotion_intensity=float(payload.dynamic_state.emotion_intensity),
            mood=payload.dynamic_state.mood,
            health=float(payload.dynamic_state.health),
            energy=float(payload.dynamic_state.energy),
            stress=float(payload.dynamic_state.stress),
            current_activity=payload.dynamic_state.current_activity,
            current_location=payload.dynamic_state.current_location,
            updated_at=now,
        )
        record.memories = _build_memory_records(npc_id, payload.memory)
        record.relationships = _build_relationship_records(npc_id, payload.relationships, now)

        self.db.add(record)
        try:
            self.db.commit()
        except IntegrityError as exc:
            self.db.rollback()
            raise NPCConflictError(f"Database constraint violation while creating NPC: {exc.orig}") from exc

        return _record_to_schema(self._get_record_or_raise(npc_id))

    def list_all(
        self,
        *,
        skip: int = 0,
        limit: int = 100,
        species: str | None = None,
        role: str | None = None,
        is_active: bool | None = None,
    ) -> list[NPCCharacter]:
        """List NPCs with optional filtering and pagination."""
        stmt = (
            select(NPCRecord)
            .options(
                selectinload(NPCRecord.dynamic_state),
                selectinload(NPCRecord.memories),
                selectinload(NPCRecord.relationships),
            )
            .execution_options(populate_existing=True)
            .order_by(NPCRecord.created_at.asc(), NPCRecord.id.asc())
            .offset(skip)
            .limit(limit)
        )
        if species is not None:
            stmt = stmt.where(NPCRecord.species == species)
        if role is not None:
            stmt = stmt.where(NPCRecord.role == role)
        if is_active is not None:
            stmt = stmt.where(NPCRecord.is_active == is_active)

        records = self.db.scalars(stmt).all()
        return [_record_to_schema(rec) for rec in records]

    def get(self, npc_id: str) -> NPCCharacter:
        """Retrieve a single NPC by ID."""
        return _record_to_schema(self._get_record_or_raise(npc_id))

    def update(self, npc_id: str, payload: NPCUpdate) -> NPCCharacter:
        """Replace an existing NPC's data while preserving its ID and created_at timestamp."""
        if payload.identity.id is not None and payload.identity.id != npc_id:
            raise NPCConflictError(
                f"Path npc_id '{npc_id}' does not match payload identity.id '{payload.identity.id}'."
            )

        record = self._get_record_or_raise(npc_id)
        now = utc_now()

        record.name = payload.identity.name
        record.age = float(payload.identity.age)
        record.gender = payload.identity.gender
        record.species = payload.identity.species
        record.role = payload.identity.role
        record.background = payload.identity.background
        record.backstory = payload.identity.backstory
        record.personality = payload.personality.model_dump(mode="json")
        record.psychology = payload.psychology.model_dump(mode="json")
        record.knowledge = payload.knowledge.model_dump(mode="json")
        record.behaviour = payload.behaviour.model_dump(mode="json")
        record.goals = payload.goals.model_dump(mode="json")
        record.narrative = {
            "character_description": payload.identity.character_description,
            "childhood_upbringing": payload.identity.childhood_upbringing,
            "family_and_important_people": payload.identity.family_and_important_people,
            "past_experiences": payload.identity.past_experiences,
            "important_life_events": payload.identity.important_life_events,
            "ambitions_and_motivations": payload.identity.ambitions_and_motivations,
        }
        record.custom_attributes = [
            attr.model_dump(mode="json") for attr in payload.custom_attributes
        ]
        record.last_updated = now
        if payload.metadata is not None:
            record.is_active = payload.metadata.is_active

        if record.dynamic_state is None:
            record.dynamic_state = NPCDynamicStateRecord(npc_id=npc_id, updated_at=now)
        record.dynamic_state.current_emotion = payload.dynamic_state.current_emotion
        record.dynamic_state.emotion_intensity = float(payload.dynamic_state.emotion_intensity)
        record.dynamic_state.mood = payload.dynamic_state.mood
        record.dynamic_state.health = float(payload.dynamic_state.health)
        record.dynamic_state.energy = float(payload.dynamic_state.energy)
        record.dynamic_state.stress = float(payload.dynamic_state.stress)
        record.dynamic_state.current_activity = payload.dynamic_state.current_activity
        record.dynamic_state.current_location = payload.dynamic_state.current_location
        record.dynamic_state.updated_at = now

        # Flush deletions before inserting replacement rows so identical IDs don't collide.
        record.memories.clear()
        record.relationships.clear()
        self.db.flush()

        record.memories = _build_memory_records(npc_id, payload.memory)
        record.relationships = _build_relationship_records(npc_id, payload.relationships, now)

        try:
            self.db.commit()
        except IntegrityError as exc:
            self.db.rollback()
            raise NPCConflictError(f"Database constraint violation while updating NPC: {exc.orig}") from exc

        return _record_to_schema(self._get_record_or_raise(npc_id))

    def delete(self, npc_id: str) -> None:
        """Delete an NPC and cascade-remove its state, memories, and relationships."""
        record = self._get_record_or_raise(npc_id)
        self.db.delete(record)
        self.db.commit()

    def update_state(self, npc_id: str, patch: DynamicStateUpdate) -> DynamicState:
        """Partially update an NPC's dynamic state."""
        record = self._get_record_or_raise(npc_id)
        now = utc_now()

        if record.dynamic_state is None:
            record.dynamic_state = NPCDynamicStateRecord(npc_id=npc_id, updated_at=now)

        updates = patch.model_dump(exclude_unset=True)
        for field_name, field_value in updates.items():
            if field_value is not None:
                setattr(record.dynamic_state, field_name, field_value)

        record.dynamic_state.updated_at = now
        record.last_updated = now
        self.db.commit()

        state = record.dynamic_state
        return DynamicState(
            current_emotion=state.current_emotion,
            emotion_intensity=state.emotion_intensity,
            mood=state.mood,
            health=state.health,
            energy=state.energy,
            stress=state.stress,
            current_activity=state.current_activity,
            current_location=state.current_location,
        )

    def get_memory(self, npc_id: str) -> MemoryStore:
        """Retrieve all categorized memories for an NPC."""
        return _record_to_schema(self._get_record_or_raise(npc_id)).memory

    def append_memory(self, npc_id: str, bucket: MemoryBucket, entry: MemoryEntry) -> MemoryEntry:
        """Append a single memory entry to the specified memory bucket."""
        record = self._get_record_or_raise(npc_id)
        now = utc_now()

        mem_record = NPCMemoryRecord(
            id=entry.id,
            npc_id=npc_id,
            memory_type=bucket,
            summary=entry.summary,
            details=entry.details,
            importance=float(entry.importance),
            emotional_valence=float(entry.emotional_valence),
            timestamp=entry.timestamp,
            involved_npc_ids=list(entry.involved_npc_ids),
            location=entry.location,
            tags=list(entry.tags),
        )
        record.memories.append(mem_record)
        record.last_updated = now
        try:
            self.db.commit()
        except IntegrityError as exc:
            self.db.rollback()
            raise NPCConflictError(f"Memory entry id '{entry.id}' already exists.") from exc

        return entry

    def update_memory(
        self,
        npc_id: str,
        memory_id: str,
        patch: MemoryUpdate,
    ) -> MemoryEntry:
        """Partially update an existing NPC memory entry."""
        record = self._get_record_or_raise(npc_id)
        mem_record = self.db.scalar(
            select(NPCMemoryRecord).where(
                NPCMemoryRecord.id == memory_id,
                NPCMemoryRecord.npc_id == npc_id,
            )
        )
        if mem_record is None:
            raise NPCNotFoundError(f"Memory '{memory_id}' not found for NPC '{npc_id}'.")

        updates = patch.model_dump(exclude_unset=True)
        for field_name, field_value in updates.items():
            if field_value is not None:
                if field_name in ("importance", "emotional_valence"):
                    setattr(mem_record, field_name, float(field_value))
                else:
                    setattr(mem_record, field_name, field_value)

        record.last_updated = utc_now()
        self.db.commit()

        return MemoryEntry(
            id=mem_record.id,
            summary=mem_record.summary,
            details=mem_record.details,
            importance=mem_record.importance,
            emotional_valence=mem_record.emotional_valence,
            timestamp=_ensure_utc(mem_record.timestamp),
            involved_npc_ids=list(mem_record.involved_npc_ids),
            location=mem_record.location,
            tags=list(mem_record.tags),
        )

    def delete_memory(self, npc_id: str, memory_id: str) -> None:
        """Delete a specific memory entry from an NPC."""
        record = self._get_record_or_raise(npc_id)
        mem_record = self.db.scalar(
            select(NPCMemoryRecord).where(
                NPCMemoryRecord.id == memory_id,
                NPCMemoryRecord.npc_id == npc_id,
            )
        )
        if mem_record is None:
            raise NPCNotFoundError(f"Memory '{memory_id}' not found for NPC '{npc_id}'.")

        self.db.delete(mem_record)
        record.last_updated = utc_now()
        self.db.commit()

    def get_relationships(self, npc_id: str) -> list[Relationship]:
        """Retrieve all relationships belonging to an NPC."""
        return _record_to_schema(self._get_record_or_raise(npc_id)).relationships

    def add_relationship(self, npc_id: str, rel: Relationship) -> Relationship:
        """Create a new independently identifiable relationship for an NPC."""
        if rel.target_npc_id == npc_id:
            raise NPCConflictError(f"NPC '{npc_id}' cannot have a relationship targeting itself.")

        record = self._get_record_or_raise(npc_id)
        now = utc_now()

        rel_record = NPCRelationshipRecord(
            id=rel.id,
            npc_id=npc_id,
            target_npc_id=rel.target_npc_id,
            relationship_type=rel.relationship_type,
            trust=float(rel.trust),
            affection=float(rel.affection),
            hostility=float(rel.hostility),
            loyalty=float(rel.loyalty),
            shared_experiences=list(rel.shared_experiences),
            relevant_history=list(rel.relevant_history),
            created_at=now,
            updated_at=now,
        )
        record.relationships.append(rel_record)
        record.last_updated = now
        try:
            self.db.commit()
        except IntegrityError as exc:
            self.db.rollback()
            raise NPCConflictError(f"Relationship id '{rel.id}' already exists.") from exc

        return rel

    def update_relationship(
        self,
        npc_id: str,
        relationship_id: str,
        patch: RelationshipUpdate,
    ) -> Relationship:
        """Partially update an existing NPC relationship."""
        record = self._get_record_or_raise(npc_id)
        rel_record = self.db.scalar(
            select(NPCRelationshipRecord).where(
                NPCRelationshipRecord.id == relationship_id,
                NPCRelationshipRecord.npc_id == npc_id,
            )
        )
        if rel_record is None:
            raise NPCNotFoundError(
                f"Relationship '{relationship_id}' not found for NPC '{npc_id}'."
            )

        now = utc_now()
        updates = patch.model_dump(exclude_unset=True)
        for field_name, field_value in updates.items():
            if field_value is not None:
                setattr(rel_record, field_name, field_value)

        rel_record.updated_at = now
        record.last_updated = now
        self.db.commit()

        return Relationship(
            id=rel_record.id,
            target_npc_id=rel_record.target_npc_id,
            relationship_type=rel_record.relationship_type,
            trust=rel_record.trust,
            affection=rel_record.affection,
            hostility=rel_record.hostility,
            loyalty=rel_record.loyalty,
            shared_experiences=list(rel_record.shared_experiences),
            relevant_history=list(rel_record.relevant_history),
        )

    def delete_relationship(self, npc_id: str, relationship_id: str) -> None:
        """Delete a specific relationship from an NPC."""
        record = self._get_record_or_raise(npc_id)
        rel_record = self.db.scalar(
            select(NPCRelationshipRecord).where(
                NPCRelationshipRecord.id == relationship_id,
                NPCRelationshipRecord.npc_id == npc_id,
            )
        )
        if rel_record is None:
            raise NPCNotFoundError(
                f"Relationship '{relationship_id}' not found for NPC '{npc_id}'."
            )

        self.db.delete(rel_record)
        record.last_updated = utc_now()
        self.db.commit()
