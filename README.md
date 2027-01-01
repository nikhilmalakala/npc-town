# 🏠 NPC Town — a 2D RPG town where your characters live and talk

![NPC Town RPG house logo](mobile-app/icon-192.png)

> Repository: **github.com/nikhilmalakala/npc-town** — the Android package id `com.nikhilmalakala.npcchat` stays the same so updates install over the old version and saved characters/chats carry over.

## Backend foundation (original NPC character data model)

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


---

## 🏘️ NPC Town (v2.1.2) — a 2D RPG town where your characters live

Inspired by the idea of AI-agent towns (original code and art, built from scratch here):
NPC Town's main screen is now a **living top-down 2D town**. Your created characters
move in and live there alongside demo townsfolk (10 residents out of the box).

- **The town** — canvas map with café, library, market, homes, park, plaza fountain and
  pond, paths, trees, lamps and a day/night cycle tint. Drag to pan, pinch to zoom,
  minimap, pause/play and 1×/2×/4× simulation speed.
- **Autonomous agents** — residents follow daily schedules (café mornings, library,
  park afternoons, home at night) driven by their personality ratings, walk with
  animated sprites using their own anime avatar, and show names + speech bubbles.
- **They socialize on their own** — when townsfolk meet they start conversations,
  exchange in-character lines (smart online brain when available, offline composer
  otherwise), remember each other, and build relationship bonds. Watch it live in the
  📰 activity feed.
- **You live there too** — tap ground to walk, use the joystick, tap any character for
  their profile/memories/bonds, open the existing 1:1 chat (voice + support mode
  included), or join a group conversation already happening.
- **Creator unchanged** — design a character (look, ratings, story) and they move into
  town; ratings drive how social/active they are. Town state, memories and bonds persist
  on-device (localStorage), fully offline-capable.
- Bottom bar: **Town / Characters / Create / Chats**. Dark/light themes kept.

### 🎮 RPG mode (v2.1.0)
The town now plays like a proper **2D RPG** (original pixel-art style, drawn in code):
- **Pixel-art tile map** — grass tiles with variation/flowers, dirt paths, animated pond,
  fences, pixel trees with shadows, and buildings with shingled roofs, doors, lit windows
  and sign boards (Café, Library, Market, Inn/Homes, Park, Plaza).
- **Enterable buildings** — walk to a door (or tap it) to go inside: interior rooms with
  themed furniture and the NPCs who are there; exit door at the bottom. The Market has a
  shop; resting at the Inn restores energy.
- **Chibi RPG sprites** generated from each character's hair/outfit colours, with
  4-direction walking animation (leg/arm swing, bob), shadow, name plate, emotion icon,
  quest "!" marker and speech bubbles.
- **Player** — joystick + tap-to-move, hold 🏃 to run, smooth follow camera, and collision
  with buildings, trees, pond and fountain.
- **RPG HUD** — portrait, level + XP bar, hearts/energy, coins, day/clock, minimap.
- **Quests & inventory** — quest log (📜) with talk-to / visit / deliver-item quests
  rewarding coins + XP and level-ups; buy items at the Market (bread, coffee, flowers,
  books, tonic, gifts), use them from your bag (🎒) or give them to townsfolk.
- **RPG dialogue box** — tap a character for a bottom dialogue box with portrait,
  typewriter text and choices (ask about their day, full chat, give gift/deliver quest
  item, join conversation, profile).
- **Day/night cycle** with lighting overlay, glowing lamps/windows, fireflies at night
  and drifting petals by day; days advance and energy refills each morning.

Honest limits: this is a **single-device simulation** — there is no multiplayer server
(no Convex/backend sync), so friends each get their own town. Smart-online town lines
are rate-limited to protect the free AI tier; offline lines are template/composer based.

## 📱 NPC Town — Mobile App + Android APK

The original NPC character engine, transformed into **NPC Town**, a mobile RPG town app anyone can install: **you create your
own 2D anime character** (appearance + personality + backstory), then **chat with them** —
in character, with emotions, memory, and rapport. Strictly 2D anime, no 3D. The app is
creator-first: the home screen leads with "Create your character" (a 3-step wizard:
appearance → personality/ratings → name/story); the bundled characters are clearly
labelled **DEMO** examples only.

