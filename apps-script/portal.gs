/**
 * Client portal backend: one long code per client, private page, private files.
 *
 * Rules that this file enforces on the server, never in the browser:
 *   - a code is stored only as sha256(salt | code); the sheet never holds the code
 *   - a request returns the record of the code's own client and nothing else
 *   - only the fields in portal-core.gs (PC.CLIENT_FIELDS / RECORD_FIELDS /
 *     FILE_FIELDS) leave the server
 *   - files are read from Drive only after the same ownership check, and the
 *     bytes are returned to the browser; no Drive link is ever handed out
 *   - a revoked client is refused even with the right code
 *   - attempts are limited per code and across the site
 */

var PORTAL = {
  CLIENTS: "بوابة العملاء",
  INTAKE: "العملاء",
  RECORDS: "سجلات العملاء",
  FILES: "ملفات العملاء",
  LOG: "سجل الدخول",

  CLIENT_HEADERS: ["clientId", "codeHash", "salt", "status", "name", "package",
    "packageLabel", "duration", "startDate", "endDate", "isMinor", "guardianName",
    "coachNote", "createdAt", "revokedAt", "lastAccessAt", "phone",
    "statusLine", "agreedList", "paymentStatus", "paidUntil", "codeSuffix"],
  RECORD_HEADERS: ["clientId", "periodLabel", "date", "weight", "height", "bodyFat",
    "muscle", "visceral", "water", "chest", "waist", "hips", "abdomen", "arm",
    "thigh", "advice", "visible"],
  FILE_HEADERS: ["clientId", "id", "label", "kind", "date", "size", "visible"],
  LOG_HEADERS: ["at", "codePrefix", "result", "note"],

  MAX_FILE_BYTES: 15 * 1024 * 1024,

  // where a client opens their page (used in the WhatsApp message the coach sends)
  SITE_CLIENT_URL: "https://coach-mohamed-joda-clients.vercel.app/client",

  // what each package covers, shown on the client's page
  COVER: {
    "انطلاقة": [
      "تحليل القياسات والـ InBody",
      "خطة غذائية مخصصة PDF",
      "تعديل الخطة كل ٣٠ يوم",
      "متابعة على واتساب في مواعيد العمل",
      "صفحتك الخاصة: بياناتك وخطتك",
      "جلسة دعم نفسي وسلوكي كل شهر",
      "رسالة مكتوبة من الكوتش كل ٣٠ يوم"
    ],
    "توازن": [
      "كل اللي في انطلاقة",
      "تعديل الخطة كل ١٥ يوم",
      "برنامج تدريب الجيم كملف منفصل",
      "مكالمة تليفون أسبوعية",
      "جلسة دعم نفسي وسلوكي كل ١٥ يوم",
      "مقارنة الفترات وصور قبل وبعد وتقرير مصغّر في صفحتك",
      "رسالة مكتوبة من الكوتش كل ١٥ يوم"
    ],
    "تحوّل": [
      "كل اللي في توازن",
      "مكالمة فيديو أسبوعية",
      "جلسة دعم نفسي وسلوكي أسبوعية",
      "مراجعة القياسات والصور أسبوعياً بتقرير تقدّم",
      "أولوية في الردود",
      "تحليل كل رقم وخطة الشهر الجاي جاهزة في صفحتك ومؤشر التزام",
      "قبل وبعد جنب بعض",
      "رسالة مكتوبة من الكوتش كل أسبوع"
    ]
  }
};

/* ---------- setup ---------- */

function portalSetup() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const plan = [
    [PORTAL.CLIENTS, PORTAL.CLIENT_HEADERS],
    [PORTAL.RECORDS, PORTAL.RECORD_HEADERS],
    [PORTAL.FILES, PORTAL.FILE_HEADERS],
    [PORTAL.LOG, PORTAL.LOG_HEADERS]
  ];
  plan.forEach(function (item) {
    let sheet = book.getSheetByName(item[0]);
    if (!sheet) sheet = book.insertSheet(item[0]);
    sheet.getRange(1, 1, 1, item[1].length).setValues([item[1]]);
    sheet.getRange(1, 1, 1, item[1].length).setFontWeight("bold").setHorizontalAlignment("center");
    sheet.setFrozenRows(1);
    sheet.setRightToLeft(true);
  });
  SpreadsheetApp.getUi().alert("جهزت شيتات البوابة: " + PORTAL.CLIENTS + " / " + PORTAL.RECORDS + " / " + PORTAL.FILES + " / " + PORTAL.LOG);
}

