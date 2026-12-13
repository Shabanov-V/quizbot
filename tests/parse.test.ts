import { describe, expect, it } from "vitest";
import { parseQuizArgs } from "../src/parse";
import { ru } from "../src/i18n/ru";

describe("parseQuizArgs", () => {
  it("parses all four arguments", () => {
    expect(parseQuizArgs('/start_quiz "Quizplease" "19:30" "Bar" "12"')).toEqual({
      name: "Quizplease",
      time: "19:30",
      place: "Bar",
      limit: 12,
    });
  });

  it("returns the defaults without arguments", () => {
    expect(parseQuizArgs("/start_quiz")).toEqual({
      name: ru.defaults.quizName,
      time: ru.defaults.time,
      place: ru.defaults.place,
      limit: ru.defaults.playerLimit,
    });
  });

  it("fills missing arguments with the defaults", () => {
    expect(parseQuizArgs('/start_quiz "My quiz"')).toEqual({
      name: "My quiz",
      time: ru.defaults.time,
      place: ru.defaults.place,
      limit: ru.defaults.playerLimit,
    });
  });

  it("ignores a non-numeric limit", () => {
    expect(parseQuizArgs('/start_quiz "A" "B" "C" "many"').limit).toBe(9);
    expect(parseQuizArgs('/start_quiz "A" "B" "C" "0"').limit).toBe(9);
  });
});
