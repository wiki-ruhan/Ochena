# Ochena: chat with a stranger

Ochena is a random stranger chat. You start with text. Voice calls, photos, videos and voice messages only work when the other person allows them.

## Features
**Meeting strangers**
- **Accounts or guest:** sign up with a unique username and password, or go as a guest with a name you choose. Your name stays the same on your device.
- **Matching:** gender (optional), purpose (Adda / Casual / Bored / Buddy Talking), "match me with" (Anyone / Male / Female) and up to 5 interests. A full-screen search screen shows while it looks.
- **Text first:** every match starts as a text chat with a typing indicator. Tap your own message to **Unsend** it for both people.
- **You control access:** "Calls", "Photos & media" and "Links" switches. Others can ask at most **2 times** per type.
- **Voice and video calls:** a call arrives as a request card with Accept / Decline and a soft chime; the caller hears a quiet ringback. Video calls go full screen, with camera on/off and front/back camera switching.
- **Photos, videos (up to 10 MB) and voice messages:** received media stays blurred until tapped, **view-once** photos disappear after one look, and nothing can be downloaded.
- **Links:** shown as a card with the website name, and Ochena asks before opening one.
- **Games and icebreakers:** Truth or Dare (take turns), Would You Rather (both pick, then compare) and icebreaker questions, all from the **+** menu.
- **Add a friend:** two people with accounts can add each other during a chat.
- **Safety:** an 18+ checkbox, rules, Report (3 reports from different people = 60-minute block), a spam guard, and a basic connection log (IP, device, network) described on `/privacy` and deleted after 90 days.

**Voice rooms (like HelloTalk)**
- Start a room with a name and topic (Adda, Music, Study, Language, Games, Casual) for up to 8 people, or browse and join open rooms.
- See who is speaking, mute yourself, and use the room's text chat. The host can remove people, and if the host leaves another person takes over.
- **Invite** shares a link (`/?room=…`) that opens straight into the room.

**Friends and saved chats**
- Friends list with online status and unread counts.
- Chats with friends are **saved** (only these). Unsend deletes a message for both, and removing a friend deletes the whole chat for both.

**Design:** porcelain, ink, bottle green and brass with deep muted gradients, Spectral headings and IBM Plex Sans text, dusty rose avatars for women, no emoji, smooth transitions, and a bottom tab bar on phones. English only.

## Run locally
```bash
npm install
npm start          # http://localhost:3000 — open 2 browser tabs to test
```
Without `DATABASE_URL`, accounts and logs are saved in the `./data` folder. Browsers only allow the mic on `https://` or `localhost`.

## Launch step by step

### 1. Put the code on GitHub
1. Create a free account at github.com. Then create a **New repository** called `ochena`. Choose **Private** so nobody copies your code.
2. Unzip this project. Use **Add file → Upload files** to drag in everything inside the `ochena` folder (`server.js`, `db.js`, `auth.js`, `package.json`, `package-lock.json`, `render.yaml`, `README.md`, `.gitignore` and the `public` folder). Press **Commit changes**.

### 2. Create a free database (for accounts and logs)
1. Sign up at neon.com, then create a project (choose a region near your users, for example Singapore).
2. Copy the **connection string**. It looks like `postgresql://user:pass@ep-xxx.aws.neon.tech/neondb?sslmode=require`.
3. The tables are created automatically the first time the server starts.

### 3. Get a free TURN server (so calls work on mobile data)
1. Sign up at metered.ca and open **TURN Server → Credentials**.
2. Copy the TURN URLs, the username and the password exactly as shown.

### 4. Deploy on Render
1. Sign up at render.com with GitHub.
2. Go to **New + → Web Service** and pick the `ochena` repo. Settings: Runtime **Node**, Build `npm install`, Start `npm start`.
3. Add these **Environment Variables**:
   | Key | Value |
   |---|---|
   | `DATABASE_URL` | the Neon connection string |
   | `SESSION_SECRET` | any long random text (keeps people logged in) |
   | `TURN_URL` | TURN URLs, comma-separated |
   | `TURN_USERNAME` | TURN username |
   | `TURN_CREDENTIAL` | TURN password |
4. Press **Create Web Service**. After 2–3 minutes you'll get a link like `https://ochena.onrender.com`.
5. Test it: open the link on your phone (mobile data) and on a laptop (Wi-Fi). Sign up on one, stay a guest on the other, then try chat, a call request, a call, a photo and a voice message.

**Free-plan note:** Render puts the app to sleep after 15 minutes with no visitors, and the next visitor waits about a minute. The $7/month Starter plan removes this. Upgrade before you promote the site.

### 5. (Optional) Your own domain
Buy a domain and add it under Render **Settings → Custom Domains**. Then add the DNS record it shows (Cloudflare's free plan works well).

### Updating later
Edit or upload changed files on GitHub. Render redeploys automatically.

## Environment variables
| Var | Purpose | Default |
|---|---|---|
| `PORT` | Port | `3000` |
| `DATABASE_URL` | Postgres for accounts + logs | uses `./data` files |
| `SESSION_SECRET` | Signs login tokens | random (local: saved in `./data`) |
| `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` | TURN relay for calls | none (STUN only) |
| `REPORT_BAN_THRESHOLD` | Distinct reports before a block | `3` |
| `BAN_MINUTES` | Block length | `60` |
| `LOG_RETENTION_DAYS` | How long connection logs are kept | `90` |

## Files
```
server.js           Matching, chat, permissions, calls, media relay, reports, account API
db.js               Postgres (DATABASE_URL) or local JSON storage
auth.js             Password hashing (scrypt) + login tokens
public/index.html   Home (guest / log in / sign up + options) and chat screen
public/style.css    Theme
public/app.js       Stranger chat, permissions, voice + video calls, media, links, games
public/rooms.js     Voice rooms (multi-person audio)
public/friends.js   Friends list and saved chats
public/privacy.html Privacy & rules page
render.yaml         Optional one-click Render setup
```

## Scaling notes
The live matching state is kept in memory, so run **one instance**. Media goes through the server (up to 10 MB each), so a busy site needs a plan with more bandwidth. To run several instances later, move the queue to Redis and use `@socket.io/redis-adapter`.
