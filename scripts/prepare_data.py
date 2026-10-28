"""Build the small map dataset from FEMA's county NRI CSV."""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data_2025" / "National_Risk_Index_Counties_2025.csv"
TARGET = ROOT / "src" / "data" / "counties.json"

FIELDS = {
    "fips": "State-County FIPS Code",
    "county": "County Name",
    "countyType": "County Type",
    "state": "State Name",
    "stateCode": "State Name Abbreviation",
    "population": "Population (2020)",
    "composite": "Expected Annual Loss - Total - Composite",
    "compositeRating": "Expected Annual Loss - Rating - Composite",
    "hurricane": "Hurricane - Expected Annual Loss - Total",
    "hurricaneRating": "Hurricane - Expected Annual Loss Rating",
    "wildfire": "Wildfire - Expected Annual Loss - Total",
    "wildfireRating": "Wildfire - Expected Annual Loss Rating",
    "riskScore": "National Risk Index - Score - Composite",
    "riskRating": "National Risk Index - Rating - Composite",
    "hurricaneFrequency": "Hurricane - Annualized Frequency",
    "wildfireFrequency": "Wildfire - Annualized Frequency",
    "vulnerability": "Social Vulnerability - Score",
    "resilience": "Community Resilience - Score",
}
NUMERIC = {
    "population", "composite", "hurricane", "wildfire", "riskScore",
    "hurricaneFrequency", "wildfireFrequency", "vulnerability", "resilience",
}


def main():
    counties = []
    with SOURCE.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            county = {key: row.get(column, "") for key, column in FIELDS.items()}
            if not county["fips"]:
                continue
            for key in NUMERIC:
                try:
                    county[key] = float(county[key]) if county[key] else None
                except ValueError:
                    county[key] = None
            counties.append(county)
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(json.dumps(counties, separators=(",", ":")))
    print(f"Wrote {len(counties)} counties to {TARGET.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
