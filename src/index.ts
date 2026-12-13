import { webhookCallback } from "grammy";
import { createBot } from "./bot";
import type { Env } from "./types";

type Handler = (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response>;

let cachedToken: string | null = null;
let cachedHandler: Handler | null = null;

function getHandler(env: Env): Handler {
  if (!cachedHandler || cachedToken !== env.BOT_TOKEN) {
    const bot = createBot(env);
    cachedHandler = webhookCallback(bot, "cloudflare-mod") as unknown as Handler;
    cachedToken = env.BOT_TOKEN;
  }
  return cachedHandler;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET") {
      return new Response("quizbot is alive");
    }
    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }
    if (url.pathname !== `/tg/${env.TG_SECRET}`) {
      return new Response("Not found", { status: 404 });
    }
    // Telegram sends the secret in a header (secret_token in setWebhook).
    if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.TG_SECRET) {
      return new Response("Forbidden", { status: 403 });
    }

    return getHandler(env)(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
