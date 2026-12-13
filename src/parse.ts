import { ru } from "./i18n/ru";

export interface QuizArgs {
  name: string;
  time: string;
  place: string;
  limit: number;
}

/**
 * Parses the arguments of `/start_quiz "Name" "Time" "Place" "9"`.
 * Quote order: name, time, place, limit. Mirrors the n8n workflow.
 */
export function parseQuizArgs(text: string): QuizArgs {
  const parts = [...text.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const parsedLimit = Number.parseInt(parts[3] ?? "", 10);

  return {
    name: parts[0]?.trim() || ru.defaults.quizName,
    time: parts[1]?.trim() || ru.defaults.time,
    place: parts[2]?.trim() || ru.defaults.place,
    limit:
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? parsedLimit
        : ru.defaults.playerLimit,
  };
}
