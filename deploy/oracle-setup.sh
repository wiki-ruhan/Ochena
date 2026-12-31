#!/usr/bin/env bash
# Ochena on an Oracle Cloud free server (Ubuntu 24.04, Ampere ARM).
# Installs everything: Node, the database (PostgreSQL), the call relay (coturn), nginx, free SSL, pm2 and daily backups.
# Run from the project folder:  bash deploy/oracle-setup.sh
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$APP_DIR"
say() { printf '\n\033[1;35m==> %s\033[0m\n' "$*"; }

read -rp "Your domain (without www) [ochenaa.com]: " DOMAIN; DOMAIN=${DOMAIN:-ochenaa.com}
read -rp "Email for SSL notices: " EMAIL
if [ ! -f .env ]; then read -rsp "Founder passkey: " PASSKEY; echo; fi

say "1/8 Installing packages"
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y curl git openssl nginx postgresql coturn certbot python3-certbot-nginx iptables-persistent
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
command -v pm2 >/dev/null || sudo npm install -g pm2

say "2/8 Opening ports on this server (Oracle's Security List must allow them too)"
for p in 80 443 3478 5349; do
  sudo iptables -C INPUT -p tcp --dport "$p" -j ACCEPT 2>/dev/null || sudo iptables -I INPUT 6 -p tcp --dport "$p" -j ACCEPT
done
for p in 3478 5349; do
  sudo iptables -C INPUT -p udp --dport "$p" -j ACCEPT 2>/dev/null || sudo iptables -I INPUT 6 -p udp --dport "$p" -j ACCEPT
done
sudo iptables -C INPUT -p udp --dport 50000:50999 -j ACCEPT 2>/dev/null || sudo iptables -I INPUT 6 -p udp --dport 50000:50999 -j ACCEPT
sudo netfilter-persistent save

say "3/8 Settings (.env)"
if [ -f .env ]; then
  echo ".env already exists: keeping it."
  DB_URL=$(grep '^DATABASE_URL=' .env | cut -d= -f2-)
  TURN_SECRET=$(grep '^TURN_SECRET=' .env | cut -d= -f2-)
  DBPASS=$(echo "$DB_URL" | sed -E 's#.*://[^:]+:([^@]+)@.*#\1#')
else
  DBPASS=$(openssl rand -hex 16)
  TURN_SECRET=$(openssl rand -hex 24)
  cat > .env <<EOF
PORT=3000
PUBLIC_HOST=www.$DOMAIN
FOUNDER_USERNAMES=Ruhan,Founder
FOUNDER_PASSKEY=$PASSKEY
DATABASE_URL=postgres://ochena:$DBPASS@127.0.0.1:5432/ochena
TURN_HOST=turn.$DOMAIN
TURN_SECRET=$TURN_SECRET
EOF
  chmod 600 .env
fi

say "4/8 Database (PostgreSQL on this server)"
sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname='ochena'" | grep -q 1 \
  || sudo -u postgres psql -c "CREATE ROLE ochena LOGIN PASSWORD '$DBPASS'"
sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='ochena'" | grep -q 1 \
  || sudo -u postgres createdb -O ochena ochena

