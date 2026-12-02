"""Unit tests for file size, empty-file, and magic-byte validation."""

import pytest

from app.services.file_validator import (
    DiagramFileFormat,
    FileValidationError,
    validate_uploaded_file,
)


def test_accepts_valid_png() -> None:
    png_bytes = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    result = validate_uploaded_file("diagram.png", png_bytes, max_bytes=1024)
    assert result.file_format == DiagramFileFormat.PNG
    assert result.filename == "diagram.png"


def test_accepts_valid_jpeg() -> None:
    jpg_bytes = b"\xff\xd8\xff\xe0" + b"0" * 64
    result = validate_uploaded_file("diagram.JPG", jpg_bytes, max_bytes=1024)
    assert result.file_format == DiagramFileFormat.JPEG


def test_accepts_valid_pdf() -> None:
    pdf_bytes = b"%PDF-1.7\n" + b"0" * 64
    result = validate_uploaded_file("arch.pdf", pdf_bytes, max_bytes=1024)
    assert result.file_format == DiagramFileFormat.PDF


def test_rejects_empty_file() -> None:
    with pytest.raises(FileValidationError) as exc_info:
        validate_uploaded_file("empty.png", b"", max_bytes=1024)
    assert exc_info.value.status_code == 400


def test_rejects_oversized_file() -> None:
    png_bytes = b"\x89PNG\r\n\x1a\n" + b"0" * 2048
    with pytest.raises(FileValidationError) as exc_info:
        validate_uploaded_file("big.png", png_bytes, max_bytes=1024)
    assert exc_info.value.status_code == 413


def test_rejects_spoofed_png_extension() -> None:
    with pytest.raises(FileValidationError) as exc_info:
        validate_uploaded_file("fake.png", b"plain text not a png", max_bytes=1024)
    assert exc_info.value.status_code == 415


def test_rejects_mismatched_extension_and_magic_bytes() -> None:
    png_bytes = b"\x89PNG\r\n\x1a\n" + b"0" * 32
    with pytest.raises(FileValidationError) as exc_info:
        validate_uploaded_file("diagram.pdf", png_bytes, max_bytes=1024)
    assert exc_info.value.status_code == 415
