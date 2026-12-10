"""Core application and LLM configuration."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


def _load_dotenv_if_present() -> None:
    """Load key=value pairs from project root .env without overriding existing env vars."""
    env_path = Path(__file__).resolve().parents[2] / ".env"
    if not env_path.is_file():
        return
    try:
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val
    except OSError:
        pass


_load_dotenv_if_present()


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
    cors_origins: tuple[str, ...] = tuple(
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
        ).split(",")
        if origin.strip()
    )


@dataclass(frozen=True)
class LLMSettings:
    """Runtime LLM provider settings (never exposed to the frontend)."""

    provider: str
    api_key: str
    model: str
    base_url: str
    timeout_seconds: float

    @property
    def is_configured(self) -> bool:
        """Return True when provider, model, and required credentials are present."""
        if not self.provider or not self.model:
            return False
        # Local OpenAI-compatible servers (e.g., Ollama/LM Studio with custom base_url)
        # may still require an explicit API key or placeholder; require api_key unless local base_url.
        if self.provider in ("openai", "anthropic", "gemini") and not self.api_key:
            return False
        if self.provider == "openai_compatible" and not self.base_url:
            return False
        if self.provider == "openai_compatible" and not self.api_key:
            # Allow empty key only when pointing at localhost/127.0.0.1
            is_local = "localhost" in self.base_url or "127.0.0.1" in self.base_url
            return is_local
        return True


def get_llm_settings() -> LLMSettings:
    """Read current LLM configuration dynamically from environment variables."""
    _load_dotenv_if_present()
    provider = os.getenv("LLM_PROVIDER", "").strip().lower()
    api_key = os.getenv("LLM_API_KEY", "").strip()
    model = os.getenv("LLM_MODEL", "").strip()
    base_url = os.getenv("LLM_BASE_URL", "").strip().rstrip("/")
    timeout_raw = os.getenv("LLM_TIMEOUT_SECONDS", "30").strip()
    try:
        timeout_seconds = max(1.0, float(timeout_raw))
    except ValueError:
        timeout_seconds = 30.0

    return LLMSettings(
        provider=provider,
        api_key=api_key,
        model=model,
        base_url=base_url,
        timeout_seconds=timeout_seconds,
    )


settings = Settings()
