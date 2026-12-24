/**
 * Coach admin page - the key, and who gets in.
 *
 * There is no Google sign-in here. The coach sets one secret code himself, from
 * the sheet menu («كود الأدمن»), typed in his own browser. It never travels
 * through chat, email or any agent, and it is never written down: only a salted,
 * stretched hash of it is stored (admin-core.gs does the hashing and the rules).
 *
 * Entering it once gets a random session token. That token is what the page
 * sends on every later call. It dies after 8 hours, or 2 hours untouched, and
 * «خروج» deletes it on the server. The secret itself never leaves the login call.
 *
 * Every write re-checks the token, validates its input, and appends a line to
 * سجل التعديلات, so no record can change without a line saying when and by which
 * session it changed.
 */

var ADMIN = {
  LOG_SHEET: "سجل التعديلات",
  LOG_HEADERS: ["at", "actor", "action", "clientId", "detail"],
  PACKAGES: ["انطلاقة", "توازن", "تحوّل"],
  ACTOR: "الكوتش",

  PROP_SALT: "ADMIN_SALT",
  PROP_HASH: "ADMIN_HASH",
  PROP_ITER: "ADMIN_ITER",
  PROP_SET_AT: "ADMIN_SET_AT",
  SESSION_PREFIX: "sess_",
  FAIL_KEY: "admin-login-fail",
  TOUCH_SEC: 300
};

function adminProps_() {
  return PropertiesService.getScriptProperties();
}

function adminCache_() {
  return CacheService.getScriptCache();
}

/** hex SHA-256, the hashFn the shared core expects */
function adminHash_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8)
    .map(function (byte) {
      var value = byte < 0 ? byte + 256 : byte;
      return (value < 16 ? "0" : "") + value.toString(16);
    })
    .join("");
}

function adminConfigured_() {
  try {
    return Boolean(adminProps_().getProperty(ADMIN.PROP_HASH));
  } catch (error) {
    return false;
  }
}

function adminLog_(actor, action, clientId, detail) {
  try {
    const sheet = portalSheet_(ADMIN.LOG_SHEET, ADMIN.LOG_HEADERS);
    sheet.appendRow([new Date().toISOString(), actor || "", action || "", clientId || "", detail || ""]);
  } catch (error) {
    // a failed log must not lose the change
  }
}

/* ---------- the secret code ---------- */

function adminTokenNew_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "").toLowerCase();
}

/** Store a new secret. Only its salted hash is kept; every open session dies. */
function adminStoreSecret_(secret) {
  const problem = acSecretProblem(secret);
  if (problem) throw new Error(problem);

  const props = adminProps_();
  const salt = portalNewSalt_();
  const iterations = AC.ITERATIONS;
  const hash = acHashSecret(adminHash_, salt, secret, iterations);

  props.setProperties({
    ADMIN_SALT: salt,
    ADMIN_HASH: hash,
    ADMIN_ITER: String(iterations),
    ADMIN_SET_AT: new Date().toISOString()
  }, false);

  adminPurgeSessions_(Math.floor(Date.now() / 1000), true);
  adminLog_(ADMIN.ACTOR, "set-code", "", "كود سري جديد (" + acSecret(secret).length + " حرف)");
  return { ok: true, changedAt: props.getProperty(ADMIN.PROP_SET_AT) };
}

/**
 * Sheet menu: «كود الأدمن». Typed twice, in the coach's own browser.
 * Nothing about the code is echoed back, and the prompt is a normal text box -
 * he should type it somewhere nobody is looking over his shoulder.
 */
function adminSetCodePrompt_() {
  const ui = SpreadsheetApp.getUi();
  const first = ui.prompt(
    "كود الأدمن",
    "اكتب الكود السري الجديد لصفحة الكوتش.\n" +
    AC.MIN_LEN + " حرف على الأقل، ويفضّل حروف وأرقام ورموز.\n" +
    "الكود مش بيتخزن ولا بيظهر تاني، ولو نسيته بتعمل واحد جديد من هنا.",
    ui.ButtonSet.OK_CANCEL
  );
  if (first.getSelectedButton() !== ui.Button.OK) return;
  const secret = first.getResponseText();
  const problem = acSecretProblem(secret);
  if (problem) {
    ui.alert("مش هينفع", problem, ui.ButtonSet.OK);
    return;
  }
  const second = ui.prompt("تأكيد الكود", "اكتب نفس الكود تاني.", ui.ButtonSet.OK_CANCEL);
  if (second.getSelectedButton() !== ui.Button.OK) return;
  if (acSecret(second.getResponseText()) !== acSecret(secret)) {
    ui.alert("مش هينفع", "الكودين مش زي بعض. مفيش حاجة اتغيرت.", ui.ButtonSet.OK);
    return;
  }
  try {
    adminStoreSecret_(secret);
    ui.alert("تم", "الكود السري اتسجل. الجلسات المفتوحة اتقفلت، وادخل بيه من صفحة الكوتش.", ui.ButtonSet.OK);
  } catch (error) {
    ui.alert("مش هينفع", String(error && error.message || error), ui.ButtonSet.OK);
  }
}