### Changelog
- **v2.1.2 (versionCode 23)** — panel closing fix: clear ✕ button on Quest Log, Bag, Market Shop, live feed, dialogue and profile/modal sheets; tap outside a panel closes it; Android Back / Escape closes the top panel; joystick/HUD dim and stop blocking while a panel is open.
- **v2.1.1 (versionCode 22)** — renamed to **NPC Town** everywhere (repository, app label, in-app branding, PWA name); new **pixel-art RPG house logo** (roof, glowing windows, chimney, purple dusk) as Android launcher/adaptive/round icon, desktop icon and in-app logo; package id unchanged so it upgrades in place. Download asset is now `npc-town.apk`.
- **v2.1.0 (versionCode 21)** — RPG upgrade: pixel-art tile town, chibi 4-direction sprites, collision, enterable buildings with interiors, RPG HUD (level/XP/hearts/coins/day), quest log + rewards, market shop + inventory, RPG dialogue box with typewriter text and choices, run button, follow camera, day/night lighting with lamps/fireflies/petals. Creator/chat/voice/support and autonomous town simulation kept.
- **v2.0.0 (versionCode 20)** — NPC Town: living town simulation as the main experience (see above); creator, 1:1 chat, voice and support mode kept. App label now **NPC Town**, package id unchanged so it upgrades in place.
- **v1.3 (versionCode 4)** — communication overhaul so characters talk freely instead of
  repeating fixed lines. **Smart online mode ON by default**: free anonymous AI replies
  (Pollinations, no key) with a rich character/context system prompt (character sheet,
  ratings, emotion, support mode, memory, last 12 messages, time of day, mood trend,
  recent topics); 12s timeout, 402/429 handled with cooldown + automatic offline
  fallback and a subtle notice. **Easy free-key setup** in Settings: step-by-step links
  for free Gemini (aistudio.google.com/apikey) and Groq (console.groq.com/keys),
  one-tap presets, paste-key + Test button; your key is preferred over the free
  service and stored only on-device. **Offline anti-repetition overhaul**: a reply is
  never repeated verbatim in a session (used-reply tracking + recombination), a
  combinatorial composer (opener + reflective core using your words/topic + character
  reaction + follow-up), context estimation (time, sentiment/mood trend, topics,
  entities), slang + Hinglish/Telugu-English understanding (yo/bro/wyd/gn, enti,
  bagundi, arey, yaar, acha…) and typo-tolerant fuzzy matching. Brain indicator in
  chat (Smart online / Offline / Your key), toggles in chat + Settings, first-use
  privacy notice; crisis safety (Tele-MANAS 14416 / 112) always answered locally
  before any API call.
- **v1.2 (versionCode 3)** — renamed to **NPC Chatbot** everywhere (app label, in-app
  title, PWA name; package id unchanged so it upgrades in place and saved data carries
  over); **detailed anime avatar redesign** — anime proportions (oval face, pointed chin,
  neck/shoulders/torso), gradient-iris eyes with lashes/highlights, layered strand hair
  with sheen, shaded outfits (hoodie with drawstrings, sailor, dress, jacket, kimono,
  sweater, checkered haori, sorcerer uniform), 10 hair styles (incl. spiky undercut,
  wild long), 12 accessories (incl. ninja headband, blindfold, sun earrings, forehead
  mark, choker), richer scenes; **anime style-inspiration presets** in the creator
  (Ninja Hero, Demon Hunter, Gentle Sister, Cursed Sorcerer, The Strongest, Shadow
  Summoner, Hoodie Girl — generic archetypes inspired by shonen looks, not copies) that
  apply look + personality ratings in one tap; **voice agent** — tap 🎙 to speak to your
  character (native Android SpeechRecognizer with mic-permission flow; Web Speech API
  fallback in browsers), replies spoken aloud via native TextToSpeech (pitch/rate/voice
  settings, pitch shifts with character energy/happiness, mouth animates while speaking,
  per-message 🔊 button, auto-speak toggle).
- **v1.1 (versionCode 2)** — relevance-first chat brain (answers what you actually said,
  mirrors casual tone, remembers the last topic for follow-ups like "yes"/"why"; e.g.
  *"yo go and sleep"* now gets a sleepy good-night, not a random greeting); Muse-style
  chat interface (character drawer, clean bubbles, pill composer, collapsible avatar
  stage); creator-first home + step-by-step creator wizard, demos demoted to examples;
  adjustable ratings — happiness, empathy, warmth, humor, calmness, energy/talkativeness,
  confidence, curiosity, emotion intensity — in the creator and live during chat (🎚
  panel, or say *"be happier"* / *"be more empathetic"*); **support mode** (💗) with mood
  check-ins, guided breathing, 5-4-3-2-1 grounding, journaling prompts, sleep wind-down
  and empathetic support for stress/anxiety/loneliness/low mood, plus crisis safety
  (India Tele-MANAS 14416, emergency 112) and a clear "companion, not a therapist"
  disclaimer; old v1 saves migrate automatically.
- **v1.0 (versionCode 1)** — first APK: character creator, 2D anime avatar, offline
  persona chat, emotions, memory, dark/light themes, presets.

### Features
- **Character creator** — name, role/archetype, speaking style; detailed layered 2D anime
  SVG avatar with 10 hair styles, hair/eye colours (presets + custom colour picker), skin
  tones, 8 outfits + colours, 12 accessories (ribbon, glasses, headphones, ninja headband,
  blindfold, sun earrings, choker, …), 6 background scenes, live preview with emotion
  preview and a 🎲 randomiser. **Style-inspiration presets** (ninja hero / demon hunter /
  cursed sorcerer archetypes) apply a full look + ratings in one tap.
