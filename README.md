# Quizbot on Cloudflare Workers

A quiz-signup bot rewritten from the n8n workflow "Quiz signup". Stack: **Cloudflare Workers + grammY + D1**. It takes no RAM on the server — there is no code on the VPS.

## Features

- `/start_quiz "Name" "Time" "Place" "9"` in the admin DM — publishes an announcement to the team chat.
- Buttons under the announcement: join, decline, +1 guest, -1 guest.
- Seat limit (`player_limit`, default 9): join / +1 cannot exceed the limit; when it is full the bot shows an alert.
- After every click the group message is edited (HTML, `tg://user` links) and the current text is mirrored to the admin DM.
- Declined players are shown struck through in a separate block and do not take a seat.

All user-facing strings live in `src/i18n/ru.ts`.

## Requirements

- Node 20+ (tested on 24)
- a free Cloudflare account
- a bot token from @BotFather

## Running on a server

`localhost:8787` is only the address of the local wrangler dev server; it has
nothing to do with Telegram. The bot code never talks to localhost: the webhook
always points at the public URL of the Worker, which is passed to `set-webhook`
as `WORKER_URL` (usually `https://quizbot.<subdomain>.workers.dev`).

You can skip the local run entirely and deploy straight from the server — see
"Deployment". `set-webhook` now deliberately refuses to install a webhook on
localhost/127.0.0.1 or on a non-HTTPS address.

## Local run (optional)

Only needed if you want to run the bot before deploying. On a server without a
public URL Telegram cannot reach the webhook, so start a tunnel with wrangler
itself:

```bash
npm install
cp .dev.vars.example .dev.vars   # fill in BOT_TOKEN and TG_SECRET
npm run db:init:local
npm run dev:tunnel               # wrangler prints a public https://...trycloudflare.com
```

In another terminal pass the tunnel URL it printed:

```bash
WORKER_URL=https://<issued>.trycloudflare.com npm run set-webhook
```

Check without Telegram (run on the server, not in a browser):

```bash
curl -i http://127.0.0.1:8787/                     # 200 quizbot is alive
curl -i -X POST http://127.0.0.1:8787/tg/<secret>  # 403 without the secret header
```

## Server authentication (headless)

`wrangler deploy`, `d1` and `dev --tunnel` require a login. On a server without
a GUI, use the device flow — wrangler prints a link and a code that you can open
on your phone or laptop:

```bash
npx wrangler login --device
npx wrangler whoami      # should show the account
```

An alternative for CI/automation is an API token:

```bash
export CLOUDFLARE_API_TOKEN="..."   # dashboard -> My Profile -> API Tokens
export CLOUDFLARE_ACCOUNT_ID="..."  # visible in the dashboard URL / right panel
npx wrangler whoami
```

The token needs Workers (create/deploy) and D1 (create/query) permissions —
the easiest is the "Edit Cloudflare Workers" template or Workers + D1 → Edit.
`wrangler deploy --temporary` does not fit: it uses a temporary account without
your D1 and secrets.

## Deployment

All steps run on the server. The public URL (`*.workers.dev`) is issued by
Cloudflare — your computer and localhost are not part of this setup.

```bash
# 1. Create D1 and put the returned database_id into wrangler.jsonc
npx wrangler d1 create quizbot

# 2. Schema
npm run db:init:remote

# 3. History from the legacy n8n-postgres (optional)
python3 scripts/export_seed.py     # reads the n8n-postgres docker container -> seed.sql
npm run db:seed:remote

# 4. Secrets
npx wrangler secret put BOT_TOKEN
npx wrangler secret put TG_SECRET   # generate with: openssl rand -hex 32

# 5. Deploy
npm run deploy

# 6. Point the webhook at the Worker (replaces the n8n webhook automatically)
WORKER_URL=https://quizbot.<subdomain>.workers.dev npm run set-webhook
```

After testing in a staging group, disable the **"Quiz signup"** workflow in n8n.

## Variables

| Name | Where | Value |
|---|---|---|
| `ADMIN_ID` | `wrangler.jsonc` vars | `277237899` — who may create quizzes |
| `TEAM_CHAT_ID` | `wrangler.jsonc` vars | `-1003639446337` — where to publish |
| `BOT_TOKEN` | secret | bot token |
| `TG_SECRET` | secret | random string for `/tg/<secret>` and the Telegram header |

## How it works

- `src/index.ts` — Worker: checks the path and the `X-Telegram-Bot-Api-Secret-Token` header, then calls grammY.
- `src/bot.ts` — handlers for quiz creation and buttons.
- `src/db.ts` — all D1 SQL. `join` and `+1` are a single atomic `INSERT/UPDATE ... WHERE (SELECT SUM(...)) < limit`, so seats cannot be overbooked even with concurrent clicks.
- `src/render.ts` — message building and the player list, HTML escaping.
- `src/parse.ts` — `/start_quiz` argument parsing (order: name, time, place, limit).
- `src/i18n/ru.ts` — every user-facing string.

## Tests

```bash
npm test          # vitest: argument parsing and list rendering
npm run typecheck # tsc --noEmit
```

## Rolling back to n8n

A token has a single webhook. To switch back: disable and re-enable the "Quiz signup" workflow in n8n — the Telegram Trigger re-registers its webhook. Or call `setWebhook` again with the n8n URL.

## Changes compared to n8n

- Fixed the seat race (atomic SQL statements).
- No more `t.me/undefined` when a player has no username.
- Names are escaped for HTML (previously a `<` in a name broke the markup).
- The `message is not modified` error no longer breaks processing; it answers with the "status unchanged" message.
