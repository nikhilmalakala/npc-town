"""Tests for Sample NPC 'Arin' and multi-archetype extensibility."""

from fastapi.testclient import TestClient

from app.data.sample_npcs import build_sample_arin_payload


def test_sample_npc_arin_creation_and_fields(client: TestClient) -> None:
    arin_payload = build_sample_arin_payload().model_dump(mode="json")
    response = client.post("/npcs", json=arin_payload)
    assert response.status_code == 201

    created = response.json()
    assert created["identity"]["name"] == "Arin"
    assert created["identity"]["age"] == 30
    assert created["identity"]["species"] == "Human"
    assert created["identity"]["role"] == "Merchant"
    assert (
        created["identity"]["background"]
        == "Grew up in a trading town and learned business from an early age."
    )

    personality = created["personality"]
    assert personality["intelligence"] == 85
    assert personality["courage"] == 65
    assert personality["honesty"] == 70
    assert personality["confidence"] == 60
    assert personality["aggression"] == 25
    assert personality["compassion"] == 55
    assert personality["curiosity"] == 75
    assert personality["patience"] == 80
    assert personality["loyalty"] == 60
    assert personality["ambition"] == 90
    assert personality["selfishness"] == 40
    assert personality["trustfulness"] == 35
    assert personality["manipulativeness"] == 50
    assert personality["humor"] == 45
    assert personality["sociability"] == 60

    psychology = created["psychology"]
    assert psychology["values"] == ["Wealth", "Independence", "Reputation"]
    assert psychology["beliefs"] == ["Trust must be earned."]
    assert psychology["motivations"] == ["Build a successful trading business."]
    assert psychology["fears"] == ["Losing everything he has built."]
    assert psychology["decision_style"] == "Cautious"
    assert psychology["risk_tolerance"] == 40
    assert psychology["emotional_control"] == 75
    assert psychology["moral_alignment"] == "Neutral"


def test_multiple_diverse_npcs_across_genres_and_personalities(client: TestClient) -> None:
    arin = build_sample_arin_payload("npc-arin-001").model_dump(mode="json")

    scifi_android = {
        "identity": {
            "id": "npc-unit-7",
            "name": "Vesper-7",
            "age": 4,
            "gender": "non-binary",
            "species": "Orbital Android",
            "role": "Telemetry Officer",
            "background": "Commissioned aboard a deep-space relay station.",
        },
        "personality": {
            "courage": 90,
            "intelligence": 98,
            "honesty": 100,
            "confidence": 70,
            "aggression": 5,
            "compassion": 80,
            "curiosity": 95,
            "patience": 99,
            "loyalty": 85,
            "ambition": 15,
            "selfishness": 0,
            "trustfulness": 65,
            "manipulativeness": 0,
            "humor": 20,
            "sociability": 40,
            "custom_traits": {"protocol_adherence": 96, "empathy_simulation": 78},
            "descriptive_labels": ["analytical", "altruistic", "literal"],
        },
        "psychology": {
            "values": ["Crew safety", "Truth", "Signal integrity"],
            "beliefs": ["Every anomaly has a physical explanation."],
            "decision_style": "Probabilistic",
            "risk_tolerance": 20,
            "emotional_control": 100,
            "moral_alignment": "Lawful Good",
        },
    }

    aquatic_leviathan = {
        "identity": {
            "id": "npc-thalassa",
            "name": "Thalassa",
            "age": 412,
            "species": "Abyssal Cephalopod",
            "role": "Reef Oracle",
            "background": "Guards hydrothermal archive vents in a trench.",
        },
        "personality": {
            "courage": 55,
            "intelligence": 91,
            "honesty": 40,
            "confidence": 88,
            "aggression": 65,
            "compassion": 30,
            "curiosity": 82,
            "patience": 95,
            "loyalty": 50,
            "ambition": 45,
            "selfishness": 70,
            "trustfulness": 15,
            "manipulativeness": 80,
            "humor": 60,
            "sociability": 25,
            "custom_traits": {"territoriality": 90},
            "descriptive_labels": ["enigmatic", "territorial", "cryptic"],
        },
    }

    for payload in (arin, scifi_android, aquatic_leviathan):
        res = client.post("/npcs", json=payload)
        assert res.status_code == 201

    list_res = client.get("/npcs")
    assert list_res.status_code == 200
    all_npcs = list_res.json()
    assert len(all_npcs) == 3

    by_id = {npc["identity"]["id"]: npc for npc in all_npcs}
    assert by_id["npc-arin-001"]["personality"]["ambition"] == 90
    assert by_id["npc-unit-7"]["personality"]["custom_traits"]["protocol_adherence"] == 96
    assert by_id["npc-thalassa"]["identity"]["species"] == "Abyssal Cephalopod"
    assert by_id["npc-thalassa"]["personality"]["custom_traits"]["territoriality"] == 90

