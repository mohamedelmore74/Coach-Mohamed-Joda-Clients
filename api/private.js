// The only gate for the private page.
// The entry code and the payload key live in Vercel environment variables and are
// never written to this repo. A matching code returns the key; anything else gets
// nothing. Failures are counted per IP and per instance, and nothing is logged.

const crypto = require("crypto");

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 5;
const BLOCK_MS = 60 * 60 * 1000;
const GLOBAL_WINDOW_MS = 10 * 60 * 1000;
const GLOBAL_MAX_FAILS = 40;

const perIp = new Map();
let globalFails = [];
let lastSweep = Date.now();

function sweep(now) {
  if (now - lastSweep < WINDOW_MS) return;
  lastSweep = now;
  for (const [ip, entry] of perIp) {
    const stale = entry.blockedUntil < now && now - entry.first > WINDOW_MS;
    if (stale) perIp.delete(ip);
  }
  globalFails = globalFails.filter((t) => now - t < GLOBAL_WINDOW_MS);
}

// Letters and digits only. Arabic-Indic digits count as their Latin value, so a
// keyboard that types ٢٠ is read as 20. Case does not matter.
function normalize(value) {
  if (typeof value !== "string") return "";
  let out = "";
  for (const ch of value) {
    const cp = ch.codePointAt(0);
    if (cp >= 0x0660 && cp <= 0x0669) out += String(cp - 0x0660);
    else if (cp >= 0x06f0 && cp <= 0x06f9) out += String(cp - 0x06f0);
    else if (/[A-Za-z0-9]/.test(ch)) out += ch.toUpperCase();
  }
  return out;
}

function sameSecret(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

function clientIp(req) {
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return forwarded || String(req.headers["x-real-ip"] || "") || "unknown";
}

function readCode(req) {
  const body = req.body;
  if (typeof body === "string") {
    try { return String(JSON.parse(body).code || ""); } catch (error) { return ""; }
  }
  if (body && typeof body === "object") return String(body.code || "");
  return "";
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");

  if (req.method === "OPTIONS") { res.status(204).end(); return; }
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, code: "METHOD" });
    return;
  }

  // Same-origin only: a page on another site cannot use this as an oracle.
  const origin = req.headers.origin;
  if (origin) {
    let host = "";
    try { host = new URL(origin).host; } catch (error) { host = ""; }
    if (!host || host !== req.headers.host) {
      res.status(403).json({ ok: false, code: "ORIGIN" });
      return;
    }
  }

  const expected = normalize(process.env.PRIVATE_ENTRY_CODE || "");
  const payloadKey = String(process.env.PRIVATE_PAYLOAD_KEY || "").trim();
  if (!expected || payloadKey.length < 32) {
    res.status(503).json({ ok: false, code: "UNAVAILABLE" });
    return;
  }

  const now = Date.now();
  sweep(now);

  globalFails = globalFails.filter((t) => now - t < GLOBAL_WINDOW_MS);
  if (globalFails.length >= GLOBAL_MAX_FAILS) {
    res.status(429).json({ ok: false, code: "SLOW" });
    return;
  }

  const ip = clientIp(req);
  const entry = perIp.get(ip);
  if (entry && entry.blockedUntil > now) {
    res.status(429).json({ ok: false, code: "SLOW" });
    return;
  }

  const typed = normalize(readCode(req));
  if (!typed) {
    res.status(400).json({ ok: false, code: "EMPTY" });
    return;
  }

  if (sameSecret(typed, expected)) {
    perIp.delete(ip);
    res.status(200).json({ ok: true, key: payloadKey });
    return;
  }

  const current = entry && now - entry.first <= WINDOW_MS ? entry : { first: now, count: 0, blockedUntil: 0 };
  current.count += 1;
  if (current.count >= MAX_FAILS) current.blockedUntil = now + BLOCK_MS;
  perIp.set(ip, current);
  globalFails.push(now);

  res.status(401).json({ ok: false, code: "CODE" });
};
