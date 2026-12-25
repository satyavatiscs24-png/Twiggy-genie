"""Verify Supabase PostgreSQL connectivity and optional seed counts without printing secrets."""

from __future__ import annotations

import pathlib
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
COMMERCE_API_DIR = ROOT / "commerce-api"
if str(COMMERCE_API_DIR) not in sys.path:
    sys.path.insert(0, str(COMMERCE_API_DIR))


def main() -> None:
    import os
    os.chdir(COMMERCE_API_DIR)

    from sqlalchemy import text
    from app.core.config import get_settings
    from app.db.session import get_engine

    settings = get_settings()
    if not settings.is_database_configured:
        print("DB_STATUS: NOT_CONFIGURED (populate DATABASE_URL in commerce-api/.env)")
        sys.exit(2)

    t0 = time.perf_counter()
    try:
        engine = get_engine()
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            print(f"DB_STATUS: OK | dialect={engine.dialect.name} | latency_ms={latency_ms}")
            try:
                r_cnt = conn.execute(text("SELECT COUNT(*) FROM restaurants")).scalar_one()
                d_cnt = conn.execute(text("SELECT COUNT(*) FROM dishes")).scalar_one()
                open_cnt = conn.execute(
                    text("SELECT COUNT(*) FROM restaurants WHERE is_open = true")
                ).scalar_one()
                closed_cnt = conn.execute(
                    text("SELECT COUNT(*) FROM restaurants WHERE is_open = false")
                ).scalar_one()
                print(
                    f"SEED_COUNTS: restaurants={r_cnt} (open={open_cnt}, closed={closed_cnt}), "
                    f"dishes={d_cnt}"
                )
            except Exception:
                print("SEED_COUNTS: TABLES_NOT_MIGRATED_YET (run: alembic upgrade head)")
    except Exception as exc:
        # Print only exception class name so connection strings/passwords can never leak.
        print(f"DB_STATUS: FAILED | error_type={type(exc).__name__}")
        sys.exit(1)


if __name__ == "__main__":
    main()
