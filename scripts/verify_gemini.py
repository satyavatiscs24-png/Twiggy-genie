"""Verify backend Gemini API connectivity without printing API keys."""

from __future__ import annotations

import os
import pathlib
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
COMMERCE_API_DIR = ROOT / "commerce-api"
if str(COMMERCE_API_DIR) not in sys.path:
    sys.path.insert(0, str(COMMERCE_API_DIR))


def main() -> None:
    os.chdir(COMMERCE_API_DIR)

    from google.genai import errors as genai_errors

    from app.core.config import get_settings
    from app.core.logging import redact_secrets
    from app.services.llm.gemini_provider import get_llm_provider

    settings = get_settings()
    if not settings.is_gemini_configured:
        print("GEMINI_STATUS: NOT_CONFIGURED (populate GEMINI_API_KEY in commerce-api/.env)")
        sys.exit(2)

    raw_key = settings.gemini_api_key.get_secret_value().strip()

    def _sanitize(text: object) -> str:
        return redact_secrets(str(text or ""), extra_secrets=(raw_key,))[:400]

    t0 = time.perf_counter()
    try:
        provider = get_llm_provider(settings)
        result = provider.check_connectivity()
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        print(
            f"GEMINI_STATUS: {'OK' if result['ok'] else 'EMPTY_RESPONSE'} "
            f"| model={result['model']} | latency_ms={latency_ms}"
        )
    except genai_errors.APIError as exc:
        code = getattr(exc, "code", None)
        api_status = getattr(exc, "status", None)
        message = _sanitize(getattr(exc, "message", ""))
        print(
            f"GEMINI_STATUS: FAILED | error_type={type(exc).__name__} "
            f"| http_code={code} | status={api_status} | message={message}"
        )
        sys.exit(1)
    except Exception as exc:
        print(
            f"GEMINI_STATUS: FAILED | error_type={type(exc).__name__} "
            f"| message={_sanitize(exc)}"
        )
        sys.exit(1)


if __name__ == "__main__":
    main()
