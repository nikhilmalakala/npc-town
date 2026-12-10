# NPC Engine Studio — Frontend

React + TypeScript + Vite + Tailwind CSS developer studio for the **Universal Autonomous NPC Intelligence Engine**.

## Prerequisites

- Node.js 18+ and npm
- Running NPC Engine FastAPI backend (default `http://localhost:8000`)

## Setup & Execution

1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```

2. Configure environment:
   ```bash
   cp .env.example .env
   # Edit VITE_API_BASE_URL if the backend runs on another host/port
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173`.

4. Production typecheck and build:
   ```bash
   npm run build
   ```

## Implemented Pages

- **Overview (`/`)**: Live counts (Total, Active, Currently Available), Recharts mean personality distribution chart, recently created and updated characters, and empty/error states.
- **NPC Characters (`/npcs`)**: Search by name, filter by role and species, sort by name or creation date, toggle compact table or card view, inspect, edit, and delete with confirmation.
- **Create Character (`/create`)**: 10-section studio covering Identity & long-form narrative, 15 core personality sliders, starter + unlimited custom attributes (`numeric` with custom ranges, `boolean`, `categorical`, `text`), Psychology, Knowledge & Disclosure rules, Behaviour, Goals, Dynamic State, Memory, Relationships, and live Character Preview.
- **Character Detail (`/npcs/:npcId`)**: 9-tab inspector distinguishing persistent attributes from volatile dynamic state, featuring RadarChart visualization, inline editing, live `PATCH /state`, memory management, and relationship management.
- **Edit Character (`/npcs/:npcId/edit`)**: Full character editor reopening any NPC definition via `PUT /npcs/{npc_id}`.
- **Memory Explorer (`/memories`)**: Inspect, filter, add, edit, and delete `short_term`, `long_term`, `important_events`, and `learned_information` memories.
- **Relationships (`/relationships`)**: Inspect, add, edit, and delete directed inter-NPC relationships.
- **Settings (`/settings`)**: Configure `VITE_API_BASE_URL` override and test live `/health` diagnostics.

