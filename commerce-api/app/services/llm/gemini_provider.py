from typing import Any

from google import genai
from google.genai import types

from app.core.config import Settings
from app.services.llm.base import LLMProvider, LLMResult, ToolCallRequest


def sanitize_json_schema_for_gemini(schema: dict[str, Any]) -> dict[str, Any]:
    """Strip JSON Schema meta-keywords unsupported by Gemini function declarations."""
    blocked_keys = {"$schema", "additionalProperties", "$id", "default"}
    cleaned: dict[str, Any] = {}
    for key, value in schema.items():
        if key in blocked_keys:
            continue
        if isinstance(value, dict):
            cleaned[key] = sanitize_json_schema_for_gemini(value)
        elif isinstance(value, list):
            cleaned[key] = [
                sanitize_json_schema_for_gemini(item) if isinstance(item, dict) else item
                for item in value
            ]
        else:
            cleaned[key] = value
    if "type" not in cleaned and "properties" in cleaned:
        cleaned["type"] = "object"
    return cleaned


def build_gemini_tools(tool_defs: list[dict[str, Any]]) -> list[types.Tool] | None:
    if not tool_defs:
        return None
    declarations: list[types.FunctionDeclaration] = []
    for t in tool_defs:
        raw_schema = t.get("inputSchema") or {"type": "object", "properties": {}}
        cleaned_schema = sanitize_json_schema_for_gemini(dict(raw_schema))
        declarations.append(
            types.FunctionDeclaration(
                name=t["name"],
                description=t.get("description", ""),
                parameters_json_schema=cleaned_schema,
            )
        )
    return [types.Tool(function_declarations=declarations)]


class GeminiProvider(LLMProvider):
    """Backend-only Gemini provider using the official google-genai SDK."""

    provider_name = "gemini"

    def __init__(self, settings: Settings) -> None:
        if not settings.is_gemini_configured:
            raise RuntimeError("GEMINI_API_KEY is not configured in backend environment.")
        self.model_name = settings.gemini_model
        timeout_ms = int(settings.ai_timeout_seconds * 1000)
        self._client = genai.Client(
            api_key=settings.gemini_api_key.get_secret_value(),
            http_options=types.HttpOptions(timeout=timeout_ms),
        )

    def check_connectivity(self) -> dict[str, Any]:
        """Send a tiny ping prompt to confirm Gemini API access and model availability."""
        response = self._client.models.generate_content(
            model=self.model_name,
            contents="Reply with exact word OK.",
            config=types.GenerateContentConfig(temperature=0.0, max_output_tokens=8),
        )
        reply = (response.text or "").strip()
        return {
            "provider": self.provider_name,
            "model": self.model_name,
            "ok": bool(reply),
            "sample_length": len(reply),
        }

    def generate_turn(
        self,
        *,
        system_prompt: str,
        contents: list[types.Content],
        tools: list[dict[str, Any]] | None = None,
    ) -> tuple[LLMResult, types.Content | None]:
        """Run one Gemini turn preserving native Content/thought signatures for tool loops."""
        gemini_tools = build_gemini_tools(tools) if tools else None
        response = self._client.models.generate_content(
            model=self.model_name,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                tools=gemini_tools,
                temperature=0.2,
            ),
        )

        raw_model_content: types.Content | None = None
        if response.candidates and response.candidates[0].content is not None:
            raw_model_content = response.candidates[0].content

        tool_calls: list[ToolCallRequest] = []
        if response.function_calls:
            for idx, fc in enumerate(response.function_calls):
                tool_calls.append(
                    ToolCallRequest(
                        id=getattr(fc, "id", None) or f"call_{idx}",
                        name=fc.name or "",
                        arguments=dict(fc.args or {}),
                    )
                )

        # Extract text safely without triggering warnings when function_call parts are present.
        text_parts: list[str] = []
        if raw_model_content and raw_model_content.parts:
            for part in raw_model_content.parts:
                if getattr(part, "text", None) and not getattr(part, "thought", False):
                    text_parts.append(part.text)
        final_text = "\n".join(text_parts).strip() or None

        return (
            LLMResult(
                text=final_text,
                tool_calls=tool_calls,
                provider=self.provider_name,
                model=self.model_name,
            ),
            raw_model_content,
        )

    def generate(
        self,
        *,
        system_prompt: str,
        messages: list[dict[str, Any]],
        tools: list[dict[str, Any]] | None = None,
    ) -> LLMResult:
        contents: list[types.Content] = []
        for msg in messages:
            role = "model" if msg.get("role") == "assistant" else "user"
            contents.append(
                types.Content(
                    role=role,
                    parts=[types.Part.from_text(text=str(msg.get("content", "")))],
                )
            )
        result, _ = self.generate_turn(
            system_prompt=system_prompt,
            contents=contents,
            tools=tools,
        )
        return result


def get_llm_provider(settings: Settings) -> LLMProvider:
    """Factory returning the configured Gemini backend provider (no mocked fallback)."""
    if settings.ai_provider != "gemini":
        raise ValueError("Twiggy Genie is configured for Gemini only.")
    return GeminiProvider(settings)