say "5/8 Call relay (coturn)"
PUBLIC_IP=$(curl -fs https://api.ipify.org || curl -fs https://ifconfig.me)
PRIVATE_IP=$(hostname -I | awk '{print $1}')
sudo mkdir -p /etc/coturn
sudo tee /etc/turnserver.conf >/dev/null <<EOF
listening-port=3478
tls-listening-port=5349
listening-ip=$PRIVATE_IP
relay-ip=$PRIVATE_IP
external-ip=$PUBLIC_IP/$PRIVATE_IP
min-port=50000
max-port=50999
fingerprint
use-auth-secret
static-auth-secret=$TURN_SECRET
realm=$DOMAIN
total-quota=400
user-quota=12
stale-nonce=600
no-multicast-peers
no-cli
cert=/etc/coturn/fullchain.pem
pkey=/etc/coturn/privkey.pem
denied-peer-ip=0.0.0.0-0.255.255.255
denied-peer-ip=10.0.0.0-10.255.255.255
denied-peer-ip=127.0.0.0-127.255.255.255
denied-peer-ip=169.254.0.0-169.254.255.255
denied-peer-ip=172.16.0.0-172.31.255.255
denied-peer-ip=192.168.0.0-192.168.255.255
EOF
[ -f /etc/default/coturn ] && sudo sed -i 's/^#\?TURNSERVER_ENABLED=.*/TURNSERVER_ENABLED=1/' /etc/default/coturn
sudo systemctl enable coturn
sudo systemctl restart coturn || true   # TLS starts once the SSL certificate exists (step 8)

say "6/8 Website (nginx)"
sudo tee /etc/nginx/sites-available/ochena.conf >/dev/null <<EOF
server {
  listen 80;
  server_name $DOMAIN www.$DOMAIN turn.$DOMAIN;
  client_max_body_size 12m;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade \$http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_read_timeout 3600s;
  }
}
EOF
sudo ln -sf /etc/nginx/sites-available/ochena.conf /etc/nginx/sites-enabled/ochena.conf
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

say "7/8 Starting Ochena"
npm install --omit=dev
pm2 delete ochena >/dev/null 2>&1 || true
pm2 start deploy/ecosystem.config.cjs
pm2 save
sudo env PATH="$PATH" pm2 startup systemd -u "$USER" --hp "$HOME" >/dev/null

# daily database backup at 04:00, last 14 kept
mkdir -p "$HOME/ochena-backups"
( crontab -l 2>/dev/null | grep -v ochena-backups; \
  echo "0 4 * * * pg_dump 'postgres://ochena:$DBPASS@127.0.0.1:5432/ochena' | gzip > \$HOME/ochena-backups/ochena-\$(date +\\%F).sql.gz && find \$HOME/ochena-backups -name '*.sql.gz' -mtime +14 -delete" ) | crontab -

say "8/8 Free SSL (needs the DNS records to point here already)"
sudo mkdir -p /etc/letsencrypt/renewal-hooks/deploy
sudo tee /etc/letsencrypt/renewal-hooks/deploy/coturn.sh >/dev/null <<EOF
#!/bin/sh
cp /etc/letsencrypt/live/$DOMAIN/fullchain.pem /etc/coturn/fullchain.pem
cp /etc/letsencrypt/live/$DOMAIN/privkey.pem /etc/coturn/privkey.pem
chown turnserver:turnserver /etc/coturn/*.pem 2>/dev/null || true
systemctl restart coturn
EOF
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/coturn.sh
if sudo certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" -d "turn.$DOMAIN" --non-interactive --agree-tos -m "$EMAIL" --redirect; then
  sudo /etc/letsencrypt/renewal-hooks/deploy/coturn.sh
  SSL_OK=1
else
  SSL_OK=0
fi

echo
echo "------------------------------------------------------------"
echo " Ochena is running.  Server IP: $PUBLIC_IP"
echo " DNS records you need (at Hostnin or Cloudflare):"
echo "   A  @     $PUBLIC_IP"
echo "   A  www   $PUBLIC_IP"
echo "   A  turn  $PUBLIC_IP   (if you use Cloudflare: grey cloud / DNS only)"
echo " Oracle Security List must allow:"
echo "   TCP 80, 443, 3478, 5349   UDP 3478, 5349, 50000-50999"
if [ "$SSL_OK" = 0 ]; then
  echo " SSL was NOT set up yet (DNS not ready). When it is, run:"
  echo "   sudo certbot --nginx -d $DOMAIN -d www.$DOMAIN -d turn.$DOMAIN --redirect && sudo /etc/letsencrypt/renewal-hooks/deploy/coturn.sh"
fi
echo " Logs: pm2 logs ochena     Update: bash deploy/update.sh"
echo "------------------------------------------------------------"
