"""Unit tests for OpenCV and PyMuPDF diagram preprocessing."""

import cv2
import numpy as np
import pymupdf

from app.services.file_validator import DiagramFileFormat
from app.services.preprocessor import preprocess_diagram


def _encode_png(image: np.ndarray) -> bytes:
    ok, encoded = cv2.imencode(".png", image)
    assert ok
    return encoded.tobytes()


def test_rgba_transparent_png_composited_on_white_and_upscaled() -> None:
    # 200x100 transparent RGBA image with a single black square in the center.
    rgba = np.zeros((100, 200, 4), dtype=np.uint8)
    rgba[20:80, 50:150] = [0, 0, 0, 255]
    raw_bytes = _encode_png(rgba)
    original_copy = bytes(raw_bytes)

    result = preprocess_diagram(raw_bytes, DiagramFileFormat.PNG, min_dim=800, max_dim=2048)

    # Original input buffer remains untouched.
    assert raw_bytes == original_copy
    assert result.original_width == 200
    assert result.original_height == 100
    assert min(result.processed_width, result.processed_height) >= 800
    assert max(result.processed_width, result.processed_height) <= 2048

    decoded = cv2.imdecode(np.frombuffer(result.png_bytes, np.uint8), cv2.IMREAD_COLOR)
    assert decoded is not None
    # Top-left corner was transparent; after white compositing it must be near white.
    assert np.all(decoded[5, 5] >= 250)


def test_oversized_image_downscaled_within_max_dim() -> None:
    big = np.full((3000, 4000, 3), 240, dtype=np.uint8)
    raw_bytes = _encode_png(big)

    result = preprocess_diagram(raw_bytes, DiagramFileFormat.PNG, min_dim=800, max_dim=2048)
    assert result.processed_width == 2048
    assert result.processed_height == 1536


def test_multipage_pdf_rasterizes_page_one_with_warning() -> None:
    doc = pymupdf.open()
    for label in ("Page 1", "Page 2"):
        page = doc.new_page(width=600, height=400)
        page.insert_text((72, 100), label, fontsize=24)
    pdf_bytes = doc.tobytes()
    doc.close()

    result = preprocess_diagram(pdf_bytes, DiagramFileFormat.PDF, min_dim=800, max_dim=2048)
    assert result.source_format == "pdf"
    assert len(result.png_bytes) > 0
    assert any("2 pages" in warning for warning in result.warnings)
