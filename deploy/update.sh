#!/usr/bin/env bash
# Pull the newest code from GitHub and restart Ochenaa. Also repairs settings that older versions of the installer missed.
set -euo pipefail
cd "$(dirname "$0")/.."
git checkout -- package-lock.json 2>/dev/null || true
git pull
npm install --omit=dev --no-audit --no-fund
# keeps people logged in after a restart; STATS_SALT keeps the visitor count and everyone's own chithi as they were
if ! grep -q '^SESSION_SECRET=' .env; then
  printf '\nSTATS_SALT=ochena-local\nSESSION_SECRET=%s\n' "$(openssl rand -hex 32)" >> .env
fi
bash deploy/open-ports.sh
# take visitors' addresses from nginx only, so nobody can fake one
CONF=/etc/nginx/sites-available/ochena.conf
if [ -f "$CONF" ] && grep -q 'proxy_add_x_forwarded_for' "$CONF"; then
  sudo sed -i 's/\$proxy_add_x_forwarded_for/$remote_addr/' "$CONF"
  sudo nginx -t && sudo systemctl reload nginx
fi
crontab -l 2>/dev/null | grep -q 'deploy/backup.sh' || bash deploy/backup.sh --install
pm2 delete ochena >/dev/null 2>&1 || true
pm2 start deploy/ecosystem.config.cjs
pm2 save
echo "Updated."
