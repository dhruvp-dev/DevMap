"""Shared Google GenAI client helper with timeout and transient fallback."""

from google import genai
from google.genai import types
from pydantic import BaseModel


class GeminiRequestError(Exception):
    """Raised when the upstream Gemini API fails or is unconfigured."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _is_transient_error(exc: Exception) -> bool:
    msg = str(exc)
    return any(code in msg for code in ("503", "504", "UNAVAILABLE", "DEADLINE_EXCEEDED"))


class GeminiStructuredClient:
    """Thin wrapper around google-genai supporting structured schema + fallback."""

    def __init__(
        self,
        api_key: str,
        model_name: str,
        fallback_model: str | None = None,
    ) -> None:
        if not api_key or api_key == "your_api_key_here":
            raise GeminiRequestError(
                "GEMINI_API_KEY is not configured on the backend.",
                status_code=503,
            )
        self._client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=45_000),
        )
        self._model_name = model_name
        self._fallback_model = fallback_model
        self.active_model = model_name

    def generate_json(
        self,
        contents: list[object] | str,
        system_instruction: str,
        response_schema: type[BaseModel],
        temperature: float = 0.2,
    ) -> str:
        """Call primary model, falling back once on transient 503/504 errors."""
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=response_schema,
            temperature=temperature,
        )

        def _invoke(model: str) -> str:
            response = self._client.models.generate_content(
                model=model,
                contents=contents,
                config=config,
            )
            text = getattr(response, "text", None)
            if not text:
                raise GeminiRequestError(
                    "Gemini API returned an empty response.", status_code=502
                )
            return text

        try:
            self.active_model = self._model_name
            return _invoke(self._model_name)
        except GeminiRequestError:
            raise
        except Exception as exc:
            if (
                _is_transient_error(exc)
                and self._fallback_model
                and self._fallback_model != self._model_name
            ):
                try:
                    self.active_model = self._fallback_model
                    return _invoke(self._fallback_model)
                except Exception as fallback_exc:
                    raise GeminiRequestError(
                        f"Gemini API failed on primary and fallback models: {fallback_exc}",
                        status_code=502,
                    ) from fallback_exc
            raise GeminiRequestError(f"Gemini API call failed: {exc}", status_code=502) from exc
