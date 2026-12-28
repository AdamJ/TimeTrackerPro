#!/usr/bin/env bash
# Applies the repository's SQL files that this database hasn't had yet, each in
# one transaction, and remembers them. Never touches the hosted project.
set -euo pipefail

# Leaves out "already exists, skipping" notices.
export PGOPTIONS="-c client_min_messages=warning"

sql() { psql -X -q -v ON_ERROR_STOP=1 "$@"; }

sql <<'SQL'
CREATE SCHEMA IF NOT EXISTS self_host;
CREATE TABLE IF NOT EXISTS self_host.applied_files (
  name text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);
SQL

apply() {
  local file="$1" name="$2"
  if [ "$(sql -At -v name="$name" <<<"SELECT count(*) FROM self_host.applied_files WHERE name = :'name';")" = "1" ]; then
    return
  fi
  echo "Applying $name"
  sql --single-transaction -v name="$name" -f "$file" -f - <<<"INSERT INTO self_host.applied_files (name) VALUES (:'name');"
}

apply /supabase/schema.sql schema.sql

for file in /supabase/migrations/*.sql; do
  name="$(basename "$file")"
  # schema.sql already has the clients table and the same policies, so this one
  # would fail on "policy already exists".
  [ "$name" = "20260530_clients.sql" ] && continue
  apply "$file" "$name"
done

apply /self-host/planned-task-time.sql self-host/planned-task-time.sql

# Signed-in people get the tables (Row Level Security limits them to their own
# rows). Nothing in the app reads them signed out. Then the REST API is told to
# look at the tables again.
sql <<'SQL'
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
NOTIFY pgrst, 'reload schema';
SQL

echo "Schema is up to date"