/* ---------- reading the store ---------- */

function portalSheet_(name, headers) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(name);
  if (!sheet) {
    sheet = book.insertSheet(name);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  } else {
    // keep an older sheet's header row in step when a column is added at the end
    const width = Math.max(sheet.getLastColumn(), headers.length);
    const row = sheet.getRange(1, 1, 1, width).getValues()[0];
    const same = headers.every(function (header, index) {
      return String(row[index] === null || row[index] === undefined ? "" : row[index]) === header;
    });
    if (!same) sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  return sheet;
}

function portalRows_(sheet, headers) {
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const values = sheet.getRange(2, 1, last - 1, headers.length).getValues();
  return values.map(function (row) {
    const out = {};
    headers.forEach(function (header, index) {
      let value = row[index];
      if (value instanceof Date) value = value.toISOString();
      out[header] = value === null || value === undefined ? "" : String(value).trim();
    });
    return out;
  }).filter(function (row) {
    return row.clientId;
  });
}

function portalStore_() {
  return {
    clients: portalRows_(portalSheet_(PORTAL.CLIENTS, PORTAL.CLIENT_HEADERS), PORTAL.CLIENT_HEADERS),
    records: portalRows_(portalSheet_(PORTAL.RECORDS, PORTAL.RECORD_HEADERS), PORTAL.RECORD_HEADERS),
    files: portalRows_(portalSheet_(PORTAL.FILES, PORTAL.FILE_HEADERS), PORTAL.FILE_HEADERS)
  };
}

function portalHash_(salt, code) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(salt) + "|" + pcNormalize(code),
    Utilities.Charset.UTF_8
  );
  return bytes.map(function (byte) {
    const value = (byte < 0 ? byte + 256 : byte).toString(16);
    return value.length === 1 ? "0" + value : value;
  }).join("");
}

function portalCache_() {
  const cache = CacheService.getScriptCache();
  return {
    get: function (key) { return cache.get(key); },
    put: function (key, value, ttl) { cache.put(key, value, ttl); }
  };
}

/* ---------- codes ---------- */

function portalNewCode_() {
  const bytes = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
  let code = "";
  for (let i = 0; i < PC.LEN; i++) {
    const pair = parseInt(bytes.substr(i * 2, 2), 16);
    code += PC.ALPHABET.charAt(pair % PC.ALPHABET.length);
  }
  return pcFormat(code);
}

function portalNewSalt_() {
  return Utilities.getUuid().replace(/-/g, "");
}

function portalNextClientId_(rows) {
  let max = 0;
  rows.forEach(function (row) {
    const match = /^C-(\d+)$/.exec(String(row.clientId || ""));
    if (match) max = Math.max(max, Number(match[1]));
  });
  return "C-" + String(max + 1).padStart(4, "0");
}

/* ---------- coach menu actions ---------- */

function portalMenu_(ui) {
  return ui.createMenu("صفحة العميل")
    .addItem("جهّز شيتات البوابة", "portalSetup")
    .addSeparator()
    .addItem("عميل جديد + كود", "portalAddClientFromPrompt")
    .addItem("كود جديد لعميل (بدل القديم)", "portalRegenerateFromPrompt")
    .addItem("أوقف كود عميل", "portalRevokeFromPrompt")
    .addItem("رجّع كود عميل", "portalUnrevokeFromPrompt")
    .addSeparator()
    .addItem("اربط ملف خطة بعميل", "portalAttachFileFromPrompt")
    .addSeparator()
    .addItem("حوّل أكواد العملاء القديمة لأكواد جديدة", "portalMigrateFromMenu");
}

