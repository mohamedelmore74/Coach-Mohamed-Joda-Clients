/**
 * Admin core - the coach page's key rules, as pure functions.
 *
 * Same idea as portal-core.gs: no Apps Script services in here, so the Node
 * test runs the exact rules that run in production.
 *
 * The coach sets one secret code himself. Only a salted, stretched hash of it
 * is ever stored. After he types it, the page gets a random session token; the
 * token is what travels on every later call, never the secret.
 */

var AC = {
  MIN_LEN: 16,             // refuse anything shorter, with the reason
  MAX_LEN: 200,
  ITERATIONS: 4000,        // hash stretching rounds (a plain SHA-256 of a short code is too cheap)

  SESSION_TTL_SEC: 8 * 3600,   // absolute life of one login
  SESSION_IDLE_SEC: 2 * 3600,  // or this long untouched, whichever comes first

  MAX_ATTEMPTS: 5,         // failed entries before the lock
  ATTEMPT_WINDOW_SEC: 900, // the window those failures are counted in
  LOCK_SEC: 1800,          // how long the lock lasts

  TOKEN_LEN: 64            // hex characters of the session token
};

/** Nothing about the secret is trimmed except the edges; case always matters. */
function acSecret(value) {
  return String(value == null ? "" : value).replace(/^\s+|\s+$/g, "");
}

/**
 * Why this secret is not acceptable, in Arabic, or null when it is fine.
 * Only the coach ever sees this text.
 */
function acSecretProblem(secret) {
  var value = acSecret(secret);
  if (!value) return "مفيش كود مكتوب.";
  if (value.length < AC.MIN_LEN) {
    return "الكود السري لازم " + AC.MIN_LEN + " حرف على الأقل، انت كتبت " + value.length +
      ". الكود ده هو المفتاح الوحيد لكل ملفات العملاء، فخليه طويل.";
  }
  if (value.length > AC.MAX_LEN) return "الكود السري أطول من اللازم (الحد " + AC.MAX_LEN + " حرف).";
  if (/^(.)\1*$/.test(value)) return "الكود ده حرف واحد متكرر. اختار حاجة تانية.";
  if (/^[0-9]+$/.test(value)) return "أرقام بس مش كفاية. خلط حروف وأرقام ورموز.";
  if (/^[a-zA-Z]+$/.test(value)) return "حروف بس مش كفاية. خلط حروف وأرقام ورموز.";
  return null;
}

/**
 * Salted, stretched hash of the secret. hashFn(text) -> hex string.
 * Same shape as the client codes: salt is stored next to the hash, the secret
 * itself is never written anywhere.
 */
function acHashSecret(hashFn, salt, secret, iterations) {
  var rounds = Math.max(1, Number(iterations) || AC.ITERATIONS);
  var digest = hashFn(String(salt || "") + "|" + acSecret(secret));
  for (var i = 1; i < rounds; i++) {
    digest = hashFn(digest + "|" + String(salt || "") + "|" + i);
  }
  return digest;
}

/** Compare two hex strings without stopping at the first different character. */
function acSame(a, b) {
  var left = String(a == null ? "" : a);
  var right = String(b == null ? "" : b);
  if (left.length !== right.length) return false;
  var diff = 0;
  for (var i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

function acVerifySecret(hashFn, salt, secret, iterations, expected) {
  if (!expected) return false;
  return acSame(acHashSecret(hashFn, salt, secret, iterations), expected);
}

/** The stored form of a session token: a hash, so a leaked sheet or property dump is not a login. */
function acTokenHash(hashFn, token) {
  return hashFn("session|" + String(token == null ? "" : token));
}

function acTokenLooksReal(token) {
  return new RegExp("^[0-9a-f]{" + AC.TOKEN_LEN + "}$").test(String(token == null ? "" : token));
}

/** "" when the session may be used, otherwise "expired" or "idle". */
function acSessionProblem(session, nowSec) {
  if (!session || !session.expires) return "expired";
  var now = Number(nowSec) || 0;
  if (Number(session.expires) <= now) return "expired";
  if (Number(session.seen || session.created || 0) + AC.SESSION_IDLE_SEC <= now) return "idle";
  return "";
}

function acSessionNew(nowSec) {
  var now = Number(nowSec) || 0;
  return { created: now, seen: now, expires: now + AC.SESSION_TTL_SEC };
}

/** Seconds left on the lock, or 0 when entry is allowed. */
function acLockSeconds(state, nowSec) {
  if (!state || !state.until) return 0;
  return Math.max(0, Number(state.until) - (Number(nowSec) || 0));
}

/**
 * Count one failed entry. state is what was stored before (or null).
 * Returns { state, locked, left } where left is the attempts left before the lock.
 */
function acFail(state, nowSec) {
  var now = Number(nowSec) || 0;
  var current = state && Number(state.n) ? state : { n: 0, at: now, until: 0 };
  if (current.until && Number(current.until) > now) {
    return { state: current, locked: true, left: 0 };
  }
  if (!current.at || now - Number(current.at) > AC.ATTEMPT_WINDOW_SEC) {
    current = { n: 0, at: now, until: 0 };
  }
  current.n = Number(current.n) + 1;
  if (current.n >= AC.MAX_ATTEMPTS) {
    current.until = now + AC.LOCK_SEC;
    return { state: current, locked: true, left: 0 };
  }
  return { state: current, locked: false, left: AC.MAX_ATTEMPTS - current.n };
}

/**
 * Totals for the coach page from the «الزيارات» rows.
 * A row is [day, page, event, step, count, internal].
 *
 * Every row counts. `internal` only notes that a visit came from our own
 * testing; it is never subtracted, because the coach asked for one number that
 * counts all visits as they are. The column stays so the sheet can still tell
 * them apart if he ever asks.
 */
function acTraffic(rows, today, week) {
  var out = {
    today: { views: 0, submits: 0 },
    week: { views: 0, submits: 0 },
    steps: {},
    lastDay: ""
  };
  (rows || []).forEach(function (row) {
    var day = String(row[0] == null ? "" : row[0]).slice(0, 10);
    if (!day) return;
    var page = String(row[1] == null ? "" : row[1]);
    var event = String(row[2] == null ? "" : row[2]);
    var step = String(row[3] == null ? "" : row[3]);
    var count = Number(row[4] || 0);
    if (day > out.lastDay) out.lastDay = day;
    var inWeek = day >= week;

    if (event === "view") {
      if (day === today) out.today.views += count;
      if (inWeek) out.week.views += count;
    }
    if (event === "submit") {
      if (day === today) out.today.submits += count;
      if (inWeek) out.week.submits += count;
    }
    if (event === "step" && page === "index" && step && inWeek) {
      out.steps[step] = (out.steps[step] || 0) + count;
    }
  });
  return out;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    AC: AC, acSecret: acSecret, acSecretProblem: acSecretProblem, acHashSecret: acHashSecret,
    acSame: acSame, acVerifySecret: acVerifySecret, acTokenHash: acTokenHash,
    acTokenLooksReal: acTokenLooksReal, acSessionProblem: acSessionProblem, acSessionNew: acSessionNew,
    acLockSeconds: acLockSeconds, acFail: acFail, acTraffic: acTraffic
  };
}
