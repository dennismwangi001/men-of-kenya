'use strict';

/*
 * Tiny .env loader (no dependency).
 *
 * Reads `server/.env` once, at startup, and copies any KEY=VALUE pairs into
 * process.env (existing environment variables always win). This keeps secrets
 * such as AT_API_KEY and MOK_JWT_SECRET out of the code and out of git.
 *
 * Requiring this module more than once is safe — it only loads the file once.
 */

const fs = require('node:fs');
const path = require('node:path');

let loaded = false;

function loadEnv() {
  if (loaded) return;
  loaded = true;

  const file = path.join(__dirname, '..', '.env');
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return; // no .env file — that's fine (dev defaults still work)
  }

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;

    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key && !(key in process.env)) process.env[key] = value;
  }
}

loadEnv();

module.exports = { loadEnv };
