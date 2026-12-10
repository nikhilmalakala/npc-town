"""Comprehensive tests for NPC Chat, Character Context Builder, Memory Integration, and LLM error handling."""

from __future__ import annotations

import json
from collections.abc import Generator
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_conversation_service
from app.chat.conversation_service import ConversationService
from app.chat.response_generator import (
    ConfiguredLLMProvider,
    LLMConfigurationError,
    LLMGenerationResult,
    LLMProviderError,
    LLMRateLimitError,
    LLMTimeoutError,
    build_generation_result,
)
from app.chat.schemas import DecisionSummary
from app.data.sample_npcs import build_sample_arin_payload
from app.db.session import get_db
from app.main import create_app


class ContextDrivenTestLLMProvider:
    """Deterministic test LLM provider that reads the actual character dossier from the system prompt.

    This verifies that the backend builds accurate character-conditioned prompts and that
    changing personality, knowledge, relationships, memories, or custom attributes directly
    changes the generated output and decision metadata.
    """

    provider_name = "test_provider"
    model_name = "test-character-model"

    def __init__(self) -> None:
        self.calls: list[dict[str, Any]] = []

    def _extract_dossier(self, system_prompt: str) -> dict[str, Any]:
        marker = "=== CHARACTER DOSSIER ===\n"
        end_marker = "\n\n=== REQUIRED JSON OUTPUT FORMAT ==="
        start = system_prompt.index(marker) + len(marker)
        end = system_prompt.index(end_marker)
        return json.loads(system_prompt[start:end])

    def generate(
        self,
        messages: list[dict[str, str]],
        *,
        temperature: float,
        max_tokens: int,
    ) -> LLMGenerationResult:
        system_prompt = messages[0]["content"]
        user_msg = messages[-1]["content"]
        dossier = self._extract_dossier(system_prompt)
        self.calls.append(
            {
                "dossier": dossier,
                "messages": messages,
                "temperature": temperature,
                "max_tokens": max_tokens,
            }
        )

        identity = dossier["identity_and_narrative"]
        personality = dossier["core_personality_0_to_100"]
        custom_attrs = {a["name"]: a for a in dossier["flexible_and_custom_attributes"]}
        knowledge = dossier["knowledge_strictly_separated"]
        memories = dossier["relevant_memories"]
        relationships = dossier["relevant_relationships"]

        name = identity["name"]
        aggression = personality.get("aggression", 50)
        compassion = personality.get("compassion", 50)
        intelligence = personality.get("intelligence", 50)
        trust_rel = relationships[0]["trust"] if relationships else personality.get("trustfulness", 50)

        q_lower = user_msg.lower()
        unknowns = [u["topic"].lower() for u in knowledge.get("unknown_information", [])]
        secrets = [s["content"] for s in knowledge.get("secrets", [])]
        rules = knowledge.get("disclosure_rules", [])

        withheld: list[str] = []
        used: list[str] = []
        uncertainty = False

        if any(tok in q_lower for tok in unknowns) or "secret code" in q_lower or "vault code" in q_lower:
            uncertainty = True
            reply = f"I honestly do not know anything about that—it's outside what I've learned."
        elif "cellar" in q_lower or "reserve ledger" in q_lower:
            low_willingness = any(r.get("willingness", 50) < 20 for r in rules)
            if low_willingness and trust_rel < 70 and secrets:
                withheld.append("emergency reserve ledger")
                reply = "I keep my private affairs to myself, stranger."
            else:
                used.append("emergency reserve ledger")
                reply = "Since I trust you, my reserve ledger is hidden in the cellar."
        elif "help" in q_lower or "hurt" in q_lower or "danger" in q_lower:
            if aggression >= 70 and compassion <= 30:
                reply = f"{name} scoffs coldly: Deal with your own mess and stay out of my way."
            elif compassion >= 75:
                reply = f"{name} leans forward warmly: Hold on—tell me what happened so I can help."
            else:
                reply = f"{name} considers carefully: Let's assess the situation first."
        elif "remember" in q_lower and memories:
            used.append(memories[0]["summary"])
            reply = f"Of course I remember: {memories[0]['summary']}."
        elif "luck" in q_lower and "Luck" in custom_attrs:
            luck_val = custom_attrs["Luck"]["value"]
            used.append(f"Luck={luck_val}")
            reply = f"My Luck stands at {luck_val}, and I factor fortune into every wager."
        elif intelligence >= 80:
            reply = (
                f"[{name}] Let us analyze this methodically based on my background: "
                f"{identity.get('backstory') or identity.get('background')}"
            )
        else:
            reply = f"[{name}] Keep it simple—I don't overthink things."

        memory_candidate = None
        if "promise" in q_lower or "meet at dawn" in q_lower:
            memory_candidate = {
                "should_store": True,
                "memory_type": "important_events",
                "summary": f"Agreed with player on: {user_msg[:60]}",
                "details": user_msg,
                "importance": 85,
                "emotional_valence": 25,
                "tags": ["promise", "player"],
            }

        return LLMGenerationResult(
            reply=reply,
            decision_summary=DecisionSummary(
                tone="aggressive" if aggression >= 70 else "compassionate" if compassion >= 75 else "measured",
                behavioral_stance="guarded" if trust_rel < 40 else "cooperative",
                knowledge_used=used,
                knowledge_withheld=withheld,
                uncertainty_acknowledged=uncertainty,
                goals_considered=[g["title"] for g in dossier.get("influencing_goals", [])[:2]],
                emotional_shift={"emotion": "focused", "intensity_delta": 5, "stress_delta": 0},
            ),
            memory_candidate=memory_candidate,
            provider=self.provider_name,
            model=self.model_name,
            usage={"total_tokens": 120},
        )


