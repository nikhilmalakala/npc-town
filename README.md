# Universal Autonomous NPC Intelligence Engine — NPC Character Data Model

Foundation backend service and modular character data model for the **Universal Autonomous NPC Intelligence Engine**.

> **Scope Note:** This phase implements **only** the structured NPC Character Data Model, validation rules, PostgreSQL-compatible relational persistence layer, REST API endpoints, sample NPC test data (`Arin`), and automated test suite. LLM integration, autonomous reasoning, chat/dialogue generation, and game engine integration are intentionally out of scope for this milestone.

---

## Project Structure

```text
NPC Engine/
├── app/
│   ├── __init__.py
│   ├── main.py                      # FastAPI app factory, lifespan, and exception handlers
│   ├── core/
│   │   ├── __init__.py
│   │   └── config.py                # Environment configuration (DATABASE_URL, app metadata)
│   ├── schemas/                     # Modular Pydantic v2 models & validation
│   │   ├── __init__.py
│   │   ├── common.py                # Shared types & validators (Score0To100, NonNegativeAge, etc.)
│   │   ├── identity.py              # Section A: NPCIdentity & NPCIdentityUpdate
│   │   ├── personality.py           # Section B: PersonalityProfile (15 core traits + custom traits)
│   │   ├── psychology.py            # Section C: PsychologyProfile
│   │   ├── knowledge.py             # Section D: KnowledgeProfile & DisclosureRule
│   │   ├── behaviour.py             # Section E: BehaviourProfile
│   │   ├── goals.py                 # Section F: GoalsProfile & GoalItem
│   │   ├── dynamic_state.py         # Section G: DynamicState & DynamicStateUpdate
│   │   ├── memory.py                # Section H: MemoryStore, MemoryEntry, MemoryAppendRequest
│   │   ├── relationships.py         # Section I: Relationship & RelationshipUpdate
│   │   ├── metadata.py              # Section J: NPCMetadata
│   │   └── npc.py                   # PersistentCharacterProfile, NPCCharacter, NPCCreate, NPCUpdate
│   ├── db/                          # PostgreSQL-compatible SQLAlchemy 2.0 layer
│   │   ├── __init__.py
│   │   ├── base.py                  # DeclarativeBase + JSONB/JSON cross-dialect type
│   │   ├── models.py                # ORM tables (npcs, npc_dynamic_states, npc_memories, npc_relationships)
│   │   ├── session.py               # Engine & session factory (PostgreSQL + SQLite)
│   │   └── schema.sql               # Reference PostgreSQL DDL
│   ├── repositories/
│   │   ├── __init__.py
│   │   └── npc_repository.py        # Persistence & sub-resource operations
│   ├── api/
│   │   ├── __init__.py
│   │   ├── dependencies.py          # Dependency injection
│   │   └── routes/
│   │       ├── __init__.py
│   │       ├── health.py            # GET /health
│   │       └── npcs.py              # NPC REST endpoints
│   └── data/
│       ├── __init__.py
│       └── sample_npcs.py           # Sample NPC "Arin" test fixture (not a hardcoded template)
├── tests/
│   ├── __init__.py
│   ├── conftest.py                  # Isolated temporary SQLite DB + FastAPI TestClient
│   ├── test_models.py               # Schema & validation unit tests
│   ├── test_sample_npc.py           # Sample NPC Arin & multi-archetype tests
│   └── test_api.py                  # REST API integration tests
├── pyproject.toml
├── requirements.txt
└── README.md
```

---

## Architecture & Design Principles

- **Genre- & Species-Agnostic:** Supports humans, synthetics, aliens, AI constructs, or any custom species/role without hardcoded templates or genres.
- **Persistent vs. Dynamic Separation:** Persistent character sections (`identity`, `personality`, `psychology`, `knowledge`, `behaviour`, `goals`) are modeled separately (`PersistentCharacterProfile`) and stored in `npcs`, distinct from volatile runtime state (`npc_dynamic_states`), categorized memories (`npc_memories`), and inter-NPC relationships (`npc_relationships`).
- **Epistemic & Disclosure Separation:** `known_facts`, `suspicions`, `unknown_information`, and `secrets` (in `KnowledgeProfile`) are kept strictly separate from subjective `beliefs` (in `PsychologyProfile`) and sharing policies (`disclosure_rules`).
- **No Private Chain-of-Thought:** Unknown fields are forbidden (`extra="forbid"`) and no private reasoning trace fields are exposed.
- **Database Compatibility:** Uses SQLAlchemy 2.0 with `JSONB` on PostgreSQL and automatic `JSON` fallback on SQLite. Default `DATABASE_URL` is `sqlite:///./npc_engine.db` for local execution; set `DATABASE_URL=postgresql+psycopg://user:pass@host:5432/npc_engine` (with `psycopg[binary]`) for PostgreSQL.

