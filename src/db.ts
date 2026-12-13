import type { Quiz, Registration, RegistrationInput } from "./types";

export async function getQuiz(db: D1Database, messageId: number): Promise<Quiz | null> {
  return db
    .prepare(
      `SELECT id, quiz_message_id, name, place, time, player_limit
       FROM quizzes
       WHERE quiz_message_id = ?`,
    )
    .bind(messageId)
    .first<Quiz>();
}

export async function saveQuiz(
  db: D1Database,
  messageId: number,
  name: string,
  place: string,
  time: string,
  limit: number,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO quizzes (quiz_message_id, name, place, time, player_limit)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(quiz_message_id) DO UPDATE SET
         name = excluded.name,
         place = excluded.place,
         time = excluded.time,
         player_limit = excluded.player_limit`,
    )
    .bind(messageId, name, place, time, limit)
    .run();
}

export async function getRegistrations(
  db: D1Database,
  messageId: number,
): Promise<Registration[]> {
  const result = await db
    .prepare(
      `SELECT telegram_id, player_name, player_username, status, guests
       FROM registrations
       WHERE quiz_message_id = ?
       ORDER BY id`,
    )
    .bind(messageId)
    .all<Registration>();
  return result.results ?? [];
}

export async function seatsTaken(db: D1Database, messageId: number): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COALESCE(SUM(1 + guests), 0) AS total
       FROM registrations
       WHERE quiz_message_id = ? AND status = 'Join'`,
    )
    .bind(messageId)
    .first<{ total: number }>();
  return Number(row?.total ?? 0);
}

/**
 * A single atomic INSERT: lets a player in when they already have a Join row
 * or when total seats (1 + guests) is below the limit. Otherwise no row appears.
 */
export async function joinQuiz(
  db: D1Database,
  input: RegistrationInput,
): Promise<"joined" | "full"> {
  const result = await db
    .prepare(
      `INSERT INTO registrations
         (quiz_message_id, telegram_id, player_name, player_username, status, guests)
       SELECT ?, ?, ?, ?, 'Join', 0
       WHERE EXISTS (
           SELECT 1 FROM registrations
           WHERE quiz_message_id = ? AND telegram_id = ? AND status = 'Join'
         )
         OR (
           SELECT COALESCE(SUM(1 + guests), 0) FROM registrations
           WHERE quiz_message_id = ? AND status = 'Join'
         ) < (
           SELECT player_limit FROM quizzes WHERE quiz_message_id = ?
         )
       ON CONFLICT(quiz_message_id, telegram_id) DO UPDATE SET
         status = 'Join',
         player_name = excluded.player_name,
         player_username = excluded.player_username,
         updated_at = datetime('now')`,
    )
    .bind(
      input.quizMessageId,
      input.telegramId,
      input.playerName,
      input.playerUsername,
      input.quizMessageId,
      input.telegramId,
      input.quizMessageId,
      input.quizMessageId,
    )
    .run();

  return (result.meta?.changes ?? 0) > 0 ? "joined" : "full";
}

export async function cancelQuiz(
  db: D1Database,
  input: RegistrationInput,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO registrations
         (quiz_message_id, telegram_id, player_name, player_username, status, guests)
       VALUES (?, ?, ?, ?, 'Cancel', 0)
       ON CONFLICT(quiz_message_id, telegram_id) DO UPDATE SET
         status = 'Cancel',
         guests = 0,
         player_name = excluded.player_name,
         player_username = excluded.player_username,
         updated_at = datetime('now')`,
    )
    .bind(
      input.quizMessageId,
      input.telegramId,
      input.playerName,
      input.playerUsername,
    )
    .run();
}

export async function isJoined(
  db: D1Database,
  messageId: number,
  telegramId: number,
): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT status FROM registrations
       WHERE quiz_message_id = ? AND telegram_id = ?`,
    )
    .bind(messageId, telegramId)
    .first<{ status: string }>();
  return row?.status === "Join";
}

/** Atomically adds one guest without exceeding the seat limit. */
export async function addGuest(
  db: D1Database,
  messageId: number,
  telegramId: number,
): Promise<"ok" | "full" | "not_joined"> {
  if (!(await isJoined(db, messageId, telegramId))) {
    return "not_joined";
  }

  const result = await db
    .prepare(
      `UPDATE registrations
       SET guests = guests + 1, updated_at = datetime('now')
       WHERE quiz_message_id = ? AND telegram_id = ? AND status = 'Join'
         AND (
           SELECT COALESCE(SUM(1 + guests), 0) FROM registrations
           WHERE quiz_message_id = ? AND status = 'Join'
         ) < (
           SELECT player_limit FROM quizzes WHERE quiz_message_id = ?
         )`,
    )
    .bind(messageId, telegramId, messageId, messageId)
    .run();

  return (result.meta?.changes ?? 0) > 0 ? "ok" : "full";
}

/** Removes a guest but never goes below zero. */
export async function removeGuest(
  db: D1Database,
  messageId: number,
  telegramId: number,
): Promise<void> {
  await db
    .prepare(
      `UPDATE registrations
       SET guests = MAX(guests - 1, 0), updated_at = datetime('now')
       WHERE quiz_message_id = ? AND telegram_id = ?`,
    )
    .bind(messageId, telegramId)
    .run();
}
