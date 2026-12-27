# Displacement Tracking

A GIS web platform that imports field survey data on displaced people, checks its quality, stores it in PostGIS and shows it on an interactive map.

> **Synthetic data.** Every site, figure and survey record here is invented. Town names and approximate coordinates are real. This is an independent demonstration by Edmond Dondon. It is not an official product of Médecins Sans Frontières or any other organization, and it contains none of their data or code.

![Dashboard](docs/dashboard.png)

## Features

- **Survey import:** KoboToolbox/ODK-style CSV, loaded in one transaction. A file cannot be imported twice.
- **Quality checks:** missing or invalid fields, duplicates, GPS points outside the country, points far from the declared town, sites that moved, unusual household sizes and sudden population changes. Errors are rejected; warnings are kept for review.
- **Source traceability:** each figure links to its submission, file and line.
- **Spatial analysis (PostGIS):** sites within a radius, and concentrations of sites (DBSCAN clustering).
- **Dashboard:** a full-screen layout with a side menu, a short description and key finding for each view, filters, main figures and CSV export.
- **Views:** map, line, stacked area, heatmap, bar, horizontal bar, pie, histogram, box plot, scatter, sortable table and data quality log.

## Technology

TypeScript, Node.js, Express, PostgreSQL/PostGIS, Leaflet, Apache ECharts, Zod, Vitest, Docker, GitHub Actions.

## Run it

With Node.js 20 or later and no database to install (an embedded PostGIS runs in memory):

```bash
npm install
npm start          # http://localhost:3000
```

With Docker and a PostGIS server that keeps its data:

```bash
docker compose up --build
```

Import your own file into a PostGIS server (see `data/synthetic_survey.csv` for the columns):

```bash
DATABASE_URL=postgres://user:password@host:5432/displacement npm run import -- survey.csv
```

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostGIS server. Without it, the in-memory database is used. |
| `IMPORT_TOKEN` | Enables `POST /api/imports` with this bearer token. Off by default. |
| `LOAD_DEMO` | Set to `false` to start with an empty database. |
| `PORT` | Web port, 3000 by default. |

## API

| Endpoint | Result |
|---|---|
| `GET /api/sites?round=6&cause=flood&type=camp&admin1=Ouham` | Sites as GeoJSON |
| `GET /api/trend` | Totals by round (same filters, without `round`) |
| `GET /api/breakdown` | People by round, prefecture, cause and site type |
| `GET /api/nearby?lat=4.39&lon=18.56&km=25&round=6` | Sites within a radius, nearest first |
| `GET /api/clusters?round=6&km=25` | Concentrations of three or more sites |
| `GET /api/issues` | Quality log |
| `GET /api/export.csv?round=6` | Filtered data as CSV |
| `POST /api/imports?filename=x.csv` | Import a CSV (token required) |

## Development

```bash
npm test             # import rules, spatial queries and API
npm run typecheck
npm run data         # regenerate the synthetic survey file
```

## Limits

- The country check uses a bounding box, not the official border.
- There are no user accounts. Add authentication and a data-protection review before using real displacement data, which is sensitive.
- Background map tiles come from OpenStreetMap and need an internet connection.
- The basemap and prefecture names are for demonstration and imply no position on boundaries.