function portalAddClientFromPrompt() {
  const ui = SpreadsheetApp.getUi();
  const nameAnswer = ui.prompt("عميل جديد", "اسم العميل زي ما هيظهر في صفحته", ui.ButtonSet.OK_CANCEL);
  if (nameAnswer.getSelectedButton() !== ui.Button.OK) return;
  const name = String(nameAnswer.getResponseText() || "").trim();
  if (!name) { ui.alert("محتاج اسم."); return; }

  const packageAnswer = ui.prompt("الباقة", "اكتب: انطلاقة أو توازن أو تحوّل", ui.ButtonSet.OK_CANCEL);
  if (packageAnswer.getSelectedButton() !== ui.Button.OK) return;
  const packageName = String(packageAnswer.getResponseText() || "").trim();
  if (!PORTAL.COVER[packageName]) { ui.alert("الباقة لازم تكون: انطلاقة أو توازن أو تحوّل."); return; }

  const minorAnswer = ui.prompt("عميل تحت 18؟", "اكتب اسم ولي الأمر، أو سيبها فاضية لو العميل فوق 18", ui.ButtonSet.OK_CANCEL);
  if (minorAnswer.getSelectedButton() !== ui.Button.OK) return;
  const guardian = String(minorAnswer.getResponseText() || "").trim();

  const sheet = portalSheet_(PORTAL.CLIENTS, PORTAL.CLIENT_HEADERS);
  const rows = portalRows_(sheet, PORTAL.CLIENT_HEADERS);
  const clientId = portalNextClientId_(rows);
  const code = portalNewCode_();
  const salt = portalNewSalt_();
  const now = new Date().toISOString();

  sheet.appendRow([clientId, pcHash(portalHash_, salt, code), salt, "active", name, packageName,
    packageName, "", "", "", guardian ? "true" : "false", guardian, "",
    now, "", ""]);

  ui.alert("العميل اتضاف\n\n" + name + "  (" + clientId + ")\n\nالكود:\n" + code +
    "\n\nابعتله الرسالة دي:\n\nصفحتك الخاصة جاهزة يا " + name + " 🌟\n" +
    "ادخل من هنا: " + portalUrl_() + "\nالكود بتاعك: " + code +
    "\n\nالكود ده ليك لوحدك، متديهوش لحد.");
}

function portalRegenerateFromPrompt() {
  const ui = SpreadsheetApp.getUi();
  const idAnswer = ui.prompt("كود جديد", "clientId العميل (مثال C-0001)", ui.ButtonSet.OK_CANCEL);
  if (idAnswer.getSelectedButton() !== ui.Button.OK) return;
  const clientId = String(idAnswer.getResponseText() || "").trim();
  const sheet = portalSheet_(PORTAL.CLIENTS, PORTAL.CLIENT_HEADERS);
  const rows = portalRows_(sheet, PORTAL.CLIENT_HEADERS);
  const index = rows.findIndex(function (row) { return row.clientId === clientId; });
  if (index < 0) { ui.alert("مفيش عميل بالرقم ده."); return; }

  const code = portalNewCode_();
  const salt = portalNewSalt_();
  const rowNumber = index + 2;
  sheet.getRange(rowNumber, PORTAL.CLIENT_HEADERS.indexOf("codeHash") + 1).setValue(pcHash(portalHash_, salt, code));
  sheet.getRange(rowNumber, PORTAL.CLIENT_HEADERS.indexOf("salt") + 1).setValue(salt);
  sheet.getRange(rowNumber, PORTAL.CLIENT_HEADERS.indexOf("status") + 1).setValue("active");
  sheet.getRange(rowNumber, PORTAL.CLIENT_HEADERS.indexOf("revokedAt") + 1).setValue("");
  ui.alert("الكود الجديد لـ " + rows[index].name + ":\n\n" + code + "\n\nالكود القديم بطل شغال.");
}

function portalRevokeFromPrompt() {
  const ui = SpreadsheetApp.getUi();
  const idAnswer = ui.prompt("أوقف الكود", "clientId العميل", ui.ButtonSet.OK_CANCEL);
  if (idAnswer.getSelectedButton() !== ui.Button.OK) return;
  portalSetStatus_(String(idAnswer.getResponseText() || "").trim(), "revoked", ui);
}

