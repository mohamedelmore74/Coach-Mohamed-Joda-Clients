/**
 * Portal core - the private-client-page rules, as pure functions.
 *
 * This file holds no Apps Script services on purpose: the backend (portal.gs)
 * injects hashing, sheets and cache, and the Node test injects its own, so the
 * exact rules that run in production are the ones under test.
 *
 * The one place to change what a client may see is PC.CLIENT_FIELDS /
 * PC.RECORD_FIELDS / PC.FILE_FIELDS below. Anything not listed never leaves
 * the server.
 */

var PC = {
  ALPHABET: "ABCDEFGHJKMNPQRSTUVWXYZ23456789", // no I, L, O, 0, 1
  LEN: 6,           // 6 chars from 31 symbols = ~29.7 bits
  GROUP: 4,

  // what one code prefix may fail before it is frozen for a while
  MAX_ATTEMPTS: 5,
  ATTEMPT_WINDOW_SEC: 900,
  // ceiling on failed attempts across the whole site, to blunt spraying.
  // Successful entries never count against it, so clients cannot lock each other out.
  GLOBAL_MAX: 200,
  GLOBAL_WINDOW_SEC: 3600,

  // ---- visibility allowlist (change here only) ----
  /* What a client may see about himself. الحالة (coachNote / statusLine) is the
     coach's private note ABOUT the client and is never in this list: the client
     would read it, and it can say things about him in the third person that he
     and his family must never see. It lives on the coach page only. */
  CLIENT_FIELDS: ["clientId", "name", "package", "packageLabel", "duration",
    "startDate", "endDate", "isMinor", "guardianName", "cover",
    "agreedList", "paymentStatus", "paidUntil"],
  RECORD_FIELDS: ["periodLabel", "date", "weight", "height", "bodyFat", "muscle",
    "visceral", "water", "chest", "waist", "hips", "abdomen", "arm", "thigh",
    "neck", "shoulder", "calf", "advice"],
  /* The intake form, by its own column titles. Only these leave the server:
     no phone, no payment, no photos, no health details, nothing about anyone else. */
  INTAKE_FIELDS: {
    "العمر": "age",
    "الطول (سم)": "height",
    "الوزن (كجم)": "weight",
    "الهدف الأساسي": "goal",
    "الوزن المستهدف": "targetWeight",
    "عدد الوجبات يومياً": "mealsPerDay",
    "هل يتناول الإفطار؟": "breakfast",
    "حساسية من أطعمة": "foodAllergy",
    "أطعمة لا يفضلها": "dislikedFoods",
    "هل يتناول مكملات؟": "supplements",
    "عدد ساعات النوم": "sleepHours",
    "نوع السباحة": "swimType",
    "مسافة السباحة": "swimDistance"
  },
  FILE_FIELDS: ["id", "label", "kind", "date", "size"],
  // never returned, whatever the sheet holds
  NEVER: ["codeHash", "salt", "phone", "email", "internalNote", "revokedAt", "lastAccessAt",
    "coachNote", "statusLine"]
};

function pcNormalize(value) {
  var typed = String(value == null ? "" : value)
    .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
    .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  var raw = typed.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, PC.LEN + 1);
  var letters = raw.slice(0, 3).replace(/0/g, "O").replace(/1/g, "I");
  var digits = raw.slice(3).replace(/O/g, "0").replace(/I/g, "1");
  return letters + digits;
}

function pcFormat(value) {
  var raw = pcNormalize(value);
  if (raw.length < 4) return raw;
  /* 2-1-3, and 2-1-4 when a collision added the extra character: the same shape
     the generator writes and the coach reads in the sheet. */
  return raw.slice(0, 2) + "-" + raw.slice(2, 3) + "-" + raw.slice(3);
}

