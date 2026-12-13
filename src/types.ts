export interface Quiz {
  id: number;
  quiz_message_id: number;
  name: string;
  place: string | null;
  time: string | null;
  player_limit: number;
}

export interface Registration {
  telegram_id: number;
  player_name: string;
  player_username: string | null;
  status: "Join" | "Cancel";
  guests: number;
}

export interface Env {
  DB: D1Database;
  BOT_TOKEN: string;
  TG_SECRET: string;
  ADMIN_ID: string;
  TEAM_CHAT_ID: string;
}

export interface RegistrationInput {
  quizMessageId: number;
  telegramId: number;
  playerName: string;
  playerUsername: string | null;
}