function portalUnrevokeFromPrompt() {
  const ui = SpreadsheetApp.getUi();
  const idAnswer = ui.prompt("رجّع الكود", "clientId العميل", ui.ButtonSet.OK_CANCEL);
  if (idAnswer.getSelectedButton() !== ui.Button.OK) return;
  portalSetStatus_(String(idAnswer.getResponseText() || "").trim(), "active", ui);
}

function portalSetStatus_(clientId, status, ui) {
  const sheet = portalSheet_(PORTAL.CLIENTS, PORTAL.CLIENT_HEADERS);
  const rows = portalRows_(sheet, PORTAL.CLIENT_HEADERS);
  const index = rows.findIndex(function (row) { return row.clientId === clientId; });
  if (index < 0) { ui.alert("مفيش عميل بالرقم ده."); return; }
  sheet.getRange(index + 2, PORTAL.CLIENT_HEADERS.indexOf("status") + 1).setValue(status);
  sheet.getRange(index + 2, PORTAL.CLIENT_HEADERS.indexOf("revokedAt") + 1)
    .setValue(status === "revoked" ? new Date().toISOString() : "");
  ui.alert((status === "revoked" ? "الكود اتوقف لـ " : "الكود رجع شغال لـ ") + rows[index].name);
}

function portalAttachFileFromPrompt() {
  const ui = SpreadsheetApp.getUi();
  const idAnswer = ui.prompt("ملف لعميل", "clientId العميل", ui.ButtonSet.OK_CANCEL);
  if (idAnswer.getSelectedButton() !== ui.Button.OK) return;
  const clientId = String(idAnswer.getResponseText() || "").trim();

  const linkAnswer = ui.prompt("الملف", "الصق لينك ملف الدرايف أو الـ file id", ui.ButtonSet.OK_CANCEL);
  if (linkAnswer.getSelectedButton() !== ui.Button.OK) return;
  const raw = String(linkAnswer.getResponseText() || "").trim();
  const match = /\/d\/([A-Za-z0-9_-]{20,})/.exec(raw) || /id=([A-Za-z0-9_-]{20,})/.exec(raw);
  const fileId = match ? match[1] : raw;
  if (!fileId) { ui.alert("مش لاقي file id."); return; }

  const labelAnswer = ui.prompt("اسم الملف في الصفحة", "مثال: خطة ديسمبر", ui.ButtonSet.OK_CANCEL);
  if (labelAnswer.getSelectedButton() !== ui.Button.OK) return;
  const label = String(labelAnswer.getResponseText() || "").trim() || "خطة";

  let size = "";
  let mime = "";
  try {
    const file = DriveApp.getFileById(fileId);
    size = String(file.getSize());
    mime = file.getMimeType();
  } catch (error) {
    ui.alert("مش قادر أفتح الملف ده. اتأكد إنه في الدرايف بتاعك.");
    return;
  }

  const sheet = portalSheet_(PORTAL.FILES, PORTAL.FILE_HEADERS);
  sheet.appendRow([clientId, fileId, label, mime === "application/pdf" ? "plan" : "file",
    new Date().toISOString().slice(0, 10), size, "true"]);
  ui.alert("الملف اتربط بـ " + clientId + "\n" + label);
}

function portalUrl_() {
  // the client page on the site, not the script endpoint
  return PORTAL.SITE_CLIENT_URL;
}

/* ---------- request handling ---------- */

function portalLog_(result, prefix, note) {
  try {
    const sheet = portalSheet_(PORTAL.LOG, PORTAL.LOG_HEADERS);
    sheet.appendRow([new Date().toISOString(), prefix || "", result, note || ""]);
  } catch (error) {
    // a failed log must never break a client's request
  }
}

/* The intake form row that belongs to this code. Matched on the code itself, so
   a client can only ever reach his own row. Anything else on that row stays here. */
