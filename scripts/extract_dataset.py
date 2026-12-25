"""Safely extract the official Twiggy Genie dataset archive without modifying it."""

from __future__ import annotations

import argparse
import pathlib
import zipfile

DEFAULT_ARCHIVE = pathlib.Path(__file__).resolve().parents[1] / "1797832421911-twiggy_genie_v1.zip"
DEFAULT_OUTPUT = pathlib.Path(__file__).resolve().parents[1] / "datasets" / "raw"

EXPECTED_FILES = {
    "twiggy_genie_v1/README.md",
    "twiggy_genie_v1/restaurants.json",
    "twiggy_genie_v1/restaurants.csv",
    "twiggy_genie_v1/dishes.json",
    "twiggy_genie_v1/dishes.csv",
    "twiggy_genie_v1/intents.json",
}


def safe_extract(archive_path: pathlib.Path, output_dir: pathlib.Path) -> list[str]:
    if not archive_path.is_file():
        raise FileNotFoundError(f"Dataset archive not found: {archive_path}")

    output_dir.mkdir(parents=True, exist_ok=True)
    resolved_root = output_dir.resolve()
    extracted: list[str] = []

    with zipfile.ZipFile(archive_path, "r") as zf:
        corrupt = zf.testzip()
        if corrupt is not None:
            raise ValueError(f"Archive failed CRC check at entry: {corrupt}")

        members = set(zf.namelist())
        missing = sorted(EXPECTED_FILES - members)
        if missing:
            raise ValueError(f"Archive missing expected entries: {missing}")

        for info in zf.infolist():
            if info.is_dir():
                continue
            target = (resolved_root / info.filename).resolve()
            # Zip-Slip prevention
            if not target.is_relative_to(resolved_root):
                raise ValueError(f"Refusing unsafe zip path: {info.filename}")
            target.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(info, "r") as src, target.open("wb") as dst:
                dst.write(src.read())
            extracted.append(info.filename)

    return extracted


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract official Twiggy Genie dataset archive.")
    parser.add_argument("--archive", type=pathlib.Path, default=DEFAULT_ARCHIVE)
    parser.add_argument("--output", type=pathlib.Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    files = safe_extract(args.archive, args.output)
    print(f"Extracted {len(files)} official files into {args.output}")
    for name in sorted(files):
        print(f"  - {name}")


if __name__ == "__main__":
    main()