/* ---------- login / session ---------- */

function adminLogin_(secret) {
  const now = Math.floor(Date.now() / 1000);
  const props = adminProps_();
  const cache = adminCache_();

  if (!adminConfigured_()) {
    return {
      ok: false, code: "NOT_SET",
      message: "لسه مفيش كود سري متسجل. اعمله من الشيت: القائمة ← «كود الأدمن»."
    };
  }

  let state = null;
  try { state = JSON.parse(cache.get(ADMIN.FAIL_KEY) || "null"); } catch (error) { state = null; }

  const locked = acLockSeconds(state, now);
  if (locked > 0) {
    return {
      ok: false, code: "LOCKED", retryIn: locked,
      message: "الدخول مقفول مؤقتًا بعد محاولات غلط. جرّب تاني بعد " + Math.ceil(locked / 60) + " دقيقة."
    };
  }

  const salt = props.getProperty(ADMIN.PROP_SALT) || "";
  const expected = props.getProperty(ADMIN.PROP_HASH) || "";
  const iterations = Number(props.getProperty(ADMIN.PROP_ITER) || AC.ITERATIONS);
  const good = acVerifySecret(adminHash_, salt, secret, iterations, expected);

  if (!good) {
    const failed = acFail(state, now);
    try {
      cache.put(ADMIN.FAIL_KEY, JSON.stringify(failed.state), AC.ATTEMPT_WINDOW_SEC + AC.LOCK_SEC);
    } catch (error) { /* cache full: the log below still records the attempt */ }
    adminLog_(ADMIN.ACTOR, "login-fail", "", failed.locked
      ? "قفل بعد " + AC.MAX_ATTEMPTS + " محاولات"
      : "محاولة فاشلة (" + (AC.MAX_ATTEMPTS - failed.left) + "/" + AC.MAX_ATTEMPTS + ")");
    return {
      ok: false, code: failed.locked ? "LOCKED" : "BAD",
      retryIn: failed.locked ? AC.LOCK_SEC : 0,
      message: failed.locked
        ? "الكود غلط. الدخول اتقفل " + Math.ceil(AC.LOCK_SEC / 60) + " دقيقة."
        : "الكود غلط. باقي " + failed.left + " محاولة قبل ما الدخول يتقفل."
    };
  }

  try { cache.remove(ADMIN.FAIL_KEY); } catch (error) { /* nothing to clear */ }
  adminPurgeSessions_(now, false);

  const token = adminTokenNew_();
  const record = acSessionNew(now);
  record.id = adminHash_(token).slice(0, 8);
  props.setProperty(ADMIN.SESSION_PREFIX + adminHash_(token), JSON.stringify(record));
  adminLog_(ADMIN.ACTOR, "login", "", "دخول من جلسة " + record.id);

  return { ok: true, token: token, expiresAt: record.expires, sessionId: record.id };
}

/** Is this token still good? Never throws; the page uses it on load. */
function adminSession(token) {
  const now = Math.floor(Date.now() / 1000);
  try {
    const record = adminAuth_(token);
    return {
      ok: true, sessionId: record.id || "", expiresAt: record.expires,
      minutesLeft: Math.max(0, Math.round((Number(record.expires) - now) / 60)),
      configured: true
    };
  } catch (error) {
    return { ok: false, configured: adminConfigured_() };
  }
}

function adminLogout(token) {
  const raw = String(token == null ? "" : token);
  if (!acTokenLooksReal(raw)) return { ok: true, loggedOut: true };
  const key = ADMIN.SESSION_PREFIX + adminHash_(raw);
  let record = null;
  try { record = JSON.parse(adminProps_().getProperty(key) || "null"); } catch (error) { record = null; }
  try { adminProps_().deleteProperty(key); } catch (error) { /* already gone */ }
  adminLog_(ADMIN.ACTOR, "logout", "", "خروج من جلسة " + ((record && record.id) || "؟"));
  return { ok: true, loggedOut: true };
}

