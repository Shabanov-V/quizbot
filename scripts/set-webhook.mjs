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

console.log("Webhook set:", url);
const infoRes = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
console.log(JSON.stringify(await infoRes.json(), null, 2));
