import { Bot } from "grammy";
import type { Env, RegistrationInput } from "./types";
import { parseQuizArgs } from "./parse";
import {
  announcementKeyboard,
  buildAnnouncement,
  buildUpdatedText,
  computePlayers,
} from "./render";
import {
  addGuest,
  cancelQuiz,
  getQuiz,
  getRegistrations,
  joinQuiz,
  removeGuest,
  saveQuiz,
} from "./db";
import { ru } from "./i18n/ru";

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function createBot(env: Env): Bot {
  const bot = new Bot(env.BOT_TOKEN);
  const adminId = Number(env.ADMIN_ID);
  const teamChatId = env.TEAM_CHAT_ID;

  // Quiz creation: admin only, in a private chat (mirrors Switch1 in n8n).
  bot.command("start_quiz", async (ctx) => {
    if (ctx.chat?.type !== "private" || ctx.chat.id !== adminId) return;

    const args = parseQuizArgs(ctx.message?.text ?? "");
    const message = await ctx.api.sendMessage(teamChatId, buildAnnouncement(args), {
      reply_markup: announcementKeyboard,
    });

    await saveQuiz(
      env.DB,
      message.message_id,
      args.name,
      args.place,
      args.time,
      args.limit,
    );

    await ctx.reply(ru.bot.quizCreated(args.name));
  });

  // Buttons under the announcement.
  bot.callbackQuery(/^(join|cancel|\+1|-1)$/, async (ctx) => {
    const data = ctx.callbackQuery.data;
    const message = ctx.callbackQuery.message;
    if (!message) {
      await ctx.answerCallbackQuery();
      return;
    }

    const messageId = message.message_id;
    const chatId = message.chat.id;
    const from = ctx.callbackQuery.from;

    const quiz = await getQuiz(env.DB, messageId);
    if (!quiz) {
      await ctx.answerCallbackQuery({ text: ru.bot.quizNotFound, show_alert: true });
      return;
    }

    const input: RegistrationInput = {
      quizMessageId: messageId,
      telegramId: from.id,
      playerName: [from.first_name, from.last_name].filter(Boolean).join(" ").trim(),
      // n8n produced "t.me/undefined"; keep it empty when there is no username.
      playerUsername: from.username ? `t.me/${from.username}` : null,
    };

    if (data === "join") {
      const result = await joinQuiz(env.DB, input);
      if (result === "full") {
        await ctx.answerCallbackQuery({ text: ru.bot.noSeats, show_alert: true });
        return;
      }
    } else if (data === "cancel") {
      await cancelQuiz(env.DB, input);
    } else if (data === "+1") {
      const result = await addGuest(env.DB, messageId, from.id);
      if (result === "full") {
        await ctx.answerCallbackQuery({ text: ru.bot.noSeats, show_alert: true });
        return;
      }
    } else if (data === "-1") {
      await removeGuest(env.DB, messageId, from.id);
    }

    const registrations = await getRegistrations(env.DB, messageId);
    const text = buildUpdatedText(quiz, computePlayers(registrations));

    let edited = true;
    try {
      await ctx.api.editMessageText(chatId, messageId, text, {
        parse_mode: "HTML",
        reply_markup: announcementKeyboard,
      });
    } catch (error) {
      edited = false;
      console.error("editMessageText failed:", describeError(error));
    }

    // Like in n8n: mirror the current text to the admin DM. Does not block the reply.
    try {
      await ctx.api.sendMessage(adminId, text, { parse_mode: "HTML" });
    } catch (error) {
      console.error("admin DM failed:", describeError(error));
    }

    await ctx.answerCallbackQuery({
      text: edited ? ru.bot.statusUpdated : ru.bot.statusUnchanged,
    });
  });

  bot.catch((err) => {
    console.error("bot error:", describeError(err.error));
  });

  return bot;
}
