import { describe, expect, it } from "vitest";
import { buildUpdatedText, computePlayers, escapeHtml } from "../src/render";
import { ru } from "../src/i18n/ru";
import type { Quiz, Registration } from "../src/types";

const quiz: Quiz = {
  id: 1,
  quiz_message_id: 10,
  name: "Quiz <pliz>",
  place: "Bar & Co",
  time: "19:30",
  player_limit: 9,
};

function reg(
  partial: Partial<Registration> & { telegram_id: number },
): Registration {
  return {
    player_name: "Player",
    player_username: null,
    status: "Join",
    guests: 0,
    ...partial,
  };
}

describe("computePlayers", () => {
  it("handles an empty list", () => {
    expect(computePlayers([])).toEqual({ total: 0, listHtml: "", declinedHtml: "" });
  });

  it("counts the player and their guests", () => {
    const stats = computePlayers([
      reg({ telegram_id: 1, player_name: "Alice", guests: 2 }),
      reg({ telegram_id: 2, player_name: "Bob" }),
    ]);
    expect(stats.total).toBe(4);
    expect(stats.listHtml).toContain(
      '<a href="tg://user?id=1">Alice</a> (<b>+2</b>)',
    );
    expect(stats.listHtml).toContain("2. ");
  });

  it("moves declined players into a separate block and does not count them", () => {
    const stats = computePlayers([
      reg({ telegram_id: 1, player_name: "Alice" }),
      reg({ telegram_id: 2, player_name: "Bob", status: "Cancel" }),
    ]);
    expect(stats.total).toBe(1);
    expect(stats.declinedHtml).toContain("<s>");
    expect(stats.declinedHtml).not.toContain("1. ");
  });

  it("escapes HTML in names", () => {
    const stats = computePlayers([reg({ telegram_id: 1, player_name: "<b>hack</b>" })]);
    expect(stats.listHtml).toContain("&lt;b&gt;hack&lt;/b&gt;");
    expect(stats.listHtml).not.toContain("<b>hack</b>");
  });
});

describe("buildUpdatedText", () => {
  it("shows a placeholder when there are no players", () => {
    const text = buildUpdatedText(quiz, computePlayers([]));
    expect(text).toContain(ru.updated.empty);
    expect(text).toContain(ru.updated.total(0, 9));
  });

  it("escapes the name and place and adds the declined block", () => {
    const stats = computePlayers([
      reg({ telegram_id: 1, player_name: "Alice" }),
      reg({ telegram_id: 2, player_name: "Bob", status: "Cancel" }),
    ]);
    const text = buildUpdatedText(quiz, stats);
    expect(text).toContain("Quiz &lt;pliz&gt;");
    expect(text).toContain("Bar &amp; Co");
    expect(text).toContain(ru.updated.declined);
    expect(text).toContain(ru.updated.total(1, 9));
  });
});

describe("escapeHtml", () => {
  it("escapes ampersands and angle brackets", () => {
    expect(escapeHtml("a & b < c > d")).toBe("a &amp; b &lt; c &gt; d");
  });
});