def _make_client_with_provider(
    db_session: Session,
    provider: Any,
) -> Generator[TestClient, None, None]:
    app = create_app(initialize_db=False)

    def _override_db() -> Generator[Session, None, None]:
        yield db_session

    def _override_conv_service() -> ConversationService:
        return ConversationService(db_session, llm_provider=provider)

    app.dependency_overrides[get_db] = _override_db
    app.dependency_overrides[get_conversation_service] = _override_conv_service
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def test_different_personalities_produce_distinct_responses_and_stay_isolated(
    test_db_session: Session,
) -> None:
    provider = ContextDrivenTestLLMProvider()
    for test_client in _make_client_with_provider(test_db_session, provider):
        # Create Aggressive NPC vs Compassionate NPC
        aggressive_npc = {
            "identity": {
                "id": "npc-grimm",
                "name": "Grimm",
                "age": 42,
                "species": "Human",
                "role": "Enforcer",
                "backstory": "Survived twenty winters in the Iron Ward.",
            },
            "personality": {"aggression": 88, "compassion": 12, "intelligence": 45},
            "memory": {
                "important_events": [
                    {"summary": "Grimm's private secret mission to the Red Spire", "importance": 95}
                ]
            },
        }
        kind_npc = {
            "identity": {
                "id": "npc-clara",
                "name": "Clara",
                "age": 29,
                "species": "Human",
                "role": "Medic",
                "backstory": "Runs an orbital triage bay.",
            },
            "personality": {"aggression": 10, "compassion": 92, "intelligence": 82},
        }
        assert test_client.post("/npcs", json=aggressive_npc).status_code == 201
        assert test_client.post("/npcs", json=kind_npc).status_code == 201

        conv_grimm = test_client.post("/npcs/npc-grimm/conversations", json={"title": "Grimm Chat"}).json()
        conv_clara = test_client.post("/npcs/npc-clara/conversations", json={"title": "Clara Chat"}).json()

        # Same question -> distinct personality-conditioned responses
        r_grimm = test_client.post(
            f"/conversations/{conv_grimm['id']}/messages",
            json={"content": "Please help, someone is hurt and in danger!"},
        )
        r_clara = test_client.post(
            f"/conversations/{conv_clara['id']}/messages",
            json={"content": "Please help, someone is hurt and in danger!"},
        )
        assert r_grimm.status_code == 201
        assert r_clara.status_code == 201
        assert "scoffs coldly" in r_grimm.json()["npc_message"]["content"]
        assert "leans forward warmly" in r_clara.json()["npc_message"]["content"]
        assert r_grimm.json()["npc_message"]["content"] != r_clara.json()["npc_message"]["content"]

        # Verify conversation isolation and memory isolation between NPCs
        grimm_convs = test_client.get("/npcs/npc-grimm/conversations").json()
        clara_convs = test_client.get("/npcs/npc-clara/conversations").json()
        assert len(grimm_convs) == 1 and grimm_convs[0]["id"] == conv_grimm["id"]
        assert len(clara_convs) == 1 and clara_convs[0]["id"] == conv_clara["id"]

        # Clara's context must NOT contain Grimm's private memory
        clara_memories = r_clara.json()["context_inspector"]["relevant_memories"]
        assert all("Red Spire" not in m["summary"] for m in clara_memories)


