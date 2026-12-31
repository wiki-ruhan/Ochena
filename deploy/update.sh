#!/usr/bin/env bash
# Pull the newest code from GitHub and restart Ochena.
set -euo pipefail
cd "$(dirname "$0")/.."
git pull
npm install --omit=dev
pm2 restart ochena
echo "Updated."
