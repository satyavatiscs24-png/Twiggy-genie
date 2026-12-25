import logging
import re
from typing import Any

# Redact common secret patterns if ever accidentally logged
_REDACTION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"(postgresql(?:\+\w+)?://[^:\s]+:)([^@\s]+)(@)", re.IGNORECASE),
    re.compile(r"(Bearer\s+)([A-Za-z0-9\-._~+/]+=*)", re.IGNORECASE),
    re.compile(r"(AIza[0-9A-Za-z\-_]{20,})"),
    re.compile(r"(AQ\.[0-9A-Za-z\-_]{10,})"),
    re.compile(r"(sk-[0-9A-Za-z\-_]{20,})"),
    re.compile(r"(sb_secret_[0-9A-Za-z\-_]{10,})"),
)


def redact_secrets(text: str, extra_secrets: tuple[str, ...] = ()) -> str:
    """Scrub likely credentials and tokens from log strings."""
    cleaned = _REDACTION_PATTERNS[0].sub(r"\1***\3", text)
    cleaned = _REDACTION_PATTERNS[1].sub(r"\1***", cleaned)
    for pattern in _REDACTION_PATTERNS[2:]:
        cleaned = pattern.sub("***REDACTED***", cleaned)
    for secret in extra_secrets:
        if secret:
            cleaned = cleaned.replace(secret, "***REDACTED***")
    return cleaned


class SecretRedactionFilter(logging.Filter):
    """Logging filter that prevents accidental credential leakage."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = redact_secrets(record.msg)
        if record.args:
            record.args = self._redact_args(record.args)
        return True

    def _redact_args(self, args: Any) -> Any:
        if isinstance(args, tuple):
            return tuple(redact_secrets(a) if isinstance(a, str) else a for a in args)
        if isinstance(args, dict):
            return {
                k: (redact_secrets(v) if isinstance(v, str) else v) for k, v in args.items()
            }
        return args


def configure_logging(level: str = "INFO") -> None:
    """Configure root logging with secret redaction."""
    root = logging.getLogger()
    root.setLevel(level.upper())
    if not root.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(
            logging.Formatter("%(asctime)s | %(levelname)-7s | %(name)s | %(message)s")
        )
        root.addHandler(handler)
    redactor = SecretRedactionFilter()
    for handler in root.handlers:
        if not any(isinstance(f, SecretRedactionFilter) for f in handler.filters):
            handler.addFilter(redactor)
