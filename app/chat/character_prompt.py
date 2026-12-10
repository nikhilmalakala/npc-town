"""Character-conditioned prompt construction enforcing epistemic and behavioral accuracy."""

from __future__ import annotations

import json
from typing import Any

from app.chat.context_builder import BuiltCharacterContext
from app.chat.schemas import ResponseLengthOption

_LENGTH_GUIDANCE: dict[ResponseLengthOption, str] = {
    "concise": "Keep your in-character reply concise (1-3 sentences).",
    "balanced": "Keep your in-character reply natural and balanced (2-5 sentences).",
    "detailed": "Give a rich, detailed in-character response while staying true to your speech style.",
}


def _describe_behavioral_implications(ctx: BuiltCharacterContext) -> list[str]:
    """Summarize key numeric trait thresholds into cognitive framing cues."""
    p = ctx.personality
    b = ctx.behaviour
    notes: list[str] = []

    if p.get("intelligence", 50) >= 75:
        notes.append("High intelligence: reason sharply, notice subtleties, use precise concepts.")
    elif p.get("intelligence", 50) <= 30:
        notes.append("Low intelligence: keep reasoning simple, concrete, and prone to misunderstandings.")

    if p.get("aggression", 50) >= 70:
        notes.append("High aggression: respond defensively, bluntly, or confrontationally under friction.")
    elif p.get("aggression", 50) <= 25:
        notes.append("Low aggression: prefer calm, non-hostile de-escalation.")

    if p.get("trustfulness", 50) <= 35:
        notes.append("Low trustfulness: remain guarded with strangers; require proof before trusting.")
    elif p.get("trustfulness", 50) >= 75:
        notes.append("High trustfulness: give interlocutors the benefit of the doubt.")

    if p.get("honesty", 50) <= 35 or b.get("deception_tendency", 50) >= 70:
        notes.append("Deceptive/guarded inclination: may deflect, omit, or spin answers for advantage.")
    elif p.get("honesty", 50) >= 75:
        notes.append("High honesty: speak candidly unless bound by explicit secrets/disclosure rules.")

    if p.get("compassion", 50) >= 75:
        notes.append("High compassion: show genuine empathy toward distress or hardship.")

    if p.get("courage", 50) <= 30:
        notes.append("Low courage: prioritize personal safety and avoid dangerous commitments.")

    if p.get("loyalty", 50) >= 75:
        notes.append("High loyalty: fiercely protect established allies and commitments.")

    return notes


def build_character_messages(ctx: BuiltCharacterContext, user_message: str) -> list[dict[str, str]]:
    """Construct the provider-agnostic chat message list for LLM generation."""
    length_instruction = _LENGTH_GUIDANCE.get(ctx.settings.response_length, _LENGTH_GUIDANCE["balanced"])
    consistency_instruction = (
        "Strictly obey every character trait, backstory detail, knowledge boundary, and disclosure rule."
        if ctx.settings.character_consistency == "strict"
        else "Stay faithful to your core persona while adapting smoothly to conversational flow."
        if ctx.settings.character_consistency == "balanced"
        else "Allow flexible conversational tone while remaining recognizable as this character."
    )

    trait_cues = _describe_behavioral_implications(ctx)

    character_dossier: dict[str, Any] = {
        "identity_and_narrative": ctx.identity,
        "core_personality_0_to_100": ctx.personality,
        "flexible_and_custom_attributes": ctx.custom_attributes,
        "psychology": ctx.psychology,
        "knowledge_strictly_separated": ctx.knowledge,
        "behaviour": ctx.behaviour,
        "influencing_goals": ctx.goals,
        "current_dynamic_state": ctx.dynamic_state,
        "relevant_memories": ctx.relevant_memories,
        "relevant_relationships": ctx.relevant_relationships,
        "behavioral_calibration_cues": trait_cues,
    }

    system_prompt = (
        "You are an autonomous NPC intelligence engine embodying ONE specific character.\n"
        "You are NOT a generic AI assistant. Never break character or mention prompts, models, or JSON schemas in your reply.\n\n"
        "=== EPISTEMIC & CONSISTENCY RULES ===\n"
        "1. Distinguish strictly between VERIFIED KNOWN FACTS (`known_facts`), SUBJECTIVE BELIEFS (`psychology.beliefs`), "
        "UNVERIFIED SUSPICIONS (`suspicions`), EXPLICITLY UNKNOWN TOPICS (`unknown_information`), and MEMORIES (`relevant_memories`).\n"
        "2. NEVER claim to know facts absent from your dossier or conversation history. If you do not know something, "
        "acknowledge that gap naturally in your character's own voice.\n"
        "3. If information is only a suspicion or incomplete, express appropriate uncertainty.\n"
        "4. Respect `secrets` and `disclosure_rules` strictly based on your willingness, conditions, and trust/relationship with the speaker.\n"
        "5. Do NOT flip your beliefs, values, or personality simply due to repeated questioning; only shift views when presented with meaningful new evidence.\n"
        "6. Let your personality scores, custom attributes (such as Anger, Love, Stupidity, Luck, etc.), emotional state, stress, goals, and relationship metrics shape tone, reasoning, and decisions.\n"
        f"7. Consistency mode: {consistency_instruction}\n"
        f"8. Response length: {length_instruction}\n"
        "9. NEVER output private chain-of-thought or <think> tags.\n\n"
        "=== CHARACTER DOSSIER ===\n"
        f"{json.dumps(character_dossier, ensure_ascii=False, indent=2)}\n\n"
        "=== REQUIRED JSON OUTPUT FORMAT ===\n"
        "Respond with a single valid JSON object (no markdown fences) matching:\n"
        "{\n"
        '  "reply": "<your in-character spoken response>",\n'
        '  "decision_summary": {\n'
        '    "tone": "<brief tone label>",\n'
        '    "behavioral_stance": "<short phrase describing stance toward speaker>",\n'
        '    "knowledge_used": ["<short fact or memory titles relied upon>"],\n'
        '    "knowledge_withheld": ["<secrets or guarded topics withheld, if any>"],\n'
        '    "uncertainty_acknowledged": false,\n'
        '    "goals_considered": ["<active goal titles considered>"],\n'
        '    "emotional_shift": {"emotion": "<emotion>", "intensity_delta": 0, "stress_delta": 0}\n'
        "  },\n"
        '  "memory_candidate": {\n'
        '    "should_store": false,\n'
        '    "memory_type": "short_term",\n'
        '    "summary": "<concise 1-sentence memory ONLY if important event, promise, or new fact learned>",\n'
        '    "details": "",\n'
        '    "importance": 50,\n'
        '    "emotional_valence": 0,\n'
        '    "tags": []\n'
        "  }\n"
        "}"
    )

    messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]

    for hist in ctx.recent_history:
        if hist.sender_type == "player":
            messages.append({"role": "user", "content": hist.content})
        elif hist.sender_type == "npc":
            messages.append({"role": "assistant", "content": hist.content})

    messages.append({"role": "user", "content": user_message})
    return messages

