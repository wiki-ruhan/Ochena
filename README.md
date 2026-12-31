# Ochena

Letters, voice and text with people you have never met. For adults 18+. Live at **https://www.ochenaa.com**.
Created by Rownak Shahriar Ruhan, Founder, TriChokro Automotives.

Everything runs on one Oracle Cloud server: the website, the database (PostgreSQL), the call relay (coturn), SSL, restarts and nightly backups.

## Install (Ubuntu)
```
git clone https://github.com/wiki-ruhan/Ochena.git ochena
cd ochena
bash deploy/oracle-setup.sh
```
It asks for your domain, an email and the founder passkey. You still allow the ports in Oracle's Security List and add the DNS records it prints.

## Update
```
cd ~/ochena && git checkout -- . && git pull && bash deploy/update.sh
```

## What's inside
| | |
|---|---|
| **Chithi** | The heart of Ochena. Open letters for 7 days, written or spoken (60 s), on four papers, with reactions, replies, saving and share links. Private letters to one stranger or to someone you met today, now, tonight or tomorrow morning; kept 30 days. |
| **Voice** | Ten subjects, each with its own colours, moving picture and questions. Share, listen or both: someone who wants to share meets a listener first. Same subject first, anyone after 12 seconds. Five minutes, longer if both want. The same by text. |
| **Chat** | Text first; calls, photos and links only with permission. Replies, edits, reactions, stickers, polls, vanish mode, Truth or Dare, Would you rather, live tic-tac-toe, swap contacts, themes, export as a picture. |
| **People** | Friends with saved chats, people you met today, Online now, Ochena Meet (dating, `meet.js`). |
| **Rooms** | Voice (8) and video (4) rooms with a stage, waiting list, host tools, mentions and one shared YouTube song. |
| **Safety** | Block, report with a reason, snooze, dislike, 5 reports = 15 minutes out, helplines when someone writes about ending their life, `/privacy`. |
| **Accounts** | Optional. Recovery code instead of email or phone. Delete your account in Settings. |
| **Founder panel** | Live numbers, reports, blocks, announcement, feedback; the founder can take down any chithi. |

## Files
```
server.js            matching, chat, calls (signalling), rooms, open chithi, founder panel
letters.js           private letters, people you met, blocks, contact swap, feedback
meet.js              Ochena Meet
db.js, auth.js       storage (Postgres, or JSON files in ./data without a database), passwords and logins
public/topics.js     the voice subjects: words, colours, questions   <- edit this to change them
public/scenes.js     the moving picture for each subject
public/letters.js    writing and reading letters        public/spaces.js   open chithi, Feeling low
public/app.js        everything around a chat           public/style.css   the look
deploy/              oracle-setup.sh, update.sh, open-ports.sh, backup.sh
```
After changing files in `public/`, raise the number in `CACHE` in `public/sw.js`.

## Settings (`.env`)
| Name | What it does |
|---|---|
| `DATABASE_URL` | Postgres. The installer sets it. |
| `SESSION_SECRET` | Signs logins. Without it everyone is logged out at every restart. |
| `PUBLIC_HOST` | `www.ochenaa.com` |
| `FOUNDER_USERNAMES`, `FOUNDER_PASSKEY` | Founder accounts. The passkey is only ever kept here. |
| `TURN_HOST`, `TURN_SECRET` | Your own call relay. |
| `CHITHI_HOURS` (168), `REPORT_BAN_THRESHOLD` (5), `BAN_MINUTES` (15) | Optional. |

## Backups
`bash deploy/backup.sh` makes one now, in `~/ochena-backups` (14 days kept). Copy one to your own computer now and then: they live on the same server.

## Run on your computer
```bash
npm install
npm start      # http://localhost:3000, open two tabs
```
