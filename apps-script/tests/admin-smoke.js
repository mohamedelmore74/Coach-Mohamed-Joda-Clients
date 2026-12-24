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
  base64Encode: (bytes) => Buffer.from(bytes || []).toString("base64"),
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
  { clientId: "C-0001", name: "يازن", phone: "01000000482", package: "توازن", duration: "شهر", status: "active", isMinor: "true", guardianName: "ولي أمر يازن", startDate: "2026-12-01", endDate: "2026-12-31", coachNote: "ملاحظة", salt: "s1", codeHash: "h1" },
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
const driveFiles = [
  { id: "img-0001", name: "c-0001.png" },
  { id: "img-0001-inbody", name: "c-0001-inbody.jpg" },
  { id: "img-0003", name: "c-0003.png" }
];
sandbox.DriveApp = {
  getFileById: (id) => ({
    getId: () => id,
    getName: () => "c-0001.png",
    getMimeType: () => "image/png",
    getSize: () => 1234,
    getBlob: () => ({ getBytes: () => [137, 80, 78, 71] })
  }),
  searchFiles: (query) => {
    const term = String((query.match(/title contains "([^"]*)"/) || [])[1] || "").toLowerCase();
    const hits = driveFiles.filter((f) => f.name.toLowerCase().indexOf(term) >= 0);
    let i = 0;
    return {
      hasNext: () => i < hits.length,
      next: () => {
        const file = hits[i++];
        return { getId: () => file.id, getName: () => file.name };
      }
    };
  }
};

/* ---------- load the real files ---------- */
vm.runInContext(fs.readFileSync(path.join(dir, "admin-core.gs"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(dir, "code-generator.gs"), "utf8"), sandbox);
/* Code.gs carries the sheet's field list, which the panel's whole-record view is built from */
vm.runInContext(fs.readFileSync(path.join(dir, "Code.gs"), "utf8"), sandbox);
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

/* the «ناقص» flag comes with the two things the send-link button needs */
const flagged = list.clients.filter((c) => c.incomplete);
check("both seeded clients are marked incomplete", flagged.length === 2, JSON.stringify(flagged.map((c) => c.clientId)));
check("a flagged client with a phone carries a code to build his link from",
  flagged.filter((c) => c.phone).every((c) => /^[A-Z]{2}-[ABC]-[0-9]{3}/.test(String(c.code))),
  JSON.stringify(flagged.map((c) => c.code)));
check("a flagged client with no phone gets no code and breaks nothing",
  flagged.filter((c) => !c.phone).every((c) => c.code === ""),
  JSON.stringify(flagged.map((c) => c.phone)));
check("a complete client carries no code in the list", list.clients.filter((c) => !c.incomplete).every((c) => !c.code));
const client = sandbox.adminClient(good.token, "C-0001");
check("one client loads in full", client.ok && client.client.clientId === "C-0001" && client.periods.length === 1);

/* the picture we made for him: the plain <clientId>.png, never his inbody photo */
const noPhoto = sandbox.adminClient(good.token, "C-0002");
/* the made picture comes back as bytes through the coach's own session */
const made = sandbox.adminMadePhoto(good.token, "C-0001");
check("the made picture is handed back with its type", made.ok === true && made.found === true && made.mimeType === "image/png", JSON.stringify(made).slice(0, 120));
check("and with its bytes", typeof made.data === "string" && made.data.length > 0, String(made.data || "").slice(0, 40));
const none = sandbox.adminMadePhoto(good.token, "C-0002");
check("a client with no made picture gets found:false", none.ok === true && none.found === false, JSON.stringify(none));
check("the made picture needs the coach's session", throws(() => sandbox.adminMadePhoto("0".repeat(64), "C-0001"), "NOT_AUTHORIZED"));

/* the whole-record view is built from the field map the server hands over */
const fields = client.fields || {};
const labelKeys = Object.keys(fields.labels || {});
check("the panel gets the sheet's field labels", fields.labels && fields.labels.fullName === "الاسم الثلاثي", JSON.stringify(fields.labels || {}).slice(0, 80));
check("the record is split into groups", Array.isArray(fields.groups) && fields.groups.length >= 5, String((fields.groups || []).length));
check("every field a group names has a label",
  (fields.groups || []).every((g) => g.keys.every((k) => labelKeys.indexOf(k) >= 0)),
  JSON.stringify((fields.groups || []).map((g) => g.keys.filter((k) => labelKeys.indexOf(k) < 0))));
check("payment and measurements are both in the record",
  (fields.groups || []).some((g) => g.keys.indexOf("paymentState") >= 0) &&
  (fields.groups || []).some((g) => g.keys.indexOf("waist") >= 0));
check("every submission carries all its columns", client.intake.every((row) => row.all && typeof row.all === "object"), JSON.stringify(client.intake).slice(0, 120));

/* a «كمّل بياناتك» row is newer than the signup row: the panel must show the
   new measurements and photos, and keep the payment the new row did not carry */
const realIntake = sandbox.portalIntakeRows_;
sandbox.portalIntakeRows_ = () => ([
  { orderNumber: "MJ-1001", submittedAt: "2026-11-01T10:00:00Z", phone: "0100", package: "توازن", paymentState: "مدفوع", amountDue: "0" },
  { orderNumber: "MJ-1002", submittedAt: "2026-12-23T19:00:00Z", phone: "0100", package: "", paymentState: "", amountDue: "", waist: "70" }
]);
const afterDetails = sandbox.adminClient(good.token, "C-0001");
sandbox.portalIntakeRows_ = realIntake;
check("the newest submission is the one the panel shows", afterDetails.intake[0].orderNumber === "MJ-1002", JSON.stringify(afterDetails.intake.map((r) => r.orderNumber)));
check("the payment the completion row did not carry is kept", afterDetails.intake[0].paymentState === "مدفوع", JSON.stringify(afterDetails.intake[0]));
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