/** Throws NOT_AUTHORIZED for anything but a live session. Returns the session. */
function adminAuth_(token) {
  const raw = String(token == null ? "" : token);
  if (!acTokenLooksReal(raw)) throw new Error("NOT_AUTHORIZED");

  const props = adminProps_();
  const key = ADMIN.SESSION_PREFIX + adminHash_(raw);
  let record = null;
  try { record = JSON.parse(props.getProperty(key) || "null"); } catch (error) { record = null; }

  const now = Math.floor(Date.now() / 1000);
  const problem = acSessionProblem(record, now);
  if (problem) {
    if (record) {
      try { props.deleteProperty(key); } catch (error) { /* nothing to delete */ }
    }
    throw new Error("NOT_AUTHORIZED");
  }

  if (now - Number(record.seen || 0) >= ADMIN.TOUCH_SEC) {
    record.seen = now;
    try { props.setProperty(key, JSON.stringify(record)); } catch (error) { /* keep going */ }
  }
  return record;
}

function adminActor_(token) {
  const record = adminAuth_(token);
  return (record && record.id) || "session";
}

/** Drop dead sessions. all=true also drops live ones (a new code logs everyone out). */
function adminPurgeSessions_(nowSec, all) {
  try {
    const props = adminProps_();
    const keys = props.getKeys();
    while (keys.hasNext()) {
      const key = keys.next();
      if (key.indexOf(ADMIN.SESSION_PREFIX) !== 0) continue;
      let record = null;
      try { record = JSON.parse(props.getProperty(key) || "null"); } catch (error) { record = null; }
      if (all || acSessionProblem(record, nowSec)) {
        try { props.deleteProperty(key); } catch (error) { /* already gone */ }
      }
    }
  } catch (error) {
    // never block a login on cleanup
  }
}

/* ---------- page ---------- */


/* ---------- the two public names the page calls before it has a session ---------- */

/**
 * The page asks this before showing the gate: has the coach set his code yet?
 * The answer is a plain object, never a bare boolean, because the page reads
 * .configured and tells the coach what to do when it is false.
 */
function adminConfigured() {
  return { ok: true, configured: adminConfigured_() };
}

/** The one call that trades the secret for a session token. The secret itself never comes back. */
function adminLogin(secret) {
  return adminLogin_(secret);
}

/**
 * The coach page now reaches these over the same web endpoint the client page uses.
 * Only the names below can be called, and every one of them that touches a client
 * checks the session token server-side exactly as before — the router adds no access,
 * it only carries the call.
 */
function adminRoute_(name, args) {
  args = args || [];
  const routes = {
    adminConfigured: function () { return adminConfigured(); },
    adminLogin: function () { return adminLogin(args[0]); },
    adminSession: function () { return adminSession(args[0]); },
    adminLogout: function () { return adminLogout(args[0]); },
    adminList: function () { return adminList(args[0]); },
    adminClient: function () { return adminClient(args[0], args[1]); },
    adminAudit: function () { return adminAudit(args[0], args[1]); },
    adminTraffic: function () { return adminTraffic(args[0]); },
    adminCreateClient: function () { return adminCreateClient(args[0], args[1]); },
    adminSaveClient: function () { return adminSaveClient(args[0], args[1], args[2]); },
    adminSavePeriod: function () { return adminSavePeriod(args[0], args[1], args[2]); },
    adminDeletePeriod: function () { return adminDeletePeriod(args[0], args[1], args[2]); },
    adminNewCode: function () { return adminNewCode(args[0], args[1]); },
    adminShowCode: function () { return adminShowCode(args[0], args[1]); },
    adminMadePhoto: function () { return adminMadePhoto(args[0], args[1]); },
    adminSetStatus: function () { return adminSetStatus(args[0], args[1], args[2]); },
    adminAttachFile: function () { return adminAttachFile(args[0], args[1], args[2], args[3], args[4]); },
    adminRemoveFile: function () { return adminRemoveFile(args[0], args[1], args[2]); }
  };
  const handler = routes[String(name || "")];
  if (!handler) return { ok: false, code: "UNKNOWN", message: "طلب غير معروف." };
  try {
    return handler();
  } catch (error) {
    const message = (error && error.message) ? String(error.message) : "حصل خطأ.";
    return { ok: false, code: "ERR", message: message };
  }
}