---

## Installation & Execution

### 1. Create a Virtual Environment and Install Dependencies

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

> **Note (Windows / Restricted Environments):** If `pip.exe` or `pytest.exe` is blocked by an Application Control policy, invoke tools via `python -m pip`, `python -m pytest`, and `python -m uvicorn`. If installing SQLAlchemy 2.0 in an environment that blocks unsigned `.pyd` extensions, install pure-Python SQLAlchemy 2.0 via `$env:DISABLE_SQLALCHEMY_CEXT="1"; python -m pip install --no-binary sqlalchemy "sqlalchemy==2.0.40"`.

### 2. Optional: Configure PostgreSQL

Set `DATABASE_URL` before running the server (and install `psycopg[binary]`):

```powershell
$env:DATABASE_URL="postgresql+psycopg://postgres:postgres@localhost:5432/npc_engine"
```

Reference DDL is provided in [`app/db/schema.sql`](app/db/schema.sql). Tables are also automatically created at application startup via `init_db()`.

### 3. Run the API Server

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Interactive OpenAPI documentation is available at `http://127.0.0.1:8000/docs`.

### 4. Run Automated Tests

```powershell
.\.venv\Scripts\python.exe -m pytest -v
```

---

## REST API Endpoints

| Method | Path | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Service health check | `200` |
| `POST` | `/npcs` | Create an NPC | `201`, `409`, `422` |
| `GET` | `/npcs` | Retrieve all NPCs (supports `skip`, `limit`, `species`, `role`, `is_active`) | `200` |
| `GET` | `/npcs/{npc_id}` | Retrieve one NPC | `200`, `404` |
| `PUT` | `/npcs/{npc_id}` | Update/replace an NPC | `200`, `404`, `409`, `422` |
| `DELETE` | `/npcs/{npc_id}` | Delete an NPC | `200`, `404` |
| `PATCH` | `/npcs/{npc_id}/state` | Partially update dynamic state | `200`, `404`, `422` |
| `GET` | `/npcs/{npc_id}/memory` | Retrieve NPC memories | `200`, `404` |
| `POST` | `/npcs/{npc_id}/memory` | Append a memory entry to a bucket | `201`, `404`, `409`, `422` |
| `GET` | `/npcs/{npc_id}/relationships` | Retrieve NPC relationships | `200`, `404` |
| `POST` | `/npcs/{npc_id}/relationships` | Add a relationship to an NPC | `201`, `404`, `409`, `422` |
| `PATCH` | `/npcs/{npc_id}/relationships/{relationship_id}` | Update a relationship | `200`, `404`, `422` |
| `DELETE` | `/npcs/{npc_id}/relationships/{relationship_id}` | Delete a relationship | `200`, `404` |

---

## Example API Requests & Responses

### Create Sample NPC ("Arin") — `POST /npcs`

**Request:**

```json
{
  "identity": {
    "id": "npc-arin-001",
    "name": "Arin",
    "age": 30,
    "species": "Human",
    "role": "Merchant",
    "background": "Grew up in a trading town and learned business from an early age."
  },
  "personality": {
    "courage": 65,
    "intelligence": 85,
    "honesty": 70,
    "confidence": 60,
    "aggression": 25,
    "compassion": 55,
    "curiosity": 75,
    "patience": 80,
    "loyalty": 60,
    "ambition": 90,
    "selfishness": 40,
    "trustfulness": 35,
    "manipulativeness": 50,
    "humor": 45,
    "sociability": 60,
    "descriptive_labels": ["shrewd", "cautious", "ambitious"]
  },
  "psychology": {
    "values": ["Wealth", "Independence", "Reputation"],
    "beliefs": ["Trust must be earned."],
    "motivations": ["Build a successful trading business."],
    "fears": ["Losing everything he has built."],
    "moral_alignment": "Neutral",
    "decision_style": "Cautious",
    "risk_tolerance": 40,
    "emotional_control": 75
  }
}
```

