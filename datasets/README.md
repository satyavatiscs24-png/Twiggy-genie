# Datasets

This directory stages the **official Twiggy Genie dataset** (`twiggy_genie_v1`). **Do not fabricate or manually alter restaurant/dish records.**

## Official Source Archive

The official archive is located at the repository root and preserved untouched:

- `../1797832421911-twiggy_genie_v1.zip`

Contents verified during Phase 1 inspection:
- `twiggy_genie_v1/README.md` — dataset notes and evaluation rules
- `twiggy_genie_v1/restaurants.json` / `restaurants.csv` — 120 restaurants (`R001`–`R120`) across 6 cities
- `twiggy_genie_v1/dishes.json` / `dishes.csv` — 3,000 dishes (`D0001`–`D3000`), 25 per restaurant
- `twiggy_genie_v1/intents.json` — 40 sample user requests with `profile`, `text`, and `expect` assertions

## Subdirectories

| Directory | Git-Tracked? | Purpose |
| --- | --- | --- |
| `raw/` | Ignored (except `.gitkeep`) | Unpacked read-only copy of `twiggy_genie_v1/` created by `scripts/extract_dataset.py` (Phase 2) |
| `processed/` | Ignored (except `.gitkeep`) | Optional normalized artifacts or validation summaries generated during ETL |

See [../docs/database-and-dataset-plan.md](../docs/database-and-dataset-plan.md) for the complete schema, verified edge cases (including `spice_level` `0..5`), and import verification plan.
