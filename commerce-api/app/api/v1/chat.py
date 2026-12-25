import asyncio
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, File, Form, Request, Response, UploadFile, status
from fastapi.security import HTTPAuthorizationCredentials
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.deps import bearer_scheme, get_current_user
from app.core.errors import AppError
from app.core.logging import redact_secrets
from app.db.session import get_db
from app.models.entities import ChatMessage, Conversation, User
from app.schemas.chat import (
    ChatMessageResponse,
    ChatRequest,
    ChatResponse,
    ConversationSummaryResponse,
)
from app.services.agent import run_chat_turn

router = APIRouter(prefix="/api/v1", tags=["chat"])

_TRANSCRIBE_LANG_NAMES = {
    "auto": "auto-detect any spoken language",
    "en": "English (India)",
    "hi": "Hindi (Devanagari script)",
    "kn": "Kannada (ಕನ್ನಡ script)",
    "te": "Telugu (తెలుగు script)",
    "ta": "Tamil (தமிழ் script)",
    "ml": "Malayalam (മലയാളം script)",
}


@router.post("/chat/transcribe")
async def transcribe_voice(
    audio: UploadFile = File(...),
    language: str = Form(default="auto"),
    _user: User = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> dict[str, str]:
    """Transcribe recorded voice audio in any supported language via backend Gemini."""
    if not settings.is_gemini_configured:
        raise AppError(
            code="AI_NOT_CONFIGURED",
            message="Gemini API is not configured for voice transcription.",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    raw_bytes = await audio.read()
    if not raw_bytes:
        raise AppError(
            code="VALIDATION_ERROR",
            message="Empty audio recording received.",
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        )
    if len(raw_bytes) > 8 * 1024 * 1024:
        raise AppError(
            code="VALIDATION_ERROR",
            message="Audio clip is too large (max 8 MB).",
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
        )

    raw_ct = (audio.content_type or "").split(";", 1)[0].strip().lower()
    fname = (audio.filename or "").lower()
    if raw_ct.startswith("audio/") and raw_ct != "application/octet-stream":
        mime_type = raw_ct
    elif fname.endswith(".wav"):
        mime_type = "audio/wav"
    elif fname.endswith(".ogg"):
        mime_type = "audio/ogg"
    elif fname.endswith((".mp4", ".m4a")):
        mime_type = "audio/mp4"
    elif fname.endswith(".mp3"):
        mime_type = "audio/mp3"
    else:
        mime_type = "audio/webm"

    lang_key = language if language in _TRANSCRIBE_LANG_NAMES else "auto"
    lang_hint = _TRANSCRIBE_LANG_NAMES[lang_key]
    raw_key = settings.gemini_api_key.get_secret_value().strip()
    timeout_ms = int(min(settings.ai_timeout_seconds, 25.0) * 1000)

    def _run_transcribe() -> str:
        client = genai.Client(
            api_key=raw_key,
            http_options=types.HttpOptions(
                timeout=timeout_ms,
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=[
                types.Part.from_bytes(data=raw_bytes, mime_type=mime_type),
                (
                    "Accurately detect and transcribe the exact spoken language(s) in this "
                    "food ordering voice message — it may be Telugu, Tamil, Malayalam, "
                    "Kannada, Hindi, English, or any other language/mixed speech (like "
                    "Tanglish/Kanglish/Hinglish/Telugish). NEVER translate into another "
                    f"language. (UI hint only if completely ambiguous: {lang_hint}.) "
                    "Write in the exact native script of the spoken language(s). "
                    "Return ONLY the spoken words with no quotes, timestamps, or commentary. "
                    "If the clip is silent or has no clear speech, return an empty string."
                ),
            ],
            config=types.GenerateContentConfig(temperature=0.0, max_output_tokens=256),
        )
        return (response.text or "").strip()

    for attempt in range(2):
        try:
            transcript = await asyncio.to_thread(_run_transcribe)
            # Filter out bare timestamp hallucinations on near-silent audio
            if transcript in {"00:00", "0:00", "[silence]", "(silence)"}:
                transcript = ""
            return {"transcript": transcript, "language": lang_key, "model": settings.gemini_model}
        except (httpx.TimeoutException, TimeoutError) as exc:
            if attempt == 0:
                await asyncio.sleep(0.5)
                continue
            raise AppError(
                code="AI_TIMEOUT",
                message="Voice transcription timed out. Please try a shorter clip.",
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            ) from exc
        except genai_errors.APIError as exc:
            code = getattr(exc, "code", None)
            if code in (503, 504) and attempt == 0:
                await asyncio.sleep(0.5)
                continue
            if code == 504:
                raise AppError(
                    code="AI_TIMEOUT",
                    message="Voice transcription timed out. Please try again.",
                    status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                ) from exc
            raise AppError(
                code="AI_PROVIDER_ERROR",
                message="Voice transcription failed.",
                status_code=status.HTTP_502_BAD_GATEWAY,
                details={
                    "http_code": code,
                    "reason": redact_secrets(str(getattr(exc, "message", "")), extra_secrets=(raw_key,))[:200],
                },
            ) from exc
        except Exception as exc:
            raise AppError(
                code="AI_PROVIDER_ERROR",
                message="Voice transcription failed. Please try again.",
                status_code=status.HTTP_502_BAD_GATEWAY,
                details={"error_type": type(exc).__name__},
            ) from exc
    raise AppError(
        code="AI_TIMEOUT",
        message="Voice transcription timed out. Please try again.",
        status_code=status.HTTP_504_GATEWAY_TIMEOUT,
    )


@router.post("/chat", response_model=ChatResponse)
async def chat(
    payload: ChatRequest,
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ChatResponse:
    """Authenticated conversational AI endpoint invoking Gemini + live remote MCP tools."""
    auth_header = (
        f"Bearer {credentials.credentials}" if credentials and credentials.credentials else ""
    )
    req_id = str(getattr(request.state, "request_id", ""))
    return await run_chat_turn(
        db=db,
        settings=settings,
        user=user,
        user_authorization=auth_header,
        request_id=req_id,
        message=payload.message,
        conversation_id=payload.conversation_id,
        explicit_confirm_order=payload.explicit_confirm_order,
        high_value_second_confirm=payload.high_value_second_confirm,
        language=payload.language,
    )


@router.get("/conversations", response_model=list[ConversationSummaryResponse])
def list_conversations(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ConversationSummaryResponse]:
    rows = (
        db.execute(
            select(Conversation)
            .where(Conversation.user_id == user.id)
            .order_by(Conversation.updated_at.desc())
        )
        .scalars()
        .all()
    )
    return [ConversationSummaryResponse.model_validate(r) for r in rows]


@router.get(
    "/conversations/{conversation_id}/messages",
    response_model=list[ChatMessageResponse],
)
def get_conversation_messages(
    conversation_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ChatMessageResponse]:
    conv = db.get(Conversation, conversation_id)
    if conv is None or conv.user_id != user.id:
        raise AppError(
            code="NOT_FOUND",
            message="Conversation not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    rows = (
        db.execute(
            select(ChatMessage)
            .where(ChatMessage.conversation_id == conv.id)
            .order_by(ChatMessage.created_at.asc())
        )
        .scalars()
        .all()
    )
    return [ChatMessageResponse.model_validate(r) for r in rows]


@router.delete(
    "/conversations/{conversation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_conversation(
    conversation_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    conv = db.get(Conversation, conversation_id)
    if conv is None or conv.user_id != user.id:
        raise AppError(
            code="NOT_FOUND",
            message="Conversation not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    db.delete(conv)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
