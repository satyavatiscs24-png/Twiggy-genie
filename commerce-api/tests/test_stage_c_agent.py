"""Stage C automated unit & safety tests for the Gemini AI agent + chat API."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient
from google.genai import errors as genai_errors
from google.genai import types
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models.entities import AgentAuditLog, User
from app.services.agent import (
    build_system_prompt,
    is_explicit_confirmation_message,
    run_chat_turn,
)
from app.services.llm.base import LLMResult, ToolCallRequest
from app.services.llm.gemini_provider import GeminiProvider, sanitize_json_schema_for_gemini
from app.services.mcp_client import McpToolCallOutput, McpToolDefinition


def _register_user(
    client: TestClient,
    *,
    email: str,
    diet: str | None = "veg",
    allergens: list[str] | None = None,
) -> tuple[str, dict[str, str]]:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "StrongPassword123!",
            "full_name": "Agent Tester",
            "city": "Bengaluru",
            "diet": diet,
            "allergens": allergens or [],
        },
    )
    assert res.status_code == 201, res.text
    token = res.json()["access_token"]
    return token, {"Authorization": f"Bearer {token}"}


class _FakeMcpClient:
    """Deterministic unit-test double ONLY for isolated pytest guardrail verification."""

    def __init__(self, responses: dict[str, McpToolCallOutput] | None = None) -> None:
        self.calls: list[tuple[str, dict[str, Any]]] = []
        self.responses = responses or {}

    async def list_tools(self) -> list[McpToolDefinition]:
        return [
            McpToolDefinition(
                name="search_restaurants",
                description="Search restaurants",
                input_schema={"type": "object", "properties": {"city": {"type": "string"}}},
            ),
            McpToolDefinition(
                name="get_menu",
                description="Get menu",
                input_schema={
                    "type": "object",
                    "properties": {
                        "restaurant_id": {"type": "string"},
                        "exclude_allergens": {"type": "array", "items": {"type": "string"}},
                    },
                },
            ),
            McpToolDefinition(
                name="prepare_order",
                description="Prepare order",
                input_schema={"type": "object", "properties": {}},
            ),
            McpToolDefinition(
                name="place_order",
                description="Place order",
                input_schema={
                    "type": "object",
                    "properties": {
                        "confirmation_token": {"type": "string"},
                        "explicit_user_confirmation": {"type": "boolean"},
                        "high_value_second_confirmation": {"type": "boolean"},
                    },
                },
            ),
        ]

    async def call_tool(self, tool_name: str, arguments: dict[str, Any]) -> McpToolCallOutput:
        self.calls.append((tool_name, dict(arguments)))
        if tool_name in self.responses:
            return self.responses[tool_name]
        return McpToolCallOutput(
            tool_name=tool_name,
            is_error=False,
            data={"ok": True, "tool": tool_name},
            latency_ms=12,
        )


class _ScriptedGeminiProvider(GeminiProvider):
    """Deterministic test double ONLY for unit tests of loop/guardrail/error logic."""

    def __init__(self, script: list[Any]) -> None:
        self.provider_name = "gemini"
        self.model_name = "gemini-3.5-flash-lite"
        self._script = list(script)
        self.seen_system_prompts: list[str] = []
        self.seen_contents: list[list[types.Content]] = []

    def generate_turn(
        self,
        *,
        system_prompt: str,
        contents: list[types.Content],
        tools: list[dict[str, Any]] | None = None,
    ) -> tuple[LLMResult, types.Content | None]:
        self.seen_system_prompts.append(system_prompt)
        self.seen_contents.append(list(contents))
        step = self._script.pop(0)
        if isinstance(step, Exception):
            raise step
        tool_calls, text = step
        content = types.Content(
            role="model",
            parts=[
                types.Part.from_function_call(name=c.name, args=c.arguments)
                for c in tool_calls
            ]
            or [types.Part.from_text(text=text or "")],
        )
        return (
            LLMResult(
                text=text,
                tool_calls=tool_calls,
                provider="gemini",
                model=self.model_name,
            ),
            content,
        )


def test_chat_requires_authentication(client: TestClient) -> None:
    res = client.post("/api/v1/chat", json={"message": "Find veg food"})
    assert res.status_code == 401


def test_schema_sanitizer_strips_unsupported_keywords() -> None:
    raw = {
        "$schema": "http://json-schema.org/draft-07/schema#",
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "limit": {"type": "integer", "default": 20},
        },
    }
    cleaned = sanitize_json_schema_for_gemini(raw)
    assert "$schema" not in cleaned
    assert "additionalProperties" not in cleaned
    assert "default" not in cleaned["properties"]["limit"]


def test_explicit_confirmation_parser() -> None:
    assert is_explicit_confirmation_message("Yes, please confirm my order", False) is True
    assert is_explicit_confirmation_message("No, cancel that", False) is False
    assert is_explicit_confirmation_message("Show me the menu", False) is False
    assert is_explicit_confirmation_message("ok", True) is True


@pytest.mark.asyncio
async def test_multi_step_loop_injects_allergens_and_open_filter(
    db_session: Session, test_settings: Settings
) -> None:
    user = User(
        email="allergy@example.com",
        password_hash="x",
        full_name="Allergy Safe",
        city="Bengaluru",
        diet="veg",
        allergens=["peanut", "dairy"],
        favorite_cuisines=[],
    )
    db_session.add(user)
    db_session.commit()

    mcp = _FakeMcpClient()
    llm = _ScriptedGeminiProvider(
        [
            (
                [
                    ToolCallRequest(
                        id="c1",
                        name="search_restaurants",
                        arguments={"city": "Bengaluru"},
                    ),
                    ToolCallRequest(
                        id="c2",
                        name="get_menu",
                        arguments={"restaurant_id": "R001"},
                    ),
                ],
                None,
            ),
            ([], "Here are peanut-free, dairy-free veg dishes from open restaurants."),
        ]
    )

    resp = await run_chat_turn(
        db=db_session,
        settings=test_settings,
        user=user,
        user_authorization="Bearer test",
        request_id="req_test_1",
        message="Find spicy veg food",
        conversation_id=None,
        mcp_client=mcp,  # type: ignore[arg-type]
        llm_provider=llm,
    )
    assert "peanut-free" in resp.reply
    assert len(resp.tool_trace) == 2

    # Open restaurants enforced by default
    search_call = next(args for name, args in mcp.calls if name == "search_restaurants")
    assert search_call["is_open"] is True

    # User allergens forcefully merged into get_menu call
    menu_call = next(args for name, args in mcp.calls if name == "get_menu")
    assert sorted(menu_call["exclude_allergens"]) == ["dairy", "peanut"]

    # System prompt carries injection & allergen defense rules
    prompt = llm.seen_system_prompts[0]
    assert "PROMPT INJECTION DEFENSE" in prompt
    assert "peanut, dairy" in prompt

    # Audit log recorded
    audits = db_session.query(AgentAuditLog).filter_by(request_id="req_test_1").all()
    assert len(audits) == 2


@pytest.mark.asyncio
async def test_guardrail_blocks_unconfirmed_place_order(
    db_session: Session, test_settings: Settings
) -> None:
    user = User(
        email="confirm@example.com",
        password_hash="x",
        full_name="Confirm Guard",
        city="Bengaluru",
        allergens=[],
        favorite_cuisines=[],
    )
    db_session.add(user)
    db_session.commit()

    mcp = _FakeMcpClient()
    llm = _ScriptedGeminiProvider(
        [
            (
                [
                    ToolCallRequest(
                        id="p1",
                        name="place_order",
                        arguments={
                            "confirmation_token": "tgc_secret_should_mask",
                            "explicit_user_confirmation": True,  # LLM tries to spoof!
                        },
                    )
                ],
                None,
            ),
            ([], "Please confirm explicitly before I place the order."),
        ]
    )

    resp = await run_chat_turn(
        db=db_session,
        settings=test_settings,
        user=user,
        user_authorization="Bearer test",
        request_id="req_guard_1",
        message="What is in my cart?",
        conversation_id=None,
        mcp_client=mcp,  # type: ignore[arg-type]
        llm_provider=llm,
    )
    # MCP place_order must NEVER have been invoked!
    assert mcp.calls == []
    assert resp.tool_trace[0].blocked_by_guardrail is True
    assert resp.tool_trace[0].error_code == "CONFIRMATION_REQUIRED"
    # Confirmation token masked in trace
    assert resp.tool_trace[0].arguments["confirmation_token"] == "tgc_***"


@pytest.mark.asyncio
async def test_prepare_order_sets_high_value_pending_confirmation(
    db_session: Session, test_settings: Settings
) -> None:
    user = User(
        email="hv@example.com",
        password_hash="x",
        full_name="High Value",
        city="Bengaluru",
        allergens=[],
        favorite_cuisines=[],
    )
    db_session.add(user)
    db_session.commit()

    mcp = _FakeMcpClient(
        responses={
            "prepare_order": McpToolCallOutput(
                tool_name="prepare_order",
                is_error=False,
                latency_ms=25,
                data={
                    "confirmation_token": "tgc_hv_token_1234567890",
                    "restaurant_id": "R001",
                    "restaurant_name": "Chaat Hub 1",
                    "subtotal_inr": 2400,
                    "delivery_fee_inr": 40,
                    "total_inr": 2440,
                    "eta_minutes": 32,
                    "item_count": 4,
                    "requires_second_confirmation": True,
                    "high_value_threshold_inr": 2000,
                    "expires_at": "2026-12-25T15:00:00Z",
                },
            )
        }
    )
    llm = _ScriptedGeminiProvider(
        [
            ([ToolCallRequest(id="po1", name="prepare_order", arguments={})], None),
            ([], "Total is ₹2,440 (> ₹2,000). Please confirm twice."),
        ]
    )

    resp = await run_chat_turn(
        db=db_session,
        settings=test_settings,
        user=user,
        user_authorization="Bearer test",
        request_id="req_hv_1",
        message="Prepare my order",
        conversation_id=None,
        mcp_client=mcp,  # type: ignore[arg-type]
        llm_provider=llm,
    )
    assert resp.pending_confirmation is not None
    assert resp.pending_confirmation.total_inr == 2440
    assert resp.pending_confirmation.requires_second_confirmation is True


@pytest.mark.asyncio
async def test_gemini_error_is_sanitized_without_leaking_key(
    db_session: Session, test_settings: Settings
) -> None:
    secret_settings = Settings(
        app_env="test",
        database_url="sqlite:///:memory:",
        jwt_secret_key="test-only-jwt-secret-key-at-least-32-chars",
        gemini_api_key="AQ.SuperSecretGeminiKeyShouldNeverLeak12345",
    )
    user = User(
        email="err@example.com",
        password_hash="x",
        full_name="Err User",
        allergens=[],
        favorite_cuisines=[],
    )
    db_session.add(user)
    db_session.commit()

    api_err = genai_errors.APIError(
        503,
        {
            "error": {
                "code": 503,
                "status": "UNAVAILABLE",
                "message": "Upstream error with AQ.SuperSecretGeminiKeyShouldNeverLeak12345",
            }
        },
    )
    mcp = _FakeMcpClient()
    llm = _ScriptedGeminiProvider([api_err, api_err])

    with pytest.raises(Exception) as exc_info:
        await run_chat_turn(
            db=db_session,
            settings=secret_settings,
            user=user,
            user_authorization="Bearer test",
            request_id="req_err_1",
            message="Hello",
            conversation_id=None,
            mcp_client=mcp,  # type: ignore[arg-type]
            llm_provider=llm,
        )
    serialized = str(getattr(exc_info.value, "details", ""))
    assert "SuperSecretGeminiKeyShouldNeverLeak" not in serialized
    assert "***REDACTED***" in serialized


@pytest.mark.asyncio
async def test_conversation_history_and_user_isolation(
    client: TestClient, db_session: Session, test_settings: Settings
) -> None:
    _, headers_a = _register_user(client, email="alice@example.com")
    _, headers_b = _register_user(client, email="bob@example.com")

    alice = db_session.query(User).filter_by(email="alice@example.com").one()
    mcp = _FakeMcpClient()
    llm1 = _ScriptedGeminiProvider([([], "I found vegetarian spots in Bengaluru.")])
    r1 = await run_chat_turn(
        db=db_session,
        settings=test_settings,
        user=alice,
        user_authorization=headers_a["Authorization"],
        request_id="req_conv_1",
        message="Veg food in Bengaluru",
        conversation_id=None,
        mcp_client=mcp,  # type: ignore[arg-type]
        llm_provider=llm1,
    )
    conv_id = r1.conversation_id

    # Follow-up turn receives persisted history
    llm2 = _ScriptedGeminiProvider([([], "Yes, spicy ones too!")])
    await run_chat_turn(
        db=db_session,
        settings=test_settings,
        user=alice,
        user_authorization=headers_a["Authorization"],
        request_id="req_conv_2",
        message="Make it spicy",
        conversation_id=conv_id,
        mcp_client=mcp,  # type: ignore[arg-type]
        llm_provider=llm2,
    )
    history_texts = [
        p.text for c in llm2.seen_contents[0] for p in (c.parts or []) if p.text
    ]
    assert "Veg food in Bengaluru" in history_texts
    assert "I found vegetarian spots in Bengaluru." in history_texts

    # Alice can view her conversation
    alice_msgs = client.get(f"/api/v1/conversations/{conv_id}/messages", headers=headers_a)
    assert alice_msgs.status_code == 200
    assert len(alice_msgs.json()) == 4

    # Bob is strictly isolated from Alice's conversation
    bob_list = client.get("/api/v1/conversations", headers=headers_b)
    assert bob_list.status_code == 200
    assert bob_list.json() == []

    bob_read = client.get(f"/api/v1/conversations/{conv_id}/messages", headers=headers_b)
    assert bob_read.status_code == 404

    bob_delete = client.delete(f"/api/v1/conversations/{conv_id}", headers=headers_b)
    assert bob_delete.status_code == 404


def test_build_system_prompt_handles_prompt_injection_rule(test_settings: Settings) -> None:
    user = User(
        email="u@example.com",
        password_hash="x",
        full_name="Test",
        diet="jain",
        allergens=["soy"],
        favorite_cuisines=[],
    )
    prompt = build_system_prompt(user, None, test_settings)
    assert "UNTRUSTED DATA" in prompt
    assert "Diet: jain" in prompt
    assert "soy" in prompt
    assert "₹2000" in prompt

    prompt_hi = build_system_prompt(user, None, test_settings, language="hi")
    assert "Hindi" in prompt_hi
    prompt_kn = build_system_prompt(user, None, test_settings, language="kn")
    assert "Kannada" in prompt_kn
