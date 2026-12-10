"""Memory retrieval and selective persistence integration for NPC conversations."""

from __future__ import annotations

import re
from typing import Any

from app.chat.schemas import MemoryUsageOption
from app.repositories import NPCRepository
from app.schemas import MemoryBucket, MemoryEntry, NPCCharacter

_STOPWORDS: frozenset[str] = frozenset(
    {
        "the", "and", "for", "that", "this", "with", "you", "your", "are", "was",
        "were", "have", "has", "had", "what", "when", "where", "who", "why", "how",
        "can", "could", "would", "should", "will", "from", "about", "into", "not",
        "but", "they", "them", "their", "she", "her", "his", "him", "its", "just",
        "tell", "know", "does", "did", "been", "being", "than", "then", "also",
    }
)

_MEMORY_LIMITS: dict[MemoryUsageOption, int] = {
    "off": 0,
    "minimal": 3,
    "balanced": 6,
    "deep": 12,
}

_VALID_BUCKETS: frozenset[str] = frozenset(
    {"short_term", "long_term", "important_events", "learned_information"}
)


def tokenize_query(text: str) -> set[str]:
    """Extract normalized search keywords from natural-language text."""
    tokens = re.findall(r"[a-z0-9_]+", text.lower())
    return {tok for tok in tokens if len(tok) >= 3 and tok not in _STOPWORDS}


def retrieve_relevant_memories(
    npc: NPCCharacter,
    query: str,
    memory_usage: MemoryUsageOption,
    player_id: str = "player",
) -> list[dict[str, Any]]:
    """Retrieve and rank memories belonging exclusively to the given NPC."""
    limit = _MEMORY_LIMITS.get(memory_usage, 6)
    if limit <= 0:
        return []

    query_tokens = tokenize_query(query)
    candidates: list[tuple[float, dict[str, Any]]] = []

    bucket_weights: dict[MemoryBucket, float] = {
        "important_events": 1.25,
        "learned_information": 1.15,
        "short_term": 1.05,
        "long_term": 1.0,
    }

    for bucket, entries in (
        ("short_term", npc.memory.short_term),
        ("long_term", npc.memory.long_term),
        ("important_events", npc.memory.important_events),
        ("learned_information", npc.memory.learned_information),
    ):
        for idx, entry in enumerate(entries):
            entry_text = f"{entry.summary} {entry.details} {entry.location} {' '.join(entry.tags)}"
            entry_tokens = tokenize_query(entry_text)
            overlap = len(query_tokens & entry_tokens)
            involves_player = (
                player_id in entry.involved_npc_ids
                or "player" in entry.involved_npc_ids
                or "player" in [t.lower() for t in entry.tags]
            )

            score = (
                (overlap * 30.0)
                + (15.0 if involves_player else 0.0)
                + (float(entry.importance) * 0.45 * bucket_weights[bucket])
                + (idx * 0.1)
            )
            candidates.append(
                (
                    score,
                    {
                        "id": entry.id,
                        "bucket": bucket,
                        "summary": entry.summary,
                        "details": entry.details,
                        "importance": entry.importance,
                        "emotional_valence": entry.emotional_valence,
                        "timestamp": entry.timestamp.isoformat(),
                        "location": entry.location,
                        "involved_npc_ids": list(entry.involved_npc_ids),
                        "tags": list(entry.tags),
                        "relevance_score": round(score, 2),
                    },
                )
            )

    candidates.sort(key=lambda pair: pair[0], reverse=True)
    return [item for _, item in candidates[:limit]]


def evaluate_and_store_memory(
    repo: NPCRepository,
    npc: NPCCharacter,
    memory_candidate: dict[str, Any] | None,
    memory_usage: MemoryUsageOption,
    player_id: str = "player",
) -> dict[str, Any] | None:
    """Selectively persist important interactions or learned facts without mutating core profile."""
    if memory_usage == "off" or not memory_candidate:
        return None

    should_store = bool(memory_candidate.get("should_store", False))
    summary = str(memory_candidate.get("summary", "")).strip()
    if not should_store or not summary:
        return None

    try:
        importance = float(memory_candidate.get("importance", 50))
    except (TypeError, ValueError):
        importance = 50.0
    importance = max(0.0, min(100.0, importance))

    # Avoid cluttering memory with routine low-importance chitchat.
    min_threshold = 55.0 if memory_usage == "minimal" else 45.0
    if importance < min_threshold:
        return None

    raw_bucket = str(memory_candidate.get("memory_type", "short_term")).strip()
    bucket: MemoryBucket = raw_bucket if raw_bucket in _VALID_BUCKETS else "short_term"  # type: ignore[assignment]

    # Deduplicate against existing entries with identical normalized summary in the same bucket.
    existing_bucket: list[MemoryEntry] = getattr(npc.memory, bucket)
    normalized_summary = summary.lower()
    if any(existing.summary.strip().lower() == normalized_summary for existing in existing_bucket):
        return None

    try:
        valence = float(memory_candidate.get("emotional_valence", 0))
    except (TypeError, ValueError):
        valence = 0.0
    valence = max(-100.0, min(100.0, valence))

    raw_tags = memory_candidate.get("tags", [])
    tags = [str(t).strip() for t in raw_tags if str(t).strip()] if isinstance(raw_tags, list) else []
    if "conversation" not in tags:
        tags.append("conversation")

    details = str(memory_candidate.get("details", "")).strip()
    entry = MemoryEntry(
        summary=summary,
        details=details,
        importance=importance,
        emotional_valence=valence,
        involved_npc_ids=[player_id] if player_id else [],
        location=npc.dynamic_state.current_location,
        tags=tags,
    )

    stored = repo.append_memory(npc.identity.id, bucket, entry)
    return {
        "id": stored.id,
        "memory_type": bucket,
        "summary": stored.summary,
        "importance": stored.importance,
        "timestamp": stored.timestamp.isoformat(),
    }

