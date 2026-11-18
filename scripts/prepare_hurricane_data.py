"""Validate and bundle county hurricane model EAL for the dashboard."""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "hurricane_eal_by_county.csv"
TARGET = ROOT / "src" / "data" / "hurricane-model.json"
AMOUNT_FIELDS = ("crop_eal_usd", "property_eal_usd", "people_eal_usd")
REQUIRED_FIELDS = {"fips", "hazard", "total_eal_usd", *AMOUNT_FIELDS}


def main():
    county_eal = {}
    with SOURCE.open(encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        missing = REQUIRED_FIELDS - set(reader.fieldnames or [])
        if missing:
            raise ValueError(f"Missing CSV columns: {', '.join(sorted(missing))}")

        for line_number, row in enumerate(reader, start=2):
            fips = row["fips"].strip()
            if len(fips) != 5 or not fips.isdigit():
                raise ValueError(f"Line {line_number}: invalid five-digit FIPS {fips!r}")
            if row["hazard"].strip().lower() != "hurricane":
                raise ValueError(f"Line {line_number}: expected hurricane hazard")
            if fips in county_eal:
                raise ValueError(f"Line {line_number}: duplicate FIPS {fips}")

            total = int(row["total_eal_usd"])
            components = [int(row[field]) for field in AMOUNT_FIELDS]
            if total < 0 or any(amount < 0 for amount in components):
                raise ValueError(f"Line {line_number}: EAL cannot be negative")
            if total != sum(components):
                raise ValueError(f"Line {line_number}: total EAL differs from component sum")
            county_eal[fips] = {
                "total": total,
                "crop": components[0],
                "property": components[1],
                "people": components[2],
            }

    TARGET.write_text(json.dumps(county_eal, separators=(",", ":")) + "\n")
    print(f"Wrote {len(county_eal)} hurricane county breakdowns to {TARGET.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