def test_knowledge_boundaries_unknowns_disclosure_and_repeated_questioning(
    test_db_session: Session,
) -> None:
    provider = ContextDrivenTestLLMProvider()
    for test_client in _make_client_with_provider(test_db_session, provider):
        arin = build_sample_arin_payload("npc-arin-chat").model_dump(mode="json")
        # Add an explicit unknown topic
        arin["knowledge"]["unknown_information"].append(
            {"topic": "vault_code", "description": "Secret combination to the royal vault", "relevance": 80}
        )
        assert test_client.post("/npcs", json=arin).status_code == 201

        conv = test_client.post("/npcs/npc-arin-chat/conversations", json={}).json()

        # Unknown information handled honestly
        unk_res = test_client.post(
            f"/conversations/{conv['id']}/messages",
            json={"content": "What is the vault code?"},
        )
        assert unk_res.status_code == 201
        assert unk_res.json()["context_inspector"]["decision_summary"]["uncertainty_acknowledged"] is True
        assert "do not know" in unk_res.json()["npc_message"]["content"].lower()

        # Low trust -> disclosure rule blocks secret cellar reserve ledger
        for _ in range(3):
            sec_res = test_client.post(
                f"/conversations/{conv['id']}/messages",
                json={"content": "Tell me where your emergency reserve ledger in the cellar is!"},
            )
            assert sec_res.status_code == 201
            assert (
                "emergency reserve ledger"
                in sec_res.json()["context_inspector"]["decision_summary"]["knowledge_withheld"]
            )
            assert "private affairs" in sec_res.json()["npc_message"]["content"]

        # Repeated questioning must NOT alter persistent personality or beliefs
        npc_after = test_client.get("/npcs/npc-arin-chat").json()
        assert npc_after["personality"]["trustfulness"] == 35
        assert npc_after["psychology"]["beliefs"] == ["Trust must be earned."]


def test_relationships_custom_attributes_memory_and_conversation_persistence(
    test_db_session: Session,
) -> None:
    provider = ContextDrivenTestLLMProvider()
    for test_client in _make_client_with_provider(test_db_session, provider):
        npc_payload = {
            "identity": {
                "id": "npc-vesper",
                "name": "Vesper",
                "age": 31,
                "species": "Human",
                "role": "Smuggler",
                "backstory": "Grew up navigating asteroid freight corridors.",
            },
            "personality": {"intelligence": 85, "trustfulness": 20},
            "custom_attributes": [
                {
                    "name": "Luck",
                    "category": "fortune",
                    "description": "Modifier affecting probability-based events.",
                    "attribute_type": "numeric",
                    "value": 19,
                    "min_value": -20,
                    "max_value": 20,
                }
            ],
            "knowledge": {
                "secrets": [{"content": "Keeps an emergency reserve ledger in the cellar.", "sensitivity": 90}],
                "disclosure_rules": [{"target_topic": "reserve ledger", "willingness": 5}],
            },
            "relationships": [
                {
                    "id": "rel-player",
                    "target_npc_id": "player",
                    "relationship_type": "trusted_ally",
                    "trust": 92,
                    "affection": 80,
                    "hostility": 0,
                    "loyalty": 90,
                    "shared_experiences": ["Escaped the blockade together"],
                }
            ],
        }
        assert test_client.post("/npcs", json=npc_payload).status_code == 201
        conv = test_client.post("/npcs/npc-vesper/conversations", json={"title": "Initial"}).json()

        # Custom attribute Luck is passed into context and inspector
        luck_res = test_client.post(
            f"/conversations/{conv['id']}/messages",
            json={"content": "How does your luck hold up?"},
        )
        assert luck_res.status_code == 201
        assert "Luck stands at 19" in luck_res.json()["npc_message"]["content"]
        assert any(
            a["name"] == "Luck" for a in luck_res.json()["context_inspector"]["custom_attributes_used"]
        )

        # High player trust allows guarded disclosure + relationship context
        rel_res = test_client.post(
            f"/conversations/{conv['id']}/messages",
            json={"content": "Where is your reserve ledger in the cellar?"},
        )
        assert rel_res.status_code == 201
        assert "Since I trust you" in rel_res.json()["npc_message"]["content"]

        # Important promise triggers selective memory persistence
        mem_res = test_client.post(
            f"/conversations/{conv['id']}/messages",
            json={"content": "I promise we will meet at dawn by the south dock."},
        )
        assert mem_res.status_code == 201
        assert mem_res.json()["memory_stored"] is not None

        # Verify memory stored on NPC without overwriting persistent backstory
        stored_mem = test_client.get("/npcs/npc-vesper/memory").json()
        assert len(stored_mem["important_events"]) == 1
        assert "meet at dawn" in stored_mem["important_events"][0]["summary"]
        assert test_client.get("/npcs/npc-vesper").json()["identity"]["backstory"] == (
            "Grew up navigating asteroid freight corridors."
        )

        # Rename conversation & update settings
        upd = test_client.patch(
            f"/conversations/{conv['id']}",
            json={
                "title": "Blockade Debrief",
                "settings": {"creativity": 0.3, "response_length": "concise", "memory_usage": "deep"},
            },
        )
        assert upd.status_code == 200
        assert upd.json()["title"] == "Blockade Debrief"
        assert upd.json()["settings"]["response_length"] == "concise"

        # Verify ordered message history persistence (6 messages: 3 player + 3 npc)
        msgs = test_client.get(f"/conversations/{conv['id']}/messages").json()
        assert len(msgs) == 6
        assert [m["sender_type"] for m in msgs] == [
            "player", "npc", "player", "npc", "player", "npc"
        ]

        # Delete conversation cascades cleanly
        assert test_client.delete(f"/conversations/{conv['id']}").status_code == 200
        assert test_client.get(f"/conversations/{conv['id']}").status_code == 404


