# Displacement Tracking

A GIS web platform that imports field survey data on displaced people, checks its quality, stores it in PostGIS and shows it on an interactive map.

> **Synthetic data.** Every site, figure and survey record here is invented. Town names and approximate coordinates are real. This is an independent demonstration by Edmond Dondon. It is not an official product of Médecins Sans Frontières or any other organization, and it contains none of their data or code.

![Dashboard with the side menu, filters, main figures and the line graph](docs/dashboard.png)

## The interface

The dashboard fills the window, so every graph is visible without scrolling the page.

| Area | Content |
|---|---|
| **Side menu** | One item for each view, grouped as Overview, Graphs and Models. |
| **Filters** | Round, prefecture, cause and site type, with a reset button and CSV export. |
| **Main figures** | Displaced people, change since the previous round, households and sites. |
| **Description** | To the left of each graph, on 40% of the width: what it shows, how to read it, and a key finding worked out from the current filters. Models also show how reliable they are. |
| **Graph** | The selected map, graph or model, on 60% of the width, or a table. Graphs show exact figures on hover. |

On phones, the graph comes first, followed by its description and the filters.

### Overview and graphs

| View | What it shows | Link |
|---|---|---|
| Map | Sites sized by population, sites near a point, concentrations | `#map` |
| Table | All sites, sortable by column | `#table` |
| Data quality | Rejected rows and rows to review, with their source line | `#quality` |
| Line | Displaced people by cause, all rounds | `#line` |
| Area | Displaced people by site type, all rounds | `#area` |
| Heatmap | Displaced people by prefecture and round | `#heat` |
| Bar | Displaced people by priority need | `#bar` |
| Horizontal bar | Displaced people by prefecture | `#barh` |
| Pie | Share of displaced people by cause | `#pie` |
| Histogram | Number of sites by population size | `#hist` |
| Box plot | Spread of site population by type | `#box` |
| Scatter | Households and people at each site | `#scatter` |

Add the link to the address to open a view directly, for example `http://localhost:3000/#heat`.

| Heatmap | Data quality |
|---|---|
| ![Heatmap of displaced people by prefecture and round](docs/heatmap.png) | ![Data quality log](docs/quality.png) |

The peak in round 5 is a deliberate error in the demo data: one site has a population ten times too high. The graphs make it visible and the data quality log flags it for review.

### Models

| Model | Method | How it is checked | Link |
|---|---|---|---|
| Linear regression | Least-squares line from households to people | R² | `#linreg` |
| Regression | Multiple regression on previous population, cause, site type and floods in the July to October rains | Learns from earlier rounds only, then predicts the selected round | `#regression` |
| Classification | Logistic regression: will a site grow by more than 5% in a round? | Tested on the latest rounds, which it has not seen | `#classification` |
| Forecasting | Holt's linear trend, next 3 rounds with an 80% range | Forecasts each of the last 4 rounds from the rounds before it | `#forecast` |

| Linear regression | Regression |
|---|---|
| ![Fitted line between households and people](docs/linear-regression.png) | ![Predicted against actual population](docs/regression.png) |
| **Classification** | **Forecasting** |
| ![Confusion matrix for site growth](docs/classification.png) | ![Forecast of displaced people for the next three rounds](docs/forecasting.png) |

- The models are written in TypeScript in `src/web/models.ts`, without a machine-learning library.
- The last three are compared with a simple method: repeating the previous round, or always giving the most common answer. The dashboard says so when the simple method is as good or better, which happens on the demo data for regression and forecasting in round 12.
- Population figures flagged for review are left out. For the forecast, gaps in a site's history are filled in, and a site that has not been reassessed keeps its last figure.
- The results describe patterns built into synthetic data. They say nothing about real displacement.

## Features

- **Survey import:** KoboToolbox/ODK-style CSV with commas or semicolons, loaded in one transaction. A file cannot be imported twice.
- **Quality checks:** missing or invalid fields, duplicates, GPS points outside the country, points far from the declared town, sites that moved, unusual household sizes and sudden population changes. Errors are rejected; warnings are kept for review.
- **Source traceability:** each figure links to its submission, file and line.
- **Spatial analysis (PostGIS):** sites within a radius, and concentrations of sites (DBSCAN clustering).

## Technology

TypeScript, Node.js, Express, PostgreSQL/PostGIS, Leaflet, Apache ECharts, Zod, Vitest, Docker, GitHub Actions.

## Run it

With Node.js 22 or later and no database to install (an embedded PostGIS runs in memory):

```bash
npm install
npm start          # http://localhost:3000
```

With Docker and a PostGIS server that keeps its data:

```bash
docker compose up --build
```

### Import a survey file

`data/example_survey_round13.xlsx` is an example to fill in, with a guide to each column. Save its `survey` sheet as **CSV UTF-8** before importing. `data/example_survey_round13.csv` is the same example, ready to import.

Into a PostGIS server:

```bash
DATABASE_URL=postgres://user:password@host:5432/displacement npm run import -- data/example_survey_round13.csv
```

Into the running demo, started with `IMPORT_TOKEN` set to `local-test`:

```bash
curl -X POST "http://localhost:3000/api/imports?filename=example_survey_round13.csv" \
  -H "Authorization: Bearer local-test" -H "Content-Type: text/csv" \
  --data-binary @data/example_survey_round13.csv
```

Without `DATABASE_URL`, imported data is lost when the app stops.

### Settings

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
| `GET /api/panel` | One row per site and round, used by the models |
| `GET /api/nearby?lat=4.39&lon=18.56&km=25&round=6` | Sites within a radius, nearest first |
| `GET /api/clusters?round=6&km=25` | Concentrations of three or more sites |
| `GET /api/issues` | Quality log |
| `GET /api/export.csv?round=6` | Filtered data as CSV |
| `POST /api/imports?filename=x.csv` | Import a CSV (token required) |

## Development

```bash
npm test             # import rules, spatial queries, chart calculations, models and API
npm run typecheck
npm run data         # regenerate the synthetic survey file
```

## Limits

- The country check uses a bounding box, not the official border.
- There are no user accounts. Add authentication and a data-protection review before using real displacement data, which is sensitive.
- The models are simple and use few variables. Do not use them for operational decisions without validation on real data.
- Background map tiles come from OpenStreetMap and need an internet connection.
- The basemap and prefecture names are for demonstration and imply no position on boundaries.
