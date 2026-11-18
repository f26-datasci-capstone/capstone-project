# County Risk Explorer

County Risk Explorer is a capstone project for exploring expected annual loss (EAL) from natural hazards at the U.S. county level. It uses FEMA's December 2025 National Risk Index (NRI) county estimates as a baseline and compares them with county hurricane EAL from the project's CSV. All-hazards and wildfire model values remain synthetic placeholders.

The interface takes inspiration from FEMA's [Resilience Analysis and Planning Tool (RAPT)](https://www.fema.gov/emergency-managers/practitioners/resilience-analysis-and-planning-tool), but it is a separate project and does not reproduce RAPT's full feature set.

## What works today

- **Map explorer (opening view):** View county EAL for all hazards, hurricanes, or wildfires. Search by county name or five-digit FIPS code, focus on a state, pan and zoom, and select a county to see its FEMA values. Map colors use national quintiles among counties with positive EAL.
- **Annual Loss Dashboard:** Select all hazards, hurricane, or wildfire to compare FEMA and model EAL with a connected dot chart and dollar and percentage differences. A national percentile strip shows where those values rank among FEMA county estimates. Hurricane also shows a crop, property, and people loss breakdown and an expandable county scatterplot. Hurricane values come from the county CSV; all-hazards and wildfire use illustrative values. The dashboard opens on national county averages; searching by county name or FIPS switches to county values.
- **Responsive navigation:** Switch between the map and dashboard on desktop or mobile.

EAL is an estimate of loss per year, not a record of damage observed in a particular year. The all-hazards and wildfire illustrative values are interface fixtures, not predictions from the team's model.

## Run locally

Requires Node.js and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To check the production bundle, run `npm run build`; to serve that bundle locally, run `npm run preview`.

## Data and implementation

The app is built with React and Vite. `src/main.jsx` contains the map explorer and navigation; `src/Dashboard.jsx` contains the comparison dashboard. County boundaries come from `us-atlas`.

| File | Purpose |
| --- | --- |
| `data_2025/National_Risk_Index_Counties_2025.csv` | Source FEMA NRI county data |
| `scripts/prepare_data.py` | Extracts the fields used by the app from the FEMA CSV |
| `src/data/counties.json` | Bundled FEMA data used by the map and dashboard |
| `hurricane_eal_by_county.csv` | County hurricane model EAL source, including crop, property, people, and total losses |
| `scripts/prepare_hurricane_data.py` | Validates hurricane CSV totals and bundles totals and components by FIPS |
| `src/data/hurricane-model.json` | Bundled hurricane model totals and components used by the dashboard |
| `src/data/illustrative-model.json` | Synthetic all-hazards and wildfire national references and five county samples |

After replacing the FEMA CSV, regenerate the bundled data with:

```bash
python3 scripts/prepare_data.py
```

After replacing the hurricane CSV, regenerate its bundled totals with:

```bash
python3 scripts/prepare_hurricane_data.py
```

The FEMA dataset has 3,232 county records. The map displays 3,133 records with matching boundaries. The remaining 99 can be found through search and opened in the county panel: 11 use newer Alaska or Connecticut county equivalents without matching boundaries, and 88 are in territories outside the map projection.

For hurricane, the national dashboard compares the mean FEMA and model EAL across the **2,392 counties with values in both sources**. The hurricane CSV has 3,109 county rows; 717 of these have no FEMA hurricane value, so they are excluded from the national paired average. A county's CSV `total_eal_usd` supplies its model comparison, while crop, property, and people columns supply its breakdown. The scatterplot displays those same 2,392 paired counties with log(1 + EAL) axes. For all-hazards and wildfire, the FEMA national figure is the mean of records with an EAL value for that hazard, while the illustrative national model figure is stored separately. It is **not** an average of the five synthetic sample counties. The percentile strip ranks both displayed values against the FEMA county distribution for the selected hazard. County data is joined by five-digit FIPS code. The five all-hazards and wildfire samples are Autauga, AL; Los Angeles, CA; Miami-Dade, FL; New York, NY; and Harris, TX.

## Next steps

1. **Connect remaining model output.** Replace the synthetic all-hazards and wildfire figures with real county results once available, using five-digit FIPS joins and consistent EAL units.
2. **Review comparison methodology.** Confirm that the hurricane model and FEMA values represent the same hazard scope and time basis. Decide how national comparisons should handle different source coverage as additional model hazards are added.
3. **Validate data and comparisons.** Check county coverage, zero versus missing values, all-hazards and hazard-specific totals, and the dollar and percentage differences shown in the dashboard.
4. **Expand the explorer.** Add planned OpenFEMA spending and infrastructure layers once their sources, geographic joins, and display rules are established.
5. **Add automated checks.** Cover data preparation and comparison calculations, then add basic interaction checks for search and navigation.

## Project team

- Michael Yoo — yoomb@bc.edu
- Lukas Klesken — kleskenl@bc.edu
- Luke Kurta — kurta@bc.edu
- Nathan Thai — thainb@bc.edu

Mentor: Jessica Finocchiaro

Weekly meeting: Wednesday, 1:00–1:45 PM
