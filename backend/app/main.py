"""FastAPI entry point for the DevMap backend."""

from collections.abc import Callable

from fastapi import Depends, FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import Settings, get_settings
from app.models.architecture import AnalyzeResponse, ChatRequest, ChatResponse
from app.services.chat_assistant import (
    ChatModelCaller,
    ChatValidationError,
    GeminiChatCaller,
    run_architecture_chat,
)
from app.services.file_validator import FileValidationError, validate_uploaded_file
from app.services.gemini_client import GeminiRequestError
from app.services.preprocessor import ImageProcessingError, preprocess_diagram
from app.services.vision_analyzer import (
    ExtractionValidationError,
    GeminiVisionCaller,
    VisionAPIError,
    VisionModelCaller,
    analyze_diagram,
)

VisionCallerFactory = Callable[[Settings], VisionModelCaller]
ChatCallerFactory = Callable[[Settings], ChatModelCaller]


def get_vision_caller_factory() -> VisionCallerFactory:
    """Provide the default GeminiVisionCaller factory (overridable in tests)."""

    def _factory(settings: Settings) -> VisionModelCaller:
        return GeminiVisionCaller(
            api_key=settings.gemini_api_key,
            model_name=settings.gemini_model,
            fallback_model=settings.gemini_fallback_model,
        )

    return _factory


def get_chat_caller_factory() -> ChatCallerFactory:
    """Provide the default GeminiChatCaller factory (overridable in tests)."""

    def _factory(settings: Settings) -> ChatModelCaller:
        return GeminiChatCaller(
            api_key=settings.gemini_api_key,
            model_name=settings.gemini_model,
            fallback_model=settings.gemini_fallback_model,
        )

    return _factory

app = FastAPI(
    title="DevMap API",
    version="0.1.0",
    description="AI-powered software architecture diagram analysis backend.",
)

_initial_settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=_initial_settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    """Return service health status."""
    return {"status": "healthy"}


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze_architecture(
    file: UploadFile = File(...),
    settings: Settings = Depends(get_settings),
    caller_factory: VisionCallerFactory = Depends(get_vision_caller_factory),
) -> JSONResponse:
    """Validate, preprocess, analyze with Gemini Vision, and return validated JSON."""
    try:
        raw_bytes = await file.read()
        validated = validate_uploaded_file(
            filename=file.filename,
            raw_bytes=raw_bytes,
            max_bytes=settings.max_upload_bytes,
        )
        preprocessed = preprocess_diagram(
            raw_bytes=validated.raw_bytes,
            file_format=validated.file_format,
            min_dim=settings.min_image_dim,
            max_dim=settings.max_image_dim,
        )
        caller = caller_factory(settings)
        model = analyze_diagram(preprocessed=preprocessed, settings=settings, caller=caller)
        payload = AnalyzeResponse(success=True, data=model)
        return JSONResponse(status_code=200, content=payload.model_dump(mode="json"))

    except FileValidationError as exc:
        return JSONResponse(
            status_code=exc.status_code,
            content=AnalyzeResponse(success=False, error=exc.message).model_dump(mode="json"),
        )
    except ImageProcessingError as exc:
        return JSONResponse(
            status_code=400,
            content=AnalyzeResponse(success=False, error=str(exc)).model_dump(mode="json"),
        )
    except (GeminiRequestError, VisionAPIError, ExtractionValidationError) as exc:
        return JSONResponse(
            status_code=exc.status_code,
            content=AnalyzeResponse(success=False, error=exc.message).model_dump(mode="json"),
        )
    except Exception as exc:
        return JSONResponse(
            status_code=500,
            content=AnalyzeResponse(
                success=False,
                error=f"Unexpected server error during analysis: {exc}",
            ).model_dump(mode="json"),
        )


@app.post("/api/chat", response_model=ChatResponse)
def chat_with_architecture(
    payload: ChatRequest,
    settings: Settings = Depends(get_settings),
    caller_factory: ChatCallerFactory = Depends(get_chat_caller_factory),
) -> JSONResponse:
    """Discuss the current architecture and optionally propose graph additions."""
    try:
        caller = caller_factory(settings)
        result = run_architecture_chat(request=payload, settings=settings, caller=caller)
        return JSONResponse(
            status_code=200,
            content=ChatResponse(
                success=True,
                reply=result.reply,
                suggestion=result.suggestion,
            ).model_dump(mode="json"),
        )
    except (GeminiRequestError, ChatValidationError) as exc:
        return JSONResponse(
            status_code=exc.status_code,
            content=ChatResponse(success=False, error=exc.message).model_dump(mode="json"),
        )
    except Exception as exc:
        return JSONResponse(
            status_code=500,
            content=ChatResponse(
                success=False,
                error=f"Unexpected server error during chat: {exc}",
            ).model_dump(mode="json"),
        )
