# DevMap

AI-powered software architecture diagram analyzer that converts architecture diagrams (`.png`, `.jpg`/`.jpeg`, `.pdf`) into validated structured JSON and an interactive, editable React Flow graph.

## Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS v4 (Dub-inspired light editorial UI), React Flow (`@xyflow/react`), `@dagrejs/dagre`
- **Backend:** Python 3.12, FastAPI, Pydantic v2, OpenCV (`opencv-python-headless`), PyMuPDF (`pymupdf`), Google GenAI SDK (`google-genai`)
- **Default Vision Model:** `gemini-3.5-flash-lite` (active Gemini Developer API free-tier; configurable via `GEMINI_MODEL` with automatic fallback support)

## Project Structure

```text
devmap/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI routes (/api/health, /api/analyze)
│   │   ├── config.py                # Pydantic settings (.env)
│   │   ├── models/architecture.py   # Strict Pydantic v2 schemas & validators
│   │   ├── prompts/architecture_prompt.py
│   │   └── services/
│   │       ├── file_validator.py    # Magic-byte, empty-file & size validation
│   │       ├── preprocessor.py      # PDF page-1 rasterization & OpenCV normalization
│   │       └── vision_analyzer.py   # Gemini Vision client + 1-shot JSON repair
│   ├── tests/                       # Unit & API tests (pytest)
│   ├── pyproject.toml
│   └── .env.example
├── frontend/                        # Next.js + React Flow workspace
├── samples/                         # Sample architecture diagram & expected JSON
├── DESIGN.md                        # Visual design tokens & component spec
└── README.md
```

## Quick Start

### 1. Backend

```bash
cd backend
cp .env.example .env
# Add your GEMINI_API_KEY to backend/.env
uv sync --extra dev
uv run uvicorn app.main:app --reload --port 8000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Running Tests & Checks

### Backend

```bash
cd backend
uv run pytest -v
```

### Frontend

```bash
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```
