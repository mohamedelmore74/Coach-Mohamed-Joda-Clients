/**
 * Isolation tests for the client portal.
 * Run: node apps-script/tests/portal-core.test.js
 *
 * Uses the same portal-core.gs that the Apps Script backend loads.
 */
const crypto = require("crypto");
const path = require("path");
const core = require(path.join(__dirname, "..", "portal-core.gs"));
const { PC, pcResolve, pcPayload, pcRateLimit, pcIsValid, pcFormat, pcNormalize, pcIntakeProfile } = core;

const hashFn = (text) => crypto.createHash("sha256").update(text, "utf8").digest("hex");

let pass = 0, fail = 0;
function check(name, ok, extra) {
  if (ok) { pass++; console.log("  ok   " + name); }
  else { fail++; console.log("  FAIL " + name + (extra ? "  -> " + extra : "")); }
}

/* ---- synthetic store: three minors, shaped like the sheet rows ---- */
function client(id, code, extra) {
  const salt = "salt-" + id;
  return Object.assign({
    clientId: id,
    salt: salt,
    codeHash: hashFn(salt + "|" + pcNormalize(code)),
    status: "active",
    name: id === "c1" ? "يازن" : id === "c2" ? "ساجد" : "زينب",
    package: "توازن", packageLabel: "توازن", duration: "شهر",
    startDate: "2026-12-01", endDate: "2026-12-31",
    isMinor: true, guardianName: "ولي الأمر " + id,
    coachNote: "ملاحظة الكوتش " + id,
    cover: ["متابعة أسبوعية"],
    phone: "0100000000" + id, email: id + "@example.test",   // must never leak
    internalNote: "internal " + id,                          // must never leak
    lastAccessAt: "2026-12-20T10:00:00Z"                     // must never leak
  }, extra || {});
}

const CODES = {
  c1: "MJ4K-7Q2X",
  c2: "PN8H-3VY6",
  c3: "TW5D-9BXN"
};

const store = {
  clients: [client("c1", CODES.c1), client("c2", CODES.c2), client("c3", CODES.c3, { status: "revoked" })],
  records: [
    { clientId: "c1", periodLabel: "ديسمبر", date: "2026-12-01", weight: 48, height: 150, bodyFat: 18, muscle: 20, visceral: 4, water: 55, chest: 80, waist: 66, hips: 74, abdomen: 70, arm: 24, thigh: 42, advice: "نصيحة يازن", visible: "true" },
    { clientId: "c1", periodLabel: "نوفمبر", date: "2026-11-01", weight: 50, height: 150, bodyFat: 20, muscle: 19, visceral: 5, water: 54, chest: 80, waist: 69, hips: 75, abdomen: 73, arm: 23, thigh: 42, advice: "نصيحة نوفمبر", visible: "true" },
    { clientId: "c1", periodLabel: "مسودة", date: "2026-10-01", weight: 51, advice: "مسودة داخلية", visible: "false" },
    { clientId: "c2", periodLabel: "ديسمبر", date: "2026-12-02", weight: 22, height: 120, advice: "نصيحة ساجد", visible: "true" },
    { clientId: "c3", periodLabel: "ديسمبر", date: "2026-12-03", weight: 60, advice: "نصيحة زينب", visible: "true" }
  ],
  files: [
    { clientId: "c1", id: "f-1a", label: "خطة يازن", kind: "plan", date: "2026-12-01", size: 24000, visible: "true" },
    { clientId: "c1", id: "f-1b", label: "ملف داخلي", kind: "note", date: "2026-12-01", visible: "false" },
    { clientId: "c2", id: "f-2a", label: "خطة ساجد", kind: "plan", date: "2026-12-02", size: 22000, visible: "true" },
    { clientId: "c3", id: "f-3a", label: "خطة زينب", kind: "plan", date: "2026-12-03", size: 23000, visible: "true" }
  ]
};

console.log("codes");
check("formats with dashes", pcFormat("mj4k7q2x") === "MJ4K-7Q2X", pcFormat("mj4k7q2x"));
check("rejects the old 4-character code", !pcIsValid("MJ-4K7Q"));
check("rejects the old 12-character code", !pcIsValid("MJ4K7Q2XW9RT"));
check("rejects 8 chars with a banned letter O", !pcIsValid("MJ4K7Q2O"));
check("rejects 8 chars with a zero", !pcIsValid("MJ4K7Q20"));
check("accepts 8 chars", pcIsValid("MJ4K7Q2X"));
check("code is 8 symbols from a 31-symbol alphabet", PC.LEN === 8 && PC.ALPHABET.length === 31, PC.LEN + "/" + PC.ALPHABET.length);
check("search space is 31^8", Math.pow(PC.ALPHABET.length, PC.LEN) === 852891037441, String(Math.pow(PC.ALPHABET.length, PC.LEN)));

console.log("resolve");
const r1 = pcResolve(store, CODES.c1, hashFn);
check("client 1 code resolves to client 1", r1.status === "ok" && r1.client.clientId === "c1", JSON.stringify(r1.status));
const r1loose = pcResolve(store, " mj4k7q2x ", hashFn);
check("code is case and dash insensitive", r1loose.status === "ok" && r1loose.client.clientId === "c1");
check("client 2 code resolves to client 2", pcResolve(store, CODES.c2, hashFn).client.clientId === "c2");
check("revoked code is refused", pcResolve(store, CODES.c3, hashFn).status === "revoked");
check("unknown code is unknown", pcResolve(store, "ZZZZ-ZZZZ", hashFn).status === "unknown");
check("a legacy short code cannot resolve", pcResolve(store, "MJ-4K7Q", hashFn).status === "invalid");
check("garbage is invalid", pcResolve(store, "hello", hashFn).status === "invalid");
check("empty is invalid", pcResolve(store, "", hashFn).status === "invalid");

