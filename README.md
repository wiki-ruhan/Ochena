# Ochenaa

Letters, voice and text with people you have never met. Live at **https://www.ochenaa.com**.
Founder: Rownak Shahriar Ruhan, TriChokro Automotives. Co-founder: Nabil Fahad.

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
| **Chithi** | The heart of Ochenaa. Everyone with an account has a link, `ochenaa.com/@name`, and an inbox where anonymous letters are kept. Twenty drawn papers and four plain ones, four pens for Bangla and English, stamps and wax seals. The writer gives a nickname that the reader never gets. A wall of open letters for 7 days (by feeling and university), letters to one stranger or someone you met, letter pictures and a story card. |
| **Voice** | Ten subjects, each with its own colours, moving picture and questions. Share, listen or both: someone who wants to share meets a listener first. Same subject first, anyone after 12 seconds. Five minutes, longer if both want. The same by text. |
| **Chat** | Text first; calls, photos and links only with permission. Live texting, replies, edits, reactions, stickers, polls, vanish mode, swap contacts, themes, export as a picture. |
| **Games** | Five games the server referees (rickshaw race, catch the kite, river race, don't wake Dadu, where is the chithi) and the talk games. A game starts only when both say yes. |
| **Friends** | Everything allowed without asking. A permanent chat (words saved) or a disappearing one (gone a minute after reading). Photos, video and voice are never stored, no export. |
| **People** | People you met today, the online list (hide yourself any time; nobody is shown for 5 minutes after a chat), Ochenaa Meet (dating, `meet.js`). |
| **Rooms** | Voice (8) and video (4) rooms with a stage, waiting list, host tools, mentions and one shared YouTube song. |
| **Safety** | Block for a day or for good (also from the chat bar), report with a reason, snooze, dislike, 5 reports = 15 minutes out, rude words hidden in inboxes, helplines when someone writes about ending their life, `/privacy`. |
| **Accounts** | Optional. A username and password with a recovery code, or Google (only Google's account number is kept). Delete your account in Settings. |
| **Campus** | 16 universities and your own; meet someone from one first. MBTI and university show in the profile. |
| **Founder panel** | Live numbers, reports, blocks, announcement, feedback; the founder can take down any chithi. |

## Files
```
server.js            matching, chat, calls (signalling), rooms, open chithi, founder panel
letters.js           inboxes, private letters, people you met, blocks, contact swap, feedback
meet.js              Ochenaa Meet
db.js, auth.js       storage (Postgres, or JSON files in ./data without a database), passwords and logins
play.js              the five games: the server keeps the score; public/play.js draws them
public/lists.js      universities, MBTI, paper, pen and stamp names   <- add a university here
public/papers.js     the letter drawings, stamps, seals, letter pictures
public/motion.js     sheets you pull down, page movement (with motion.css)
public/topics.js     the voice subjects: words, colours, questions   <- edit this to change them
public/scenes.js     the moving picture for each subject
public/letters.js    writing and reading letters        public/spaces.js   open chithi, Feeling low
public/app.js        everything around a chat, random or with a friend
public/style.css     the look; public/v6.css is loaded last: colours of every theme, calls, typing box, games
public/cards.js      photo cards: the words (TEXTS) and the themes (CARDS)
deploy/              oracle-setup.sh, update.sh, open-ports.sh, backup.sh
```
After changing files in `public/`, raise the number in `CACHE` in `public/sw.js`.

## Settings (`.env`)
| Name | What it does |
|---|---|
| `DATABASE_URL` | Postgres. The installer sets it. |
| `SESSION_SECRET` | Signs logins. Without it everyone is logged out at every restart. |
| `PUBLIC_HOST` | `www.ochenaa.com` (visits to `ochenaa.com` move here) |
| `FOUNDER_USERNAMES`, `FOUNDER_PASSKEY` | Founder accounts. The passkey is only ever kept here. |
| `VIP_ACCOUNTS` | `Name:passkey:Title`, separated by commas. Change the passkey here and restart. |
| `GOOGLE_CLIENT_ID` | Turns on "Continue with Google". |
| `TURN_HOST`, `TURN_SECRET` | Your own call relay. |
| `VISITORS_BEFORE`, `MATCHES_BEFORE` | Real totals from an older server. They are added to what this one has counted. |
| `CHITHI_HOURS` (168), `REPORT_BAN_THRESHOLD` (5), `BAN_MINUTES` (15) | Optional. |

## Backups
`bash deploy/backup.sh` makes one now, in `~/ochena-backups` (14 days kept). Copy one to your own computer now and then: they live on the same server.

## Run on your computer
```bash
npm install
npm start      # http://localhost:3000, open two tabs
```

## Old Meet photos
Meet takes no photos any more. `bash deploy/drop-meet-photos.sh` saves a backup and then frees the space the old ones use.

## Google

`public/robots.txt`, `public/sitemap.xml` and the pages `/chithi`, `/voice`, `/chat` and `/campus` are what search engines read. People's own links (`/@name`) are marked `noindex`, and letters are never offered to search engines. After a big change to a page, change its date in `sitemap.xml`.
