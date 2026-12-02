"""Pydantic data models for extracted software architectures."""

from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, Field, model_validator


class ComponentType(str, Enum):
    """Canonical architecture component categories defined in the SRS."""

    FRONTEND = "frontend"
    BACKEND = "backend"
    DATABASE = "database"
    CACHE = "cache"
    MESSAGE_QUEUE = "message_queue"
    EXTERNAL_SERVICE = "external_service"
    AUTHENTICATION_SERVICE = "authentication_service"
    API_GATEWAY = "api_gateway"
    STORAGE = "storage"
    WORKER = "worker"


class ConnectionStatus(str, Enum):
    """Whether a connection was visually drawn or architecturally inferred."""

    DETECTED = "detected"
    INFERRED = "inferred"


class Component(BaseModel):
    """A software component extracted from an architecture diagram."""

    id: str = Field(..., min_length=1, description="Unique component identifier, e.g. component_1")
    name: str = Field(..., min_length=1, description="Human-readable component name")
    type: ComponentType = Field(..., description="Canonical component category")
    technology: str | None = Field(
        default=None, description="Identified technology or framework if visible"
    )
    description: str = Field(..., min_length=1, description="Role of the component")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Extraction confidence in [0, 1]")


class Connection(BaseModel):
    """A directed relationship between two extracted components."""

    id: str = Field(..., min_length=1, description="Unique connection identifier, e.g. connection_1")
    source: str = Field(..., min_length=1, description="Source component id")
    target: str = Field(..., min_length=1, description="Target component id")
    relationship: str = Field(..., min_length=1, description="Short snake_case relationship label")
    description: str = Field(..., min_length=1, description="What flows across this connection")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Extraction confidence in [0, 1]")
    evidence: str = Field(..., min_length=1, description="Visual evidence or inference rationale")
    status: ConnectionStatus = Field(..., description="detected if visually drawn, else inferred")


def validate_architecture_graph(
    components: list[Component],
    connections: list[Connection],
) -> None:
    """Enforce unique IDs and valid connection endpoint references."""
    seen_component_ids: set[str] = set()
    for component in components:
        if component.id in seen_component_ids:
            raise ValueError(f"Duplicate component id: '{component.id}'")
        seen_component_ids.add(component.id)

    seen_connection_ids: set[str] = set()
    for connection in connections:
        if connection.id in seen_connection_ids:
            raise ValueError(f"Duplicate connection id: '{connection.id}'")
        seen_connection_ids.add(connection.id)

        if connection.source not in seen_component_ids:
            raise ValueError(
                f"Connection '{connection.id}' references unknown source component '{connection.source}'"
            )
        if connection.target not in seen_component_ids:
            raise ValueError(
                f"Connection '{connection.id}' references unknown target component '{connection.target}'"
            )


class ExtractionPayload(BaseModel):
    """Structured JSON schema expected directly from the vision model."""

    architecture_name: str = Field(..., min_length=1)
    components: list[Component] = Field(default_factory=list)
    connections: list[Connection] = Field(default_factory=list)

    @model_validator(mode="after")
    def check_graph_integrity(self) -> "ExtractionPayload":
        validate_architecture_graph(self.components, self.connections)
        return self


class ArchitectureMetadata(BaseModel):
    """Processing metadata attached to the validated architecture model."""

    model: str
    processing_status: str
    warnings: list[str] = Field(default_factory=list)
    low_confidence_ids: list[str] = Field(default_factory=list)
    preprocessing: dict[str, Any] = Field(default_factory=dict)


class ArchitectureModel(BaseModel):
    """Complete validated architecture model returned to the client and exported."""

    architecture_name: str = Field(..., min_length=1)
    components: list[Component] = Field(default_factory=list)
    connections: list[Connection] = Field(default_factory=list)
    metadata: ArchitectureMetadata

    @model_validator(mode="after")
    def check_graph_integrity(self) -> "ArchitectureModel":
        validate_architecture_graph(self.components, self.connections)
        return self


class AnalyzeResponse(BaseModel):
    """API response envelope for POST /api/analyze."""

    success: bool
    data: ArchitectureModel | None = None
    error: str | None = None


class ChatHistoryItem(BaseModel):
    """Single turn of conversation context sent to the architecture assistant."""

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=4000)


class ChatSuggestionPatch(BaseModel):
    """Structured graph additions suggested by the AI assistant."""

    summary: str = Field(..., min_length=1)
    add_components: list[Component] = Field(default_factory=list)
    add_connections: list[Connection] = Field(default_factory=list)


class ChatModelPayload(BaseModel):
    """Structured JSON schema expected from Gemini for /api/chat."""

    reply: str = Field(..., min_length=1)
    suggestion: ChatSuggestionPatch | None = None


class ChatRequest(BaseModel):
    """Request payload for POST /api/chat."""

    message: str = Field(..., min_length=1, max_length=2000)
    architecture: ExtractionPayload
    history: list[ChatHistoryItem] = Field(default_factory=list)


class ChatResponse(BaseModel):
    """API response envelope for POST /api/chat."""

    success: bool
    reply: str | None = None
    suggestion: ChatSuggestionPatch | None = None
    error: str | None = None