function adminPage_() {
  return HtmlService.createHtmlOutputFromFile("admin")
    .setTitle("لوحة الكوتش")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

/* ---------- read ---------- */

/**
 * The picture we made for this client, in his private Drive.
 *   kind "portrait": C-0003.png (the plain name; never his inbody scan)
 *   kind "inbody":   C-0003-inbody.jpg
 * "" when there is none. Used by the coach panel and by the client page, so the
 * two can never disagree about which picture is his.
 */
function mjClientPicture_(clientId, kind) {
  const id = String(clientId || "").trim();
  if (!id) return "";
  const lower = id.toLowerCase();
  const stem = kind === "inbody" ? lower + "-inbody" : lower;
  const exact = [".png", ".jpg", ".jpeg", ".webp"].map(function (ext) { return stem + ext; });
  let near = "";
  try {
    [id, lower].forEach(function (term) {
      if (near) return;
      const files = DriveApp.searchFiles('title contains "' + term + '" and mimeType contains "image/" and trashed = false');
      let guard = 0;
      while (files.hasNext() && guard < 25) {
        guard++;
        const file = files.next();
        const name = String(file.getName() || "").toLowerCase();
        if (exact.indexOf(name) >= 0) { near = file.getId(); return; }
        /* only the portrait falls back to a loose name, and never to a scan */
        if (kind !== "inbody" && !near && name.indexOf(lower) === 0 && name.indexOf("-") < 0) near = file.getId();
      }
    });
    return near;
  } catch (error) {
    return "";
  }
}

/**
 * The picture we made for a client, as bytes.
 *
 * It is read from his private Drive original and handed back through this
 * authenticated call, so the panel never points a browser at a public URL for a
 * child's portrait. A client with no original gets found:false, and the panel
 * says so quietly.
 */
function adminMadePhoto(token, clientId) {
  adminAuth_(token);
  const fileId = mjClientPicture_(clientId, "portrait");
  if (!fileId) return { ok: true, found: false };
  try {
    const file = DriveApp.getFileById(fileId);
    if (file.getSize() > 6 * 1024 * 1024) return { ok: true, found: false, tooBig: true };
    const blob = file.getBlob();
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

/**
 * The client's own code, for the link the coach sends him.
 * "" when the row cannot produce one — a client added without a phone number
 * yet — so a half-filled row never breaks the whole list.
 */
function adminClientCode_(client) {
  try {
    return mjCodeForClient_({
      fullName: client.name || "",
      package: client.packageLabel || client.package || "",
      phone: client.phone || "",
      codeSuffix: client.codeSuffix || ""
    });
  } catch (error) {
    return "";
  }
}

/* How the whole record is laid out in the panel: every field the sheet holds,
   in the order the coach reads it. Photos have their own block above. */
const ADMIN_INTAKE_GROUPS = [
  { title: "التسجيل والهوية", keys: ["fullName", "phone", "email", "gender", "age", "birthDate",
    "guardianName", "guardianPhone", "clientCode", "entryType", "submittedAt"] },
  { title: "الباقة والدفع", keys: ["package", "duration", "packagePrice", "amountDue", "paymentState",
    "paymentWhen", "billingNote", "planColour", "transferOnWhatsApp"] },
  { title: "الهدف والرياضة", keys: ["clientType", "goal", "otherGoal", "goalWeight", "sportName", "level",
    "sessions", "trainingTime", "nextCompDate", "swimStyle", "distance", "bestTime"] },
  { title: "التغذية والنوم واليوم", keys: ["dailyMeals", "breakfast", "allergy", "dislikedFoods", "foodBudget",
    "foodBudgetOther", "supplements", "supplementNames", "sleepHours", "sleepTime", "wakeTime", "caffeine",
    "caffeineCups", "caffeineType", "jobType", "smoking", "stress"] },
  { title: "الصحة", keys: ["disease", "diseaseName", "injury", "injuryDetails", "surgery", "surgeryDetails",
    "medicine", "medicineName"] },
  { title: "القياسات", keys: ["weight", "height", "neck", "shoulder", "chest", "arm", "waist", "abdomen",
    "hips", "thigh", "calf", "bodyFat"] },
  { title: "ملاحظات", keys: ["notes"] }
];

/** Field labels and the group layout, so the panel never repeats the field list. */
function adminIntakeFields_() {
  const labels = {};
  FIELD_DEFINITIONS.forEach(function (field) { labels[field[1]] = field[0]; });
  return { labels: labels, groups: ADMIN_INTAKE_GROUPS };
}

/* payment and package columns that a details-only row leaves empty */
const INTAKE_CARRY = ["paymentState", "amountDue", "packagePrice", "paymentWhen", "billingNote", "package", "duration"];

function adminIntakeIndex_() {
  try {
    const sheet = getSheet_();
    ensureHeaders_(sheet);
    const last = sheet.getLastRow();
    if (last < 2) return {};
    const columns = sheetColumns_(sheet);
    const index = fieldIndex_("clientId");
    const values = sheet.getRange(2, 1, last - 1, sheet.getLastColumn()).getValues();
    const out = {};
    values.forEach(function (row) {
      const id = String(row[index] || "").trim();
      if (!id) return;
      const obj = rowToObject_(row, columns);
      const prev = out[id];
      if (!prev) { out[id] = obj; return; }
      const newer = String(obj.submittedAt || "") >= String(prev.submittedAt || "");
      const latest = newer ? obj : prev;
      const older = newer ? prev : obj;
      /* a «كمّل بياناتك» row carries no payment: keep what the last row that
         had one recorded, instead of showing the client as unpaid */
      INTAKE_CARRY.forEach(function (key) {
        if (!latest[key] && older[key]) latest[key] = older[key];
      });
      out[id] = latest;
    });
    return out;
  } catch (error) {
    return {};
  }
}

function adminList(token) {
  adminAuth_(token);
  const store = portalStore_();
  const records = store.records || [];
  const files = store.files || [];
  const intake = adminIntakeIndex_();

  const clients = store.clients.map(function (client) {
    const mine = records.filter(function (row) { return row.clientId === client.clientId; });
    const sorted = mine.slice().sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
    const latest = sorted[0] || {};
    /* the coach cannot build a plan without the measurements, so the list says so */
    const incomplete = mine.length === 0 || !latest.weight || !latest.height;
    return {
      clientId: client.clientId,
      name: client.name || "",
      package: client.package || "",
      duration: client.duration || "",
      status: client.status || "",
      isMinor: client.isMinor === "true",
      guardianName: client.guardianName || "",
      startDate: client.startDate || "",
      endDate: client.endDate || "",
      periods: mine.length,
      files: files.filter(function (row) { return row.clientId === client.clientId; }).length,
      incomplete: incomplete,
      /* what the «ابعتله اللينك» button beside the flag needs: his phone and his
         own code, so the link opens his file instead of starting a new one */
      phone: incomplete ? (client.phone || "") : "",
      code: incomplete ? adminClientCode_(client) : "",
      lastPeriod: latest.periodLabel || "",
      lastWeight: latest.weight || "",
      lastAccessAt: client.lastAccessAt || "",
      paymentState: (intake[client.clientId] || {}).paymentState || "",
      amountDue: (intake[client.clientId] || {}).amountDue || ""
    };
  }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), "ar"); });

  return { ok: true, clients: clients };
}

