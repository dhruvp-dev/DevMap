<div align="center">

# DevMap

**Convert static software architecture diagrams into validated JSON models and interactive graphs.**

An AI-powered architecture diagram analyzer built with Next.js, React Flow, FastAPI, OpenCV, Pydantic, and Gemini Vision.

[![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.12-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Pydantic](https://img.shields.io/badge/Pydantic-v2-E92063?logo=pydantic&logoColor=white)](https://docs.pydantic.dev)
[![OpenCV](https://img.shields.io/badge/OpenCV-Image_Pipeline-5C3EE8?logo=opencv&logoColor=white)](https://opencv.org)
[![Gemini](https://img.shields.io/badge/Gemini-Vision_API-4285F4?logo=googlegemini&logoColor=white)](https://ai.google.dev)
[![Tested with pytest](https://img.shields.io/badge/Tested_with-pytest-0A9EDC?logo=pytest&logoColor=white)](https://docs.pytest.org)

[How It Works](#how-it-works) · [Features](#features) · [Tech Stack](#tech-stack) · [API Reference](#api-reference) · [Configuration](#configuration) · [Local Development](#local-development) · [Repository Structure](#repository-structure)

</div>

---

## How It Works

DevMap turns static PNG, JPG/JPEG, or PDF architecture diagrams into structured, editable system graphs:

1. **Upload & Validation:** Magic-byte signatures, extension matching, empty-file rejection, and 10 MB size limits are enforced before processing.
2. **Preprocessing:** PDFs render page 1 at 200 DPI via PyMuPDF (flagging multi-page files); images composite transparent RGBA layers onto white, normalize dimensions into `[800, 2048]`, and run edge-preserving `cv2.bilateralFilter` while keeping original bytes untouched.
3. **Structured Vision Extraction:** Gemini Vision (`gemini-3.5-flash-lite` by default, with automatic transient `503`/`504` fallback) extracts components across 10 canonical categories and distinguishes visually `detected` edges from `inferred` ones.
4. **Schema Validation & 1-Shot Repair:** Strict Pydantic v2 validators enforce unique IDs, valid component types, `[0.0, 1.0]` confidence bounds, and valid endpoint references. Malformed outputs trigger one automatic structured-repair pass before falling back gracefully.
5. **Interactive Graph, AI Chat & Export:** React Flow + Dagre render an editable `LR`/`TB` graph where you can inspect/edit nodes and edges, ask the built-in AI Chat to suggest and apply new components in one click, and export clean JSON.

## Features

| Feature | Description |
|---|---|
| **Diagram Upload** | Drag-and-drop PNG, JPG/JPEG, and PDF upload with client/server validation and progress stages. |
| **10 Component Categories** | `frontend`, `backend`, `database`, `cache`, `message_queue`, `external_service`, `authentication_service`, `api_gateway`, `storage`, and `worker`. |
| **Detected vs. Inferred Edges** | Solid lines with visual evidence for drawn arrows; dashed lines for architecturally inferred connections. |
| **Low-Confidence Review Flags** | Components and connections below `0.70` confidence are highlighted for manual review and quick approval. |
| **Interactive Graph Editor** | Pan, zoom, drag nodes, toggle `LR`/`TB` layout, draw connections between handles, edit fields, or add/delete items. |
| **AI Architecture Chat** | Discuss bottlenecks or ask for additions (e.g., *"Add a Redis cache"*) and apply proposed nodes/edges with one click. |
| **JSON Preview & Export** | Inspect live schema output and download `<architecture>-devmap.json` reflecting all manual and chat edits. |

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| Icons & Typography | Phosphor Icons (`@phosphor-icons/react`), Inter, JetBrains Mono |
| Graph Engine | React Flow (`@xyflow/react`), Dagre (`@dagrejs/dagre`) |
| Backend | Python 3.12, FastAPI, Uvicorn |
| Vision & Chat AI | Google GenAI SDK (`google-genai`, `gemini-3.5-flash-lite`) |
| Image / PDF Processing | OpenCV (`opencv-python-headless`), PyMuPDF (`pymupdf`) |
| Validation & Testing | Pydantic v2, pytest, httpx |

## API Reference

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Returns `{"status": "healthy"}` when the backend is operational. |
| `POST` | `/api/analyze` | Accepts multipart `file` (`PNG`/`JPG`/`PDF`) and returns validated `ArchitectureModel` JSON. |
| `POST` | `/api/chat` | Accepts `{ message, architecture, history }` and returns an architectural reply plus optional `suggestion` graph additions. |

## Configuration

Backend settings are loaded from `backend/.env` (see [`backend/.env.example`](backend/.env.example)):

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | required | Google Gemini Developer API key (kept strictly server-side). |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Primary multimodal & chat model ID. |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite` | Fallback model used on transient `503`/`504` errors. |
| `MAX_UPLOAD_MB` | `10` | Maximum allowed upload file size in MB. |
| `LOW_CONFIDENCE_THRESHOLD` | `0.70` | Threshold below which extracted items are flagged for review. |
| `ALLOWED_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated CORS origins. |

## Local Development

### Prerequisites
- Python 3.12+ and [`uv`](https://docs.astral.sh/uv/)
- Node.js 20+ and `npm`
- A Gemini API key

### 1. Clone & configure backend

```bash
git clone git@github.com:dhruvp-dev/DevMap.git
cd DevMap/backend
cp .env.example .env
# Add your GEMINI_API_KEY in backend/.env
uv sync --extra dev
uv run uvicorn app.main:app --reload --port 8000
```

### 2. Start frontend

```bash
cd ../frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). You can upload [`samples/sample_webapp.png`](samples/sample_webapp.png) or click **Load Sample Architecture** to explore the graph editor immediately.

### Running Tests & Checks

```bash
# Backend unit & API tests
cd backend
uv run pytest -v

# Frontend typecheck & lint
cd ../frontend
npx tsc --noEmit
npm run lint
```

## Repository Structure

```text
DevMap/
├── backend/
│   ├── app/
│   │   ├── main.py                        # FastAPI routes (/api/health, /api/analyze, /api/chat)
│   │   ├── config.py                      # Pydantic settings anchored to backend/.env
│   │   ├── models/architecture.py         # Strict Pydantic v2 graph & chat schemas
│   │   ├── prompts/
│   │   │   ├── architecture_prompt.py     # Vision extraction & 1-shot repair prompts
│   │   │   └── chat_prompt.py             # Architecture assistant prompt builder
│   │   └── services/
│   │       ├── file_validator.py          # Magic-byte, extension, and size validation
│   │       ├── preprocessor.py            # PyMuPDF page-1 rasterizer & OpenCV normalization
│   │       ├── gemini_client.py           # Shared Google GenAI client with timeout & fallback
│   │       ├── vision_analyzer.py         # Extraction, 1-shot repair, & pruning fallback
│   │       └── chat_assistant.py          # Chat handler & ID-safe suggestion sanitizer
│   ├── tests/                             # pytest suite (models, validator, preprocessor, vision, chat, API)
│   ├── pyproject.toml
│   └── .env.example
├── frontend/
│   └── src/
│       ├── app/                           # App Router layout, Dub Tailwind v4 theme, workspace page
│       ├── components/                    # UploadDropzone, ArchitectureGraph, ComponentNode, InspectorPanel, ChatPanel, Icons, JsonPreviewModal
│       ├── lib/                           # Dagre layout, JSON export, built-in sample fixture
│       └── types/                         # TypeScript schemas & category accents
├── samples/                               # Sample architecture diagram generator & expected JSON
├── DESIGN.md                              # Visual design tokens & aesthetic rules
└── README.md
```
