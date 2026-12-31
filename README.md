# Ochena (Oracle edition)

Everything in one free Oracle Cloud server: the website, the database (PostgreSQL), the call relay (coturn),
SSL, automatic restarts and daily database backups. Includes the founder panel (live numbers, reports,
blocking, announcements).

## Install on Oracle (Ubuntu 24.04, Ampere)
```
git clone https://github.com/wiki-ruhan/Ochena.git ochena
cd ochena
bash deploy/oracle-setup.sh
```
The script asks for your domain, an email and the founder passkey, then sets up everything.
You still need to: allow the ports in Oracle's Security List, and add the DNS records it prints.

## Update
```
bash deploy/update.sh
```

---

# Ochena — talk to someone new

Random stranger chat for adults 18+: text first, then voice or video calls only with permission. Live at **https://ochenaa.com**.

Created by Rownak Shahriar Ruhan, Founder, TriChokro Automotives.

## What's inside
| | |
|---|---|
| **Meeting people** | Guest or account, animal avatars, gender, purpose wheel, interests, personality, age and city. Online now list (folds open), tap anyone free to ask them. |
| **Chat** | Messenger-style screen, auto "Hi" on connect, live typing (they see each letter), love/fire/like/angry reactions, replies, edit, unsend, vanish mode, polls, stickers, voice typing, chat themes, export as one long picture. |
| **Calls** | Voice and video (720p, Opus with error correction, noise cancellation), shrink the call and keep texting, screen sharing on computers, ICE restart when the network changes. |
| **Rooms** | Voice (8) and video (4) rooms with a stage, waiting list and host tools; private rooms by link; room history. |
| **Chithi** | Open letters on the home page and their own tab; each stays 7 days; contact, report, delete. |
| **Spaces** | Liberal++ (18+, consent rules), Suvro zone (clean talk, vulgar words hidden), Radio, Games, Feeling down (asks everyone online for a listener; crisis numbers shown). |
| **Ochena Meet** | Dating with full profiles (photos, basics, passion + 2 questions, about, prompts, lifestyle, what you're looking for). Two sides that never see each other: **Suvro** (serious, clean words only) and **Lal** (18+, short-term). Unlimited Discover sorted by a match score, likes, matches (they become friends), and "Let's meet" proposals in the chat. Code: `meet.js` and `public/meet.js`. |
| **Founder** | Accounts in `FOUNDER_USERNAMES` with the `FOUNDER_PASSKEY` get a golden ring and glow, and can't be skipped with Next or Dislike (people can always end the chat or report). |
| **Safety** | Permissions per type, 5 reports = 15-minute ban, dislike = 5 minutes apart, rate limits, `/privacy`. |
| **App** | Installable web app (service worker), dark/light switch, six themes, Android and iPhone tuned. |

## Files
```
server.js      the server: matching, chat, calls (signalling), rooms, Chithi, Spaces
db.js          Postgres (DATABASE_URL) or JSON files in ./data when there is no database
auth.js        passwords (scrypt) and login tokens
public/        the website: index.html, style.css, app.js, rooms.js, friends.js, spaces.js, games.js, radio.js, sw.js
deploy/        nginx and pm2 files for a VPS
.env.example   every setting, with notes
```

## Run on your computer
```bash
npm install
cp .env.example .env      # fill in what you need; all optional locally
npm run start:env         # http://localhost:3000 (open two tabs to test)
```

## Settings
| Name | What it does |
|---|---|
| `DATABASE_URL` | Neon Postgres. Without it, data goes to `./data` (lost on Render restarts). |
| `SESSION_SECRET` | Signs login tokens. Long random text. |
| `PUBLIC_HOST` | `ochenaa.com`. Visits to the old onrender.com address redirect here. |
| `FOUNDER_USERNAMES` | `Ruhan,Founder` by default. |
| `FOUNDER_PASSKEY` | The founder passkey. Set it only in the host dashboard. |
| `METERED_API_KEY`, `METERED_DOMAIN` | Best way to make calls connect on mobile data: the server asks Metered for fresh relay servers on every call. |
| `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` | Fixed relay details, if you don't use the API key. Port 443 TCP/TLS is added automatically. |

## Put it on ochenaa.com (Render + Hostnin DNS)
1. Render → your service → **Settings → Custom Domains → Add** `ochenaa.com` (Render adds `www` too).
2. Hostnin → **Domains → ochenaa.com → DNS management** (or cPanel **Zone Editor** if the domain uses Hostnin hosting):
   - `A` record, host `@`, value `216.24.57.1`
   - `CNAME` record, host `www`, value `ochena-g695.onrender.com`
   - delete any other `A`, `AAAA` or `www` records for the domain
3. Back in Render, press **Verify**. The free https certificate follows in a few minutes.
4. Render → **Environment**: add `PUBLIC_HOST=ochenaa.com` and `FOUNDER_PASSKEY`.

## Or run it on a VPS (Hostnin VPS, or any Ubuntu server)
```bash
sudo apt install -y nodejs npm nginx certbot python3-certbot-nginx && sudo npm i -g pm2
git clone <your repo> ochena && cd ochena && npm install && cp .env.example .env && nano .env
pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup
sudo cp deploy/nginx-ochenaa.conf /etc/nginx/sites-available/ochenaa.conf
sudo ln -s /etc/nginx/sites-available/ochenaa.conf /etc/nginx/sites-enabled/ && sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d ochenaa.com -d www.ochenaa.com
```
Point the domain's `A` record at the VPS IP instead of Render's.

Shared cPanel hosting is not recommended: live chat needs WebSockets that stay open, and shared plans often cut them.

## Ochena Meet: still to connect
| What | Why | What you need |
|---|---|---|
| Sign in with Google | Real accounts only for Meet | A Google Cloud OAuth Client ID for `www.ochenaa.com`, saved in Render as `GOOGLE_CLIENT_ID` |
| Photo storage | Photos are now saved small (about 100 KB) inside the database | Later: Cloudflare R2, Google Cloud Storage or Cloudinary, for bigger photos and faster loading |
| Photo checks | Stop nude or fake photos | Later: an image moderation service, or manual review |
| Verified badge | Trust | Later: a selfie check or phone OTP |
| Notifications | "You have a new match" when the app is closed | Later: web push (VAPID keys) |
