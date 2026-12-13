#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadDevVars() {
  const path = resolve(process.cwd(), ".dev.vars");
  if (!existsSync(path)) return {};
  const vars = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    vars[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
  }
  return vars;
}

const vars = { ...loadDevVars(), ...process.env };
const token = vars.BOT_TOKEN;
const secret = vars.TG_SECRET;
const workerUrl = (vars.WORKER_URL || "").replace(/\/+$/, "");

if (!token || !secret || !workerUrl) {
  console.error("BOT_TOKEN, TG_SECRET and WORKER_URL are required (env or .dev.vars).");
  process.exit(1);
}

if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token)) {
  console.error(
    "BOT_TOKEN does not look like a bot token (expected <id>:<key>). " +
      "Check .dev.vars or the environment variable.",
  );
  process.exit(1);
}

let parsedUrl;
try {
  parsedUrl = new URL(workerUrl);
} catch {
  console.error(
    `WORKER_URL = "${workerUrl}" — this is not a full URL.\n` +
      "Expected the public address of the Worker, e.g. https://quizbot.<subdomain>.workers.dev",
  );
  process.exit(1);
}

const host = parsedUrl.hostname;
const isLocal =
  ["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(host) ||
  host.endsWith(".local");

if (isLocal) {
  console.error(
    `WORKER_URL = ${workerUrl} — a local address. Telegram cannot deliver a webhook here.\n` +
      "Use the public Worker URL (https://<name>.<subdomain>.workers.dev) " +
      "or the public tunnel URL from `wrangler dev --tunnel`.",
  );
  process.exit(1);
}

if (parsedUrl.protocol !== "https:") {
  console.error("Telegram only accepts webhooks over HTTPS.");
  process.exit(1);
}

const url = `${workerUrl}/tg/${secret}`;
const setRes = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    url,
    secret_token: secret,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: false,
  }),
});
const setData = await setRes.json();
if (!setData.ok) {
  console.error("setWebhook failed:", setData);
  process.exit(1);
}

console.log("Webhook set:", `${workerUrl}/tg/<secret>`);
const infoRes = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
const info = await infoRes.json();
if (info?.result?.url) {
  info.result.url = info.result.url.replace(secret, "<secret>");
}
console.log(JSON.stringify(info, null, 2));
