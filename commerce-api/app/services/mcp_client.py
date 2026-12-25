"""Official Python MCP Streamable HTTP client talking to the remote TypeScript MCP server."""

from __future__ import annotations

import json
import time
from dataclasses import dataclass
from typing import Any

from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client

from app.core.config import Settings


@dataclass(slots=True)
class McpToolDefinition:
    name: str
    description: str
    input_schema: dict[str, Any]


@dataclass(slots=True)
class McpToolCallOutput:
    tool_name: str
    is_error: bool
    data: dict[str, Any]
    latency_ms: int


def _parse_mcp_result(raw_content: list[Any], structured: Any) -> dict[str, Any]:
    if isinstance(structured, dict):
        return structured
    for item in raw_content:
        text = getattr(item, "text", None)
        if isinstance(text, str) and text.strip():
            try:
                parsed = json.loads(text)
                if isinstance(parsed, dict):
                    return parsed
                return {"result": parsed}
            except json.JSONDecodeError:
                return {"text": text}
    return {}


class RemoteMcpClient:
    """Per-request authenticated client for the remote Streamable HTTP MCP server.

    Never simulates tools or falls back to local stubs.
    """

    def __init__(
        self,
        settings: Settings,
        *,
        user_authorization: str,
        request_id: str,
    ) -> None:
        self._url = settings.mcp_server_url
        self._timeout = settings.mcp_request_timeout_seconds
        self._api_key = settings.mcp_client_api_key.get_secret_value().strip()
        self._user_authorization = user_authorization
        self._request_id = request_id

    def _headers(self) -> dict[str, str]:
        headers: dict[str, str] = {
            "X-Request-ID": self._request_id,
            "Authorization": self._user_authorization,
        }
        if self._api_key and "REPLACE_WITH" not in self._api_key.upper():
            headers["X-MCP-API-Key"] = self._api_key
        return headers

    async def list_tools(self) -> list[McpToolDefinition]:
        """Discover live tools exposed by the remote MCP server."""
        async with streamablehttp_client(
            url=self._url,
            headers=self._headers(),
            timeout=self._timeout,
        ) as (read_stream, write_stream, _):
            async with ClientSession(read_stream, write_stream) as session:
                await session.initialize()
                listed = await session.list_tools()
                return [
                    McpToolDefinition(
                        name=t.name,
                        description=t.description or "",
                        input_schema=dict(t.inputSchema or {"type": "object", "properties": {}}),
                    )
                    for t in listed.tools
                ]

    async def call_tool(self, tool_name: str, arguments: dict[str, Any]) -> McpToolCallOutput:
        """Invoke a real tool on the remote MCP server and return parsed structured output."""
        t0 = time.perf_counter()
        async with streamablehttp_client(
            url=self._url,
            headers=self._headers(),
            timeout=self._timeout,
        ) as (read_stream, write_stream, _):
            async with ClientSession(read_stream, write_stream) as session:
                await session.initialize()
                result = await session.call_tool(tool_name, arguments=arguments)
                latency_ms = int(round((time.perf_counter() - t0) * 1000.0))
                data = _parse_mcp_result(
                    list(result.content or []),
                    getattr(result, "structuredContent", None),
                )
                return McpToolCallOutput(
                    tool_name=tool_name,
                    is_error=bool(getattr(result, "isError", False)),
                    data=data,
                    latency_ms=latency_ms,
                )
