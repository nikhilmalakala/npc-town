"""Core application configuration."""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    """Application settings loaded from environment variables."""

    app_name: str = os.getenv(
        "NPC_ENGINE_APP_NAME",
        "Universal Autonomous NPC Intelligence Engine",
    )
    app_version: str = os.getenv("NPC_ENGINE_VERSION", "0.1.0")
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./npc_engine.db")
    sql_echo: bool = os.getenv("SQL_ECHO", "false").lower() == "true"


settings = Settings()