function pcIsValid(value) {
  var raw = pcNormalize(value);
  if (raw.length !== PC.LEN && raw.length !== PC.LEN + 1) return false;
  for (var i = 0; i < raw.length; i++) {
    var ch = raw.charAt(i);
    if (PC.ALPHABET.indexOf(ch) < 0 && "01".indexOf(ch) < 0) return false;
  }
  return true;
}

/** hashFn(text) -> hex string. Salt is per client and stored next to the hash. */
function pcHash(hashFn, salt, code) {
  return hashFn(String(salt || "") + "|" + pcNormalize(code));
}

/**
 * Find the client that owns a code.
 * status: "invalid" (bad shape), "unknown", "revoked", "ok".
 * invalid and unknown are reported the same way to the browser.
 */
function pcResolve(store, rawCode, hashFn) {
  var code = pcNormalize(rawCode);
  if (!pcIsValid(code)) return { status: "invalid" };

  var clients = (store && store.clients) || [];
  for (var i = 0; i < clients.length; i++) {
    var client = clients[i];
    if (!client || !client.codeHash || !client.salt) continue;
    if (pcHash(hashFn, client.salt, code) !== String(client.codeHash)) continue;
    if (String(client.status || "").toLowerCase() !== "active") {
      return { status: "revoked", client: null };
    }
    return { status: "ok", client: client };
  }
  return { status: "unknown" };
}

function pcPick(source, fields) {
  var out = {};
  for (var i = 0; i < fields.length; i++) {
    var key = fields[i];
    if (PC.NEVER.indexOf(key) >= 0) continue;
    var value = source ? source[key] : undefined;
    if (value === undefined || value === null || value === "") continue;
    out[key] = value;
  }
  return out;
}

/**
 * Build exactly what the browser gets for one client: their own record only,
 * filtered through the allowlist. Nothing else from the store is read.
 */
/**
 * Read one client's own intake row into the small set of fields the page shows.
 * Column titles are matched exactly, so a renamed column stops being shown
 * rather than silently showing the wrong value.
 */
function pcIntakeProfile(row, header) {
  var out = {};
  if (!row || !header || !header.length) return out;
  for (var i = 0; i < header.length; i++) {
    var key = PC.INTAKE_FIELDS[String(header[i] == null ? "" : header[i]).trim()];
    if (!key) continue;
    var text = String(row[i] == null ? "" : row[i]).trim();
    if (text) out[key] = text;
  }
  return out;
}

function pcPayload(store, client, profile) {
  var id = String(client.clientId);

  var records = ((store && store.records) || [])
    .filter(function (row) {
      return String(row.clientId) === id && String(row.visible) !== "false";
    })
    .map(function (row) { return pcPick(row, PC.RECORD_FIELDS); })
    .sort(function (a, b) { return String(b.date || "").localeCompare(String(a.date || "")); });

  var files = ((store && store.files) || [])
    .filter(function (row) {
      return String(row.clientId) === id && String(row.visible) !== "false";
    })
    .map(function (row) { return pcPick(row, PC.FILE_FIELDS); });

  var payload = pcPick(client, PC.CLIENT_FIELDS);
  payload.clientId = id;
  payload.periods = records;
  payload.files = files;
  if (profile && Object.keys(profile).length) payload.profile = profile;
  return payload;
}

/**
 * Attempt limiter on a tiny cache interface:
 * cache.get(key) / cache.put(key, value, ttlSeconds).
 */
function pcRateLimit(cache, key, limit, windowSec) {
  var used = Number(cache.get(key) || 0);
  if (used >= limit) return { allowed: false, used: used };
  cache.put(key, String(used + 1), windowSec);
  return { allowed: true, used: used + 1 };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    PC: PC, pcNormalize: pcNormalize, pcFormat: pcFormat, pcIsValid: pcIsValid,
    pcHash: pcHash, pcResolve: pcResolve, pcPayload: pcPayload, pcRateLimit: pcRateLimit,
    pcIntakeProfile: pcIntakeProfile
  };
}