function portalIntakeRow_(code) {
  try {
    const book = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName(PORTAL.INTAKE);
    if (!sheet) return null;
    const values = sheet.getDataRange().getValues();
    if (!values.length) return null;
    const header = values[0];
    const col = header.indexOf("كود العميل");
    if (col < 0) return null;
    const want = pcNormalize(code);
    for (let r = 1; r < values.length; r++) {
      if (pcNormalize(values[r][col]) !== want) continue;
      return { header: header, row: values[r] };
    }
  } catch (error) {
    return null;
  }
  return null;
}

function portalResolveRequest_(payload) {
  const code = pcNormalize(payload.code);
  const cache = portalCache_();
  const found = pcResolve(portalStore_(), code, portalHash_);
  const prefix = code.slice(0, 4);

  if (found.status === "invalid" || found.status === "unknown") {
    // only failures are counted, so real clients can never lock each other out
    const perCode = pcRateLimit(cache, "rl:c:" + (prefix || "none"), PC.MAX_ATTEMPTS, PC.ATTEMPT_WINDOW_SEC);
    const globalLimit = pcRateLimit(cache, "rl:g", PC.GLOBAL_MAX, PC.GLOBAL_WINDOW_SEC);
    portalLog_("fail", prefix, found.status);
    if (!globalLimit.allowed) {
      return { ok: false, code: "RATE", message: "محاولات كتير على الموقع. استنى شوية وجرب تاني." };
    }
    if (!perCode.allowed) {
      return { ok: false, code: "RATE", message: "محاولات كتير بالكود ده. استنى ربع ساعة وجرب تاني." };
    }
    return { ok: false, code: "AUTH", message: "الكود مش صح. اتأكد منه، أو كلم الكوتش." };
  }

  if (found.status === "revoked") {
    portalLog_("revoked", prefix, "");
    return { ok: false, code: "REVOKED", message: "الكود ده متوقف. كلم الكوتش يعملك كود جديد." };
  }

  const client = found.client;
  const perCodeOk = pcRateLimit(cache, "rl:ok:" + client.clientId, 60, 3600);
  if (!perCodeOk.allowed) {
    return { ok: false, code: "RATE", message: "فتحت صفحتك مرات كتير. استنى شوية." };
  }

  const intake = portalIntakeRow_(code);
  const payloadOut = pcPayload(portalStore_(), client, intake ? pcIntakeProfile(intake.row, intake.header) : null);
  payloadOut.cover = PORTAL.COVER[client.package] || [];
  /* he already sent the second half: his page stops asking him to */
  payloadOut.detailsDone = portalDetailsSubmitted_(client.clientId);
  payloadOut.minorNote = client.isMinor === "true" && client.guardianName
    ? "الصفحة دي بتاعة " + client.guardianName + " المسؤول عن " + client.name + "، والكود بيفتح الملف لصاحبه."
    : "";

  portalLog_("ok", prefix, client.clientId);
  return { ok: true, portal: payloadOut };
}

/** Has this client ever submitted the «كمّل بياناتك» form? */
function portalDetailsSubmitted_(clientId) {
  try {
    return portalIntakeRows_(clientId).some(function (row) {
      return String(row.entryType || "") === "details";
    });
  } catch (error) {
    return false;
  }
}

/**
 * The picture a client's own file row points at, when no Drive file carries the
 * name the coach uses. The row is the same private Drive file: nothing here is
 * ever a public site asset.
 */
function portalPictureRow_(store, clientId, kind) {
  const want = kind === "inbody" ? ["inbody"] : ["portrait", "photo"];
  let best = "";
  let bestDate = "";
  ((store && store.files) || []).forEach(function (row) {
    if (!row || row.clientId !== clientId) return;
    if (String(row.visible || "") === "false") return;
    if (want.indexOf(String(row.kind || "").toLowerCase()) < 0) return;
    const date = String(row.date || "");
    if (!best || date >= bestDate) { best = row.id; bestDate = date; }
  });
  return best;
}

/**
 * The picture we made for this client — his portrait or his InBody scan — as
 * bytes, for the page his own code opens. The image never sits on a public URL:
 * the code owns it, the same way it owns his plan files.
 */
