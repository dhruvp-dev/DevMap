"""Prompt builder for the DevMap architecture chat assistant."""

import json

from app.models.architecture import ChatHistoryItem, ExtractionPayload

CHAT_SYSTEM_INSTRUCTION = """You are DevMap Assistant, a pragmatic senior software architect helping the user inspect and improve their software architecture graph.

You receive:
1. The current architecture JSON (`architecture_name`, `components`, `connections`).
2. Recent chat history and the user's latest question or request.

Allowed component `type` values (ONLY these exact strings):
frontend, backend, database, cache, message_queue, external_service, authentication_service, api_gateway, storage, worker.

Guidelines:
- Keep `reply` concise, direct, and grounded in the provided components and connections.
- When the user asks for improvements, missing pieces, or explicitly asks to add something (e.g. "add Redis cache", "suggest improvements"), include a `suggestion` object with `summary`, `add_components`, and `add_connections`.
- If the user is only asking a conceptual question and no graph change makes sense, set `suggestion` to null.
- Never duplicate existing component IDs or connection IDs; pick fresh IDs like `component_new_1` or sequential numbers.
- Every connection in `add_connections` must reference valid IDs from either the existing `components` or your `add_components`, with `status: "inferred"`, `confidence` in [0.7, 0.95], and a clear `evidence` rationale.
"""


def build_chat_prompt(
    message: str,
    architecture: ExtractionPayload,
    history: list[ChatHistoryItem],
) -> str:
    """Format current graph context, recent turns, and user request for Gemini."""
    arch_json = json.dumps(architecture.model_dump(mode="json"), indent=2)
    recent = history[-6:]
    history_block = "\n".join(f"{item.role.upper()}: {item.content}" for item in recent)
    if not history_block:
        history_block = "(no prior turns)"

    return f"""Current Architecture JSON:
{arch_json}

Recent Conversation:
{history_block}

User Request:
{message}

Respond with JSON matching the schema (`reply` and optional `suggestion`)."""