**Response (`201 Created`):**

```json
{
  "identity": {
    "id": "npc-arin-001",
    "name": "Arin",
    "age": 30,
    "gender": null,
    "species": "Human",
    "role": "Merchant",
    "background": "Grew up in a trading town and learned business from an early age.",
    "backstory": ""
  },
  "personality": {
    "courage": 65,
    "intelligence": 85,
    "honesty": 70,
    "confidence": 60,
    "aggression": 25,
    "compassion": 55,
    "curiosity": 75,
    "patience": 80,
    "loyalty": 60,
    "ambition": 90,
    "selfishness": 40,
    "trustfulness": 35,
    "manipulativeness": 50,
    "humor": 45,
    "sociability": 60,
    "custom_traits": {},
    "descriptive_labels": ["shrewd", "cautious", "ambitious"]
  },
  "psychology": {
    "values": ["Wealth", "Independence", "Reputation"],
    "beliefs": ["Trust must be earned."],
    "motivations": ["Build a successful trading business."],
    "fears": ["Losing everything he has built."],
    "strengths": [],
    "weaknesses": [],
    "moral_alignment": "Neutral",
    "decision_style": "Cautious",
    "risk_tolerance": 40,
    "emotional_control": 75
  },
  "knowledge": {
    "known_facts": [],
    "skills": [],
    "suspicions": [],
    "unknown_information": [],
    "secrets": [],
    "disclosure_rules": []
  },
  "behaviour": {
    "communication_style": "",
    "conflict_response": "",
    "deception_tendency": 50,
    "forgiveness_level": 50,
    "adaptability": 50,
    "goal_priority": []
  },
  "goals": {
    "long_term": [],
    "short_term": [],
    "active_goals": [],
    "completed_goals": []
  },
  "dynamic_state": {
    "current_emotion": "neutral",
    "emotion_intensity": 0,
    "mood": "neutral",
    "health": 100,
    "energy": 100,
    "stress": 0,
    "current_activity": "",
    "current_location": ""
  },
  "memory": {
    "short_term": [],
    "long_term": [],
    "important_events": [],
    "learned_information": []
  },
  "relationships": [],
  "metadata": {
    "created_at": "2026-12-09T09:00:00Z",
    "last_updated": "2026-12-09T09:00:00Z",
    "is_active": true
  }
}
```

### Update Dynamic State — `PATCH /npcs/npc-arin-001/state`

**Request:**

```json
{
  "current_emotion": "alert",
  "emotion_intensity": 65,
  "stress": 45,
  "current_activity": "negotiating cargo rates",
  "current_location": "harbor_exchange"
}
```

**Response (`200 OK`):**

```json
{
  "current_emotion": "alert",
  "emotion_intensity": 65,
  "mood": "neutral",
  "health": 100,
  "energy": 100,
  "stress": 45,
  "current_activity": "negotiating cargo rates",
  "current_location": "harbor_exchange"
}
```

### Add a Relationship — `POST /npcs/npc-arin-001/relationships`

**Request:**

```json
{
  "target_npc_id": "npc-lyra-002",
  "relationship_type": "business_partner",
  "trust": 80,
  "affection": 65,
  "hostility": 0,
  "loyalty": 75,
  "shared_experiences": ["Survived the winter blockade run together"],
  "relevant_history": ["Signed 3-year freight contract"]
}
```

**Response (`201 Created`):**

```json
{
  "id": "b7c9305e-3f47-4a34-8d6a-0c8e7c5a1f22",
  "target_npc_id": "npc-lyra-002",
  "relationship_type": "business_partner",
  "trust": 80,
  "affection": 65,
  "hostility": 0,
  "loyalty": 75,
  "shared_experiences": ["Survived the winter blockade run together"],
  "relevant_history": ["Signed 3-year freight contract"]
}
```