function portalPictureRequest_(payload) {
  const code = pcNormalize(payload.code);
  const cache = portalCache_();
  const perCode = pcRateLimit(cache, "rl:p:" + code.slice(0, 4), 40, 900);
  if (!perCode.allowed) return { ok: false, code: "RATE", message: "تحميلات كتير. استنى شوية." };

  const found = pcResolve(portalStore_(), code, portalHash_);
  if (found.status !== "ok") {
    portalLog_("picture-refused", code.slice(0, 4), found.status);
    return { ok: false, code: "AUTH", message: "مش قادر أفتح الصورة." };
  }

  const kind = String(payload.kind || "portrait") === "inbody" ? "inbody" : "portrait";
  const store = portalStore_();
  let fileId = mjClientPicture_(found.client.clientId, kind);
  if (!fileId) fileId = portalPictureRow_(store, found.client.clientId, kind);
  if (!fileId) return { ok: true, found: false };

  try {
    const file = DriveApp.getFileById(fileId);
    if (file.getSize() > PORTAL.MAX_FILE_BYTES) return { ok: true, found: false };
    const blob = file.getBlob();
    portalLog_("picture", code.slice(0, 4), found.client.clientId + " " + kind);
    return {
      ok: true,
      found: true,
      name: file.getName(),
      mimeType: file.getMimeType(),
      data: Utilities.base64Encode(blob.getBytes())
    };
  } catch (error) {
    return { ok: true, found: false };
  }
}

function portalFileRequest_(payload) {
  const code = pcNormalize(payload.code);
  const cache = portalCache_();
  const perCode = pcRateLimit(cache, "rl:f:" + code.slice(0, 4), 40, 900);
  if (!perCode.allowed) {
    return { ok: false, code: "RATE", message: "تحميلات كتير. استنى شوية." };
  }

  const found = pcResolve(portalStore_(), code, portalHash_);
  if (found.status !== "ok") {
    portalLog_("file-refused", code.slice(0, 4), found.status);
    return { ok: false, code: "AUTH", message: "مش قادر أفتح الملف ده." };
  }

  const clientId = found.client.clientId;
  const fileId = String(payload.fileId || "");
  const store = portalStore_();
  const row = store.files.find(function (item) {
    return item.clientId === clientId && item.id === fileId && item.visible !== "false";
  });
  if (!row) {
    portalLog_("file-refused", code.slice(0, 4), "not owned");
    return { ok: false, code: "AUTH", message: "مش قادر أفتح الملف ده." };
  }

  try {
    const file = DriveApp.getFileById(row.id);
    if (file.getSize() > PORTAL.MAX_FILE_BYTES) {
      return { ok: false, code: "BIG", message: "الملف كبير، كلم الكوتش يبعتهولك على واتساب." };
    }
    const blob = file.getBlob();
    portalLog_("file", code.slice(0, 4), clientId + " " + row.id);
    return {
      ok: true,
      file: {
        name: row.label || file.getName(),
        mimeType: file.getMimeType(),
        data: Utilities.base64Encode(blob.getBytes())
      }
    };
  } catch (error) {
    return { ok: false, code: "ERROR", message: "الملف مش متاح دلوقتي." };
  }
}

/* ---------- one code, used by the registration form and the client page ---------- */

/** Resolve a code without the public entry point's rate limiting. */
function portalResolveCode_(rawCode) {
  return pcResolve(portalStore_(), pcNormalize(rawCode), portalHash_);
}

