CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS town (
  code   text PRIMARY KEY,
  name   text NOT NULL,
  admin1 text NOT NULL,
  geom   geometry(Point, 4326) NOT NULL
);

-- One row per imported file. The SHA-256 stops the same file being loaded twice.
CREATE TABLE IF NOT EXISTS import_batch (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_file   text NOT NULL,
  sha256        text NOT NULL UNIQUE,
  imported_at   timestamptz NOT NULL DEFAULT now(),
  rows_total    integer NOT NULL DEFAULT 0,
  rows_accepted integer NOT NULL DEFAULT 0,
  rows_rejected integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS site (
  code      text PRIMARY KEY,
  name      text NOT NULL,
  type      text NOT NULL CHECK (type IN ('camp', 'host_community', 'collective_centre')),
  town_code text NOT NULL REFERENCES town(code),
  geom      geometry(Point, 4326) NOT NULL
);
CREATE INDEX IF NOT EXISTS site_geom_idx ON site USING gist (geom);
CREATE INDEX IF NOT EXISTS site_geog_idx ON site USING gist ((geom::geography));

-- batch_id + source_row link every figure back to the line of the file it came from.
CREATE TABLE IF NOT EXISTS assessment (
  submission_id text PRIMARY KEY,
  site_code     text NOT NULL REFERENCES site(code),
  round         integer NOT NULL CHECK (round > 0),
  assessed_on   date NOT NULL,
  households    integer NOT NULL CHECK (households >= 0),
  individuals   integer NOT NULL CHECK (individuals >= 0),
  cause         text NOT NULL CHECK (cause IN ('conflict', 'flood', 'other')),
  priority_need text NOT NULL,
  batch_id      integer NOT NULL REFERENCES import_batch(id),
  source_row    integer NOT NULL,
  UNIQUE (site_code, round)
);
CREATE INDEX IF NOT EXISTS assessment_round_idx ON assessment (round);

CREATE TABLE IF NOT EXISTS quality_issue (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  batch_id      integer NOT NULL REFERENCES import_batch(id),
  source_row    integer NOT NULL,
  submission_id text,
  site_code     text,
  rule          text NOT NULL,
  severity      text NOT NULL CHECK (severity IN ('error', 'warning')),
  message       text NOT NULL
);