function adminRequireClient_(clientId) {
  const id = String(clientId || "").trim();
  if (!id) throw new Error("مفيش عميل محدد.");
  const store = portalStore_();
  const client = store.clients.filter(function (row) { return row.clientId === id; })[0];
  if (!client) throw new Error("العميل مش موجود.");
  return { store: store, client: client };
}

function adminClient(token, clientId) {
  adminAuth_(token);
  const found = adminRequireClient_(clientId);
  const client = found.client;

  const periods = found.store.records
    .filter(function (row) { return row.clientId === client.clientId; })
    .sort(function (a, b) { return String(b.date || "").localeCompare(String(a.date || "")); });

  const files = found.store.files.filter(function (row) { return row.clientId === client.clientId; });

  let intake = [];
  try {
    intake = portalIntakeRows_(client.clientId).map(function (row) {
      return {
        /* every column the sheet holds for this submission */
        all: row,
        orderNumber: row.orderNumber || "",
        submittedAt: row.submittedAt || "",
        phone: row.phone || "",
        email: row.email || "",
        package: row.package || "",
        paymentState: row.paymentState || "",
        amountDue: row.amountDue || "",
        packagePrice: row.packagePrice || "",
        photos: {
          front: row.frontPhoto || "",
          back: row.backPhoto || "",
          right: row.rightPhoto || "",
          left: row.leftPhoto || "",
          inbody: row.inbodyPhoto || "",
          transfer: row.transferPhoto || ""
        },
        photoFolderUrl: row.photoFolderUrl || ""
      };
    });
    /* newest first: the panel shows the freshest submission — a client who
       completed his details has new measurements and new photos there */
    intake.sort(function (a, b) { return String(b.submittedAt || "").localeCompare(String(a.submittedAt || "")); });
    /* and the payment a details-only row did not carry comes from the row that did */
    if (intake.length > 1) {
      const newest = intake[0];
      intake.slice(1).forEach(function (older) {
        INTAKE_CARRY.forEach(function (key) {
          if (!newest[key] && older[key]) newest[key] = older[key];
        });
      });
    }
  } catch (error) {
    intake = [];
  }

  return {
    ok: true,
    client: {
      clientId: client.clientId,
      name: client.name || "",
      package: client.package || "",
      duration: client.duration || "",
      startDate: client.startDate || "",
      endDate: client.endDate || "",
      isMinor: client.isMinor === "true",
      guardianName: client.guardianName || "",
      coachNote: client.coachNote || "",
      status: client.status || "",
      createdAt: client.createdAt || "",
      lastAccessAt: client.lastAccessAt || ""
    },
    periods: periods,
    files: files,
    intake: intake,
    fields: adminIntakeFields_()
  };
}

