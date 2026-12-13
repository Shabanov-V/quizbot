/**
 * Every user-facing string lives here. This is the only file allowed to
 * contain natural-language text; the rest of the code stays language-neutral.
 */
export const ru = {
  defaults: {
    quizName: "Новый Квиз",
    time: "Не указано",
    place: "Не указано",
    playerLimit: 9,
  },
  buttons: {
    join: "✅ Иду",
    decline: "❌ Не иду",
    addGuest: "👤 +1 Гость",
    removeGuest: "👤 -1 Гость",
  },
  announcement: {
    name: "🏆 Название: ",
    place: "\n\n📍 Место: ",
    time: "\n\n🕢 Время: ",
    players: "\n\n👤Игроки:\n",
  },
  updated: {
    name: "<b>🏆 Название:</b> ",
    place: "<b>📍 Место:</b> ",
    time: "<b>🕢 Время:</b> ",
    players: "<b>👤 Игроки:</b>\n",
    empty: "<i>Пока никого...</i>",
    declined: "<b>❌ Не придут:</b>",
    total: (total: number, limit: number) => `<b>Итого:</b> ${total} из ${limit}`,
  },
  players: {
    anonymous: "Аноним",
  },
  bot: {
    quizCreated: (name: string) => `✅ Квиз создан и опубликован: ${name}`,
    quizNotFound: "Квиз не найден",
    noSeats: "Мест пока нет :(",
    statusUpdated: "Статус обновлен",
    statusUnchanged: "Статус не изменился",
  },
} as const;