- **Voice agent** — tap 🎙 and speak; your character answers out loud with animated mouth.
  Native Android speech recognition + text-to-speech in the APK (mic permission asked on
  first use), Web Speech API fallback in browsers. Pitch / speed / voice selectable in
  ⚙️ Settings; voice quality depends on the device speech engine, and recognition on some
  phones needs Google voice services / internet.
- **Personality** — warmth / humor / confidence / curiosity / calmness sliders, backstory,
  likes, dislikes, knowledge, custom greeting. Replies are shaped by all of it.
- **Animated avatar** — blinking eyes, hair sway, breathing idle motion, and 8 emotion
  expressions (neutral, happy, love, shy, surprised, thinking, sad, angry) with blush,
  hearts, sweat-drop and anger marks. You can also tap to control the emotion yourself.
- **Chat** — typing indicator, suggested prompts, emotion + rapport meters (rapport grows
  as you talk kindly), per-character memory (tell them *"my name is …"*, *"I like …"* and
  they remember), persistent chat history, multiple characters, edit / duplicate / delete,
  export & import character JSON, full backup export/import, clear chat.
- **Smart brain (default)** — free online AI talking (Pollinations, no key needed) so
  your character understands context and talks freely, not from fixed lines. Needs
  internet; the free tier is rate-limited (~1 reply/45s, limited per day), so busy
  moments fall back to the offline brain automatically. In smart mode chat text is
  sent to the AI provider — turn Smart online off for fully private, on-device chat.
- **Free key upgrade** — Settings has guided free Gemini / Groq key setup (links,
  presets, test button) for faster non-stop smart replies. Key stays on-device only.
- **Offline persona brain** — anti-repetition composer + intent detection (feelings,
  jokes, study, slang/Hinglish/Telugu-English, typo-tolerant) with varied,
  trait-shaped, in-character replies; never repeats the same reply in a session and
  honestly admits factual limits. No server, no key, works offline.
- **Dark + light themes** — whole interface restyles, choice is persisted.
- **Support mode** — per-character 💗 toggle: mood check-in (1–10), animated guided
  breathing, 5-4-3-2-1 grounding, journaling prompts, sleep wind-down, empathetic
  reflective replies. A companion, not a therapist/doctor; crisis responses point to
  Tele-MANAS 14416 (free 24×7, India) and emergency 112.
- **Demo characters** — Aoi, Sakura, Kaito, Yuna, Ren (original characters), labelled DEMO
  and secondary to your own creations; edit one to make it yours.
- **Storage** — versioned `localStorage` schema on-device; in Smart online mode chat text is
  sent to the AI provider, in Offline mode nothing leaves the phone.

### Run the web app
```bash
cd mobile-app && python3 -m http.server 8000   # then open http://localhost:8000
```
Or simply open `mobile-app/index.html` in a browser. It's also a PWA
(`manifest.webmanifest` + service worker) and can be installed from the browser.

### Install the Android APK
Download **`npc-town.apk`** from the [latest release](https://github.com/nikhilmalakala/npc-town/releases/latest/download/npc-town.apk) (link also at the bottom of this README), copy it to an Android phone
(Android 7.0 / API 24 or newer), tap it, and allow "install from unknown sources" if
asked — it's debug-signed, which is normal for a directly-shared APK. Debug-signed; smart talking needs internet, offline mode works without.

### Rebuild the APK
Needs JDK 17 + Android SDK platform 34 / build-tools 34.0.0 (no Gradle required —
the script uses `aapt2` + `javac` + `d8` + `zipalign` + `apksigner` directly):
```bash
JAVA_HOME=/path/to/jdk17 ANDROID_HOME=/path/to/android-sdk ./scripts/build-apk.sh
```
The native shell lives in `android/` (a small WebView activity with DOM storage, a JSON
file-picker for imports, and the `AndroidVoice` bridge: TextToSpeech + SpeechRecognizer);
it packages `mobile-app/` as assets.

### Layout
```
mobile-app/   standalone offline web app (index.html + manifest + icons + sw.js)
android/      native Android WebView wrapper (MainActivity, manifest, launcher icon)
scripts/      build-apk.sh — one-command debug APK build
```
The original FastAPI backend (`app/`) and React frontend (`frontend/`) are unchanged.

---

## ⬇️ Download

- **📱 Android APK (v2.1.2 — NPC Town RPG):** [Download npc-town.apk](https://github.com/nikhilmalakala/npc-town/releases/latest/download/npc-town.apk)
  — Android 7.0+; allow "install from unknown sources" if asked (debug-signed, normal for a directly-shared APK).
- **🗜️ Full project ZIP:** [Download source ZIP](https://github.com/nikhilmalakala/npc-town/archive/refs/heads/main.zip)
  — complete source: mobile app, Android wrapper, backend, frontend, and build script.

> Maintainer note: attach `npc-town.apk` to each GitHub Release so the APK link above always serves the newest build.
