# Shady Streets

**Where Walkability Meets the Canopy**

A focused geospatial storytelling project on one question:

> Are DC's most pedestrian-friendly census blocks also among its greener blocks?

This project compares:
- DDOT's Pedestrian Friendliness Index (PFI), and
- DC's Urban Tree Canopy by Census Block (2020).

It produces a reproducible notebook analysis plus a map-centered static website.

## Project structure

```text
DC-Shady-Streets/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── map.js
├── data/
│   ├── raw/
│   ├── processed/
│   ├── Pedestrian_Friendliness_Index_Census_Blocks.csv
│   ├── Pedestrian_Friendliness_Index_Census_Blocks.geojson
│   ├── Urban_Tree_Canopy_by_Census_Block_in_2020.csv
│   └── Urban_Tree_Canopy_by_Census_Block_in_2020.geojson
├── notebooks/
│   └── shady_streets_eda.ipynb
└── images/
```

## Data sources

Core datasets:
- DDOT PFI Census Blocks: https://catalog.data.gov/dataset/pedestrian-friendliness-index-census-blocks
- Urban Tree Canopy by Census Block in 2020: https://catalog.data.gov/dataset/urban-tree-canopy-by-census-block-in-2020

Verified direct download patterns (must include layer parameter):
- `https://opendata.dc.gov/api/download/v1/items/fa01258a60314a6094dca3597bca5e78/csv?layers=9`
- `https://opendata.dc.gov/api/download/v1/items/cd2da0109c1b46c3a2ec9890e44623d3/csv?layers=1`

Service layer metadata:
- PFI layer: `https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/MoveDC/MapServer/9?f=pjson`
- UTC layer: `https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/Urban_Tree_Canopy/MapServer/1?f=pjson`

## Phase 1 validation summary

### Dataset A: PFI (DDOT)
- Source: DDOT/DC Open Data Feature Layer (MapServer layer 9).
- Catalog update: July 11, 2022 (Data.gov).
- Geography: Census-block polygons in DC.
- CRS (service): EPSG:26985 (NAD83 / Maryland StatePlane meters).
- Core fields used: `PFI_SCORE`, `RANK`, `SIDEWALK_RATIO`, and component inputs/scores.
- PFI component inputs (from metadata): density of census blocks, four-way intersection ratio, average inverse setback, standard deviation of block length, sidewalk ratio.
- Data quality checks: 6,507 rows; no null or duplicate `GIS_ID`; no missing `PFI_SCORE` or `RANK`.
- Boundary vintage: not explicitly provided as Census 2020 in this layer metadata.

### Dataset B: Urban Tree Canopy (2020)
- Source: DDOT Urban Forestry/DC Open Data Feature Layer (MapServer layer 1).
- Catalog update: September 26, 2024 (Data.gov).
- Geography: Census Blocks 2020 polygons in DC.
- CRS (service): EPSG:26985 (NAD83 / Maryland StatePlane meters).
- Core fields used: `UTC_AC`, `UTC_PCT`, `LAND_AC`, `TOTAL_AC`, `GEOID20`.
- Data quality checks: 6,012 rows; no null or duplicate `GEOID20` or `GIS_ID`; no missing `UTC_AC` or `UTC_PCT`.
- Boundary vintage: explicitly 2020.

### Material compatibility issue (resolved with method choice)
- No shared geographic ID between datasets (`GIS_ID` namespaces differ; zero direct matches).
- Spatial coverage is complete, but boundaries are not 1:1:
  - 11,675 positive-area intersection pieces.
  - 2,272 PFI blocks intersect multiple UTC blocks.
  - 2,445 UTC blocks intersect multiple PFI blocks.
- Chosen approach: **area-weighted spatial interpolation** from UTC blocks to PFI blocks.

## Methods (concise)

1. Validate schema, IDs, nulls, duplicates, and field definitions in both datasets.
2. Confirm there is no shared block ID (`GIS_ID` namespaces are different).
3. Build an **area-weighted spatial crosswalk** from UTC blocks to PFI blocks using polygon intersections.
4. Estimate canopy for each PFI block as:
   - `canopy_ac_est = Σ(UTC_AC × intersection_share_of_utc_block)`
   - `canopy_pct_land_est = canopy_ac_est / land_ac_est × 100`
5. Analyze relationship with distributions, scatterplot, Pearson and Spearman correlation, and quadrant classifications.
6. Export map-ready processed GeoJSON in `data/processed/`.

## Reproducibility

Run from repository root:

1. Execute notebook end-to-end:
   - `jupyter nbconvert --to notebook --execute --inplace notebooks/shady_streets_eda.ipynb`
2. Serve site locally (example):
   - `python -m http.server 8000`
3. Open:
   - `http://localhost:8000`

## Important limitations

- PFI is an index, not direct pedestrian behavior/experience.
- Canopy is not equivalent to sidewalk shade exposure.
- The two datasets do not share a common block identifier.
- Crosswalk results depend on spatial interpolation assumptions.
- Correlation is descriptive, not causal.