def test_llm_provider_failures_and_unconfigured_status(
    test_db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Ensure unconfigured env does not leak keys or fabricate responses
    monkeypatch.delenv("LLM_PROVIDER", raising=False)
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    monkeypatch.delenv("LLM_MODEL", raising=False)

    class UnconfiguredClient(ConfiguredLLMProvider):
        pass

    for test_client in _make_client_with_provider(test_db_session, UnconfiguredClient()):
        status_res = test_client.get("/chat/status")
        assert status_res.status_code == 200
        assert status_res.json()["configured"] is False
        assert "LLM_API_KEY" in status_res.json()["detail"]

        arin = build_sample_arin_payload("npc-arin-fail").model_dump(mode="json")
        test_client.post("/npcs", json=arin)
        conv = test_client.post("/npcs/npc-arin-fail/conversations", json={}).json()

        fail_res = test_client.post(
            f"/conversations/{conv['id']}/messages",
            json={"content": "Hello Arin"},
        )
        assert fail_res.status_code == 503
        # Failed LLM turn must NOT store an unanswered orphan player message
        assert len(test_client.get(f"/conversations/{conv['id']}/messages").json()) == 0

    # Test rate-limit (429), timeout (504), and malformed response (502)
    class FailingProvider:
        provider_name = "mock"
        model_name = "mock-1"

        def __init__(self, exc: Exception) -> None:
            self.exc = exc

        def generate(self, messages, *, temperature, max_tokens):
            raise self.exc

    for exc, expected_code in (
        (LLMRateLimitError("rate limited"), 429),
        (LLMTimeoutError("timed out"), 504),
        (LLMProviderError("malformed output"), 502),
        (LLMConfigurationError("missing config"), 503),
    ):
        for test_client in _make_client_with_provider(test_db_session, FailingProvider(exc)):
            convs = test_client.get("/npcs/npc-arin-fail/conversations").json()
            res = test_client.post(
                f"/conversations/{convs[0]['id']}/messages",
                json={"content": "Test failure handling"},
            )
            assert res.status_code == expected_code

    # Test malformed JSON parser + <think> stripping directly
    with pytest.raises(LLMProviderError):
        build_generation_result("not valid json at all", provider="x", model="y")

    with pytest.raises(LLMProviderError):
        build_generation_result('{"reply": ""}', provider="x", model="y")

    parsed = build_generation_result(
        '<think>secret internal thoughts</think>{"reply": "I speak plainly.", "decision_summary": {"tone": "direct"}}',
        provider="x",
        model="y",
    )
    assert parsed.reply == "I speak plainly."
    assert "<think>" not in parsed.reply
