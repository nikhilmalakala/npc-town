# 🏠 NPC Town

![NPC Town RPG house logo](mobile-app/icon-192.png)

**A 2D RPG town where AI characters live, walk, socialize, and chat.**

NPC Town turns character chat into a living town simulation. Residents follow daily schedules, meet each other, start conversations on their own, remember what happened, and build relationships — while you walk around town, enter buildings, complete quests, and talk to anyone you meet. Create your own character and they move into town too.

> **Latest release:** v2.1.3 (Android APK) · Windows & Linux desktop builds available · Built by **Nikhil Malakala**

---

## ✨ Highlights

- **Living town simulation** — 10 residents out of the box (Aoi, Sakura, Kaito, Yuna, Ren, Mika, Theo, Luna, Jun, Priya), each with personality ratings that drive behaviour.
- **Autonomous agents** — daily schedules (café mornings, library, park afternoons, plaza evenings, home at night), animated walking, speech bubbles, and energy-based sociability.
- **They socialize on their own** — when townsfolk meet, they start in-character conversations, remember each other, and grow relationship bonds. Watch it happen in the live activity feed.
- **Memories that matter** — town conversations are remembered and referenced later, including in your 1:1 chats with that character.
- **You live there too** — joystick + tap-to-move, run button, smooth follow camera, collision, minimap, and tap any character to talk or join a group conversation already happening.

## 🎮 RPG Gameplay

- **Pixel-art tile town** — café, library, market, inn/homes, park, plaza fountain and pond, paths, fences, trees, lamps, and a full day/night cycle with glowing windows and fireflies.
- **Enterable buildings** — walk through doors into themed interiors with the NPCs who are there; rest at the inn to restore energy, shop at the market.
- **Chibi RPG sprites** generated from each character's hair/outfit colours, with 4-direction walk animation, name plates, emotion icons, and quest markers.
- **RPG HUD** — portrait, level + XP bar, hearts/energy, coins, day/clock, minimap.
- **Quests & inventory** — talk-to, visit, and deliver-item quests rewarding coins + XP; buy bread, coffee, flowers, books, tonics and gifts, use them or give them to townsfolk for rapport.
- **RPG dialogue box** — portrait, typewriter text, and choices: ask about their day, full chat, give a gift, join conversation, or view profile.

## 🧑‍🎨 Character Creator & Chat

- **Creator-first** — design a detailed 2D anime character (10 hair styles, colours, outfits, accessories, scenes, style-inspiration presets), set personality ratings (happiness, empathy, warmth, humor, calmness, energy, confidence, curiosity), write their story — then they move into town.
- **In-character chat** — emotions, rapport meter, per-character memory, persistent history, suggested prompts, export/import character JSON. Full-width responsive chat on phones (v2.1.3 layout fix: header, meters, message bubbles and composer no longer squeeze into a narrow column).
- **Voice agent with gendered voices** — speak to your character and hear spoken replies (native Android speech recognition + text-to-speech, Web Speech fallback in browsers). Male characters speak with a male voice / lower pitch, female characters with a female voice / higher pitch, neutral stays in between — pick female / male / neutral in the creator; existing characters are matched automatically.
- **Support mode** — mood check-ins, guided breathing, 5-4-3-2-1 grounding, journaling prompts, and sleep wind-down, with crisis safety resources (India Tele-MANAS 14416, emergency 112). A companion, not a therapist.
- **Dark + light themes**, adjustable ratings live during chat.

## 🧠 Chat Brain

Three layers, in order:

1. **Your own free key (optional)** — guided Gemini / Groq setup in Settings for fast, unlimited smart replies. Key stays on-device only.
2. **Smart online (default)** — free anonymous AI replies with a rich character/context prompt (personality, ratings, backstory, memory, mood, time of day + recent history), so characters talk freely instead of repeating fixed lines. v2.1.3 uses a **provider chain with retry**: a fast free provider first, then Pollinations as backup, respecting its rate-limit slot — no long cooldown blocking smart mode anymore, and the chat header shows the live status (thinking / retrying / busy).
3. **Offline persona brain** — anti-repetition composer with intent detection, slang/Hinglish/Telugu-English understanding, and typo tolerance. Fully private, works with no internet.

**Intent handling (v2.1.3):** replies match what you actually said — "bye" gets a goodbye, thanks gets a warm acknowledgement, questions get answered, feelings get responded to. Smart replies that ignore your intent (e.g. a generic greeting back to a non-greeting) are rejected and retried, then the strengthened offline brain answers with proper, varied lines instead of fixed repeats.

Crisis-safety responses are always generated locally before any API call.

## 📸 Screenshots

> _Screenshots coming soon — town view, RPG dialogue, character creator, and chat._

