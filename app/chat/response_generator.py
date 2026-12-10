"""Provider-independent LLM response generation layer with strict error handling."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from typing import Any, Protocol

import httpx

from app.chat.schemas import DecisionSummary
from app.core.config import LLMSettings, get_llm_settings


class LLMError(Exception):
    """Base error for LLM generation failures."""


class LLMConfigurationError(LLMError):
    """Raised when no valid LLM provider/credentials are configured."""


class LLMRateLimitError(LLMError):
    """Raised when the upstream LLM provider returns HTTP 429."""


class LLMTimeoutError(LLMError):
    """Raised when the upstream LLM request times out."""


class LLMProviderError(LLMError):
    """Raised on upstream HTTP failures or malformed model responses."""


@dataclass
class LLMGenerationResult:
    """Validated structured response returned by an LLM provider."""

    reply: str
    decision_summary: DecisionSummary = field(default_factory=DecisionSummary)
    memory_candidate: dict[str, Any] | None = None
    provider: str = ""
    model: str = ""
    usage: dict[str, Any] = field(default_factory=dict)


class LLMProviderProtocol(Protocol):
    """Replaceable interface for LLM response generation backends."""

    @property
    def provider_name(self) -> str:
        """Identifier of the active LLM provider."""

    @property
    def model_name(self) -> str:
        """Identifier of the active LLM model."""

    def generate(
        self,
        messages: list[dict[str, str]],
        *,
        temperature: float,
        max_tokens: int,
    ) -> LLMGenerationResult:
        """Generate a structured NPC response from formatted chat messages."""


_THINK_BLOCK_RE = re.compile(r"<think>.*?</think>", re.DOTALL | re.IGNORECASE)


def sanitize_and_parse_json(raw_text: str) -> dict[str, Any]:
    """Strip any private <think> blocks or markdown fences and parse JSON."""
    cleaned = _THINK_BLOCK_RE.sub("", raw_text).strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
        cleaned = cleaned.strip()

    if not cleaned:
        raise LLMProviderError("LLM provider returned an empty response.")

    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        # Attempt to recover a top-level JSON object if surrounded by prose
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end > start:
            try:
                parsed = json.loads(cleaned[start : end + 1])
            except json.JSONDecodeError as inner_exc:
                raise LLMProviderError(
                    f"LLM provider returned malformed JSON response: {inner_exc}"
                ) from inner_exc
        else:
            raise LLMProviderError(
                f"LLM provider returned malformed non-JSON response: {exc}"
            ) from exc

    if not isinstance(parsed, dict):
        raise LLMProviderError("LLM provider JSON response must be an object.")
    return parsed


def build_generation_result(
    raw_text: str,
    *,
    provider: str,
    model: str,
    usage: dict[str, Any] | None = None,
) -> LLMGenerationResult:
    """Validate parsed JSON payload into an LLMGenerationResult."""
    data = sanitize_and_parse_json(raw_text)
    reply_raw = data.get("reply")
    if not isinstance(reply_raw, str) or not reply_raw.strip():
        raise LLMProviderError("Malformed LLM response: missing non-empty 'reply' field.")

    reply = _THINK_BLOCK_RE.sub("", reply_raw).strip()
    if not reply:
        raise LLMProviderError("Malformed LLM response: 'reply' was empty after sanitization.")

    raw_summary = data.get("decision_summary")
    if isinstance(raw_summary, dict):
        decision_summary = DecisionSummary(
            tone=str(raw_summary.get("tone", "")),
            behavioral_stance=str(raw_summary.get("behavioral_stance", "")),
            knowledge_used=[str(x) for x in raw_summary.get("knowledge_used", []) if str(x).strip()]
            if isinstance(raw_summary.get("knowledge_used"), list)
            else [],
            knowledge_withheld=[
                str(x) for x in raw_summary.get("knowledge_withheld", []) if str(x).strip()
            ]
            if isinstance(raw_summary.get("knowledge_withheld"), list)
            else [],
            uncertainty_acknowledged=bool(raw_summary.get("uncertainty_acknowledged", False)),
            goals_considered=[
                str(x) for x in raw_summary.get("goals_considered", []) if str(x).strip()
            ]
            if isinstance(raw_summary.get("goals_considered"), list)
            else [],
            emotional_shift=raw_summary.get("emotional_shift")
            if isinstance(raw_summary.get("emotional_shift"), dict)
            else {},
        )
    else:
        decision_summary = DecisionSummary()

    memory_candidate = (
        data.get("memory_candidate")
        if isinstance(data.get("memory_candidate"), dict)
        else None
    )

    return LLMGenerationResult(
        reply=reply,
        decision_summary=decision_summary,
        memory_candidate=memory_candidate,
        provider=provider,
        model=model,
        usage=usage or {},
    )


class ConfiguredLLMProvider:
    """HTTP-based provider-independent LLM client driven by backend environment settings."""

    def __init__(self, llm_settings: LLMSettings | None = None) -> None:
        self._settings = llm_settings or get_llm_settings()

    @property
    def provider_name(self) -> str:
        return self._settings.provider or "unconfigured"

    @property
    def model_name(self) -> str:
        return self._settings.model or "unconfigured"

    def _require_configured(self) -> LLMSettings:
        cfg = self._settings
        if not cfg.is_configured:
            raise LLMConfigurationError(
                "No LLM provider is configured on the backend. Set LLM_PROVIDER, "
                "LLM_API_KEY, and LLM_MODEL (plus LLM_BASE_URL for custom endpoints) "
                "in the backend environment."
            )
        if cfg.provider not in ("openai", "openai_compatible", "anthropic", "gemini"):
            raise LLMConfigurationError(
                f"Unsupported LLM_PROVIDER '{cfg.provider}'. Supported providers: "
                "openai, openai_compatible, anthropic, gemini."
            )
        return cfg

    def generate(
        self,
        messages: list[dict[str, str]],
        *,
        temperature: float,
        max_tokens: int,
    ) -> LLMGenerationResult:
        cfg = self._require_configured()

        if cfg.provider in ("openai", "openai_compatible"):
            return self._call_openai_compatible(cfg, messages, temperature, max_tokens)
        if cfg.provider == "anthropic":
            return self._call_anthropic(cfg, messages, temperature, max_tokens)
        return self._call_gemini(cfg, messages, temperature, max_tokens)

    def _post_json(
        self,
        url: str,
        headers: dict[str, str],
        payload: dict[str, Any],
        timeout: float,
    ) -> dict[str, Any]:
        try:
            with httpx.Client(timeout=timeout) as client:
                response = client.post(url, headers=headers, json=payload)
        except httpx.TimeoutException as exc:
            raise LLMTimeoutError(
                f"LLM provider request timed out after {timeout}s."
            ) from exc
        except httpx.HTTPError as exc:
            raise LLMProviderError(f"Failed to reach LLM provider: {exc}") from exc

        if response.status_code == 429:
            raise LLMRateLimitError(
                "LLM provider rate limit exceeded (HTTP 429). Please retry shortly."
            )
        if response.status_code >= 400:
            snippet = response.text[:300].strip()
            raise LLMProviderError(
                f"LLM provider returned HTTP {response.status_code}: {snippet}"
            )

        try:
            data = response.json()
        except ValueError as exc:
            raise LLMProviderError(
                f"LLM provider returned non-JSON HTTP body: {exc}"
            ) from exc

        if not isinstance(data, dict):
            raise LLMProviderError("Unexpected HTTP JSON structure from LLM provider.")
        return data

    def _call_openai_compatible(
        self,
        cfg: LLMSettings,
        messages: list[dict[str, str]],
        temperature: float,
        max_tokens: int,
    ) -> LLMGenerationResult:
        base_url = cfg.base_url or "https://api.openai.com/v1"
        url = f"{base_url}/chat/completions"
        headers: dict[str, str] = {"Content-Type": "application/json"}
        if cfg.api_key:
            headers["Authorization"] = f"Bearer {cfg.api_key}"

        payload: dict[str, Any] = {
            "model": cfg.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if cfg.provider == "openai":
            payload["response_format"] = {"type": "json_object"}

        data = self._post_json(url, headers, payload, cfg.timeout_seconds)
        try:
            content = data["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError) as exc:
            raise LLMProviderError(
                "Malformed OpenAI-compatible response: missing choices[0].message.content."
            ) from exc

        if not isinstance(content, str):
            raise LLMProviderError("Malformed OpenAI-compatible response content.")

        usage = data.get("usage") if isinstance(data.get("usage"), dict) else {}
        return build_generation_result(
            content,
            provider=cfg.provider,
            model=cfg.model,
            usage=usage,
        )

    def _call_anthropic(
        self,
        cfg: LLMSettings,
        messages: list[dict[str, str]],
        temperature: float,
        max_tokens: int,
    ) -> LLMGenerationResult:
        base_url = cfg.base_url or "https://api.anthropic.com"
        url = f"{base_url}/v1/messages"
        headers = {
            "Content-Type": "application/json",
            "x-api-key": cfg.api_key,
            "anthropic-version": "2023-06-01",
        }

        system_parts = [m["content"] for m in messages if m["role"] == "system"]
        chat_turns = [
            {"role": m["role"], "content": m["content"]}
            for m in messages
            if m["role"] in ("user", "assistant")
        ]

        payload: dict[str, Any] = {
            "model": cfg.model,
            "system": "\n\n".join(system_parts),
            "messages": chat_turns,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }

        data = self._post_json(url, headers, payload, cfg.timeout_seconds)
        try:
            blocks = data["content"]
            text_chunks = [
                blk.get("text", "")
                for blk in blocks
                if isinstance(blk, dict) and blk.get("type") == "text"
            ]
            content = "\n".join(text_chunks).strip()
        except (KeyError, TypeError) as exc:
            raise LLMProviderError(
                "Malformed Anthropic response: missing text content blocks."
            ) from exc

        usage = data.get("usage") if isinstance(data.get("usage"), dict) else {}
        return build_generation_result(
            content,
            provider=cfg.provider,
            model=cfg.model,
            usage=usage,
        )

    def _call_gemini(
        self,
        cfg: LLMSettings,
        messages: list[dict[str, str]],
        temperature: float,
        max_tokens: int,
    ) -> LLMGenerationResult:
        base_url = cfg.base_url or "https://generativelanguage.googleapis.com"
        url = f"{base_url}/v1beta/models/{cfg.model}:generateContent?key={cfg.api_key}"
        headers = {"Content-Type": "application/json"}

        system_parts = [m["content"] for m in messages if m["role"] == "system"]
        contents = [
            {
                "role": "model" if m["role"] == "assistant" else "user",
                "parts": [{"text": m["content"]}],
            }
            for m in messages
            if m["role"] in ("user", "assistant")
        ]

        payload: dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": "\n\n".join(system_parts)}]},
            "contents": contents,
            "generationConfig": {
                "temperature": temperature,
                "maxOutputTokens": max_tokens,
                "responseMimeType": "application/json",
            },
        }

        data = self._post_json(url, headers, payload, cfg.timeout_seconds)
        try:
            parts = data["candidates"][0]["content"]["parts"]
            content = "".join(
                p.get("text", "") for p in parts if isinstance(p, dict)
            ).strip()
        except (KeyError, IndexError, TypeError) as exc:
            raise LLMProviderError(
                "Malformed Gemini response: missing candidates[0].content.parts."
            ) from exc

        usage = data.get("usageMetadata") if isinstance(data.get("usageMetadata"), dict) else {}
        return build_generation_result(
            content,
            provider=cfg.provider,
            model=cfg.model,
            usage=usage,
        )

