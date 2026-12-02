"""File validation service using size bounds and magic-byte signatures."""

from dataclasses import dataclass
from enum import Enum
from pathlib import Path


class DiagramFileFormat(str, Enum):
    """Supported input file formats."""

    PNG = "png"
    JPEG = "jpeg"
    PDF = "pdf"


_ALLOWED_EXTENSIONS: dict[str, set[DiagramFileFormat]] = {
    ".png": {DiagramFileFormat.PNG},
    ".jpg": {DiagramFileFormat.JPEG},
    ".jpeg": {DiagramFileFormat.JPEG},
    ".pdf": {DiagramFileFormat.PDF},
}


class FileValidationError(Exception):
    """Typed upload validation error carrying an HTTP status code."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass(frozen=True)
class ValidatedUpload:
    """Result of validating an uploaded diagram file."""

    filename: str
    file_format: DiagramFileFormat
    raw_bytes: bytes


def detect_format_by_magic_bytes(data: bytes) -> DiagramFileFormat | None:
    """Identify PNG, JPEG, or PDF exclusively from leading file bytes."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return DiagramFileFormat.PNG
    if data.startswith(b"\xff\xd8\xff"):
        return DiagramFileFormat.JPEG
    if data.startswith(b"%PDF-"):
        return DiagramFileFormat.PDF
    return None


def validate_uploaded_file(
    filename: str | None,
    raw_bytes: bytes,
    max_bytes: int,
) -> ValidatedUpload:
    """Validate non-emptiness, file size, magic bytes, and file extension."""
    safe_name = Path(filename or "diagram").name

    if not raw_bytes:
        raise FileValidationError("Uploaded file is empty.", status_code=400)

    if len(raw_bytes) > max_bytes:
        limit_mb = max_bytes / (1024 * 1024)
        raise FileValidationError(
            f"Uploaded file exceeds the {limit_mb:.0f} MB size limit.",
            status_code=413,
        )

    detected_format = detect_format_by_magic_bytes(raw_bytes)
    if detected_format is None:
        raise FileValidationError(
            "Unsupported file format. Please upload a valid PNG, JPG/JPEG, or PDF diagram.",
            status_code=415,
        )

    ext = Path(safe_name).suffix.lower()
    if ext and ext not in _ALLOWED_EXTENSIONS:
        raise FileValidationError(
            f"Unsupported file extension '{ext}'. Supported formats: PNG, JPG/JPEG, PDF.",
            status_code=415,
        )
    if ext and detected_format not in _ALLOWED_EXTENSIONS[ext]:
        raise FileValidationError(
            f"File extension '{ext}' does not match detected file content ({detected_format.value}).",
            status_code=415,
        )

    return ValidatedUpload(
        filename=safe_name,
        file_format=detected_format,
        raw_bytes=raw_bytes,
    )
