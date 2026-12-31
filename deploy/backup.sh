#!/usr/bin/env bash
# Saves the database to ~/ochena-backups and keeps 14 days.   --install : also do it every night at 4
set -euo pipefail
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DIR="$HOME/ochena-backups"
if [ "${1:-}" = "--install" ]; then
  LIST="$(crontab -l 2>/dev/null || true)"
  { printf '%s\n' "$LIST" | grep -v 'deploy/backup.sh' | grep -v '^$' || true
    echo "0 4 * * * /bin/bash $APP_DIR/deploy/backup.sh >/dev/null 2>&1"; } | crontab -
fi
mkdir -p "$DIR"; chmod 700 "$DIR"
URL="$(grep '^DATABASE_URL=' "$APP_DIR/.env" | cut -d= -f2-)"
FILE="$DIR/ochena-$(date +%F).sql.gz"
pg_dump "$URL" | gzip > "$FILE.part"
mv "$FILE.part" "$FILE"
find "$DIR" -name '*.sql.gz' -mtime +14 -delete
echo "Backup saved: $FILE"