function adminAudit(token, clientId) {
  adminAuth_(token);
  const sheet = portalSheet_(ADMIN.LOG_SHEET, ADMIN.LOG_HEADERS);
  const last = sheet.getLastRow();
  if (last < 2) return { ok: true, rows: [] };
  const values = sheet.getRange(2, 1, Math.min(last - 1, 500), ADMIN.LOG_HEADERS.length).getValues();
  const rows = values.map(function (row) {
    return { at: row[0], email: row[1], action: row[2], clientId: row[3], detail: row[4] };
  }).filter(function (row) {
    return !clientId || row.clientId === clientId;
  }).slice(-40).reverse();
  return { ok: true, rows: rows };
}

/* ---------- write ---------- */

function adminText_(value, max) {
  return String(value == null ? "" : value).trim().slice(0, max || 400);
}

function adminNumber_(value) {
  if (value === "" || value === null || value === undefined) return "";
  const number = Number(String(value).replace(/[^0-9.\-]/g, ""));
  return isNaN(number) ? "" : number;
}

/**
 * Aggregate counts for the coach page: no per-person data exists to return.
 * Every row counts, including the visits we made ourselves while testing.
 */
function adminTraffic(token) {
  adminActor_(token);
  const sheet = portalSheet_("الزيارات", TRACK_HEADERS);
  const last = sheet.getLastRow();
  const rows = last > 1 ? sheet.getRange(2, 1, last - 1, TRACK_HEADERS.length).getValues() : [];
  const tz = Session.getScriptTimeZone() || "Africa/Cairo";
  const today = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  const week = Utilities.formatDate(new Date(Date.now() - 6 * 86400000), tz, "yyyy-MM-dd");
  return { ok: true, traffic: acTraffic(rows, today, week) };
}

function adminCreateClient(token, fields) {
  const who = adminActor_(token);
  fields = fields || {};
  const name = adminText_(fields.name, 80);
  if (!name) throw new Error("الاسم مطلوب.");
  const created = portalCreateClient_({
    name: name,
    package: ADMIN.PACKAGES.indexOf(fields.package) >= 0 ? fields.package : "",
    duration: adminText_(fields.duration, 30),
    isMinor: Boolean(fields.isMinor),
    guardianName: adminText_(fields.guardianName, 80),
    coachNote: adminText_(fields.coachNote, 400),
    startDate: adminText_(fields.startDate, 10),
    endDate: adminText_(fields.endDate, 10),
    phone: adminText_(fields.phone, 20)
  });
  /* a client who registered on the website before this panel existed already has
     rows in the intake sheet: attach them instead of starting him blank. */
  const linked = adminLinkIntakeByPhone_(created.clientId, adminText_(fields.phone, 20));
  adminLog_(who, "create-client", created.clientId, name + (linked ? " · ربط " + linked + " استمارة" : ""));
  return { ok: true, clientId: created.clientId, code: created.code, linked: linked };
}

/**
 * Attach every intake row with this phone number to the client, so a manual
 * client keeps his history. Rows already linked are left alone, so running it
 * twice changes nothing.
 */
function adminLinkIntakeByPhone_(clientId, phone) {
  const digits = String(phone || "").replace(/[^0-9]/g, "");
  if (digits.length < 8) return 0;
  const sheet = getSheet_();
  ensureHeaders_(sheet);
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const phoneCol = headers.indexOf("phone");
  const idCol = headers.indexOf("clientId");
  if (phoneCol < 0 || idCol < 0) return 0;
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const range = sheet.getRange(2, 1, last - 1, headers.length);
  const values = range.getValues();
  let linked = 0;
  values.forEach(function (row) {
    const rowDigits = String(row[phoneCol] || "").replace(/[^0-9]/g, "");
    if (!rowDigits) return;
    if (rowDigits.slice(-9) !== digits.slice(-9)) return;
    if (String(row[idCol] || "").trim()) return;
    row[idCol] = clientId;
    linked += 1;
  });
  if (linked) range.setValues(values);
  return linked;
}

