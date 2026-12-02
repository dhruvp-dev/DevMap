"""Unit tests for VisionAnalyzer including 1-shot repair and graceful fallbacks."""

import json
import pytest

from app.config import Settings
from app.services.preprocessor import PreprocessedImage
from app.services.vision_analyzer import ExtractionValidationError, analyze_diagram


class StubVisionCaller:
    """Deterministic stub returning queued responses."""

    def __init__(self, responses: list[str]) -> None:
        self._responses = list(responses)
        self.calls: list[str] = []

    def generate(self, png_bytes: bytes, prompt: str) -> str:
        self.calls.append(prompt)
        return self._responses.pop(0)


def _dummy_preprocessed() -> PreprocessedImage:
    return PreprocessedImage(
        png_bytes=b"\x89PNG\r\n\x1a\nfake",
        original_width=1200,
        original_height=800,
        processed_width=1200,
        processed_height=800,
        source_format="png",
    )


def _settings() -> Settings:
    return Settings(
        GEMINI_API_KEY="test-key",
        GEMINI_MODEL="gemini-3.8-flash",
        LOW_CONFIDENCE_THRESHOLD=0.70,
    )


def test_happy_path_flags_low_confidence_items() -> None:
    payload = {
        "architecture_name": "E-Commerce",
        "components": [
            {
                "id": "component_1",
                "name": "Web App",
                "type": "frontend",
                "technology": "Next.js",
                "description": "Storefront UI",
                "confidence": 0.95,
            },
            {
                "id": "component_2",
                "name": "Auth",
                "type": "authentication_service",
                "technology": None,
                "description": "Handles user login",
                "confidence": 0.62,
            },
        ],
        "connections": [
            {
                "id": "connection_1",
                "source": "component_1",
                "target": "component_2",
                "relationship": "auth_flow",
                "description": "Authenticates shoppers",
                "confidence": 0.65,
                "evidence": "Inferred standard auth call",
                "status": "inferred",
            }
        ],
    }
    caller = StubVisionCaller([json.dumps(payload)])
    model = analyze_diagram(_dummy_preprocessed(), _settings(), caller=caller)

    assert model.architecture_name == "E-Commerce"
    assert model.metadata.processing_status == "completed"
    assert model.metadata.low_confidence_ids == ["component_2", "connection_1"]
    assert len(caller.calls) == 1


def test_one_shot_repair_succeeds_after_invalid_json() -> None:
    repaired_payload = {
        "architecture_name": "Repaired Architecture",
        "components": [
            {
                "id": "component_1",
                "name": "API",
                "type": "backend",
                "technology": "FastAPI",
                "description": "Core API",
                "confidence": 0.9,
            }
        ],
        "connections": [],
    }
    caller = StubVisionCaller(["{not valid json", json.dumps(repaired_payload)])
    model = analyze_diagram(_dummy_preprocessed(), _settings(), caller=caller)

    assert len(caller.calls) == 2
    assert model.architecture_name == "Repaired Architecture"
    assert any("repair" in w.lower() for w in model.metadata.warnings)


def test_drops_dangling_connection_after_repair_attempt() -> None:
    bad_ref_payload = {
        "architecture_name": "Partial Graph",
        "components": [
            {
                "id": "component_1",
                "name": "API",
                "type": "backend",
                "technology": "Express",
                "description": "API server",
                "confidence": 0.88,
            }
        ],
        "connections": [
            {
                "id": "connection_1",
                "source": "component_1",
                "target": "component_missing",
                "relationship": "calls",
                "description": "Dangling link",
                "confidence": 0.5,
                "evidence": "Unclear arrow",
                "status": "detected",
            }
        ],
    }
    caller = StubVisionCaller([json.dumps(bad_ref_payload), json.dumps(bad_ref_payload)])
    model = analyze_diagram(_dummy_preprocessed(), _settings(), caller=caller)

    assert len(model.components) == 1
    assert model.connections == []
    assert any("Rejected connection 'connection_1'" in w for w in model.metadata.warnings)


def test_empty_components_returns_completed_empty() -> None:
    empty_payload = {
        "architecture_name": "Blank Diagram",
        "components": [],
        "connections": [],
    }
    caller = StubVisionCaller([json.dumps(empty_payload)])
    model = analyze_diagram(_dummy_preprocessed(), _settings(), caller=caller)

    assert model.metadata.processing_status == "completed_empty"
    assert any("No software architecture components" in w for w in model.metadata.warnings)


def test_raises_validation_error_when_repair_still_unparseable() -> None:
    caller = StubVisionCaller(["bad json 1", "still bad json 2"])
    with pytest.raises(ExtractionValidationError):
        analyze_diagram(_dummy_preprocessed(), _settings(), caller=caller)
