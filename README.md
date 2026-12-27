# Displacement Tracking

**English** | [Français](README.fr.md)

> **Available in English and French.** The whole application and this documentation exist in both languages. / **Disponible en français et en anglais :** voir [README.fr.md](README.fr.md).

A GIS web platform that imports field survey data on displaced people, checks its quality, stores it in PostGIS and shows it on an interactive dashboard, with user accounts and privileges.

> **Synthetic data.** Every site, figure and survey record here is invented. Town names and approximate coordinates are real. This is an independent demonstration by Edmond Dondon. It is not an official product of Médecins Sans Frontières or any other organization, and it contains none of their data or code.

![Dashboard in English with the line graph](docs/dashboard.png)

## Run it

With Node.js 22 or later and no database to install:

```bash
npm install
npm start          # http://localhost:3000
```

Data and accounts are kept in the `.localdb` folder. To start again from the demo data, stop the application and delete that folder.

With Docker and a PostGIS server:

```bash
docker compose up --build
```

## Log in

| Username | Password |
|---|---|
| `admin` | `admin` |

> **Change this password first.** It is public, so anyone who can reach the application could use it. The application shows a warning until you change it with **Change password**. To set another password from the first start, use the `ADMIN_PASSWORD` variable.

![Login page](docs/login.png)

## English and French

Use **English | Français** on the login page or at the top of the dashboard. The menu, descriptions, graphs, findings, messages, numbers and dates all change. The choice is remembered in the browser; on the first visit, the application follows the browser's language. Site names and imported files stay as they were entered, and the exported CSV keeps its English column names.

| English | Français |
|---|---|
| ![Forecast in English](docs/forecasting.png) | ![Forecast in French](docs/forecasting-fr.png) |

## Users and privileges

An administrator creates accounts in **Users**, with a username, a password and these privileges:

| Privilege | What it allows |
|---|---|
| **Read** | View every page and export CSV |
| **Write** | Import survey files |
| **Update** | Edit the figures of a site |
| **Delete** | Delete the figures of a site |
| **Administrator** | Everything above, and manage users |

Write, Update and Delete need Read. The server checks privileges on every request, and a change applies at once. Imports, edits and deletions are recorded with the user, the time and the old figures.

![Users and privileges](docs/users.png)

## The interface

| Area | Content |
|---|---|
| **Side menu** | One item for each view: Overview, Graphs, Models and Administration |
| **Top bar** | Language, account and log out |
| **Filters** | Round, prefecture, cause and site type, with reset, CSV export and CSV import |
| **Main figures** | Displaced people, change since the previous round, households and sites |
| **Description** | To the left of each graph, on 40% of the width: what it shows, how to read it and a key finding from the current filters |
| **Graph** | On 60% of the width, with exact figures on hover |

| View | What it shows | Link |
|---|---|---|
| Map | Sites sized by population, sites near a point, concentrations | `#map` |
| Table | All sites, sortable by column, with edit and delete for authorised users | `#table` |
| Data quality | Rejected rows, rows to review, and the log of changes | `#quality` |
| Line | Displaced people by cause, all rounds | `#line` |
| Area | Displaced people by site type, all rounds | `#area` |
| Heatmap | Displaced people by prefecture and round | `#heat` |
| Bar | Displaced people by priority need | `#bar` |
| Horizontal bar | Displaced people by prefecture | `#barh` |
| Pie | Share of displaced people by cause | `#pie` |
| Histogram | Number of sites by population size | `#hist` |
| Box plot | Spread of site population by type | `#box` |
| Scatter | Households and people at each site | `#scatter` |
| Linear regression | Line from households to people, checked with R² | `#linreg` |
| Regression | Predicts the selected round from earlier rounds only | `#regression` |
| Classification | Will a site grow by more than 5%? Tested on rounds it has not seen | `#classification` |
| Forecasting | Next 3 rounds with an 80% range (Holt's method) | `#forecast` |
| Users | Accounts and privileges (administrators only) | `#users` |

Add the link to the address to open a view directly, for example `http://localhost:3000/#heat`.

| Heatmap | Data quality |
|---|---|
| ![Heatmap](docs/heatmap.png) | ![Data quality log](docs/quality.png) |
| **Linear regression** | **Classification** |
| ![Linear regression](docs/linear-regression.png) | ![Classification](docs/classification.png) |

The peak in round 5 is a deliberate error in the demo data: one site has a population ten times too high. A user with the Update privilege can correct it, and the quality checks are then worked out again.

## Models

- They are written in TypeScript in `src/web/models.ts`, without a machine-learning library.
- Regression, classification and forecasting are compared with a simple method: repeating the previous round, or always giving the most common answer. The dashboard says so when the simple method is as good or better, which happens on the demo data for regression and forecasting in round 12.
- Figures flagged for review are left out. For the forecast, gaps in a site's history are filled in, and a site that has not been reassessed keeps its last figure.
- The results describe patterns built into synthetic data. They say nothing about real displacement.

## Import a survey file

Log in with the Write privilege and select **Import CSV**. To try it, use `data/example_survey_round13.csv`. To enter your own data, fill in `data/example_survey_round13.xlsx`, which has a guide to each column, and save its `survey` sheet as **CSV UTF-8**. Commas and semicolons are both accepted, and a file cannot be imported twice.

The quality checks cover missing or invalid fields, duplicates, GPS points outside the country or far from the declared town, sites that moved, unusual household sizes and sudden population changes. Errors are rejected; warnings are kept for review. Each figure links to its file and line.

From the command line, into a PostGIS server:

```bash
DATABASE_URL=postgres://user:password@host:5432/displacement npm run import -- survey.csv
```

## Settings

| Variable | Purpose |
|---|---|
| `ADMIN_PASSWORD` | Password of the first `admin` account. Used only when no account exists. |
| `DATABASE_URL` | PostGIS server. Without it, an embedded PostGIS in `.localdb` is used. |
| `DATA_DIR` | Another folder for the embedded database |
| `HOST` | `127.0.0.1` by default: only this computer can connect |
| `PORT` | 3000 by default |
| `COOKIE_SECURE` | Set to `true` when the application is served over HTTPS |
| `LOAD_DEMO` | Set to `false` to start with an empty database |

## Security

- Passwords are stored as salted scrypt hashes, and sessions as hashes. A session ends after 8 hours.
- The session cookie cannot be read by scripts, and requests from other websites are refused.
- After 10 wrong passwords, a username is blocked for 15 minutes from that address.
- Before opening the application to a network, change the default password, serve it over HTTPS and set `COOKIE_SECURE=true`. Real displacement data is sensitive and also needs a data-protection review.

## Technology

TypeScript, Node.js, Express, PostgreSQL/PostGIS, Leaflet, Apache ECharts, Zod, Vitest, Docker, GitHub Actions.

```bash
npm test             # imports, quality checks, accounts, privileges, models and API
npm run typecheck    # also refuses a text that is missing in French
npm run data         # regenerate the synthetic survey file
```

## Limits

- The country check uses a bounding box, not the official border.
- The models are simple and use few variables. Do not use them for operational decisions without validation on real data.
- Background map tiles come from OpenStreetMap and need an internet connection.
- The basemap and prefecture names are for demonstration and imply no position on boundaries.
