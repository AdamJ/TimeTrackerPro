#!/usr/bin/env bash
# Replaces the app's data and accounts with a dump from dump.sh, read from stdin. All
# or nothing: if any of it fails, the database stays as it was.
set -euo pipefail

file="$(mktemp)"
trap 'rm -f "$file"' EXIT
cat > "$file"

if [ "$(head -n 1 "$file")" != "-- Timetraked data" ] ||
  [ "$(tail -n 1 "$file")" != "-- Timetraked data: complete" ]; then
  echo "This isn't a complete Timetraked backup. Nothing was changed." >&2
  exit 1
fi

{
  # Every table belongs to an account, so this empties them all.
  echo "DELETE FROM auth.users;"
  echo "SELECT format('TRUNCATE %I.%I', schemaname, tablename) FROM pg_tables WHERE schemaname = 'public' \\gexec"
  cat "$file"
  # Not in the dump. Auth can't read an account where these are NULL.
  echo "UPDATE auth.users SET confirmation_token = '', recovery_token = '', email_change_token_new = '', email_change = '';"
} | psql -X -q -v ON_ERROR_STOP=1 --single-transaction -o /dev/null

psql -X -c "SELECT (SELECT count(*) FROM auth.users) AS accounts,
  (SELECT count(*) FROM public.archived_days) AS archived_days,
  (SELECT count(*) FROM public.tasks) AS tasks,
  (SELECT count(*) FROM public.planned_tasks) AS board_tasks"
