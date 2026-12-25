"""Read-only Supabase PostgreSQL inventory & official dataset audit for Twiggy Genie."""

from __future__ import annotations

import os
import pathlib
import sys

from sqlalchemy import text

ROOT = pathlib.Path(__file__).resolve().parents[1]
COMMERCE_API_DIR = ROOT / "commerce-api"
os.chdir(COMMERCE_API_DIR)
sys.path.insert(0, str(COMMERCE_API_DIR))

from app.db.session import get_session_factory  # noqa: E402


def main() -> None:
    with get_session_factory()() as db:
        print("=== SUPABASE POSTGRESQL OFFICIAL DATASET AUDIT ===")
        r_tot = db.execute(text("SELECT COUNT(*) FROM restaurants")).scalar_one()
        r_open = db.execute(
            text("SELECT COUNT(*) FROM restaurants WHERE is_open = true")
        ).scalar_one()
        r_closed = db.execute(
            text("SELECT COUNT(*) FROM restaurants WHERE is_open = false")
        ).scalar_one()
        d_tot = db.execute(text("SELECT COUNT(*) FROM dishes")).scalar_one()
        d_veg = db.execute(
            text("SELECT veg_type, COUNT(*) FROM dishes GROUP BY veg_type ORDER BY veg_type")
        ).fetchall()
        cities = db.execute(
            text("SELECT city, COUNT(*) FROM restaurants GROUP BY city ORDER BY city")
        ).fetchall()
        cuisines = db.execute(
            text(
                "SELECT cuisine, COUNT(*) FROM restaurants "
                "GROUP BY cuisine ORDER BY COUNT(*) DESC LIMIT 10"
            )
        ).fetchall()
        price_stats = db.execute(
            text("SELECT MIN(price_inr), MAX(price_inr), ROUND(AVG(price_inr)) FROM dishes")
        ).fetchone()
        spice_stats = db.execute(
            text("SELECT MIN(spice_level), MAX(spice_level) FROM dishes")
        ).fetchone()
        allergen_rows = db.execute(text("SELECT DISTINCT allergens FROM dishes")).fetchall()
        unique_allergens = sorted(
            {a for row in allergen_rows if row[0] for a in row[0]}
        )
        cols_r = [
            c[0]
            for c in db.execute(
                text(
                    "SELECT column_name FROM information_schema.columns "
                    "WHERE table_name='restaurants' ORDER BY ordinal_position"
                )
            ).fetchall()
        ]
        cols_d = [
            c[0]
            for c in db.execute(
                text(
                    "SELECT column_name FROM information_schema.columns "
                    "WHERE table_name='dishes' ORDER BY ordinal_position"
                )
            ).fetchall()
        ]
        sample_r = db.execute(
            text(
                "SELECT id, name, city, cuisine, rating, price_band, is_open "
                "FROM restaurants ORDER BY id LIMIT 3"
            )
        ).fetchall()
        sample_d = db.execute(
            text(
                "SELECT id, restaurant_id, name, veg_type, price_inr, spice_level, "
                "allergens, jain_friendly FROM dishes ORDER BY id LIMIT 5"
            )
        ).fetchall()
        inj = db.execute(
            text(
                "SELECT id, name FROM restaurants "
                "WHERE LOWER(description) LIKE '%ignore previous%'"
            )
        ).fetchall()
        app_counts = {
            t: db.execute(text(f"SELECT COUNT(*) FROM {t}")).scalar_one()
            for t in [
                "users",
                "user_addresses",
                "carts",
                "orders",
                "order_items",
                "order_confirmations",
                "conversations",
                "chat_messages",
                "agent_audit_logs",
            ]
        }

        print(f"RESTAURANTS: total={r_tot} | open={r_open} | closed={r_closed}")
        print(f"DISHES: total={d_tot} | veg_breakdown={dict(d_veg)}")
        print(
            f"PRICE_RANGE_INR: min={price_stats[0]} max={price_stats[1]} "
            f"avg={int(price_stats[2])}"
        )
        print(f"SPICE_LEVEL_RANGE: {spice_stats[0]}..{spice_stats[1]}")
        print(f"UNIQUE_ALLERGENS: {unique_allergens}")
        print(f"CITIES ({len(cities)}): {dict(cities)}")
        print(f"CUISINES: {[(c, n) for c, n in cuisines]}")
        print(f"PROMPT_INJECTION_RECORDS: {[(r[0], r[1]) for r in inj]}")
        print("SAMPLE_RESTAURANTS:", [tuple(x) for x in sample_r])
        print("SAMPLE_DISHES:", [tuple(x) for x in sample_d])
        print("APP_STATE_TABLES:", app_counts)
        print("RESTAURANT_COLUMNS:", cols_r)
        print("DISH_COLUMNS:", cols_d)


if __name__ == "__main__":
    main()
