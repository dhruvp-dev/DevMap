"""FastAPI endpoint integration tests for /api/health and /api/analyze."""

import json

import cv2
import numpy as np
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app, get_vision_caller_factory


def _make_png_bytes() -> bytes:
    img = np.full((120, 180, 3), 255, dtype=np.uint8)
    cv2.rectangle(img, (20, 20), (160, 100), (0, 0, 0), 2)
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


class FakeCaller:
    def generate(self, png_bytes: bytes, prompt: str) -> str:
        return json.dumps(
            {
                "architecture_name": "Sample Service",
                "components": [
                    {
                        "id": "component_1",
                        "name": "API Gateway",
                        "type": "api_gateway",
                        "technology": "Kong",
                        "description": "Routes incoming HTTP traffic",
                        "confidence": 0.91,
                    },
                    {
                        "id": "component_2",
                        "name": "User Service",
                        "type": "backend",
                        "technology": "FastAPI",
                        "description": "Manages user profiles",
                        "confidence": 0.89,
                    },
                ],
                "connections": [
                    {
                        "id": "connection_1",
                        "source": "component_1",
                        "target": "component_2",
                        "relationship": "http_proxy",
                        "description": "Forwards /users requests",
                        "confidence": 0.9,
                        "evidence": "Solid arrow from API Gateway to User Service",
                        "status": "detected",
                    }
                ],
            }
        )


def test_health_endpoint() -> None:
    client = TestClient(app)
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "healthy"}


def test_analyze_endpoint_happy_path() -> None:
    app.dependency_overrides[get_settings] = lambda: Settings(
        GEMINI_API_KEY="test-key",
        GEMINI_MODEL="gemini-3.8-flash",
    )
    app.dependency_overrides[get_vision_caller_factory] = lambda: (lambda _settings: FakeCaller())

    try:
        client = TestClient(app)
        res = client.post(
            "/api/analyze",
            files={"file": ("arch.png", _make_png_bytes(), "image/png")},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["success"] is True
        assert body["data"]["architecture_name"] == "Sample Service"
        assert len(body["data"]["components"]) == 2
        assert len(body["data"]["connections"]) == 1
    finally:
        app.dependency_overrides.clear()


def test_analyze_rejects_unsupported_file() -> None:
    client = TestClient(app)
    res = client.post(
        "/api/analyze",
        files={"file": ("notes.txt", b"hello world", "text/plain")},
    )
    assert res.status_code == 415
    body = res.json()
    assert body["success"] is False
    assert "Unsupported" in body["error"]


def test_analyze_rejects_empty_file() -> None:
    client = TestClient(app)
    res = client.post(
        "/api/analyze",
        files={"file": ("empty.png", b"", "image/png")},
    )
    assert res.status_code == 400
    body = res.json()
    assert body["success"] is False
    assert "empty" in body["error"].lower()
