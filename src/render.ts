import type { Quiz, Registration } from "./types";
import { ru } from "./i18n/ru";

/** Same keyboard as the n8n workflow: join / decline, +1 / -1 guest. */
export const announcementKeyboard = {
  inline_keyboard: [
    [
      { text: ru.buttons.join, callback_data: "join" },
      { text: ru.buttons.decline, callback_data: "cancel" },
    ],
    [
      { text: ru.buttons.addGuest, callback_data: "+1" },
      { text: ru.buttons.removeGuest, callback_data: "-1" },
    ],
  ],
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** First message in the group: plain text, no HTML. */
export function buildAnnouncement(quiz: Pick<Quiz, "name" | "place" | "time">): string {
  return (
    ru.announcement.name +
    quiz.name +
    ru.announcement.place +
    (quiz.place ?? "") +
    ru.announcement.time +
    (quiz.time ?? "") +
    ru.announcement.players
  );
}

export interface PlayerStats {
  total: number;
  listHtml: string;
  declinedHtml: string;
}

/** Counts seats (player + guests) and builds the list rows. */
export function computePlayers(registrations: Registration[]): PlayerStats {
  let total = 0;
  const rows: string[] = [];
  const declined: string[] = [];

  for (const reg of registrations) {
    const name = (reg.player_name || ru.players.anonymous).trim();
    const guests = Number(reg.guests) || 0;
    const link = reg.telegram_id
      ? `<a href="tg://user?id=${reg.telegram_id}">${escapeHtml(name)}</a>`
      : `<b>${escapeHtml(name)}</b>`;

    if ((reg.status || "join").toLowerCase() === "cancel") {
      declined.push(`<s>${link}</s>`);
      continue;
    }

    total += 1 + guests;
    let row = `${rows.length + 1}. ${link}`;
    if (guests > 0) {
      row += ` (<b>+${guests}</b>)`;
    }
    rows.push(row);
  }

  return {
    total,
    listHtml: rows.join("\n"),
    declinedHtml: declined.join(", "),
  };
}

/** Updated message in the group / admin DM (HTML). */
export function buildUpdatedText(quiz: Quiz, stats: PlayerStats): string {
  let text = `${ru.updated.name}${escapeHtml(quiz.name ?? "")}\n`;
  text += `${ru.updated.place}${escapeHtml(quiz.place ?? "")}\n`;
  text += `${ru.updated.time}${escapeHtml(quiz.time ?? "")}\n\n`;
  text += `${ru.updated.players}${stats.listHtml || ru.updated.empty}\n\n`;
  text += ru.updated.total(stats.total, quiz.player_limit);

  if (stats.declinedHtml) {
    text += `\n\n${ru.updated.declined}\n${stats.declinedHtml}`;
  }

  return text;
}
