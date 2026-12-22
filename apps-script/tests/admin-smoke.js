/**
 * Smoke test for the coach page backend: runs admin-core.gs + admin.gs in Node
 * with the Apps Script services stubbed, and walks the real login path.
 *
 * Run: node apps-script/tests/admin-smoke.js
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const dir = path.join(__dirname, "..");
const sandbox = {};
sandbox.global = sandbox;
vm.createContext(sandbox);

/* ---------- stubs for the Apps Script services admin.gs touches ---------- */

const props = new Map();
const cache = new Map();
const logRows = [];

sandbox.PropertiesService = {
  getScriptProperties: () => ({
    getProperty: (key) => (props.has(key) ? props.get(key) : null),
    setProperty: (key, value) => { props.set(key, String(value)); },
    setProperties: (object) => { Object.keys(object).forEach((k) => props.set(k, String(object[k]))); },
    deleteProperty: (key) => { props.delete(key); },
    getKeys: () => { const keys = Array.from(props.keys()); let i = 0; return { hasNext: () => i < keys.length, next: () => keys[i++] }; }
  })
};

sandbox.CacheService = {
  getScriptCache: () => ({
    get: (key) => (cache.has(key) ? cache.get(key) : null),
    put: (key, value) => { cache.set(key, String(value)); },
    remove: (key) => { cache.delete(key); }
  })
};

sandbox.Utilities = {
  DigestAlgorithm: { SHA_256: "SHA_256" },
  Charset: { UTF_8: "UTF_8" },
  computeDigest: (algorithm, text) => Array.from(crypto.createHash("sha256").update(String(text), "utf8").digest())
    .map((b) => (b > 127 ? b - 256 : b)),
  getUuid: () => crypto.randomUUID()
};

sandbox.SpreadsheetApp = { getUi: () => ({}) };

sandbox.console = console;

/* ---------- the sheet, in memory ---------- */
const sheetData = { "سجل التعديلات": [["at", "actor", "action", "clientId", "detail"]] };

sandbox.portalSheet_ = function (name, headers) {
  if (!sheetData[name]) sheetData[name] = [headers.slice()];
  return {
    appendRow: (row) => { sheetData[name].push(row); },
    getLastRow: () => sheetData[name].length,
    getRange: (row, col, numRows, numCols) => ({
      getValues: () => {
        const out = [];
        for (let r = row - 1; r < row - 1 + (numRows || 1); r++) {
          const line = [];
          for (let c = col - 1; c < col - 1 + (numCols || 1); c++) line.push((sheetData[name][r] || [])[c] || "");
          out.push(line);
        }
        return out;
      },
      setValue: (value) => { sheetData[name][row - 1][col - 1] = value; },
      setValues: (values) => { values.forEach((line, i) => line.forEach((v, j) => { sheetData[name][row - 1 + i][col - 1 + j] = v; })); }
    })
  };
};

const clients = [
  { clientId: "C-0001", name: "يازن", package: "توازن", duration: "شهر", status: "active", isMinor: "true", guardianName: "ولي أمر يازن", startDate: "2026-12-01", endDate: "2026-12-31", coachNote: "ملاحظة", salt: "s1", codeHash: "h1" },
  { clientId: "C-0002", name: "ساجد", package: "انطلاقة", duration: "شهر", status: "active", isMinor: "true", guardianName: "ولي أمر ساجد", startDate: "2026-12-01", endDate: "2026-12-31", coachNote: "", salt: "s2", codeHash: "h2" }
];
const records = [
  { clientId: "C-0001", periodLabel: "ديسمبر 2026", date: "2026-12-01", weight: 52.4, advice: "نصيحة", visible: "true" }
];
const files = [{ clientId: "C-0001", id: "f1", label: "خطة", kind: "plan", date: "2026-12-01", size: "100", visible: "true" }];

sandbox.portalStore_ = () => ({ clients: clients, records: records, files: files });
sandbox.portalIntakeRows_ = () => [{ orderNumber: "MJ-1001", submittedAt: "2026-11-01", phone: "0100", email: "", package: "توازن" }];
sandbox.portalNewSalt_ = () => crypto.randomBytes(16).toString("hex");
sandbox.PORTAL = { CLIENTS: "العملاء", CLIENT_HEADERS: ["clientId", "name", "package", "packageLabel", "duration", "startDate", "endDate", "isMinor", "guardianName", "coachNote", "status", "salt", "codeHash", "revokedAt"], RECORDS: "القياسات", RECORD_HEADERS: ["clientId", "periodLabel", "date", "weight", "visible"], FILES: "الملفات", FILE_HEADERS: ["clientId", "id", "label", "kind", "date", "size", "visible"] };
sandbox.DriveApp = { getFileById: () => ({ getSize: () => 1234 }) };

