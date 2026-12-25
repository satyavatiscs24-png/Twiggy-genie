from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import StrictModel


class ChatRequest(StrictModel):
    message: str = Field(min_length=1, max_length=2000)
    conversation_id: UUID | None = None
    explicit_confirm_order: bool = False
    high_value_second_confirm: bool = False
    language: Literal["auto", "en", "hi", "kn", "te", "ta", "ml"] = "auto"


class ToolTraceItem(BaseModel):
    tool_name: str
    arguments: dict[str, Any]
    is_error: bool
    blocked_by_guardrail: bool = False
    latency_ms: int
    error_code: str | None = None


class PendingConfirmationSummary(BaseModel):
    confirmation_token: str
    restaurant_id: str
    restaurant_name: str
    subtotal_inr: int
    delivery_fee_inr: int
    total_inr: int
    eta_minutes: int
    item_count: int
    requires_second_confirmation: bool
    high_value_threshold_inr: int
    expires_at: str


class ChatResponse(BaseModel):
    conversation_id: UUID
    reply: str
    provider: str = "gemini"
    model: str
    tool_trace: list[ToolTraceItem] = Field(default_factory=list)
    pending_confirmation: PendingConfirmationSummary | None = None


class ConversationSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    created_at: datetime
    updated_at: datetime


class ChatMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    role: str
    content: str
    tool_trace: list[dict[str, Any]] | None = None
    created_at: datetime
