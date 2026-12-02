"""Gemini Vision integration, 1-shot structured-output repair, and validation."""

import json
import re
from typing import Protocol

from google.genai import types
from pydantic import ValidationError

from app.config import Settings
from app.models.architecture import (
    ArchitectureMetadata,
    ArchitectureModel,
    Connection,
    ExtractionPayload,
)
from app.prompts.architecture_prompt import (
    SYSTEM_INSTRUCTION,
    USER_ANALYSIS_PROMPT,
    build_repair_prompt,
)
from app.services.gemini_client import GeminiRequestError, GeminiStructuredClient
from app.services.preprocessor import PreprocessedImage


class VisionAPIError(GeminiRequestError):
    """Raised when the upstream Gemini API fails or is unconfigured."""


class ExtractionValidationError(Exception):
    """Raised when extraction output remains invalid after repair."""

    def __init__(self, message: str, status_code: int = 422) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class VisionModelCaller(Protocol):
    """Protocol for calling the vision model (abstracted for clean testing)."""

    def generate(self, png_bytes: bytes, prompt: str) -> str:
        """Send diagram image and prompt, returning raw text response."""
        ...


class GeminiVisionCaller:
    """Default VisionModelCaller backed by GeminiStructuredClient."""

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

    @property
    def active_model(self) -> str:
        return self._client.active_model

    def generate(self, png_bytes: bytes, prompt: str) -> str:
        return self._client.generate_json(
            contents=[
                types.Part.from_bytes(data=png_bytes, mime_type="image/png"),
                prompt,
            ],
            system_instruction=SYSTEM_INSTRUCTION,
            response_schema=ExtractionPayload,
            temperature=0.1,
        )


def _strip_json_fences(raw_text: str) -> str:
    """Strip optional Markdown code fences around JSON output."""
    cleaned = raw_text.strip()
    fence_match = re.match(r"^```(?:json)?\s*\n?(.*?)\n?```$", cleaned, flags=re.DOTALL | re.IGNORECASE)
    if fence_match:
        return fence_match.group(1).strip()
    return cleaned


def _parse_and_validate(raw_text: str) -> ExtractionPayload:
    """Parse JSON string and run strict Pydantic validation."""
    cleaned = _strip_json_fences(raw_text)
    data = json.loads(cleaned)
    return ExtractionPayload.model_validate(data)


def _prune_dangling_connections(raw_text: str) -> tuple[ExtractionPayload, list[str]] | None:
    """Fallback after repair: drop invalid connections whose endpoints do not exist."""
    try:
        parsed = json.loads(_strip_json_fences(raw_text))
    except json.JSONDecodeError:
        return None

    if not isinstance(parsed, dict):
        return None

    raw_components = parsed.get("components")
    raw_connections = parsed.get("connections")
    if not isinstance(raw_components, list) or not isinstance(raw_connections, list):
        return None

    try:
        # Validate components independently first.
        base_payload = ExtractionPayload.model_validate(
            {
                "architecture_name": parsed.get("architecture_name") or "Extracted Architecture",
                "components": raw_components,
                "connections": [],
            }
        )
    except ValidationError:
        return None

    valid_ids = {c.id for c in base_payload.components}
    kept_connections: list[Connection] = []
    dropped_warnings: list[str] = []

    for item in raw_connections:
        try:
            conn = Connection.model_validate(item)
        except ValidationError:
            dropped_warnings.append("Rejected malformed connection entry during fallback cleanup.")
            continue

        if conn.source not in valid_ids or conn.target not in valid_ids:
            dropped_warnings.append(
                f"Rejected connection '{conn.id}' referencing missing component "
                f"({conn.source} -> {conn.target})."
            )
            continue
        kept_connections.append(conn)

    if not dropped_warnings:
        return None

    final_payload = ExtractionPayload(
        architecture_name=base_payload.architecture_name,
        components=base_payload.components,
        connections=kept_connections,
    )
    return final_payload, dropped_warnings


def analyze_diagram(
    preprocessed: PreprocessedImage,
    settings: Settings,
    caller: VisionModelCaller | None = None,
) -> ArchitectureModel:
    """Run Gemini Vision extraction with 1-shot repair and build the final ArchitectureModel."""
    model_caller = caller or GeminiVisionCaller(
        api_key=settings.gemini_api_key,
        model_name=settings.gemini_model,
        fallback_model=settings.gemini_fallback_model,
    )

    warnings = list(preprocessed.warnings)
    raw_output = model_caller.generate(preprocessed.png_bytes, USER_ANALYSIS_PROMPT)

    payload: ExtractionPayload | None = None
    last_error = ""

    try:
        payload = _parse_and_validate(raw_output)
    except (json.JSONDecodeError, ValidationError, ValueError) as exc:
        last_error = str(exc)

    # Attempt exactly one structured-output repair pass if initial parsing/validation failed.
    if payload is None:
        repair_prompt = build_repair_prompt(raw_output, last_error)
        repaired_output = model_caller.generate(preprocessed.png_bytes, repair_prompt)
        try:
            payload = _parse_and_validate(repaired_output)
            warnings.append("AI output required one automatic schema repair pass.")
        except (json.JSONDecodeError, ValidationError, ValueError) as repair_exc:
            pruned = _prune_dangling_connections(repaired_output)
            if pruned is not None:
                payload, prune_warnings = pruned
                warnings.extend(prune_warnings)
            else:
                raise ExtractionValidationError(
                    f"AI extraction failed schema validation after repair attempt: {repair_exc}",
                    status_code=422,
                ) from repair_exc

    threshold = settings.low_confidence_threshold
    low_confidence_ids = [
        *[c.id for c in payload.components if c.confidence < threshold],
        *[e.id for e in payload.connections if e.confidence < threshold],
    ]

    processing_status = "completed"
    if not payload.components:
        processing_status = "completed_empty"
        warnings.append("No software architecture components were detected in this diagram.")
    elif low_confidence_ids:
        warnings.append(
            f"{len(low_confidence_ids)} extracted item(s) scored below {threshold:.2f} confidence and are flagged for review."
        )

    used_model = getattr(model_caller, "active_model", settings.gemini_model)
    metadata = ArchitectureMetadata(
        model=used_model,
        processing_status=processing_status,
        warnings=warnings,
        low_confidence_ids=low_confidence_ids,
        preprocessing={
            "source_format": preprocessed.source_format,
            "original_dimensions": [preprocessed.original_width, preprocessed.original_height],
            "processed_dimensions": [preprocessed.processed_width, preprocessed.processed_height],
        },
    )

    return ArchitectureModel(
        architecture_name=payload.architecture_name,
        components=payload.components,
        connections=payload.connections,
        metadata=metadata,
    )
