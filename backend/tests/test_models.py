"""Unit tests for Pydantic architecture schemas and graph integrity rules."""

import pytest
from pydantic import ValidationError

from app.models.architecture import (
    Component,
    ComponentType,
    Connection,
    ConnectionStatus,
    ExtractionPayload,
)


def _sample_component(cid: str = "component_1") -> Component:
    return Component(
        id=cid,
        name="API Server",
        type=ComponentType.BACKEND,
        technology="FastAPI",
        description="Handles API requests",
        confidence=0.95,
    )


def test_valid_extraction_payload() -> None:
    payload = ExtractionPayload(
        architecture_name="Web App",
        components=[
            _sample_component("component_1"),
            Component(
                id="component_2",
                name="PostgreSQL",
                type=ComponentType.DATABASE,
                technology="PostgreSQL 16",
                description="Primary relational store",
                confidence=0.92,
            ),
        ],
        connections=[
            Connection(
                id="connection_1",
                source="component_1",
                target="component_2",
                relationship="database_query",
                description="Reads and writes domain records",
                confidence=0.90,
                evidence="Solid arrow from API Server to PostgreSQL",
                status=ConnectionStatus.DETECTED,
            )
        ],
    )
    assert len(payload.components) == 2
    assert len(payload.connections) == 1


def test_rejects_duplicate_component_ids() -> None:
    with pytest.raises(ValidationError, match="Duplicate component id"):
        ExtractionPayload(
            architecture_name="Dupes",
            components=[_sample_component("component_1"), _sample_component("component_1")],
            connections=[],
        )


def test_rejects_dangling_connection_reference() -> None:
    with pytest.raises(ValidationError, match="unknown target component 'component_99'"):
        ExtractionPayload(
            architecture_name="Broken Edge",
            components=[_sample_component("component_1")],
            connections=[
                Connection(
                    id="connection_1",
                    source="component_1",
                    target="component_99",
                    relationship="http_request",
                    description="Missing target",
                    confidence=0.8,
                    evidence="Arrow points off-diagram",
                    status=ConnectionStatus.DETECTED,
                )
            ],
        )


def test_rejects_out_of_range_confidence() -> None:
    with pytest.raises(ValidationError):
        Component(
            id="component_1",
            name="Cache",
            type=ComponentType.CACHE,
            technology="Redis",
            description="Caches session data",
            confidence=1.2,
        )


def test_rejects_invalid_component_category() -> None:
    with pytest.raises(ValidationError):
        Component.model_validate(
            {
                "id": "component_1",
                "name": "Mystery Box",
                "type": "blockchain_node",
                "technology": None,
                "description": "Invalid type",
                "confidence": 0.5,
            }
        )
