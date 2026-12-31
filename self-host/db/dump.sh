#!/usr/bin/env bash
# Prints the app's data and its accounts as SQL that restore.sh can load. Reads
# this database, or the one in SOURCE_DB_URL (the hosted project). Only reads.
set -euo pipefail

source=postgres
if [ -n "${SOURCE_DB_URL:-}" ]; then
  source="$SOURCE_DB_URL"
  unset PGHOST PGUSER PGPASSWORD
  # Encrypted, unless the address itself says otherwise.
  export PGSSLMODE=require
fi

# Only the columns every Auth version has, so a dump also loads into a newer or
# older one. Sessions are left out: everyone signs in again after a restore.
users="instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at"
identities="id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at"

copy_table() {
  echo "COPY $1 ($2) FROM stdin;"
  psql -X -q -v ON_ERROR_STOP=1 -d "$source" -c "COPY (SELECT $2 FROM $1) TO STDOUT"
  echo '\.'
  echo
}

echo "-- Timetraked data"
copy_table auth.users "$users"
copy_table auth.identities "$identities"
pg_dump --data-only --no-owner --no-privileges --schema=public -d "$source"
echo "-- Timetraked data: complete"
