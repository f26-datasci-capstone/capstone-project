"""Validate and bundle county model EAL for the dashboard."""

import csv
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AMOUNT_FIELDS = ("crop_eal_usd", "property_eal_usd", "people_eal_usd")
REQUIRED_FIELDS = {"fips", "total_eal_usd", *AMOUNT_FIELDS}


def prepare(hazard, filename):
    source = ROOT / "model_data" / filename
    target = ROOT / "src" / "data" / f"{hazard}-model.json"
    county_eal = {}
    with source.open(encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        missing = REQUIRED_FIELDS - set(reader.fieldnames or [])
        if missing:
            raise ValueError(f"Missing CSV columns: {', '.join(sorted(missing))}")

        for line_number, row in enumerate(reader, start=2):
            fips = row["fips"].strip()
            if len(fips) != 5 or not fips.isdigit():
                raise ValueError(f"Line {line_number}: invalid five-digit FIPS {fips!r}")
            if "hazard" in row and row["hazard"].strip().lower() != hazard:
                raise ValueError(f"Line {line_number}: expected {hazard} hazard")
            if fips in county_eal:
                raise ValueError(f"Line {line_number}: duplicate FIPS {fips}")

            total = float(row["total_eal_usd"])
            components = [float(row[field]) for field in AMOUNT_FIELDS]
            if any(not math.isfinite(amount) or amount < 0 for amount in [total, *components]):
                raise ValueError(f"Line {line_number}: EAL must be finite and nonnegative")
            if not math.isclose(total, sum(components), rel_tol=1e-12, abs_tol=1e-6):
                raise ValueError(f"Line {line_number}: total EAL differs from component sum")
            county_eal[fips] = {
                "total": total,
                "crop": components[0],
                "property": components[1],
                "people": components[2],
            }

    if not county_eal:
        raise ValueError(f"{source.name}: no county records")
    county_eal = {fips: {key: int(value) if value.is_integer() else value for key, value in data.items()} for fips, data in county_eal.items()}
    target.write_text(json.dumps(county_eal, separators=(",", ":")) + "\n")
    print(f"Wrote {len(county_eal)} {hazard} county breakdowns to {target.relative_to(ROOT)}")


if __name__ == "__main__":
    prepare("hurricane", "hurricane_eal_by_county.csv")
    prepare("wildfire", "wildfire_eal.csv")