function adminSaveClient(token, clientId, fields) {
  const who = adminActor_(token);
  const found = adminRequireClient_(clientId);
  fields = fields || {};

  const sheet = portalSheet_(PORTAL.CLIENTS, PORTAL.CLIENT_HEADERS);
  const rows = portalRows_(sheet, PORTAL.CLIENT_HEADERS);
  const index = rows.findIndex(function (row) { return row.clientId === found.client.clientId; });
  if (index < 0) throw new Error("العميل مش موجود.");
  const rowNumber = index + 2;

  const changes = [];
  function put(column, value, label) {
    const before = String(rows[index][column] || "");
    const after = String(value == null ? "" : value);
    if (before === after) return;
    sheet.getRange(rowNumber, PORTAL.CLIENT_HEADERS.indexOf(column) + 1).setValue(after);
    changes.push(label + ": " + (before || "—") + " → " + (after || "—"));
  }

  const name = adminText_(fields.name, 80);
  if (!name) throw new Error("الاسم مايصحش يكون فاضي.");
  put("name", name, "الاسم");

  if (fields.package !== undefined) {
    const packageName = ADMIN.PACKAGES.indexOf(fields.package) >= 0 ? fields.package : "";
    put("package", packageName, "الباقة");
    put("packageLabel", packageName, "الباقة");
  }
  if (fields.duration !== undefined) put("duration", adminText_(fields.duration, 30), "المدة");
  if (fields.startDate !== undefined) put("startDate", adminText_(fields.startDate, 10), "البداية");
  if (fields.endDate !== undefined) put("endDate", adminText_(fields.endDate, 10), "النهاية");
  if (fields.phone !== undefined) put("phone", adminText_(fields.phone, 20), "الموبايل");
  if (fields.guardianName !== undefined) put("guardianName", adminText_(fields.guardianName, 80), "ولي الأمر");
  if (fields.isMinor !== undefined) put("isMinor", fields.isMinor ? "true" : "false", "قاصر");
  if (fields.coachNote !== undefined) put("coachNote", adminText_(fields.coachNote, 600), "ملاحظة الكوتش");

  adminLog_(who, "save-client", found.client.clientId, changes.join(" · ") || "بدون تغيير");
  return { ok: true, changes: changes.length };
}

function adminSavePeriod(token, clientId, period) {
  const who = adminActor_(token);
  const found = adminRequireClient_(clientId);
  period = period || {};

  const label = adminText_(period.periodLabel, 40);
  const date = adminText_(period.date, 10);
  if (!label) throw new Error("اسم الفترة مطلوب (مثال: ديسمبر 2026).");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("التاريخ لازم يكون بالشكل 2026-12-01.");

  const sheet = portalSheet_(PORTAL.RECORDS, PORTAL.RECORD_HEADERS);
  const rows = portalRows_(sheet, PORTAL.RECORD_HEADERS);
  const existing = rows.map(function (row, index) {
    return { row: row, rowNumber: index + 2 };
  }).filter(function (item) {
    return item.row.clientId === found.client.clientId &&
      String(item.row.periodLabel || "").trim() === label;
  })[0];

  const values = {
    periodLabel: label,
    date: date,
    weight: adminNumber_(period.weight),
    height: adminNumber_(period.height),
    bodyFat: adminNumber_(period.bodyFat),
    muscle: adminNumber_(period.muscle),
    visceral: adminNumber_(period.visceral),
    water: adminNumber_(period.water),
    chest: adminNumber_(period.chest),
    waist: adminNumber_(period.waist),
    hips: adminNumber_(period.hips),
    abdomen: adminNumber_(period.abdomen),
    arm: adminNumber_(period.arm),
    thigh: adminNumber_(period.thigh),
    advice: adminText_(period.advice, 4000),
    visible: period.visible === false ? "false" : "true"
  };

  const rowValues = PORTAL.RECORD_HEADERS.map(function (column) {
    if (column === "clientId") return found.client.clientId;
    return values[column] === undefined ? "" : values[column];
  });

  if (existing) {
    sheet.getRange(existing.rowNumber, 1, 1, PORTAL.RECORD_HEADERS.length).setValues([rowValues]);
    adminLog_(who, "save-period", found.client.clientId, "تعديل " + label);
  } else {
    sheet.appendRow(rowValues);
    adminLog_(who, "save-period", found.client.clientId, "إضافة " + label);
  }
  return { ok: true, updated: Boolean(existing) };
}

function adminDeletePeriod(token, clientId, periodLabel) {
  const who = adminActor_(token);
  const found = adminRequireClient_(clientId);
  const label = adminText_(periodLabel, 40);
  const sheet = portalSheet_(PORTAL.RECORDS, PORTAL.RECORD_HEADERS);
  const rows = portalRows_(sheet, PORTAL.RECORD_HEADERS);
  const visibleIndex = PORTAL.RECORD_HEADERS.indexOf("visible");
  let touched = 0;
  rows.forEach(function (row, index) {
    if (row.clientId === found.client.clientId && String(row.periodLabel || "").trim() === label) {
      sheet.getRange(index + 2, visibleIndex + 1).setValue("false");
      touched++;
    }
  });
  if (!touched) throw new Error("مفيش فترة بالاسم ده.");
  adminLog_(who, "hide-period", found.client.clientId, label);
  return { ok: true, hidden: touched };
}

