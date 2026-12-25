from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


@dataclass(slots=True)
class ToolCallRequest:
    id: str
    name: str
    arguments: dict[str, Any]


@dataclass(slots=True)
class LLMResult:
    text: str | None
    tool_calls: list[ToolCallRequest] = field(default_factory=list)
    provider: str = ""
    model: str = ""
    finish_reason: str | None = None


class LLMProvider(ABC):
    """Provider-agnostic interface for real LLM tool-calling agents."""

    provider_name: str
    model_name: str

    @abstractmethod
    def check_connectivity(self) -> dict[str, Any]:
        """Run a minimal live request verifying credentials without exposing secrets."""

    @abstractmethod
    def generate(
        self,
        *,
        system_prompt: str,
        messages: list[dict[str, Any]],
        tools: list[dict[str, Any]] | None = None,
    ) -> LLMResult:
        """Invoke the real provider model with optional MCP-discovered tool definitions."""
