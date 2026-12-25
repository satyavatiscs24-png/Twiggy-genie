import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
SCRIPTS = ROOT / "scripts"
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))

from import_dataset import load_and_validate_dataset  # noqa: E402


def test_official_dataset_validates_if_extracted() -> None:
    dataset_dir = ROOT / "datasets" / "raw" / "twiggy_genie_v1"
    if not dataset_dir.exists():
        return
    restaurants, dishes, intents = load_and_validate_dataset(dataset_dir)
    assert len(restaurants) == 120
    assert len(dishes) == 3000
    assert len(intents) == 40
