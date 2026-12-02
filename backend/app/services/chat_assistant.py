"""Architecture AI chat service producing replies and validated graph additions."""

import json
import re
from typing import Protocol

from pydantic import ValidationError

from app.config import Settings
from app.models.architecture import (
    ChatModelPayload,
    ChatRequest,
    ChatSuggestionPatch,
    Component,
    Connection,
    ExtractionPayload,
)
from app.prompts.chat_prompt import CHAT_SYSTEM_INSTRUCTION, build_chat_prompt
from app.services.gemini_client import GeminiRequestError, GeminiStructuredClient


class ChatValidationError(Exception):
    """Raised when the chat assistant returns malformed JSON/schema."""

    def __init__(self, message: str, status_code: int = 422) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class ChatModelCaller(Protocol):
    """Protocol for invoking the chat model (mockable in tests)."""

    def generate_chat(self, prompt: str) -> str:
        """Return structured JSON string for the chat response."""
        ...


class GeminiChatCaller:
    """Default ChatModelCaller backed by GeminiStructuredClient."""

    def __init__(
        self,
        api_key: str,
        model_name: str,
        fallback_model: str | None = None,
    ) -> None:
        self._client = GeminiStructuredClient(
            api_key=api_key,
            model_name=model_name,
            fallback_model=fallback_model,
        )

    def generate_chat(self, prompt: str) -> str:
        return self._client.generate_json(
            contents=prompt,
            system_instruction=CHAT_SYSTEM_INSTRUCTION,
            response_schema=ChatModelPayload,
            temperature=0.25,
        )


def _strip_json_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    match = re.match(r"^```(?:json)?\s*\n?(.*?)\n?```$", cleaned, flags=re.DOTALL | re.IGNORECASE)
    return match.group(1).strip() if match else cleaned


def _next_unique_id(prefix: str, used: set[str]) -> str:
    idx = len(used) + 1
    while f"{prefix}_{idx}" in used:
        idx += 1
    candidate = f"{prefix}_{idx}"
    used.add(candidate)
    return candidate


def _sanitize_suggestion(
    suggestion: ChatSuggestionPatch | None,
    architecture: ExtractionPayload,
) -> ChatSuggestionPatch | None:
    """Remap colliding IDs and drop any connections referencing unknown endpoints."""
    if suggestion is None:
        return None

    used_component_ids = {c.id for c in architecture.components}
    id_remap: dict[str, str] = {}
    sanitized_components: list[Component] = []

    for comp in suggestion.add_components:
        old_id = comp.id
        new_id = old_id if old_id not in used_component_ids else _next_unique_id("component", used_component_ids)
        used_component_ids.add(new_id)
        id_remap[old_id] = new_id
        sanitized_components.append(comp.model_copy(update={"id": new_id}))

    used_connection_ids = {e.id for e in architecture.connections}
    sanitized_connections: list[Connection] = []
    for conn in suggestion.add_connections:
        source = id_remap.get(conn.source, conn.source)
        target = id_remap.get(conn.target, conn.target)
        if source not in used_component_ids or target not in used_component_ids or source == target:
            continue
        new_conn_id = (
            conn.id
            if conn.id not in used_connection_ids
            else _next_unique_id("connection", used_connection_ids)
        )
        used_connection_ids.add(new_conn_id)
        sanitized_connections.append(
            conn.model_copy(update={"id": new_conn_id, "source": source, "target": target})
        )

    if not sanitized_components and not sanitized_connections:
        return None

    return ChatSuggestionPatch(
        summary=suggestion.summary,
        add_components=sanitized_components,
        add_connections=sanitized_connections,
    )


def run_architecture_chat(
    request: ChatRequest,
    settings: Settings,
    caller: ChatModelCaller | None = None,
) -> ChatModelPayload:
    """Generate an architectural reply and optional validated graph additions."""
    chat_caller = caller or GeminiChatCaller(
        api_key=settings.gemini_api_key,
        model_name=settings.gemini_model,
        fallback_model=settings.gemini_fallback_model,
    )

    prompt = build_chat_prompt(
        message=request.message,
        architecture=request.architecture,
        history=request.history,
    )

    try:
        raw_text = chat_caller.generate_chat(prompt)
        parsed = json.loads(_strip_json_fences(raw_text))
        payload = ChatModelPayload.model_validate(parsed)
    except GeminiRequestError:
        raise
    except (json.JSONDecodeError, ValidationError, ValueError) as exc:
        raise ChatValidationError(
            f"AI chat returned invalid structured output: {exc}",
            status_code=422,
        ) from exc

    clean_suggestion = _sanitize_suggestion(payload.suggestion, request.architecture)
    return ChatModelPayload(reply=payload.reply, suggestion=clean_suggestion)
