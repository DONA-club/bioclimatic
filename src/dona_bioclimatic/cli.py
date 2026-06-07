"""Small CLI for local validation and external automation."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from .models import HouseSnapshot
from .strategy import assess_house


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("snapshot", type=Path, help="Path to a HouseSnapshot JSON file")
    args = parser.parse_args()

    payload = json.loads(args.snapshot.read_text(encoding="utf-8"))
    result = assess_house(HouseSnapshot.from_dict(payload))
    print(json.dumps(result.to_dict(), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
