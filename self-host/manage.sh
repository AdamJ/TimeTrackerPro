#!/usr/bin/env bash
# Setup and upkeep for the self-hosted app. See ../docs/SELF_HOSTING.md.
set -euo pipefail
cd "$(dirname "$0")"

usage() {
  cat <<'TEXT'
Usage: ./manage.sh <command>

  setup <address>         Write .env with new secrets, for example:
                          ./manage.sh setup mac-mini.tail1234.ts.net
  import-hosted           Replace the data here with the hosted Supabase project's
  add-user <email>        Add an account
  set-password <email>    Change an account's password
  backup                  Save a backup now
  restore <file.sql.gz>   Replace the data here with a backup
TEXT
}

fail() {
  echo "$*" >&2
  exit 1
}

in_db_tools() {
  docker compose --progress quiet run --rm --no-deps -T "$@"
}

base64url() {
  openssl base64 -A | tr '+/' '-_' | tr -d '='
}

# A Supabase token for the given role, signed with the JWT secret.
make_token() {
  local role="$1" secret="$2" seconds="$3" now body
  now="$(date +%s)"
  body="$(printf '{"alg":"HS256","typ":"JWT"}' | base64url).$(
    printf '{"role":"%s","iss":"supabase","iat":%s,"exp":%s}' "$role" "$now" "$((now + seconds))" | base64url
  )"
  printf '%s.%s' "$body" "$(printf '%s' "$body" | openssl dgst -sha256 -hmac "$secret" -binary | base64url)"
}

json_string() {
  printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e 's/^/"/' -e 's/$/"/'
}

read_new_password() {
  local again
  [ -t 0 ] || { IFS= read -r password; return; }
  read -rsp "New password: " password; echo
  read -rsp "Same password again: " again; echo
  [ "$password" = "$again" ] || fail "The passwords don't match. Nothing was changed."
}

confirm_replace() {
  local answer
  echo "This replaces everything in the self-hosted database. Close the app on every device first."
  read -rp "Type replace to go on: " answer
  [ "$answer" = "replace" ] || fail "Nothing was changed."
}

save_backup() {
  local file
  mkdir -p backups
  file="backups/$1-$(date +%F-%H%M%S).sql.gz"
  (umask 077 && in_db_tools backup bash /self-host/dump.sh </dev/null | gzip > "$file.part") || {
    rm -f "$file.part"
    fail "The backup failed."
  }
  mv "$file.part" "$file"
  echo "Saved self-host/$file"
}

case "${1:-}" in
  setup)
    host="${2:-}"
    host="${host#https://}"
    host="${host%/}"
    [ -n "$host" ] || fail "Give the Mac's Tailscale name: ./manage.sh setup mac-mini.tail1234.ts.net"
    [ ! -e .env ] || fail ".env already exists. Its secrets belong to your database, so edit it instead."
    jwt_secret="$(openssl rand -hex 32)"
    umask 077
    sed -e "s|^PUBLIC_URL=.*|PUBLIC_URL=https://$host|" \
      -e "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 24)|" \
      -e "s|^JWT_SECRET=.*|JWT_SECRET=$jwt_secret|" \
      -e "s|^ANON_KEY=.*|ANON_KEY=$(make_token anon "$jwt_secret" 315360000)|" \
      .env.example > .env
    echo "Wrote self-host/.env for https://$host. Next: docker compose up -d --build"
    ;;

  import-hosted)
    if [ -z "${SOURCE_DB_URL:-}" ]; then
      read -rsp "Hosted database connection string (session pooler, with the password): " SOURCE_DB_URL; echo
      export SOURCE_DB_URL
    fi
    mkdir -p backups
    file="backups/hosted-$(date +%F-%H%M%S).sql.gz"
    echo "Reading the hosted project (nothing is changed there)..."
    (umask 077 && in_db_tools -e SOURCE_DB_URL backup bash /self-host/dump.sh </dev/null | gzip > "$file.part") || {
      rm -f "$file.part"
      fail "Couldn't read the hosted project. Nothing was changed."
    }
    mv "$file.part" "$file"
    echo "Saved self-host/$file"
    exec ./manage.sh restore "$file"
    ;;

  add-user)
    [ -n "${2:-}" ] || fail "Give an email address."
    read_new_password
    # Auth's own createuser command leaves the account without a role, and then
    # the REST API refuses it, so this asks Auth's admin API instead.
    admin_token="$(make_token service_role "$(sed -n 's/^JWT_SECRET=//p' .env)" 60)"
    printf '{"email":%s,"password":%s,"email_confirm":true}' "$(json_string "$2")" "$(json_string "$password")" |
      ADMIN_TOKEN="$admin_token" in_db_tools -e ADMIN_TOKEN backup bash -c '
        response="$(curl -sS -w "\n%{http_code}" http://auth:9999/admin/users \
          -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" --data-binary @-)"
        [ "${response##*$'"'\\n'"'}" = 200 ] || { echo "Not added: $response" >&2; exit 1; }'
    echo "Added $2."
    ;;

  set-password)
    [ -n "${2:-}" ] || fail "Give an email address."
    read_new_password
    # Passed as a variable, so it isn't in any command line on the Mac.
    changed="$(
      NEW_PASSWORD="$password" in_db_tools -e NEW_PASSWORD backup \
        psql -X -q -At -v ON_ERROR_STOP=1 -v email="$2" -f - <<'SQL'
\getenv password NEW_PASSWORD
WITH changed AS (
  UPDATE auth.users
  SET encrypted_password = extensions.crypt(:'password', extensions.gen_salt('bf', 10)), updated_at = now()
  WHERE lower(email) = lower(:'email')
  RETURNING 1
)
SELECT count(*) FROM changed;
SQL
    )"
    [ "$changed" = "1" ] || fail "There is no account with that email."
    echo "Password changed."
    ;;

  backup)
    save_backup manual
    ;;

  restore)
    [ -f "${2:-}" ] || fail "Give a backup file, for example backups/timetraked-2027-01-15.sql.gz"
    gzip -t "$2"
    confirm_replace
    save_backup before-restore
    gunzip -c "$2" | in_db_tools backup bash /self-host/restore.sh
    ;;

  *)
    usage
    ;;
esac
