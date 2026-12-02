"""Unit and endpoint tests for /api/chat architecture assistant."""

import json

import pytest
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app, get_chat_caller_factory
from app.models.architecture import ChatRequest, Component, ComponentType, ExtractionPayload
from app.services.chat_assistant import ChatValidationError, run_architecture_chat


class StubChatCaller:
    def __init__(self, response_text: str) -> None:
        self._response_text = response_text

    def generate_chat(self, prompt: str) -> str:
        return self._response_text


def _base_architecture() -> ExtractionPayload:
    return ExtractionPayload(
        architecture_name="Core API",
        components=[
            Component(
                id="component_1",
                name="API Server",
                type=ComponentType.BACKEND,
                technology="FastAPI",
                description="Handles HTTP traffic",
                confidence=0.95,
            )
        ],
        connections=[],
    )


def _test_settings() -> Settings:
    return Settings(GEMINI_API_KEY="test-key", GEMINI_MODEL="gemini-3.5-flash-lite")


def test_chat_remaps_colliding_ids_and_drops_invalid_edges() -> None:
    raw = json.dumps(
        {
            "reply": "Adding a Redis cache will cut database read latency.",
            "suggestion": {
                "summary": "Add Redis Cache and link from API Server",
                "add_components": [
                    {
                        "id": "component_1",  # collides with API Server!
                        "name": "Session Cache",
                        "type": "cache",
                        "technology": "Redis",
                        "description": "In-memory cache",
                        "confidence": 0.9,
                    }
                ],
                "add_connections": [
                    {
                        "id": "connection_1",
                        "source": "component_1",  # wait: AI meant existing component_1 or remapped?
                        "target": "component_missing",
                        "relationship": "invalid",
                        "description": "Should be dropped",
                        "confidence": 0.5,
                        "evidence": "Invalid",
                        "status": "inferred",
                    },
                    {
                        "id": "connection_2",
                        "source": "component_1",
                        "target": "component_1",  # self-loop after remap check
                        "relationship": "self",
                        "description": "Dropped self-loop",
                        "confidence": 0.8,
                        "evidence": "Self",
                        "status": "inferred",
                    },
                ],
            },
        }
    )
    req = ChatRequest(message="Add a cache", architecture=_base_architecture())
    res = run_architecture_chat(req, _test_settings(), caller=StubChatCaller(raw))

    assert "Redis" in res.reply
    assert res.suggestion is not None
    assert len(res.suggestion.add_components) == 1
    assert res.suggestion.add_components[0].id == "component_2"
    assert res.suggestion.add_connections == []


def test_chat_preserves_valid_new_component_and_edge() -> None:
    raw = json.dumps(
        {
            "reply": "Added a Redis cache connected to your API Server.",
            "suggestion": {
                "summary": "Add Redis Cache",
                "add_components": [
                    {
                        "id": "component_2",
                        "name": "Redis Cache",
                        "type": "cache",
                        "technology": "Redis",
                        "description": "Response cache",
                        "confidence": 0.91,
                    }
                ],
                "add_connections": [
                    {
                        "id": "connection_1",
                        "source": "component_1",
                        "target": "component_2",
                        "relationship": "cache_lookup",
                        "description": "Checks cache before DB",
                        "confidence": 0.88,
                        "evidence": "Suggested caching layer",
                        "status": "inferred",
                    }
                ],
            },
        }
    )
    req = ChatRequest(message="Suggest a cache", architecture=_base_architecture())
    res = run_architecture_chat(req, _test_settings(), caller=StubChatCaller(raw))

    assert res.suggestion is not None
    assert res.suggestion.add_components[0].id == "component_2"
    assert len(res.suggestion.add_connections) == 1
    assert res.suggestion.add_connections[0].source == "component_1"
    assert res.suggestion.add_connections[0].target == "component_2"


def test_chat_raises_validation_error_on_malformed_json() -> None:
    req = ChatRequest(message="Hi", architecture=_base_architecture())
    with pytest.raises(ChatValidationError):
        run_architecture_chat(req, _test_settings(), caller=StubChatCaller("not json"))


def test_post_api_chat_endpoint() -> None:
    payload_text = json.dumps(
        {
            "reply": "Consider adding an API Gateway in front of FastAPI.",
            "suggestion": {
                "summary": "Add Kong API Gateway",
                "add_components": [
                    {
                        "id": "component_2",
                        "name": "API Gateway",
                        "type": "api_gateway",
                        "technology": "Kong",
                        "description": "Handles rate limiting and routing",
                        "confidence": 0.9,
                    }
                ],
                "add_connections": [
                    {
                        "id": "connection_1",
                        "source": "component_2",
                        "target": "component_1",
                        "relationship": "reverse_proxy",
                        "description": "Forwards API traffic",
                        "confidence": 0.87,
                        "evidence": "Recommended ingress gateway",
                        "status": "inferred",
                    }
                ],
            },
        }
    )
    app.dependency_overrides[get_settings] = _test_settings
    app.dependency_overrides[get_chat_caller_factory] = lambda: (
        lambda _s: StubChatCaller(payload_text)
    )

    try:
        client = TestClient(app)
        res = client.post(
            "/api/chat",
            json={
                "message": "What should I put in front of my API?",
                "architecture": _base_architecture().model_dump(mode="json"),
                "history": [],
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert body["success"] is True
        assert "API Gateway" in body["reply"]
        assert len(body["suggestion"]["add_components"]) == 1
        assert len(body["suggestion"]["add_connections"]) == 1
    finally:
        app.dependency_overrides.clear()
