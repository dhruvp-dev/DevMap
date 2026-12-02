"""Generate a clean sample software architecture diagram PNG for manual testing."""

from pathlib import Path
import cv2
import numpy as np


def _draw_box(
    canvas: np.ndarray,
    x: int,
    y: int,
    w: int,
    h: int,
    title: str,
    subtitle: str,
    accent: tuple[int, int, int],
) -> None:
    cv2.rectangle(canvas, (x, y), (x + w, y + h), (229, 229, 229), -1)
    cv2.rectangle(canvas, (x + 2, y + 2), (x + w - 2, y + h - 2), (255, 255, 255), -1)
    cv2.rectangle(canvas, (x, y), (x + w, y + h), accent, 2)
    cv2.putText(canvas, title, (x + 16, y + 36), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (23, 23, 23), 2)
    cv2.putText(canvas, subtitle, (x + 16, y + 66), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (115, 115, 115), 1)


def _draw_arrow(
    canvas: np.ndarray,
    p1: tuple[int, int],
    p2: tuple[int, int],
    label: str,
) -> None:
    cv2.arrowedLine(canvas, p1, p2, (64, 64, 64), 2, tipLength=0.06)
    (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.44, 1)
    mid_x = (p1[0] + p2[0]) // 2 - tw // 2
    mid_y = (p1[1] + p2[1]) // 2 - 12
    cv2.rectangle(canvas, (mid_x - 3, mid_y - th - 3), (mid_x + tw + 3, mid_y + 4), (255, 255, 255), -1)
    cv2.putText(canvas, label, (mid_x, mid_y), cv2.FONT_HERSHEY_SIMPLEX, 0.44, (37, 99, 235), 1)


def main() -> None:
    canvas = np.full((640, 1120, 3), 255, dtype=np.uint8)
    cv2.putText(
        canvas,
        "Sample E-Commerce Architecture",
        (40, 48),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.95,
        (10, 10, 10),
        2,
    )

    _draw_box(canvas, 40, 240, 200, 90, "Web Frontend", "Next.js", (235, 99, 37))
    _draw_box(canvas, 330, 240, 200, 90, "API Gateway", "Kong", (235, 99, 37))
    _draw_box(canvas, 330, 90, 200, 90, "Auth Service", "Auth0", (175, 64, 30))
    _draw_box(canvas, 620, 240, 210, 90, "Order API", "FastAPI", (23, 23, 23))
    _draw_box(canvas, 900, 120, 180, 90, "Cache", "Redis", (12, 88, 234))
    _draw_box(canvas, 900, 260, 180, 90, "Database", "PostgreSQL", (74, 163, 22))
    _draw_box(canvas, 620, 420, 210, 90, "Event Queue", "RabbitMQ", (237, 58, 124))
    _draw_box(canvas, 900, 420, 180, 90, "Worker", "Celery", (237, 58, 124))

    _draw_arrow(canvas, (240, 285), (330, 285), "HTTPS")
    _draw_arrow(canvas, (430, 240), (430, 180), "JWT Verify")
    _draw_arrow(canvas, (530, 285), (620, 285), "REST")
    _draw_arrow(canvas, (830, 265), (900, 165), "Cache R/W")
    _draw_arrow(canvas, (830, 295), (900, 305), "SQL")
    _draw_arrow(canvas, (725, 330), (725, 420), "Publish")
    _draw_arrow(canvas, (830, 465), (900, 465), "Consume")

    out_path = Path(__file__).parent / "sample_webapp.png"
    cv2.imwrite(str(out_path), canvas)
    print(f"Generated {out_path}")


if __name__ == "__main__":
    main()
