"""End-to-end REST API tests for all NPC endpoints and error handling."""

from fastapi.testclient import TestClient

from app.data.sample_npcs import build_sample_arin_payload


def test_create_retrieve_update_delete_npc_lifecycle(client: TestClient) -> None:
    payload = build_sample_arin_payload("npc-arin-lifecycle").model_dump(mode="json")

    # Create
    create_res = client.post("/npcs", json=payload)
    assert create_res.status_code == 201
    created = create_res.json()
    npc_id = created["identity"]["id"]
    assert npc_id == "npc-arin-lifecycle"
    assert created["metadata"]["is_active"] is True
    created_at = created["metadata"]["created_at"]

    # Duplicate ID -> 409 Conflict
    dup_res = client.post("/npcs", json=payload)
    assert dup_res.status_code == 409

    # Retrieve single
    get_res = client.get(f"/npcs/{npc_id}")
    assert get_res.status_code == 200
    assert get_res.json()["identity"]["name"] == "Arin"

    # Retrieve all
    list_res = client.get("/npcs")
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1

    # Full update (PUT) omitting identity.id preserves path id and created_at
    update_payload = {
        "identity": {
            "name": "Arin Vance",
            "age": 31,
            "gender": "male",
            "species": "Human",
            "role": "Guild Master",
            "background": "Expanded his trading house across three ports.",
        },
        "personality": {
            "intelligence": 88,
            "ambition": 92,
            "custom_traits": {"mercantile_instinct": 94},
            "descriptive_labels": ["shrewd", "seasoned"],
        },
    }
    put_res = client.put(f"/npcs/{npc_id}", json=update_payload)
    assert put_res.status_code == 200
    updated = put_res.json()
    assert updated["identity"]["id"] == npc_id
    assert updated["identity"]["name"] == "Arin Vance"
    assert updated["identity"]["age"] == 31
    assert updated["personality"]["custom_traits"]["mercantile_instinct"] == 94
    assert updated["metadata"]["created_at"] == created_at

    # Mismatched identity.id in PUT -> 409 Conflict
    mismatch_payload = {
        "identity": {
            "id": "different-id",
            "name": "Arin",
            "age": 31,
            "species": "Human",
            "role": "Merchant",
        }
    }
    mismatch_res = client.put(f"/npcs/{npc_id}", json=mismatch_payload)
    assert mismatch_res.status_code == 409

    # Delete
    del_res = client.delete(f"/npcs/{npc_id}")
    assert del_res.status_code == 200
    assert del_res.json()["id"] == npc_id

    # Verify deleted -> 404
    missing_res = client.get(f"/npcs/{npc_id}")
    assert missing_res.status_code == 404


def test_api_validation_errors_for_missing_fields_and_invalid_traits(client: TestClient) -> None:
    # Missing required identity fields
    missing_res = client.post("/npcs", json={"identity": {"name": "Unnamed Role"}})
    assert missing_res.status_code == 422

    # Invalid personality trait > 100
    bad_trait_res = client.post(
        "/npcs",
        json={
            "identity": {
                "name": "Sora",
                "age": 22,
                "species": "Human",
                "role": "Scout",
            },
            "personality": {"courage": 125},
        },
    )
    assert bad_trait_res.status_code == 422


def test_dynamic_state_patch_updates_only_dynamic_fields(client: TestClient) -> None:
    payload = build_sample_arin_payload("npc-arin-state").model_dump(mode="json")
    client.post("/npcs", json=payload)

    patch_res = client.patch(
        "/npcs/npc-arin-state/state",
        json={
            "current_emotion": "alarmed",
            "emotion_intensity": 82,
            "stress": 68,
            "energy": 55,
            "current_activity": "inspecting damaged shipment",
            "current_location": "harbor_warehouse_4",
        },
    )
    assert patch_res.status_code == 200
    state = patch_res.json()
    assert state["current_emotion"] == "alarmed"
    assert state["emotion_intensity"] == 82
    assert state["stress"] == 68
    assert state["energy"] == 55
    assert state["health"] == 100  # unchanged
    assert state["current_location"] == "harbor_warehouse_4"

    # Verify persistent traits stayed intact
    npc = client.get("/npcs/npc-arin-state").json()
    assert npc["personality"]["intelligence"] == 85
    assert npc["dynamic_state"]["current_emotion"] == "alarmed"

    # Out-of-range dynamic state -> 422
    bad_state = client.patch("/npcs/npc-arin-state/state", json={"health": 150})
    assert bad_state.status_code == 422


def test_memory_storage_and_retrieval(client: TestClient) -> None:
    payload = build_sample_arin_payload("npc-arin-memory").model_dump(mode="json")
    client.post("/npcs", json=payload)

    append_res = client.post(
        "/npcs/npc-arin-memory/memory",
        json={
            "memory_type": "short_term",
            "entry": {
                "summary": "Overheard dockworkers discussing a storm delay.",
                "importance": 70,
                "emotional_valence": -20,
                "location": "east_quay",
                "tags": ["shipping", "weather"],
            },
        },
    )
    assert append_res.status_code == 201

    mem_res = client.get("/npcs/npc-arin-memory/memory")
    assert mem_res.status_code == 200
    memories = mem_res.json()
    assert len(memories["short_term"]) == 1
    assert memories["short_term"][0]["summary"] == "Overheard dockworkers discussing a storm delay."
    assert len(memories["important_events"]) == 1
    assert len(memories["learned_information"]) == 1

    # Edit memory entry
    mem_id = memories["short_term"][0]["id"]
    patch_mem = client.patch(
        f"/npcs/npc-arin-memory/memory/{mem_id}",
        json={"summary": "Confirmed storm delay at East Quay.", "importance": 85},
    )
    assert patch_mem.status_code == 200
    assert patch_mem.json()["summary"] == "Confirmed storm delay at East Quay."
    assert patch_mem.json()["importance"] == 85

    # Delete memory entry
    del_mem = client.delete(f"/npcs/npc-arin-memory/memory/{mem_id}")
    assert del_mem.status_code == 200
    assert len(client.get("/npcs/npc-arin-memory/memory").json()["short_term"]) == 0


