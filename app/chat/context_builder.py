"""Selective character context builder for NPC conversations."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.chat.memory_integration import retrieve_relevant_memories, tokenize_query
from app.chat.schemas import (
    CharacterContextSnapshot,
    ChatMessageSchema,
    ConversationSettings,
)
from app.schemas import NPCCharacter


@dataclass
class BuiltCharacterContext:
    """Structured character context and filtered history prepared for LLM prompting."""

    identity: dict[str, Any]
    personality: dict[str, Any]
    custom_attributes: list[dict[str, Any]]
    psychology: dict[str, Any]
    knowledge: dict[str, Any]
    behaviour: dict[str, Any]
    goals: list[dict[str, Any]]
    dynamic_state: dict[str, Any]
    relevant_memories: list[dict[str, Any]]
    relevant_relationships: list[dict[str, Any]]
    recent_history: list[ChatMessageSchema]
    settings: ConversationSettings

    def to_inspector_snapshot(self, provider: str, model: str) -> CharacterContextSnapshot:
        """Build a developer-facing inspection payload (without private chain-of-thought)."""
        return CharacterContextSnapshot(
            npc_id=self.identity["id"],
            npc_name=self.identity["name"],
            personality_attributes_used=self.personality,
            custom_attributes_used=self.custom_attributes,
            relevant_knowledge=self.knowledge,
            relevant_memories=self.relevant_memories,
            current_emotional_state=self.dynamic_state,
            relevant_relationships=self.relevant_relationships,
            influencing_goals=self.goals,
            generation_settings={
                "provider": provider,
                "model": model,
                "creativity": self.settings.creativity,
                "response_length": self.settings.response_length,
                "memory_usage": self.settings.memory_usage,
                "character_consistency": self.settings.character_consistency,
            },
        )


def _rank_items(
    items: list[Any],
    text_fn: Any,
    query_tokens: set[str],
    limit: int,
) -> list[Any]:
    """Select top-N relevant items based on keyword overlap with query tokens."""
    if len(items) <= limit:
        return items
    scored = []
    for idx, item in enumerate(items):
        tokens = tokenize_query(text_fn(item))
        overlap = len(query_tokens & tokens)
        scored.append((overlap, -idx, item))
    scored.sort(key=lambda t: (t[0], t[1]), reverse=True)
    return [item for _, _, item in scored[:limit]]


def build_character_context(
    npc: NPCCharacter,
    user_message: str,
    history: list[ChatMessageSchema],
    settings: ConversationSettings,
    player_id: str = "player",
) -> BuiltCharacterContext:
    """Assemble relevant character context without dumping unrelated records blindly."""
    recent_window_size = (
        10
        if settings.memory_usage in ("off", "minimal")
        else 16
        if settings.memory_usage == "balanced"
        else 24
    )
    recent_history = history[-recent_window_size:] if history else []

    combined_query = user_message + " " + " ".join(m.content for m in recent_history[-4:])
    query_tokens = tokenize_query(combined_query)

    # A. Identity & Narrative
    identity_ctx: dict[str, Any] = {
        "id": npc.identity.id,
        "name": npc.identity.name,
        "age": npc.identity.age,
        "gender": npc.identity.gender,
        "species": npc.identity.species,
        "role": npc.identity.role,
        "background": npc.identity.background,
        "backstory": npc.identity.backstory,
        "character_description": npc.identity.character_description,
        "childhood_upbringing": npc.identity.childhood_upbringing,
        "family_and_important_people": npc.identity.family_and_important_people,
        "past_experiences": npc.identity.past_experiences,
        "important_life_events": npc.identity.important_life_events,
        "ambitions_and_motivations": npc.identity.ambitions_and_motivations,
    }

    # B. Personality + Relevant Flexible Custom Attributes
    personality_ctx = npc.personality.model_dump(mode="json")

    selected_custom_attrs: list[dict[str, Any]] = []
    other_attrs: list[tuple[int, dict[str, Any]]] = []
    for attr in npc.custom_attributes:
        attr_dict = attr.model_dump(mode="json")
        cat_lower = attr.category.lower()
        # Always include core cognitive/emotional/social custom attributes; rank physical/fortune/other by relevance.
        if cat_lower in ("personality", "emotional", "social"):
            selected_custom_attrs.append(attr_dict)
        else:
            tokens = tokenize_query(f"{attr.name} {attr.category} {attr.description}")
            overlap = len(query_tokens & tokens)
            other_attrs.append((overlap, attr_dict))
    other_attrs.sort(key=lambda pair: pair[0], reverse=True)
    selected_custom_attrs.extend(item for _, item in other_attrs[:12])

    # C. Psychology
    psychology_ctx = npc.psychology.model_dump(mode="json")

    # D. Knowledge (kept strictly separated: facts vs suspicions vs unknown vs secrets + disclosure rules)
    known_facts = _rank_items(
        npc.knowledge.known_facts,
        lambda f: f"{f.content} {f.source or ''}",
        query_tokens,
        limit=12,
    )
    skills = _rank_items(
        npc.knowledge.skills,
        lambda s: f"{s.name} {s.category} {s.description}",
        query_tokens,
        limit=10,
    )
    suspicions = _rank_items(
        npc.knowledge.suspicions,
        lambda s: f"{s.subject} {s.hypothesis} {s.basis or ''}",
        query_tokens,
        limit=8,
    )
    # Keep unknown_information & secrets + disclosure_rules explicit so the NPC knows its blind spots and boundaries.
    unknown_info = _rank_items(
        npc.knowledge.unknown_information,
        lambda u: f"{u.topic} {u.description}",
        query_tokens,
        limit=10,
    )
    secrets = _rank_items(
        npc.knowledge.secrets,
        lambda sec: sec.content,
        query_tokens,
        limit=8,
    )
    disclosure_rules = npc.knowledge.disclosure_rules[:12]

    knowledge_ctx: dict[str, Any] = {
        "known_facts": [f.model_dump(mode="json") for f in known_facts],
        "skills": [s.model_dump(mode="json") for s in skills],
        "suspicions": [s.model_dump(mode="json") for s in suspicions],
        "unknown_information": [u.model_dump(mode="json") for u in unknown_info],
        "secrets": [sec.model_dump(mode="json") for sec in secrets],
        "disclosure_rules": [rule.model_dump(mode="json") for rule in disclosure_rules],
    }

    # E. Behaviour
    behaviour_ctx = npc.behaviour.model_dump(mode="json")

    # F. Dynamic State
    dynamic_state_ctx = npc.dynamic_state.model_dump(mode="json")

    # G. Goals (active + prioritized short/long term)
    goals_list: list[dict[str, Any]] = []
    for bucket_name, items in (
        ("active", npc.goals.active_goals),
        ("short_term", npc.goals.short_term),
        ("long_term", npc.goals.long_term),
    ):
        for g in items:
            goals_list.append(
                {
                    "bucket": bucket_name,
                    "title": g.title,
                    "description": g.description,
                    "priority": g.priority,
                    "progress": g.progress,
                    "category": g.category,
                }
            )
    goals_list.sort(key=lambda g: g["priority"], reverse=True)
    goals_list = goals_list[:8]

    # H. Memory (strictly scoped to this NPC)
    relevant_memories = retrieve_relevant_memories(
        npc=npc,
        query=combined_query,
        memory_usage=settings.memory_usage,
        player_id=player_id,
    )

    # I. Relationships (prioritize player relationship and any referenced target NPCs)
    relevant_relationships: list[dict[str, Any]] = []
    for rel in npc.relationships:
        is_player_rel = rel.target_npc_id.lower() in (player_id.lower(), "player")
        rel_tokens = tokenize_query(
            f"{rel.target_npc_id} {rel.relationship_type} "
            f"{' '.join(rel.shared_experiences)} {' '.join(rel.relevant_history)}"
        )
        if is_player_rel or len(query_tokens & rel_tokens) > 0:
            relevant_relationships.append(rel.model_dump(mode="json"))

    # If no specific match, include top 3 strongest relationships as social background
    if not relevant_relationships and npc.relationships:
        relevant_relationships = [
            r.model_dump(mode="json")
            for r in sorted(
                npc.relationships,
                key=lambda r: max(r.trust, r.loyalty, r.hostility),
                reverse=True,
            )[:3]
        ]

    return BuiltCharacterContext(
        identity=identity_ctx,
        personality=personality_ctx,
        custom_attributes=selected_custom_attrs,
        psychology=psychology_ctx,
        knowledge=knowledge_ctx,
        behaviour=behaviour_ctx,
        goals=goals_list,
        dynamic_state=dynamic_state_ctx,
        relevant_memories=relevant_memories,
        relevant_relationships=relevant_relationships,
        recent_history=recent_history,
        settings=settings,
    )

