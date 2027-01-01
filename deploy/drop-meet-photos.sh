#!/usr/bin/env bash
# Meet no longer takes photos. This frees the space the old ones still use: it saves a backup first, then removes them.
set -euo pipefail
cd "$(dirname "$0")/.."
bash deploy/backup.sh
URL="$(grep '^DATABASE_URL=' .env | cut -d= -f2-)"
psql "$URL" -c "update meet_profiles set data = jsonb_set(data, '{photos}', '[]'::jsonb) where jsonb_array_length(coalesce(data->'photos','[]'::jsonb)) > 0;" -c "vacuum full meet_profiles;"
echo "Old Meet photos removed."
