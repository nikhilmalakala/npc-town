-- PostgreSQL Reference Schema for Universal Autonomous NPC Intelligence Engine
-- Mirrors the SQLAlchemy ORM models in app/db/models.py.

CREATE TABLE IF NOT EXISTS npcs (
    id VARCHAR(128) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    age DOUBLE PRECISION NOT NULL CHECK (age >= 0),
    gender VARCHAR(128),
    species VARCHAR(128) NOT NULL,
    role VARCHAR(128) NOT NULL,
    background TEXT NOT NULL DEFAULT '',
    backstory TEXT NOT NULL DEFAULT '',
    personality JSONB NOT NULL,
    psychology JSONB NOT NULL,
    knowledge JSONB NOT NULL,
    behaviour JSONB NOT NULL,
    goals JSONB NOT NULL,
    narrative JSONB NOT NULL DEFAULT '{}'::jsonb,
    custom_attributes JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS ix_npcs_name ON npcs (name);
CREATE INDEX IF NOT EXISTS ix_npcs_species ON npcs (species);
CREATE INDEX IF NOT EXISTS ix_npcs_role ON npcs (role);
CREATE INDEX IF NOT EXISTS ix_npcs_is_active ON npcs (is_active);

CREATE TABLE IF NOT EXISTS npc_dynamic_states (
    npc_id VARCHAR(128) PRIMARY KEY REFERENCES npcs(id) ON DELETE CASCADE,
    current_emotion VARCHAR(128) NOT NULL DEFAULT 'neutral',
    emotion_intensity DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (emotion_intensity >= 0 AND emotion_intensity <= 100),
    mood VARCHAR(128) NOT NULL DEFAULT 'neutral',
    health DOUBLE PRECISION NOT NULL DEFAULT 100 CHECK (health >= 0 AND health <= 100),
    energy DOUBLE PRECISION NOT NULL DEFAULT 100 CHECK (energy >= 0 AND energy <= 100),
    stress DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (stress >= 0 AND stress <= 100),
    current_activity VARCHAR(255) NOT NULL DEFAULT '',
    current_location VARCHAR(255) NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS npc_memories (
    id VARCHAR(128) PRIMARY KEY,
    npc_id VARCHAR(128) NOT NULL REFERENCES npcs(id) ON DELETE CASCADE,
    memory_type VARCHAR(32) NOT NULL CHECK (memory_type IN ('short_term', 'long_term', 'important_events', 'learned_information')),
    summary TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    importance DOUBLE PRECISION NOT NULL DEFAULT 50 CHECK (importance >= 0 AND importance <= 100),
    emotional_valence DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (emotional_valence >= -100 AND emotional_valence <= 100),
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    involved_npc_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    location VARCHAR(255) NOT NULL DEFAULT '',
    tags JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE INDEX IF NOT EXISTS ix_npc_memories_npc_id ON npc_memories (npc_id);
CREATE INDEX IF NOT EXISTS ix_npc_memories_npc_bucket ON npc_memories (npc_id, memory_type);

CREATE TABLE IF NOT EXISTS npc_relationships (
    id VARCHAR(128) PRIMARY KEY,
    npc_id VARCHAR(128) NOT NULL REFERENCES npcs(id) ON DELETE CASCADE,
    target_npc_id VARCHAR(128) NOT NULL,
    relationship_type VARCHAR(128) NOT NULL,
    trust DOUBLE PRECISION NOT NULL DEFAULT 50 CHECK (trust >= 0 AND trust <= 100),
    affection DOUBLE PRECISION NOT NULL DEFAULT 50 CHECK (affection >= 0 AND affection <= 100),
    hostility DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (hostility >= 0 AND hostility <= 100),
    loyalty DOUBLE PRECISION NOT NULL DEFAULT 50 CHECK (loyalty >= 0 AND loyalty <= 100),
    shared_experiences JSONB NOT NULL DEFAULT '[]'::jsonb,
    relevant_history JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_relationship_no_self_link CHECK (npc_id <> target_npc_id)
);

CREATE INDEX IF NOT EXISTS ix_npc_relationships_npc_id ON npc_relationships (npc_id);
CREATE INDEX IF NOT EXISTS ix_npc_relationships_target_npc_id ON npc_relationships (target_npc_id);
CREATE INDEX IF NOT EXISTS ix_npc_relationships_pair ON npc_relationships (npc_id, target_npc_id);

CREATE TABLE IF NOT EXISTS npc_conversations (
    id VARCHAR(128) PRIMARY KEY,
    npc_id VARCHAR(128) NOT NULL REFERENCES npcs(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_npc_conversations_npc_id ON npc_conversations (npc_id);

CREATE TABLE IF NOT EXISTS npc_chat_messages (
    id VARCHAR(128) PRIMARY KEY,
    conversation_id VARCHAR(128) NOT NULL REFERENCES npc_conversations(id) ON DELETE CASCADE,
    sender_type VARCHAR(32) NOT NULL CHECK (sender_type IN ('player', 'npc', 'system')),
    content TEXT NOT NULL,
    sequence_number INTEGER NOT NULL DEFAULT 1,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS ix_npc_chat_messages_conversation_id ON npc_chat_messages (conversation_id);
CREATE INDEX IF NOT EXISTS ix_chat_messages_conv_seq ON npc_chat_messages (conversation_id, sequence_number);

