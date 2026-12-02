"""Image and PDF preprocessing using PyMuPDF and OpenCV."""

from dataclasses import dataclass, field

import cv2
import numpy as np
import pymupdf

from app.services.file_validator import DiagramFileFormat


class ImageProcessingError(Exception):
    """Raised when an uploaded image or PDF cannot be decoded into a clean raster image."""


@dataclass(frozen=True)
class PreprocessedImage:
    """Normalized PNG bytes and preprocessing telemetry (original upload untouched)."""

    png_bytes: bytes
    original_width: int
    original_height: int
    processed_width: int
    processed_height: int
    source_format: str
    warnings: list[str] = field(default_factory=list)


def _rasterize_pdf_first_page(raw_bytes: bytes, dpi: int = 200) -> tuple[bytes, list[str]]:
    """Render page 1 of a PDF to PNG bytes without touching disk."""
    warnings: list[str] = []
    try:
        doc = pymupdf.open(stream=raw_bytes, filetype="pdf")
    except Exception as exc:
        raise ImageProcessingError(f"Could not open PDF document: {exc}") from exc

    try:
        if doc.is_encrypted:
            raise ImageProcessingError("Encrypted PDFs are not supported. Please upload an unencrypted PDF.")
        if doc.page_count == 0:
            raise ImageProcessingError("Uploaded PDF contains no pages.")
        if doc.page_count > 1:
            warnings.append(
                f"PDF contains {doc.page_count} pages; only page 1 was analyzed in MVP mode."
            )

        page = doc[0]
        zoom = dpi / 72.0
        matrix = pymupdf.Matrix(zoom, zoom)
        pixmap = page.get_pixmap(matrix=matrix, alpha=False)
        return pixmap.tobytes("png"), warnings
    finally:
        doc.close()


def _normalize_channels(image: np.ndarray) -> np.ndarray:
    """Ensure image is 3-channel BGR with transparent pixels composited onto white."""
    if image.ndim == 2:
        return cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)

    channels = image.shape[2]
    if channels == 4:
        bgr = image[:, :, :3].astype(np.float32)
        alpha = (image[:, :, 3:4].astype(np.float32)) / 255.0
        white = np.full_like(bgr, 255.0)
        composited = bgr * alpha + white * (1.0 - alpha)
        return np.clip(composited, 0, 255).astype(np.uint8)

    if channels == 3:
        return image

    raise ImageProcessingError(f"Unsupported image channel count: {channels}")


def _resize_to_bounds(image: np.ndarray, min_dim: int, max_dim: int) -> np.ndarray:
    """Scale image into [min_dim, max_dim] bounds while preserving aspect ratio."""
    height, width = image.shape[:2]
    longest = max(height, width)
    shortest = min(height, width)

    scale = 1.0
    if longest > max_dim:
        scale = max_dim / float(longest)
    elif shortest < min_dim:
        upscale = min_dim / float(shortest)
        # Never exceed max_dim even on wide/tall banners.
        max_allowed_scale = max_dim / float(longest)
        scale = min(upscale, max_allowed_scale)

    if abs(scale - 1.0) < 1e-3:
        return image

    new_w = max(1, int(round(width * scale)))
    new_h = max(1, int(round(height * scale)))
    interpolation = cv2.INTER_AREA if scale < 1.0 else cv2.INTER_CUBIC
    return cv2.resize(image, (new_w, new_h), interpolation=interpolation)


def preprocess_diagram(
    raw_bytes: bytes,
    file_format: DiagramFileFormat,
    min_dim: int = 800,
    max_dim: int = 2048,
) -> PreprocessedImage:
    """Preprocess an uploaded diagram image or PDF into normalized PNG bytes.

    The input ``raw_bytes`` buffer is never modified.
    """
    warnings: list[str] = []
    image_bytes = raw_bytes

    if file_format == DiagramFileFormat.PDF:
        image_bytes, pdf_warnings = _rasterize_pdf_first_page(raw_bytes)
        warnings.extend(pdf_warnings)

    np_buffer = np.frombuffer(image_bytes, dtype=np.uint8)
    decoded = cv2.imdecode(np_buffer, cv2.IMREAD_UNCHANGED)
    if decoded is None:
        raise ImageProcessingError("Failed to decode image data. File may be corrupted.")

    orig_height, orig_width = decoded.shape[:2]
    bgr_image = _normalize_channels(decoded)
    resized = _resize_to_bounds(bgr_image, min_dim=min_dim, max_dim=max_dim)

    # Edge-preserving smoothing reduces JPEG block noise without blurring small labels/arrows.
    denoised = cv2.bilateralFilter(resized, d=5, sigmaColor=25, sigmaSpace=25)

    ok, encoded = cv2.imencode(".png", denoised)
    if not ok:
        raise ImageProcessingError("Failed to encode preprocessed PNG image.")

    proc_height, proc_width = denoised.shape[:2]
    return PreprocessedImage(
        png_bytes=encoded.tobytes(),
        original_width=orig_width,
        original_height=orig_height,
        processed_width=proc_width,
        processed_height=proc_height,
        source_format=file_format.value,
        warnings=warnings,
    )