/* ---------- load the real files ---------- */
vm.runInContext(fs.readFileSync(path.join(dir, "admin-core.gs"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(dir, "admin.gs"), "utf8"), sandbox);

let pass = 0, fail = 0;
function check(name, ok, extra) {
  if (ok) { pass++; console.log("  ok   " + name); }
  else { fail++; console.log("  FAIL " + name + (extra ? "  -> " + extra : "")); }
}
function throws(fn, needle) {
  try { fn(); return false; } catch (error) { return String(error.message).indexOf(needle) >= 0; }
}

const SECRET = "Coach-2026-Mohamed";

console.log("setting the code");
check("nothing is configured at first", sandbox.adminConfigured_() === false);
check("a short code is refused with the reason", throws(() => sandbox.adminStoreSecret_("short-code"), "16"), "no throw");
check("the short code was not stored", sandbox.adminConfigured_() === false);
sandbox.adminStoreSecret_(SECRET);
check("the code is stored", sandbox.adminConfigured_() === true);
check("the secret itself is nowhere in properties", Array.from(props.values()).every((v) => v.indexOf(SECRET) < 0), JSON.stringify(Array.from(props.keys())));
check("a salt and an iteration count were stored", Boolean(props.get("ADMIN_SALT")) && Number(props.get("ADMIN_ITER")) === sandbox.AC.ITERATIONS);

console.log("logging in");
check("login is refused before any session", throws(() => sandbox.adminAuth_(""), "NOT_AUTHORIZED"));
const wrong = sandbox.adminLogin_("Coach-2026-Mohamex");
check("a wrong code is refused", wrong.ok === false && wrong.code === "BAD", JSON.stringify(wrong));
check("the refusal says how many tries are left", /باقي 4/.test(wrong.message), wrong.message);
for (let i = 0; i < 4; i++) sandbox.adminLogin_("nope-nope-nope-1");
const locked = sandbox.adminLogin_(SECRET);
check("five failures lock it, even for the right code", locked.ok === false && locked.code === "LOCKED", JSON.stringify(locked));
check("the lock says how long", /30/.test(locked.message), locked.message);
const failures = sheetData["سجل التعديلات"].filter((row) => row[2] === "login-fail");
check("every attempt is logged", failures.length === 5, String(failures.length));
check("the log never contains the code", JSON.stringify(sheetData).indexOf(SECRET) < 0 && JSON.stringify(sheetData).indexOf("nope-nope") < 0);

cache.clear();
const good = sandbox.adminLogin_(SECRET);
check("the right code gets in once the lock is cleared", good.ok === true, JSON.stringify(good));
check("the token is 64 hex characters", /^[0-9a-f]{64}$/.test(good.token), good.token);
check("the token is not stored in readable form", Array.from(props.values()).every((v) => v.indexOf(good.token) < 0));
check("the session is stored under a hashed key", Array.from(props.keys()).some((k) => k.indexOf("sess_") === 0));

console.log("using the session");
const list = sandbox.adminList(good.token);
check("the list loads with a live token", list.ok && list.clients.length === 2, JSON.stringify(list).slice(0, 120));
check("the list carries no client code hash", JSON.stringify(list).indexOf("codeHash") < 0);
const client = sandbox.adminClient(good.token, "C-0001");
check("one client loads in full", client.ok && client.client.clientId === "C-0001" && client.periods.length === 1);
check("a made-up token is refused", throws(() => sandbox.adminList("0".repeat(64)), "NOT_AUTHORIZED"));
check("a write without a token is refused", throws(() => sandbox.adminSaveClient("", "C-0001", { name: "x" }), "NOT_AUTHORIZED"));

console.log("expiry and logout");
const key = Array.from(props.keys()).filter((k) => k.indexOf("sess_") === 0)[0];
const stored = JSON.parse(props.get(key));
props.set(key, JSON.stringify(Object.assign({}, stored, { expires: Math.floor(Date.now() / 1000) - 1 })));
check("an expired session is refused and deleted", throws(() => sandbox.adminList(good.token), "NOT_AUTHORIZED") && !props.has(key));
const second = sandbox.adminLogin_(SECRET);
check("a new login works after that", second.ok === true);
sandbox.adminLogout(second.token);
check("logout kills the token on the server", throws(() => sandbox.adminList(second.token), "NOT_AUTHORIZED"));
check("logout is logged", sheetData["سجل التعديلات"].some((row) => row[2] === "logout"));

console.log("changing the code");
const third = sandbox.adminLogin_(SECRET);
sandbox.adminStoreSecret_("Another-Long-Code-2026");
check("the old code stops working", sandbox.adminLogin_(SECRET).ok === false);
check("a new code logs the open session out", throws(() => sandbox.adminList(third.token), "NOT_AUTHORIZED"));
check("the new code works", sandbox.adminLogin_("Another-Long-Code-2026").ok === true);

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