/** Create a client record and a fresh code. The code is returned once, never stored. */
function portalCreateClient_(info) {
  info = info || {};
  const sheet = portalSheet_(PORTAL.CLIENTS, PORTAL.CLIENT_HEADERS);
  const rows = portalRows_(sheet, PORTAL.CLIENT_HEADERS);
  const clientId = portalNextClientId_(rows);
  // the coach's rule: two initials, the package letter, the last three digits of
  // the phone. mjAssignCode_ appends 1, 2, 3 ... only when two clients collide.
  let code = portalNewCode_();
  let codeSuffix = "";
  try {
    if (typeof mjAssignCode_ === "function") {
      const assigned = mjAssignCode_(
        { fullName: info.name, package: info.package, phone: info.phone },
        function (candidate) {
          return rows.some(function (row) {
            return row.codeHash && row.salt && pcHash(portalHash_, row.salt, candidate) === String(row.codeHash);
          });
        }
      );
      code = assigned.code;
      codeSuffix = assigned.suffix || "";
    }
  } catch (error) {
    code = portalNewCode_();
    codeSuffix = "";
  }
  const salt = portalNewSalt_();
  const now = new Date().toISOString();
  sheet.appendRow([
    clientId, pcHash(portalHash_, salt, code), salt, "active",
    info.name || "", info.package || "", info.package || "", info.duration || "",
    info.startDate || "", info.endDate || "",
    info.isMinor ? "true" : "false", info.guardianName || "", info.coachNote || "",
    now, "", "", String(info.phone || "")
  ]);
  if (codeSuffix) {
    const suffixCol = PORTAL.CLIENT_HEADERS.indexOf("codeSuffix");
    if (suffixCol >= 0) sheet.getRange(sheet.getLastRow(), suffixCol + 1).setValue(codeSuffix);
  }
  return { clientId: clientId, code: code, suffix: codeSuffix };
}

/** Keep the client's package in step with the last thing they registered for. */
function portalTouchClient_(clientId, info) {
  info = info || {};
  if (!info.package && !info.duration) return;
  const sheet = portalSheet_(PORTAL.CLIENTS, PORTAL.CLIENT_HEADERS);
  const rows = portalRows_(sheet, PORTAL.CLIENT_HEADERS);
  const index = rows.findIndex(function (row) { return row.clientId === clientId; });
  if (index < 0) return;
  const rowNumber = index + 2;
  if (info.package) {
    sheet.getRange(rowNumber, PORTAL.CLIENT_HEADERS.indexOf("package") + 1).setValue(info.package);
    sheet.getRange(rowNumber, PORTAL.CLIENT_HEADERS.indexOf("packageLabel") + 1).setValue(info.package);
  }
  if (info.duration) {
    sheet.getRange(rowNumber, PORTAL.CLIENT_HEADERS.indexOf("duration") + 1).setValue(info.duration);
  }
}

/** The intake rows that belong to one client. */
function portalIntakeRows_(clientId) {
  const sheet = getSheet_();
  ensureHeaders_(sheet);
  const columns = sheetColumns_(sheet);
  const index = fieldIndex_("clientId");
  const last = sheet.getLastRow();
  if (index < 0 || last < 2) return [];
  const values = sheet.getRange(2, 1, last - 1, sheet.getLastColumn()).getValues();
  return values
    .filter(function (row) { return String(row[index] || "").trim() === String(clientId); })
    .map(function (row) { return rowToObject_(row, columns); });
}

/**
 * What the registration form gets back for a code: enough to prefill the form,
 * nothing more. Same code, same rules, same server-side check as the client page.
 */
function portalLookupForForm_(payload) {
  const code = pcNormalize(payload.code);
  const cache = portalCache_();
  const found = pcResolve(portalStore_(), code, portalHash_);
  const prefix = code.slice(0, 4);

  if (found.status !== "ok") {
    const perCode = pcRateLimit(cache, "rl:c:" + (prefix || "none"), PC.MAX_ATTEMPTS, PC.ATTEMPT_WINDOW_SEC);
    const globalLimit = pcRateLimit(cache, "rl:g", PC.GLOBAL_MAX, PC.GLOBAL_WINDOW_SEC);
    portalLog_("form-" + found.status, prefix, "");
    if (!globalLimit.allowed || !perCode.allowed) {
      return { ok: false, code: "RATE", message: "محاولات كتير. استنى شوية وجرب تاني." };
    }
    return { ok: true, found: false, message: "الكود مش موجود." };
  }

  const rows = portalIntakeRows_(found.client.clientId);
  const latest = rows.length ? rows[rows.length - 1] : {};
  portalLog_("form-ok", prefix, found.client.clientId);

  return {
    ok: true,
    found: true,
    clientCode: pcFormat(code),
    clientId: found.client.clientId,
    submissions: rows.length,
    client: {
      fullName: latest.fullName || found.client.name || "",
      phone: latest.phone || "",
      gender: latest.gender || "",
      age: latest.age || "",
      height: latest.height || "",
      email: latest.email || "",
      clientType: valueFromLabel_(CLIENT_TYPE_LABELS, latest.clientType),
      goal: valueFromLabel_(GOAL_LABELS, latest.goal),
      package: latest.package || found.client.package || "",
      duration: latest.duration || found.client.duration || "",
      planColour: latest.planColour || ""
    }
  };
}

