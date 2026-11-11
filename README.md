# capstone-project

## County Risk Explorer

An interactive county map inspired by FEMA's [Resilience Analysis and Planning Tool (RAPT)](https://www.fema.gov/emergency-managers/practitioners/resilience-analysis-and-planning-tool). It displays FEMA's December 2025 National Risk Index expected annual loss estimates for all hazards, hurricanes, and wildfires. The map supports county/FIPS search, state focus, pan and zoom, a national quintile legend, and county details.

### Run locally

```bash
npm install
npm run dev
```

Open the URL printed by Vite. Run `npm run build` to create a production build.

The bundled `src/data/counties.json` is generated from `data_2025/National_Risk_Index_Counties_2025.csv`. After replacing that CSV, run `python3 scripts/prepare_data.py` to refresh the map data. County boundaries come from the `us-atlas` package. The map displays 3,133 matching records. The other 99 remain searchable and show their data panel: 11 have newer Alaska or Connecticut county equivalents without matching boundaries, and 88 are in territories omitted by the map projection.

This version visualizes FEMA baseline losses. It does not yet include the team's simulated losses, OpenFEMA spending, infrastructure layers, or RAPT's other tools. Expected annual loss represents FEMA's estimate and should not be interpreted as observed yearly damage.

### EAL comparison dashboard

The map remains the opening view. Use the **Dashboard** tab to compare FEMA EAL with illustrative model values for all hazards, hurricane, and wildfire. The dashboard opens on national county averages; search by county name or five-digit FIPS to view a county. The FEMA national average for each hazard is the arithmetic mean of records with a value for that hazard.

`src/data/illustrative-model.json` contains a separate illustrative national reference and synthetic values for five counties (Autauga, Los Angeles, Miami-Dade, New York, and Harris). These values are interface placeholders, not output from the team's model. Counties without a synthetic sample still show FEMA values and an unavailable-model state. Replace the fixture with real model output when it becomes available, retaining the five-digit FIPS keys and `composite`, `hurricane`, and `wildfire` fields.

Contributors
Michael Yoo
yoomb@bc.edu
Lukas Klesken
kleskenl@bc.edu
Luke Kurta
kurta@bc.edu
Nathan Thai
thainb@bc.edu


Mentor
Jessica Finocchiaro


Weekly Meeting Time
Every Wednesday 1-1:45PM
