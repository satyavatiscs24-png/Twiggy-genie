# Scripts

Planned automation scripts for local development, dataset ingestion, smoke testing, and evaluation (to be implemented starting in Phase 2):

| Planned Script | Phase | Responsibility |
| --- | --- | --- |
| `extract_dataset.py` | Phase 2 | Safely unpack `1797832421911-twiggy_genie_v1.zip` into `datasets/raw/` with Zip-Slip protection |
| `import_dataset.py` | Phase 2 | Validate schemas/IDs/FKs and idempotently upsert restaurants & dishes into PostgreSQL |
| `verify_db.py` | Phase 2 | Run post-import sanity queries (`120` restaurants, `3,000` dishes, `R001`, `D0001`, open/closed counts) |
| `smoke_test.ps1` | Phase 3 | Check `/health/live` and `/health/ready` across all three services |
| `run_eval.py` | Phase 6 | Execute >= 25 (target 40) official `intents.json` cases end-to-end and write report to `evaluation/reports/` |