/**
 * Move every client registered under the old 4-character code onto a new
 * 8-character one. One client per phone number; rows already linked are skipped,
 * so it is safe to run twice. The new codes go to a sheet; nothing is sent.
 */
function portalMigrateLegacyCodes_() {
  const ui = SpreadsheetApp.getUi();
  const sheet = getSheet_();
  ensureHeaders_(sheet);
  const last = sheet.getLastRow();
  if (last < 2) {
    ui.alert("مفيش عملاء في الشيت.");
    return;
  }

  const width = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, width).getValues()[0].map(String);
  const idCol = headers.indexOf("clientId");
  const phoneCol = headers.indexOf("رقم الهاتف");
  const nameCol = headers.indexOf("الاسم الثلاثي");
  const ageCol = headers.indexOf("العمر");
  const packageCol = headers.indexOf("الباقة");
  const durationCol = headers.indexOf("مدة الاشتراك");

  if (idCol < 0) {
    ui.alert("عمود clientId مش موجود. جرّب تاني بعد ما الشيت يتحدث.");
    return;
  }

  const rows = sheet.getRange(2, 1, last - 1, width).getValues();
  const byPerson = {};
  const order = [];

  rows.forEach(function (row, index) {
    if (String(row[idCol] || "").trim()) return;
    const phone = phoneCol >= 0 ? String(row[phoneCol] || "").replace(/[^0-9]/g, "") : "";
    const key = phone || ("row-" + (index + 2));
    if (!byPerson[key]) {
      byPerson[key] = {
        rows: [],
        name: nameCol >= 0 ? String(row[nameCol] || "") : "",
        age: ageCol >= 0 ? row[ageCol] : "",
        package: packageCol >= 0 ? String(row[packageCol] || "") : "",
        duration: durationCol >= 0 ? String(row[durationCol] || "") : ""
      };
      order.push(key);
    }
    byPerson[key].rows.push(index + 2);
  });

  if (!order.length) {
    ui.alert("كل العملاء عندهم كود جديد بالفعل.");
    return;
  }

  const output = [["الاسم", "الكود الجديد", "clientId", "رقم الموبايل"]];
  const idColNumber = idCol + 1;

  order.forEach(function (key) {
    const person = byPerson[key];
    const created = portalCreateClient_({
      name: person.name,
      package: person.package,
      duration: person.duration,
      isMinor: Number(person.age) < 18
    });
    person.rows.forEach(function (rowNumber) {
      sheet.getRange(rowNumber, idColNumber).setValue(created.clientId);
    });
    output.push([person.name, created.code, created.clientId, key.indexOf("row-") === 0 ? "" : key]);
  });

  const book = SpreadsheetApp.getActiveSpreadsheet();
  let out = book.getSheetByName("أكواد جديدة");
  if (out) out.clear();
  else out = book.insertSheet("أكواد جديدة");
  out.getRange(1, 1, output.length, 4).setValues(output);
  out.getRange(1, 1, 1, 4).setFontWeight("bold");
  out.setRightToLeft(true);
  out.setFrozenRows(1);

  ui.alert("اتعمل " + order.length + " كود جديد.\n\nالأكواد في شيت «أكواد جديدة».\nالكود القديم (MJ-XXXX) بطل شغال، فابعت لكل عميل كوده الجديد.");
}

function portalMigrateFromMenu() {
  portalMigrateLegacyCodes_();
}

