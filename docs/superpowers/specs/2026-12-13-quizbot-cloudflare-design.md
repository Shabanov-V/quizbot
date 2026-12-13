# Quizbot on Cloudflare Workers — design

**Date:** 2026-12-13
**Source:** n8n workflow "Quiz signup" (`wnqPnNhH8bY5tGBZ`, 31 nodes) + "Calculate registered users" (`T5v7cbpg7bgxncbK`)

## Goal

Move the quiz bot out of n8n so it stops costing ~495 MiB of RAM on the VPS (n8n 478 MiB + Postgres 16 MiB). Migrate it to Cloudflare Workers (0 MiB on the server) while preserving behavior and history.

## Decisions

| Question | Decision |
|---|---|
| Platform | Cloudflare Workers (TypeScript, grammY) |
| Database | Cloudflare D1 (SQLite), everything in one account |
| History | Migrated: 36 quizzes, 242 registrations |
| Scope | 1:1 behavior, except for the bug fixes below |
| Data | `quizzes`, `registrations` — same fields, `BIGINT` → `INTEGER`, `updated_at` in SQL instead of a trigger |

## Architecture

```
Telegram ──webhook──▶ Worker /tg/<secret>
                        │  X-Telegram-Bot-Api-Secret-Token
                        ├─ message  /start_quiz  (admin only, in a DM)
                        └─ callback join / cancel / +1 / -1
                        └─ D1
```

Secrets: `BOT_TOKEN`, `TG_SECRET`. Variables: `ADMIN_ID`, `TEAM_CHAT_ID`.

## Behavior

- `/start_quiz "Name" "Time" "Place" "Limit"` in the admin DM → an announcement in the team chat, the quiz is stored by `message_id`. Empty fields fall back to the localized defaults in `src/i18n/ru.ts`, default limit 9.
- `join`/`+1` — only when the sum of `1 + guests` over `status='Join'` is below the limit; otherwise an alert (`ru.bot.noSeats`) without editing the message.
- `cancel` — `status='Cancel', guests=0`.
- `-1` — `guests = MAX(guests-1, 0)`.
- After an action: the group message is edited (HTML), the text is mirrored to the admin DM, and the callback answers with `ru.bot.statusUpdated` / `ru.bot.statusUnchanged`.

## D1 schema

```sql
quizzes(id PK, quiz_message_id UNIQUE, name, place, time, player_limit, created_at)
registrations(id PK, quiz_message_id, telegram_id, player_name, player_username,
              status CHECK IN ('Join','Cancel'), guests, created_at, updated_at,
              UNIQUE(quiz_message_id, telegram_id))
```

## Atomicity

n8n did "count seats → insert". Under concurrent clicks that overbooks the limit. In D1, `join` is a single `INSERT ... SELECT ... WHERE (EXISTS ... OR SUM(...) < limit) ON CONFLICT DO UPDATE`, and `+1` is a single `UPDATE ... WHERE SUM(...) < limit`. Verified on local D1: a third player with a limit of 2 is rejected, and `+1` on a full roster is rejected.

## n8n bugs fixed

- Seat race (see above).
- `t.me/undefined` when the username is missing → `NULL`.
- A name containing `<` broke the HTML → now escaped.
- `message is not modified` → answered with `ru.bot.statusUnchanged` instead of crashing.

## Migration

`scripts/export_seed.py` reads `docker exec n8n-postgres psql ... COPY ... CSV` and generates `seed.sql` with `INSERT OR IGNORE` (preserving `id` and `quiz_message_id`). Import: `npm run db:seed:remote`. Verified locally: 36 / 242 rows.

## Deployment

`wrangler d1 create` → `schema.sql` → secrets → `wrangler deploy` → `set-webhook` (replaces the n8n webhook; there is one per token). Rollback — re-activate the n8n workflow.

## Out of scope

- The quizplease scraper and LLM extraction planned under `docs/`.
- Editing quiz fields from the bot.
- Waitlist, reminders, multiple admins.
