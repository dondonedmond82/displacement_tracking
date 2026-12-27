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

-- Values behind each message, so that the page can write it in French or English.
ALTER TABLE quality_issue ADD COLUMN IF NOT EXISTS params jsonb;

CREATE TABLE IF NOT EXISTS app_user (
  id               integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username         text NOT NULL,
  password_hash    text NOT NULL,
  default_password boolean NOT NULL DEFAULT false,
  can_read         boolean NOT NULL DEFAULT true,
  can_write        boolean NOT NULL DEFAULT false,
  can_update       boolean NOT NULL DEFAULT false,
  can_delete       boolean NOT NULL DEFAULT false,
  is_admin         boolean NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS app_user_name_idx ON app_user (lower(username));

-- Only a hash of the session token is stored: a copy of the database does not give access.
CREATE TABLE IF NOT EXISTS user_session (
  token_hash text PRIMARY KEY,
  user_id    integer NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

-- Who changed which figure, and what it was before.
CREATE TABLE IF NOT EXISTS change_log (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  changed_at timestamptz NOT NULL DEFAULT now(),
  username   text NOT NULL,
  action     text NOT NULL CHECK (action IN ('import', 'update', 'delete')),
  subject    text NOT NULL,
  round      integer,
  before     jsonb,
  after      jsonb
);
