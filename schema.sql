PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS quizzes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz_message_id INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  place TEXT,
  time TEXT,
  player_limit INTEGER DEFAULT 9,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz_message_id INTEGER NOT NULL,
  telegram_id INTEGER NOT NULL,
  player_name TEXT NOT NULL,
  player_username TEXT,
  status TEXT NOT NULL CHECK (status IN ('Join', 'Cancel')),
  guests INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  UNIQUE (quiz_message_id, telegram_id)
);

CREATE INDEX IF NOT EXISTS idx_quiz_message_id ON registrations (quiz_message_id);
CREATE INDEX IF NOT EXISTS idx_status ON registrations (quiz_message_id, status);
CREATE INDEX IF NOT EXISTS idx_telegram_id ON registrations (telegram_id);