<!-- TODO: add screenshots, e.g. ![Town](docs/screenshot-town.png) -->

## 🛠️ Tech Stack

| Layer | Technology |
| --- | --- |
| Town + RPG engine | Vanilla JavaScript, HTML5 Canvas (single-file web app) |
| Character art | Layered SVG anime avatars + code-drawn pixel sprites |
| Android app | Native WebView wrapper (Java), voice bridge (TTS + SpeechRecognizer) |
| Desktop app | Electron (Windows portable + Linux AppImage) |
| Storage | On-device `localStorage` (versioned schema, migration-safe) |
| AI chat | Free-provider chain (APIsFreeLLM → Pollinations backup) with retry + intent validation, optional Gemini/Groq key, offline composer |
| Backend foundation | FastAPI + Pydantic v2 + SQLAlchemy (original NPC data model, `app/`) |

## 🚀 Run It

### Web (fastest)
```bash
cd mobile-app && python3 -m http.server 8000
# open http://localhost:8000
```
Or open `mobile-app/index.html` directly in a browser. It's also an installable PWA.

### Android
Download the APK from the [Download](#-download) section below (Android 7.0 / API 24+), tap it, and allow "install from unknown sources" if asked — it's debug-signed, which is normal for a directly-shared APK. Updates install over previous versions and saved characters/chats/town state carry over.

### Desktop (Windows / Linux)
Electron builds wrap the same town app in a 1280×800 window:
- **Windows:** portable zip — extract and run `NPC Town.exe` (SmartScreen may warn since unsigned: *More info → Run anyway*).
- **Linux:** AppImage — `chmod +x npc-town-linux.AppImage && ./npc-town-linux.AppImage`.

### Rebuild the APK
Needs JDK 17 + Android SDK platform 34 / build-tools 34.0.0. No Gradle — the script uses `aapt2` + `javac` + `d8` + `zipalign` + `apksigner` directly:
```bash
JAVA_HOME=/path/to/jdk17 ANDROID_HOME=/path/to/android-sdk ./scripts/build-apk.sh
```

### Rebuild desktop
```bash
cd desktop && npm install
npm run build:linux   # AppImage
npm run build:win     # Windows portable
```

### Backend foundation (optional)
The original NPC character data model service:
```bash
python -m venv .venv
pip install -r requirements.txt
uvicorn app.main:app --reload   # docs at http://127.0.0.1:8000/docs
pytest -v
```

## 📁 Project Structure

```text
npc-town/
├── mobile-app/   # Standalone town/RPG/chat web app (index.html, manifest, icons, sw.js)
├── android/      # Native Android WebView wrapper + voice bridge + house launcher icon
├── desktop/      # Electron app for Windows & Linux
├── scripts/      # build-apk.sh — one-command APK build
├── app/          # FastAPI NPC character data-model backend (foundation)
├── frontend/     # Original React frontend
└── tests/        # Backend test suite
```

## 📝 Changelog (recent)

- **v2.1.3** — Chat layout fix (full-width chat on phones, responsive header/composer) + gendered voices (female/male/neutral selector in creator, matching pitch & device voice), smarter replies (free-provider chain with retry + intent validation, stronger offline intents).
- **v2.1.2** — Panel closing fix: ✕ buttons on Quest Log/Bag/Shop/feed/dialogue, tap-outside and Android Back close panels.
- **v2.1.1** — Renamed to **NPC Town** everywhere; pixel-art RPG house logo.
- **v2.1.0** — RPG upgrade: pixel town, enterable buildings, quests/inventory, HUD, dialogue box, day/night.
- **v2.0.0** — Living town simulation as the main experience.
- **v1.3** — Smart online brain + offline anti-repetition overhaul.
- **v1.2** — Detailed anime avatars, style presets, voice agent.
- **v1.1** — Creator-first home, adjustable ratings, support mode.
- **v1.0** — First APK: creator, avatar, offline persona chat.

## ⚠️ Honest Limits

- Single-device simulation — no multiplayer server, so each player gets their own town.
- Smart-online town lines are rate-limited to protect the free AI tier; offline lines are composer-based.
- Avatar art is clean vector SVG — detailed anime style, not painterly hand-drawn art.

## 👤 Author

**Nikhil Malakala** — CSE student at Aditya University, full-stack (MERN/React) developer.
GitHub: [@nikhilmalakala](https://github.com/nikhilmalakala)

---

## ⬇️ Download

- **📱 Android APK (v2.1.3):** [Download npc-town.apk](https://github.com/nikhilmalakala/npc-town/releases/latest/download/npc-town.apk)
- **🗜️ Source ZIP:** [Download main.zip](https://github.com/nikhilmalakala/npc-town/archive/refs/heads/main.zip)