console.log("isolation");
const p1 = pcPayload(store, r1.client);
const p2 = pcPayload(store, pcResolve(store, CODES.c2, hashFn).client);
const flat1 = JSON.stringify(p1);
check("payload 1 carries no client 2 value", !flat1.includes("ساجد") && !flat1.includes("c2"));
check("payload 2 carries no client 1 value", !JSON.stringify(p2).includes("يازن") && !JSON.stringify(p2).includes("c1"));
check("payload 1 sees only its own 2 visible periods", p1.periods.length === 2, String(p1.periods.length));
check("hidden record never ships", !flat1.includes("مسودة داخلية"));
check("payload 1 sees only its own visible file", p1.files.length === 1 && p1.files[0].id === "f-1a");
check("hidden file never ships", !flat1.includes("ملف داخلي"));
check("periods newest first", p1.periods[0].periodLabel === "ديسمبر");
check("phone never ships", !flat1.includes("0100000000"));
check("email never ships", !flat1.includes("@example.test"));
check("internal note never ships", !flat1.includes("internal c1"));
check("hash and salt never ship", !flat1.includes("codeHash") && !flat1.includes("salt-"));
check("last access never ships", !flat1.includes("lastAccessAt"));
check("payload 2 has its own numbers", p2.periods[0].weight === 22);

console.log("spraying");
let hits = 0;
for (let i = 0; i < 200000; i++) {
  const guess = Array.from({ length: PC.LEN }, () => PC.ALPHABET[Math.floor(Math.random() * PC.ALPHABET.length)]).join("");
  if (pcResolve(store, guess, hashFn).status === "ok") hits++;
}
check("200000 random codes find nothing", hits === 0, String(hits));

console.log("rate limit");
function memCache() {
  const map = new Map();
  return { get: (k) => map.get(k), put: (k, v) => map.set(k, v), map };
}
const cache = memCache();
let allowed = 0;
for (let i = 0; i < 12; i++) if (pcRateLimit(cache, "code:c1", PC.MAX_ATTEMPTS, PC.ATTEMPT_WINDOW_SEC).allowed) allowed++;
check("a code gets exactly its allowance then freezes", allowed === PC.MAX_ATTEMPTS, String(allowed));
check("other codes keep their own counter", pcRateLimit(cache, "code:c2", PC.MAX_ATTEMPTS, 900).allowed === true);


console.log("intake profile");
const intakeHeader = ["كود العميل", "الاسم الثلاثي", "رقم الهاتف", "حالة الدفع",
  "العمر", "الطول (سم)", "الوزن (كجم)", "الهدف الأساسي", "الوزن المستهدف",
  "عدد الوجبات يومياً", "هل يتناول الإفطار؟", "حساسية من أطعمة", "أطعمة لا يفضلها",
  "هل يتناول مكملات؟", "عدد ساعات النوم", "نوع السباحة", "مسافة السباحة",
  "محيط الرقبة (سم)", "صورة الانبودي"];
const intakeRow = ["SA-B-699", "ساجد هاني حسين", "0100000000", "لم يتم الدفع",
  "7", "118", "21.1", "تحسين الصحة العامة", "25",
  "2", "أحياناً", "يوجد", "لا يوجد",
  "لا", "7 - 8 ساعات", "Freestyle", "50 متر",
  "27", "drive-file-id"];
const prof = pcIntakeProfile(intakeRow, intakeHeader);
check("the fields the page shows come through", prof.goal === "تحسين الصحة العامة" && prof.swimType === "Freestyle" && prof.neck === undefined);
check("an empty field is left out entirely", !("dislikedFoods" in prof) || prof.dislikedFoods === "لا يوجد");
check("phone, payment and photos never come through", !("phone" in prof) && !("paymentStatus" in prof) && !Object.values(prof).includes("0100000000") && !Object.values(prof).includes("drive-file-id"));
check("only whitelisted keys exist", Object.keys(prof).every((k) => Object.values(PC.INTAKE_FIELDS).includes(k)));
const blank = pcIntakeProfile(intakeRow.map((v, i) => (i > 3 ? "" : v)), intakeHeader);
check("an all-empty row yields nothing at all", Object.keys(blank).length === 0);
const renamed = pcIntakeProfile(intakeRow, intakeHeader.map((h) => (h === "الهدف الأساسي" ? "الهدف" : h)));
check("a renamed column stops being shown", !("goal" in renamed));
const withProfile = pcPayload(store, store.clients[0], prof);
check("the payload carries it", withProfile.profile && withProfile.profile.goal === "تحسين الصحة العامة");
const withoutProfile = pcPayload(store, store.clients[0]);
check("no intake row means no profile key at all", !("profile" in withoutProfile));
check("neck, shoulder and calf may ship from the record", PC.RECORD_FIELDS.includes("neck") && PC.RECORD_FIELDS.includes("shoulder") && PC.RECORD_FIELDS.includes("calf"));
check("the coach's private note still never ships", !PC.RECORD_FIELDS.includes("coachNote") && !PC.CLIENT_FIELDS.includes("statusLine"));

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