def test_relationship_creation_update_and_retrieval(client: TestClient) -> None:
    arin = build_sample_arin_payload("npc-arin-rel").model_dump(mode="json")
    partner = {
        "identity": {
            "id": "npc-lyra-002",
            "name": "Lyra",
            "age": 34,
            "species": "Human",
            "role": "Ship Captain",
        }
    }
    rival = {
        "identity": {
            "id": "npc-korin-003",
            "name": "Korin",
            "age": 41,
            "species": "Human",
            "role": "Syndicate Broker",
        }
    }
    assert client.post("/npcs", json=arin).status_code == 201
    assert client.post("/npcs", json=partner).status_code == 201
    assert client.post("/npcs", json=rival).status_code == 201

    rel_1 = client.post(
        "/npcs/npc-arin-rel/relationships",
        json={
            "id": "rel-arin-lyra",
            "target_npc_id": "npc-lyra-002",
            "relationship_type": "business_partner",
            "trust": 80,
            "affection": 65,
            "hostility": 0,
            "loyalty": 75,
            "shared_experiences": ["Survived the winter blockade run together"],
            "relevant_history": ["Signed 3-year exclusive freight contract"],
        },
    )
    assert rel_1.status_code == 201

    rel_2 = client.post(
        "/npcs/npc-arin-rel/relationships",
        json={
            "id": "rel-arin-korin",
            "target_npc_id": "npc-korin-003",
            "relationship_type": "rival",
            "trust": 15,
            "affection": 10,
            "hostility": 65,
            "loyalty": 0,
            "shared_experiences": ["Bid war over northern spice warehouse"],
            "relevant_history": ["Accused Korin of tariff tampering"],
        },
    )
    assert rel_2.status_code == 201

    rels_res = client.get("/npcs/npc-arin-rel/relationships")
    assert rels_res.status_code == 200
    rels = rels_res.json()
    assert len(rels) == 2
    assert {r["id"] for r in rels} == {"rel-arin-lyra", "rel-arin-korin"}

    # Update relationship
    patch_rel = client.patch(
        "/npcs/npc-arin-rel/relationships/rel-arin-lyra",
        json={"trust": 90, "loyalty": 85},
    )
    assert patch_rel.status_code == 200
    assert patch_rel.json()["trust"] == 90

    # Delete one relationship
    del_rel = client.delete("/npcs/npc-arin-rel/relationships/rel-arin-korin")
    assert del_rel.status_code == 200
    assert len(client.get("/npcs/npc-arin-rel/relationships").json()) == 1


def test_missing_npc_endpoints_return_404(client: TestClient) -> None:
    assert client.get("/npcs/nonexistent").status_code == 404
    assert client.patch("/npcs/nonexistent/state", json={"stress": 10}).status_code == 404
    assert client.get("/npcs/nonexistent/memory").status_code == 404
    assert client.get("/npcs/nonexistent/relationships").status_code == 404
    assert client.delete("/npcs/nonexistent").status_code == 404


def test_flexible_custom_attributes_and_narrative_persistence(client: TestClient) -> None:
    payload = {
        "identity": {
            "id": "npc-flex-001",
            "name": "Nyx",
            "age": 120,
            "species": "Construct",
            "role": "Archivist",
            "character_description": "Quiet orbital record keeper.",
            "childhood_upbringing": "Assembled in Deep Relay Foundry 9.",
            "family_and_important_people": "Mentor Engineer Sol",
            "past_experiences": "Cataloged three fallen colonies.",
            "important_life_events": "Survived solar flare blackout of 2241.",
            "ambitions_and_motivations": "Preserve complete historical accuracy.",
        },
        "custom_attributes": [
            {
                "name": "Luck",
                "category": "fortune",
                "description": "Modifier affecting probability-based events.",
                "attribute_type": "numeric",
                "value": 12,
                "min_value": -10,
                "max_value": 25,
            },
            {
                "name": "Empathic Override",
                "category": "emotional",
                "description": "Whether emotional damping circuits are bypassed.",
                "attribute_type": "boolean",
                "value": False,
            },
        ],
    }
    res = client.post("/npcs", json=payload)
    assert res.status_code == 201
    created = res.json()
    assert created["identity"]["childhood_upbringing"] == "Assembled in Deep Relay Foundry 9."
    assert len(created["custom_attributes"]) == 2
    assert created["custom_attributes"][0]["max_value"] == 25

    fetched = client.get("/npcs/npc-flex-001")
    assert fetched.status_code == 200
    assert fetched.json()["identity"]["ambitions_and_motivations"] == "Preserve complete historical accuracy."
    assert fetched.json()["custom_attributes"][1]["value"] is False

