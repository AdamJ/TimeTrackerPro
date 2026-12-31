#!/usr/bin/env bash
# Backs up at start and then every hour into the same day's file, so the newest
# file is at most an hour old. Files older than BACKUP_DAYS are deleted, but
# only after a backup has worked.
set -uo pipefail
umask 077

while true; do
  file="/backups/timetraked-$(date +%F).sql.gz"
  if bash /self-host/dump.sh | gzip > "$file.part"; then
    mv "$file.part" "$file"
    find /backups -name 'timetraked-*.sql.gz' -mtime "+${BACKUP_DAYS:-30}" -delete
    echo "$(date '+%F %R') saved $(basename "$file")"
  else
    rm -f "$file.part"
    echo "$(date '+%F %R') BACKUP FAILED, trying again in an hour" >&2
  fi
  sleep 3600 &
  wait $!
done
