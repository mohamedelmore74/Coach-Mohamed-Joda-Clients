/**
 * Tests for the coach page key: length rule, hashing, sessions, lockout.
 * Run: node apps-script/tests/admin-core.test.js
 */
const crypto = require("crypto");
const path = require("path");
const core = require(path.join(__dirname, "..", "admin-core.gs"));
const { AC, acSecret, acSecretProblem, acHashSecret, acSame, acVerifySecret, acTokenHash,
  acTokenLooksReal, acSessionProblem, acSessionNew, acLockSeconds, acFail } = core;

const hashFn = (text) => crypto.createHash("sha256").update(text, "utf8").digest("hex");

let pass = 0, fail = 0;
function check(name, ok, extra) {
  if (ok) { pass++; console.log("  ok   " + name); }
  else { fail++; console.log("  FAIL " + name + (extra ? "  -> " + extra : "")); }
}

console.log("length rule");
check("empty is refused", acSecretProblem("") !== null);
check("15 characters refused", acSecretProblem("a".repeat(15)) !== null);
check("the refusal names the real length", /15/.test(acSecretProblem("a".repeat(15))), acSecretProblem("a".repeat(15)));
check("16 characters accepted", acSecretProblem("Yazan-coach-2026!") === null, acSecretProblem("Yazan-coach-2026!"));
check("spaces inside are allowed (passphrase)", acSecretProblem("my long coach phrase") === null, acSecretProblem("my long coach phrase"));
check("edges are trimmed before counting", acSecretProblem("   short   ") !== null);
check("all digits refused", acSecretProblem("1234567890123456") !== null);
check("all letters refused", acSecretProblem("abcdefghijklmnop") !== null);
check("one repeated character refused", acSecretProblem("aaaaaaaaaaaaaaaaaaaa") !== null);
check("mixed secret accepted", acSecretProblem("Coach-2026-Mohamed") === null);
check("secret is case sensitive", acSecret("Abc-2026-long-code") !== acSecret("abc-2026-long-code"));

console.log("hashing");
const salt = "0123456789abcdef0123456789abcdef";
const secret = "Coach-2026-Mohamed";
const stored = acHashSecret(hashFn, salt, secret, AC.ITERATIONS);
check("hash is not the secret", stored !== secret && stored.indexOf(secret) < 0);
check("hash is hex of a fixed length", /^[0-9a-f]{64}$/.test(stored), stored.length);
check("hash is stable for the same input", acHashSecret(hashFn, salt, secret, AC.ITERATIONS) === stored);
check("a different salt gives a different hash", acHashSecret(hashFn, salt + "x", secret, AC.ITERATIONS) !== stored);
check("a different secret gives a different hash", acHashSecret(hashFn, salt, secret + "!", AC.ITERATIONS) !== stored);
check("one character of case matters", acHashSecret(hashFn, salt, "coach-2026-Mohamed", AC.ITERATIONS) !== stored);
check("verify accepts the right secret", acVerifySecret(hashFn, salt, secret, AC.ITERATIONS, stored));
check("verify refuses a near miss", !acVerifySecret(hashFn, salt, secret + "x", AC.ITERATIONS, stored));
check("verify refuses an empty stored hash", !acVerifySecret(hashFn, salt, secret, AC.ITERATIONS, ""));
check("stretching costs real work", AC.ITERATIONS >= 2000, String(AC.ITERATIONS));
const slow = Date.now();
acHashSecret(hashFn, salt, secret, AC.ITERATIONS);
const ms = Date.now() - slow;
check("one verification stays under a second here", ms < 1000, ms + "ms");
check("acSame is true only for identical strings", acSame("abc", "abc") && !acSame("abc", "abd") && !acSame("abc", "abcd"));

console.log("session token");
const token = crypto.randomBytes(AC.TOKEN_LEN / 2).toString("hex");
check("token has the expected shape", acTokenLooksReal(token), token.length);
check("a short or odd token is refused", !acTokenLooksReal("abc") && !acTokenLooksReal("Z".repeat(64)));
check("the token is not what gets stored", acTokenHash(hashFn, token) !== token && /^[0-9a-f]{64}$/.test(acTokenHash(hashFn, token)));
check("two tokens hash differently", acTokenHash(hashFn, token) !== acTokenHash(hashFn, token + "0"));

const t0 = 1000000;
const session = acSessionNew(t0);
check("a new session lives 8 hours", session.expires - t0 === AC.SESSION_TTL_SEC, String(session.expires - t0));
check("a fresh session is usable", acSessionProblem(session, t0 + 60) === "");
check("it is usable after a long idle gap below the limit", acSessionProblem(session, t0 + AC.SESSION_IDLE_SEC - 10) === "");
check("it goes idle after 2 hours untouched", acSessionProblem(session, t0 + AC.SESSION_IDLE_SEC + 1) === "idle");
check("it dies at the absolute limit", acSessionProblem(session, t0 + AC.SESSION_TTL_SEC) === "expired");
check("a missing session is expired", acSessionProblem(null, t0) === "expired");
const touched = Object.assign({}, session, { seen: t0 + AC.SESSION_IDLE_SEC - 5 });
check("touching it keeps it alive past the idle line", acSessionProblem(touched, t0 + AC.SESSION_IDLE_SEC + 60) === "");
check("touching never extends the absolute limit", acSessionProblem(touched, t0 + AC.SESSION_TTL_SEC) === "expired");

console.log("lockout");
let state = null;
for (let i = 1; i < AC.MAX_ATTEMPTS; i++) {
  const result = acFail(state, t0 + i);
  state = result.state;
  check("attempt " + i + " not locked, " + result.left + " left", !result.locked, JSON.stringify(result));
}
const fifth = acFail(state, t0 + AC.MAX_ATTEMPTS);
check("the fifth failure locks", fifth.locked, JSON.stringify(fifth));
check("the lock lasts 30 minutes", acLockSeconds(fifth.state, t0 + AC.MAX_ATTEMPTS) === AC.LOCK_SEC);
check("the lock is still on a minute later", acLockSeconds(fifth.state, t0 + AC.MAX_ATTEMPTS + 60) > 0);
check("the lock is off after it passes", acLockSeconds(fifth.state, t0 + AC.MAX_ATTEMPTS + AC.LOCK_SEC) === 0);
const duringLock = acFail(fifth.state, t0 + AC.MAX_ATTEMPTS + 60);
check("a failure during the lock does not extend it", duringLock.state.until === fifth.state.until);
const afterWindow = acFail({ n: 3, at: t0, until: 0 }, t0 + AC.ATTEMPT_WINDOW_SEC + 5);
check("old failures fall out of the window", afterWindow.state.n === 1 && !afterWindow.locked, JSON.stringify(afterWindow.state));
check("a successful entry is never counted", acLockSeconds(null, t0) === 0);

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