/**
 * Show the client's current code, regenerated from the row rather than read
 * from it: the sheet holds only a hash. One client per call, and the page
 * shows it behind a tap that closes again — a list of codes is a leak.
 */
function adminShowCode(token, clientId) {
  const who = adminActor_(token);
  const found = adminRequireClient_(clientId);
  const client = found.client;
  const code = mjCodeForClient_({
    fullName: client.name || "",
    package: client.packageLabel || client.package || "",
    phone: client.phone || "",
    codeSuffix: client.codeSuffix || ""
  });
  adminLog_(who, "show-code", client.clientId, "عرض الكود");
  return { ok: true, code: code };
}

function adminNewCode(token, clientId) {
  const who = adminActor_(token);
  const found = adminRequireClient_(clientId);
  const sheet = portalSheet_(PORTAL.CLIENTS, PORTAL.CLIENT_HEADERS);
  const rows = portalRows_(sheet, PORTAL.CLIENT_HEADERS);
  const index = rows.findIndex(function (row) { return row.clientId === found.client.clientId; });
  const code = portalNewCode_();
  const salt = portalNewSalt_();
  sheet.getRange(index + 2, PORTAL.CLIENT_HEADERS.indexOf("codeHash") + 1).setValue(portalCodeHash_(salt, code));
  sheet.getRange(index + 2, PORTAL.CLIENT_HEADERS.indexOf("salt") + 1).setValue(salt);
  sheet.getRange(index + 2, PORTAL.CLIENT_HEADERS.indexOf("status") + 1).setValue("active");
  sheet.getRange(index + 2, PORTAL.CLIENT_HEADERS.indexOf("revokedAt") + 1).setValue("");
  adminLog_(who, "new-code", found.client.clientId, "كود جديد");
  return { ok: true, code: code };
}

function adminSetStatus(token, clientId, status) {
  const who = adminActor_(token);
  const found = adminRequireClient_(clientId);
  const next = status === "revoked" ? "revoked" : "active";
  const sheet = portalSheet_(PORTAL.CLIENTS, PORTAL.CLIENT_HEADERS);
  const rows = portalRows_(sheet, PORTAL.CLIENT_HEADERS);
  const index = rows.findIndex(function (row) { return row.clientId === found.client.clientId; });
  sheet.getRange(index + 2, PORTAL.CLIENT_HEADERS.indexOf("status") + 1).setValue(next);
  sheet.getRange(index + 2, PORTAL.CLIENT_HEADERS.indexOf("revokedAt") + 1)
    .setValue(next === "revoked" ? new Date().toISOString() : "");
  adminLog_(who, "status", found.client.clientId, next);
  return { ok: true, status: next };
}

function adminAttachFile(token, clientId, link, label, kind) {
  const who = adminActor_(token);
  const found = adminRequireClient_(clientId);
  const raw = String(link || "").trim();
  const match = /\/d\/([A-Za-z0-9_-]{20,})/.exec(raw) || /id=([A-Za-z0-9_-]{20,})/.exec(raw);
  const fileId = match ? match[1] : raw;
  if (!fileId) throw new Error("مش لاقي file id في اللينك.");

  let size = "";
  try {
    size = String(DriveApp.getFileById(fileId).getSize());
  } catch (error) {
    throw new Error("مش قادر أفتح الملف ده من الدرايف.");
  }

  const sheet = portalSheet_(PORTAL.FILES, PORTAL.FILE_HEADERS);
  sheet.appendRow([
    found.client.clientId,
    fileId,
    adminText_(label, 60) || "خطة",
    adminText_(kind, 20) || "plan",
    new Date().toISOString().slice(0, 10),
    size,
    "true"
  ]);
  adminLog_(who, "attach-file", found.client.clientId, adminText_(label, 60) + " " + fileId);
  return { ok: true, fileId: fileId };
}

function adminRemoveFile(token, clientId, fileId) {
  const who = adminActor_(token);
  const found = adminRequireClient_(clientId);
  const sheet = portalSheet_(PORTAL.FILES, PORTAL.FILE_HEADERS);
  const rows = portalRows_(sheet, PORTAL.FILE_HEADERS);
  const visibleIndex = PORTAL.FILE_HEADERS.indexOf("visible");
  let touched = 0;
  rows.forEach(function (row, index) {
    if (row.clientId === found.client.clientId && row.id === fileId) {
      sheet.getRange(index + 2, visibleIndex + 1).setValue("false");
      touched++;
    }
  });
  if (!touched) throw new Error("الملف مش موجود.");
  adminLog_(who, "remove-file", found.client.clientId, fileId);
  return { ok: true, removed: touched };
}

