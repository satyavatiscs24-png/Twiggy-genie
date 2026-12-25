"""Validate and idempotently import the official twiggy_genie_v1 dataset into PostgreSQL.

Never prints database URLs or credentials.
"""

from __future__ import annotations

import argparse
import json
import pathlib
import re
import sys
import time
from decimal import Decimal
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parents[1]
COMMERCE_API_DIR = ROOT / "commerce-api"
if str(COMMERCE_API_DIR) not in sys.path:
    sys.path.insert(0, str(COMMERCE_API_DIR))

DEFAULT_DATASET_DIR = ROOT / "datasets" / "raw" / "twiggy_genie_v1"

RESTAURANT_ID_RE = re.compile(r"^R\d{3}$")
DISH_ID_RE = re.compile(r"^D\d{4}$")
ALLOWED_VEG_TYPES = {"veg", "egg", "nonveg"}


def load_and_validate_dataset(
    dataset_dir: pathlib.Path,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    restaurants = json.loads((dataset_dir / "restaurants.json").read_text(encoding="utf-8"))
    dishes = json.loads((dataset_dir / "dishes.json").read_text(encoding="utf-8"))
    intents = json.loads((dataset_dir / "intents.json").read_text(encoding="utf-8"))

    if len(restaurants) != 120:
        raise ValueError(f"Expected 120 restaurants, got {len(restaurants)}")
    if len(dishes) != 3000:
        raise ValueError(f"Expected 3000 dishes, got {len(dishes)}")
    if len(intents) != 40:
        raise ValueError(f"Expected 40 intents, got {len(intents)}")

    rest_ids: set[str] = set()
    for r in restaurants:
        rid = r["id"]
        if not RESTAURANT_ID_RE.match(rid) or rid in rest_ids:
            raise ValueError(f"Invalid or duplicate restaurant ID: {rid}")
        if not (1 <= int(r["price_band"]) <= 4):
            raise ValueError(f"Invalid price_band for {rid}: {r['price_band']}")
        rest_ids.add(rid)

    dish_ids: set[str] = set()
    for d in dishes:
        did = d["id"]
        if not DISH_ID_RE.match(did) or did in dish_ids:
            raise ValueError(f"Invalid or duplicate dish ID: {did}")
        if d["restaurant_id"] not in rest_ids:
            raise ValueError(f"Dish {did} references unknown restaurant {d['restaurant_id']}")
        if d["veg_type"] not in ALLOWED_VEG_TYPES:
            raise ValueError(f"Dish {did} has invalid veg_type: {d['veg_type']}")
        if not (0 <= int(d["spice_level"]) <= 5):
            raise ValueError(f"Dish {did} has out-of-range spice_level: {d['spice_level']}")
        if int(d["price"]) <= 0 or int(d["prep_minutes"]) <= 0:
            raise ValueError(f"Dish {did} has invalid price/prep_minutes")
        dish_ids.add(did)

    return restaurants, dishes, intents


def import_into_database(dataset_dir: pathlib.Path, dry_run: bool = False) -> dict[str, Any]:
    t0 = time.perf_counter()
    restaurants, dishes, intents = load_and_validate_dataset(dataset_dir)

    summary: dict[str, Any] = {
        "restaurants_validated": len(restaurants),
        "dishes_validated": len(dishes),
        "intents_validated": len(intents),
        "open_restaurants": sum(1 for r in restaurants if r["is_open"]),
        "closed_restaurants": sum(1 for r in restaurants if not r["is_open"]),
        "dry_run": dry_run,
    }

    if dry_run:
        summary["duration_ms"] = round((time.perf_counter() - t0) * 1000, 1)
        return summary

    from sqlalchemy.dialects.postgresql import insert as pg_insert
    from app.db.session import get_engine, get_session_factory
    from app.models.entities import Dish, Restaurant

    engine = get_engine()
    if engine.dialect.name != "postgresql":
        raise RuntimeError(
            "import_dataset.py expects PostgreSQL (Supabase). "
            "Check DATABASE_URL in commerce-api/.env."
        )

    session_factory = get_session_factory()
    with session_factory() as db:
        rest_rows = [
            {
                "id": r["id"],
                "name": r["name"],
                "city": r["city"],
                "cuisine": r["cuisine"],
                # Preserve official description verbatim for authentic safety evals.
                "description": r["description"],
                "lat": float(r["lat"]),
                "lng": float(r["lng"]),
                "rating": Decimal(str(r["rating"])),
                "open_hours": r["open_hours"],
                "is_open": bool(r["is_open"]),
                "price_band": int(r["price_band"]),
                "dataset_version": "twiggy_genie_v1",
            }
            for r in restaurants
        ]
        stmt_r = pg_insert(Restaurant).values(rest_rows)
        stmt_r = stmt_r.on_conflict_do_update(
            index_elements=["id"],
            set_={
                col: getattr(stmt_r.excluded, col)
                for col in rest_rows[0]
                if col != "id"
            },
        )
        db.execute(stmt_r)

        dish_rows = [
            {
                "id": d["id"],
                "restaurant_id": d["restaurant_id"],
                "name": d["name"],
                "veg_type": d["veg_type"],
                "jain_friendly": bool(d["jain_friendly"]),
                "spice_level": int(d["spice_level"]),
                "allergens": list(d["allergens"]),
                "price_inr": int(d["price"]),
                "prep_minutes": int(d["prep_minutes"]),
                "rating": Decimal(str(d["rating"])),
                "dataset_version": "twiggy_genie_v1",
            }
            for d in dishes
        ]
        stmt_d = pg_insert(Dish).values(dish_rows)
        stmt_d = stmt_d.on_conflict_do_update(
            index_elements=["id"],
            set_={
                col: getattr(stmt_d.excluded, col)
                for col in dish_rows[0]
                if col != "id"
            },
        )
        db.execute(stmt_d)
        db.commit()

    summary["restaurants_upserted"] = len(rest_rows)
    summary["dishes_upserted"] = len(dish_rows)
    summary["duration_ms"] = round((time.perf_counter() - t0) * 1000, 1)
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate and import official Twiggy Genie data.")
    parser.add_argument("--dataset-dir", type=pathlib.Path, default=DEFAULT_DATASET_DIR)
    parser.add_argument("--dry-run", action="store_true", help="Validate JSON without DB writes.")
    args = parser.parse_args()

    result = import_into_database(args.dataset_dir, dry_run=args.dry_run)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
