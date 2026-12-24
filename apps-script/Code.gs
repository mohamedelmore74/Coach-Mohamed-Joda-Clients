const SETTINGS = {
  SHEET_NAME: "العملاء",
  SHEET_ID_PROPERTY: "CLIENTS_SHEET_ID",
  REQUIRED_PROPERTIES: [],
  PHOTO_FIELDS: {
    frontPhoto: "الصورة الأمامية",
    backPhoto: "الصورة الخلفية",
    rightPhoto: "صورة الجانب الأيمن",
    leftPhoto: "صورة الجانب الأيسر",
    inbodyPhoto: "صورة الانبودي",
    transferPhoto: "صورة تحويل الدفع",
  },
  // never share these outside the coach's own Drive: they carry personal/banking details
  PRIVATE_PHOTO_FIELDS: ["frontPhoto", "backPhoto", "rightPhoto", "leftPhoto", "inbodyPhoto", "transferPhoto"],
};

const FIELD_DEFINITIONS = [
  ["كود العميل", "clientCode"],
  ["الاسم الثلاثي", "fullName"],
  ["رقم الهاتف", "phone"],
  ["الباقة", "package"],
  ["مدة الاشتراك", "duration"],
  ["تاريخ الإرسال", "submittedAt", formatDateTime_],
  ["سعر الباقة للمدة (جنيه)", "packagePrice"],
  ["المستحق (جنيه)", "amountDue"],
  ["حالة الدفع", "paymentState"],
  ["موعد الدفع", "paymentWhen"],
  ["ترتيب الحساب", "billingNote"],
  ["نوع العميل", "clientType", labelClientType_],
  ["لون الملف", "planColour"],
  ["البريد الإلكتروني", "email"],
  ["العمر", "age"],
  ["الجنس", "gender"],
  ["الطول (سم)", "height"],
  ["الوزن (كجم)", "weight"],
  ["الهدف الأساسي", "goal", labelGoal_],
  ["هدف آخر", "otherGoal"],
  ["الوزن المستهدف", "goalWeight"],
  ["نوع الرياضة", "sportName"],
  ["المستوى", "level"],
  ["عدد الحصص أسبوعياً", "sessions"],
  ["موعد التمرين المعتاد", "trainingTime"],
  ["تاريخ البطولة القادمة", "nextCompDate"],
  ["نوع السباحة", "swimStyle"],
  ["مسافة السباحة", "distance"],
  ["أفضل زمن", "bestTime"],
  ["عدد الوجبات يومياً", "dailyMeals"],
  ["هل يتناول الإفطار؟", "breakfast"],
  ["حساسية من أطعمة", "allergy"],
  ["أطعمة لا يفضلها", "dislikedFoods"],
  ["ميزانية الأكل الأسبوعية", "foodBudget"],
  ["ميزانية مكتوبة (نص)", "foodBudgetOther"],
  ["هل يتناول مكملات؟", "supplements"],
  ["أسماء المكملات", "supplementNames"],
  ["عدد ساعات النوم", "sleepHours"],
  ["وقت النوم", "sleepTime"],
  ["وقت الاستيقاظ", "wakeTime"],
  ["هل يشرب كافيين؟", "caffeine"],
  ["عدد أكواب الكافيين", "caffeineCups"],
  ["نوع الكافيين", "caffeineType"],
  ["طبيعة العمل", "jobType"],
  ["هل يدخن؟", "smoking"],
  ["مستوى التوتر", "stress"],
  ["هل يوجد مرض مزمن؟", "disease"],
  ["تفاصيل الحالة الصحية", "diseaseName"],
  ["هل توجد إصابات سابقة؟", "injury"],
  ["تفاصيل الإصابة", "injuryDetails"],
  ["هل أجرى عمليات جراحية؟", "surgery"],
  ["تفاصيل العملية", "surgeryDetails"],
  ["هل يتناول أدوية باستمرار؟", "medicine"],
  ["اسم الدواء", "medicineName"],
  ["محيط الرقبة (سم)", "neck"],
  ["محيط الكتف (سم)", "shoulder"],
  ["محيط الصدر (سم)", "chest"],
  ["محيط الذراع (سم)", "arm"],
  ["محيط الخصر (سم)", "waist"],
  ["محيط البطن (سم)", "abdomen"],
  ["محيط الأرداف (سم)", "hips"],
  ["محيط الفخذ (سم)", "thigh"],
  ["محيط السمانة (سم)", "calf"],
  ["نسبة الدهون %", "bodyFat"],
  ["ملاحظات إضافية", "notes"],
  ["الصورة الأمامية", "frontPhoto"],
  ["الصورة الخلفية", "backPhoto"],
  ["صورة الجانب الأيمن", "rightPhoto"],
  ["صورة الجانب الأيسر", "leftPhoto"],
  ["صورة الانبودي", "inbodyPhoto"],
  ["صورة تحويل الدفع", "transferPhoto"],
  ["إثبات التحويل على واتساب", "transferOnWhatsApp", labelYesNo_],
  ["clientId", "clientId"],
  ["نوع التسجيل", "entryType", labelEntry_],
  ["اسم ولي الأمر", "guardianName"],
  ["رقم ولي الأمر", "guardianPhone"],
  ["تاريخ الميلاد", "birthDate"],
  ["مجلد الصور", "photoFolderUrl"],
];

function doGet(e) {
  const page = e && e.parameter ? String(e.parameter.page || "") : "";
  if (page === "admin") {
    return adminPage_();
  }
  return json_({ ok: true, message: "واجهة استقبال بيانات Coach Mohamed Joda تعمل بنجاح." });
}

const TRACK_HEADERS = ["day", "page", "event", "step", "count", "internal"];

/**
 * Anonymous counting. One integer per day, page, event, step and audience.
 * No IP, no cookie, no id, nothing that can be tied to a person.
 *
 * `internal` only notes that a visit came from our own testing. It is kept on
 * its own row so the sheet can tell them apart, but every row counts the same:
 * the coach asked for one number that counts all visits as they are.
 */
function trackRequest_(payload) {
  const event = String(payload.event || "").slice(0, 12);
  if (["view", "step", "submit"].indexOf(event) === -1) return { ok: false };
  const page = String(payload.page || "").slice(0, 20) || "index";
  const step = event === "step" ? String(payload.step || "").slice(0, 2) : "";
  const internal = payload.internal === true || String(payload.internal || "") === "1" ? 1 : 0;

  /* one counter at a time: two visits landing together must not each add a row */
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000);
  } catch (error) {
    return { ok: false };   // a beacon that cannot get the lock is simply not counted
  }

  try {
    const sheet = portalSheet_("الزيارات", TRACK_HEADERS);
    const tz = Session.getScriptTimeZone() || "Africa/Cairo";
    const day = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
    const last = sheet.getLastRow();
    const rows = last > 1 ? sheet.getRange(2, 1, last - 1, TRACK_HEADERS.length).getValues() : [];

    let keep = -1;
    let total = 0;
    const duplicates = [];
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][0]) !== day || String(rows[i][1]) !== page ||
          String(rows[i][2]) !== event || String(rows[i][3]) !== step ||
          Number(rows[i][5] || 0) !== internal) continue;
      if (keep < 0) {
        keep = i;
        total = Number(rows[i][4] || 0);
      } else {
        total += Number(rows[i][4] || 0);
        duplicates.push(i);
      }
    }

    if (keep >= 0) {
      /* one row per day, page, event, step and audience: older sheets that wrote
         a row per visit are folded into that one row and the extra rows go */
      sheet.getRange(keep + 2, 5).setValue(total + 1);
      for (let k = duplicates.length - 1; k >= 0; k--) sheet.deleteRow(duplicates[k] + 2);
      return { ok: true };
    }

    sheet.appendRow([day, page, event, step, 1, internal]);
    return { ok: true };
  } catch (error) {
    return { ok: false };
  } finally {
    try { lock.releaseLock(); } catch (error) { /* released with the execution */ }
  }
}

function doPost(e) {
  try {
    const payload = parsePayload_(e);

    if (payload.action === "lookup") {
      return json_(portalLookupForForm_(payload));
    }

    if (payload.action === "portal") {
      return json_(portalResolveRequest_(payload));
    }

    if (payload.action === "admin") {
      return json_(adminRoute_(payload.name, payload.args || []));
    }

    if (payload.action === "track") {
      return json_(trackRequest_(payload));
    }

    if (payload.action === "portalFile") {
      return json_(portalFileRequest_(payload));
    }

    if (payload.action === "portalPicture") {
      return json_(portalPictureRequest_(payload));
    }

    const client = payload.client || {};
    const photos = payload.photos || {};
    const detailsOnly = payload.mode === "details";
    const props = getProperties_();

    validateProperties_(props);
    if (detailsOnly) {
      /* «كمّل بياناتك»: the client registered and paid already; this half adds
         the sport, health, measurements and photos to that same record, so it
         never asks again for the payment the first form already took. */
      validateDetailsClient_(client);
    } else {
      validateClient_(client, photos);
    }

    const sheet = getSheet_();
    const columns = ensureHeaders_(sheet);

    const requested = pcNormalize(client.clientCode);
    let returning = false;
    let clientId = "";
    let issuedCode = "";

    if (requested) {
      const resolved = portalResolveCode_(requested);
      if (resolved.status !== "ok") {
        throw new Error("الكود مش صح أو متوقف. كلم الكوتش.");
      }
      returning = true;
      clientId = resolved.client.clientId;
      portalTouchClient_(clientId, { package: client.package, duration: client.duration });
    } else {
      const created = portalCreateClient_({
        name: client.fullName,
        package: client.package,
        duration: client.duration,
        isMinor: Number(client.age) < 18,
        phone: client.phone,
        guardianName: client.guardianName
      });
      clientId = created.clientId;
      issuedCode = created.code;
    }

    const activeCode = issuedCode || pcFormat(requested);
    client.clientId = clientId;
    client.clientCode = activeCode;
    if (detailsOnly) client.entryType = "details";

    const orderNumber = buildOrderNumber_();
    const photoUrls = savePhotos_(props, client, photos, orderNumber, activeCode);

    sheet.appendRow(buildRow_(client, photoUrls, orderNumber, columns));
    writePhotoCells_(sheet, sheet.getLastRow(), photoUrls);
    sendTelegram_(props, client, photoUrls, orderNumber, activeCode, detailsOnly);

    return json_({
      ok: true,
      orderNumber: orderNumber,
      clientCode: issuedCode || activeCode,
      clientId: clientId,
      returning: returning,
      message: detailsOnly
        ? "تم استلام البيانات وكتبناها على ملفك. شكراً يا " + (client.fullName || "") + "."
        : (returning
          ? "تم استلام بياناتك الجديدة على نفس ملفك."
          : "تم استلام بيانات العميل بنجاح. كودك الجديد ظاهر على الشاشة — احتفظ بيه."),
    });
  } catch (error) {
    return json_({ ok: false, message: error.message });
  }
}

/* ---------- returning clients ---------- */

function rowToObject_(row, columns) {
  const out = {};
  FIELD_DEFINITIONS.forEach(function (field) {
    const column = columns && columns.map ? columns.map[field[1]] : 0;
    out[field[1]] = column > 0 ? row[column - 1] : "";
  });
  return out;
}

/* ---------- coach tools, from the sheet menu ---------- */

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu("كود العميل")
    .addItem("اعرض بيانات العميل للسطر المحدد", "showCodeForActiveRow")
    .addItem("كود جديد للسطر المحدد", "issueCodeForActiveRow")
    .addItem("دوّر على عميل برقم الموبايل", "findClientByPhone")
    .addSubMenu(portalMenu_(ui))
    .addSubMenu(telegramMenu_(ui))
    .addSeparator()
    .addItem("كود الأدمن (صفحة الكوتش)", "adminSetCodePrompt_")
    .addToUi();
}

function activeRowValues_(sheet) {
  const row = sheet.getActiveRange().getRow();
  if (row < 2) throw new Error("اختار سطر عميل أول.");
  return { row: row, values: sheet.getRange(row, 1, 1, sheet.getLastColumn()).getValues()[0] };
}

function showCodeForActiveRow() {
  const ui = SpreadsheetApp.getUi();
  const sheet = getSheet_();
  const columns = ensureHeaders_(sheet);
  try {
    const info = activeRowValues_(sheet);
    const data = rowToObject_(info.values, columns);
    if (!data.clientId) {
      ui.alert("السطر ده مش مربوط بعميل لسه. استخدم «كود جديد للسطر المحدد».");
      return;
    }
    ui.alert("بيانات العميل\n\n" + (data.fullName || "") + "\n" + data.clientId +
      "\n\nالكود نفسه مش متخزن في الشيت (متخزن كبصمة بس).\nلو العميل ضيّع الكود، استخدم «كود جديد للسطر المحدد».");
  } catch (error) {
    ui.alert(error.message);
  }
}

function issueCodeForActiveRow() {
  const ui = SpreadsheetApp.getUi();
  const sheet = getSheet_();
  const columns = ensureHeaders_(sheet);
  try {
    const info = activeRowValues_(sheet);
    const data = rowToObject_(info.values, columns);
    let clientId = String(data.clientId || "").trim();

    if (!clientId) {
      const created = portalCreateClient_({
        name: data.fullName || "",
        package: data.package || "",
        duration: data.duration || "",
        isMinor: Number(data.age) < 18
      });
      clientId = created.clientId;
      if (columns.map.clientId > 0) {
        sheet.getRange(info.row, columns.map.clientId).setValue(clientId);
      }
      ui.alert("العميل اتربط والكود الجديد:\n\n" + (data.fullName || "") + "\n\n" + created.code +
        "\n\nابعتله الكود ده على واتساب. الكود القديم (MJ-XXXX) بطل شغال.");
      return;
    }

    const clientsSheet = portalSheet_(PORTAL.CLIENTS, PORTAL.CLIENT_HEADERS);
    const rows = portalRows_(clientsSheet, PORTAL.CLIENT_HEADERS);
    const index = rows.findIndex(function (row) { return row.clientId === clientId; });
    if (index < 0) {
      ui.alert("العميل مربوط برقم " + clientId + " بس مش موجود في شيت البوابة.");
      return;
    }

    const code = portalNewCode_();
    const salt = portalNewSalt_();
    const rowNumber = index + 2;
    clientsSheet.getRange(rowNumber, PORTAL.CLIENT_HEADERS.indexOf("codeHash") + 1).setValue(portalCodeHash_(salt, code));
    clientsSheet.getRange(rowNumber, PORTAL.CLIENT_HEADERS.indexOf("salt") + 1).setValue(salt);
    clientsSheet.getRange(rowNumber, PORTAL.CLIENT_HEADERS.indexOf("status") + 1).setValue("active");

    ui.alert("كود جديد لـ " + (data.fullName || clientId) + ":\n\n" + code + "\n\nالكود القديم بطل شغال.");
  } catch (error) {
    ui.alert(error.message);
  }
}

function findClientByPhone() {
  const ui = SpreadsheetApp.getUi();
  const sheet = getSheet_();
  const columns = ensureHeaders_(sheet);
  const answer = ui.prompt("ابحث برقم الموبايل", "اكتب رقم الموبايل زي ما هو في الشيت", ui.ButtonSet.OK_CANCEL);
  if (answer.getSelectedButton() !== ui.Button.OK) return;

  const phone = String(answer.getResponseText() || "").replace(/\D/g, "");
  if (!phone) {
    ui.alert("مفيش رقم.");
    return;
  }

  const last = sheet.getLastRow();
  if (last < 2) {
    ui.alert("الشيت فاضي.");
    return;
  }

  const values = sheet.getRange(2, 1, last - 1, sheet.getLastColumn()).getValues();
  const hits = [];
  values.forEach(function (row) {
    const data = rowToObject_(row, columns);
    if (String(data.phone || "").replace(/\D/g, "").indexOf(phone) !== -1) {
      hits.push((data.fullName || "بدون اسم") + " — " + (data.clientCode || "ملوش كود") + " — " + (data.phone || ""));
    }
  });

  ui.alert(hits.length ? "النتايج:\n\n" + hits.join("\n") : "مفيش عميل بالرقم ده.");
}


/* ============================================================
   One-off: build the clean clients tab and seed the three clients.
   Run it once from the Apps Script editor (select seedCleanSheet and
   press Run). It is deliberately not on the menu.
   It stops if the tab already holds rows, so it cannot duplicate.
   ============================================================ */

const SEED_CLIENTS = [
  {
    clientType: "لاعب سباحة",
    email: "yazanmostafa588@gmail.com",
    age: 12,
    gender: "ذكر",
    height: 164,
    weight: 49,
    goal: "الاستعداد لبطولة",
    swimStyle: "Butterfly",
    distance: "50 متر",
    dailyMeals: 5,
    breakfast: "دائماً",
    allergy: "No",
    dislikedFoods: "التونه",
    supplements: "لا",
    sleepHours: "7 - 8 ساعات",
    jobType: "مجهود بدني",
    smoking: "لا",
    stress: "متوسط",
    neck: 30,
    shoulder: 92,
    chest: 74,
    arm: "22.5",
    waist: 61,
    abdomen: 63,
    thigh: "39.5",
    calf: 29,
    bodyFat: 8,
    notes: "كفتة رز ،تونة اختيار للتجربة ، جبنه رومي وشيدر",
    frontPhoto: "https://drive.google.com/file/d/1t5FCw2IfBYQWtPxUG7w28cysbUxHq3SX/view?usp=drivesdk",
    backPhoto: "https://drive.google.com/file/d/1H7jtaM9H5S45WSUvzbmJ27m5w-_TLZxG/view?usp=drivesdk",
    rightPhoto: "https://drive.google.com/file/d/16cuOT7KJ4kb9JWqqbmaQmLLXsUg2ZpxG/view?usp=drivesdk",
    leftPhoto: "https://drive.google.com/file/d/1sSHKgop54JOJgswxvU3fxfKNwvN7MZLo/view?usp=drivesdk",
    birthDate: "28/5/2014",
    clientCode: "YZ-A-274",
    archiveName: "Yazan Mostafa",
    fullName: "يزن مصطفي",
    phone: "1554660274",
    package: "انطلاقة",
    packagePrice: 699,
    amountDue: 600,
    paymentState: "مدفوع",
    paymentWhen: "مقدمًا",
    billingNote: "دفع ٦٠٠ بالسعر القديم",
    submittedAt: "2026/12/01 14:50"
  },
  {
    clientType: "لاعب جيم",
    age: 27,
    gender: "أنثى",
    height: 162,
    weight: 65,
    goal: "خسارة الدهون",
    goalWeight: 60,
    sportName: "جيم",
    level: "متوسط",
    sessions: 3,
    trainingTime: "5مساء",
    neck: 31,
    shoulder: 45,
    chest: 85,
    arm: 28,
    waist: 69,
    abdomen: 71,
    thigh: 52,
    calf: 36,
    clientCode: "ZY-A-391",
    archiveName: "زينب عبد الحميد",
    fullName: "زينب عبد الحميد",
    phone: "1015071391",
    package: "انطلاقة",
    packagePrice: 699,
    amountDue: 699,
    paymentState: "لم يتم الدفع",
    paymentWhen: "مقدمًا",
    billingNote: "",
    submittedAt: "2026/12/04 11:40"
  },
  {
    clientType: "لاعب سباحة",
    email: "rabab.rmohamed201379@gmail",
    age: 7,
    gender: "ذكر",
    height: 118,
    weight: 19,
    goal: "تحسين الصحة العامة",
    goalWeight: 25,
    swimStyle: "Freestyle",
    distance: "50 متر",
    dailyMeals: 2,
    breakfast: "أحياناً",
    allergy: "يوجد",
    dislikedFoods: "لا يوجد",
    supplements: "لا",
    sleepHours: "7 - 8 ساعات",
    neck: 27,
    chest: 62,
    arm: 20,
    waist: 66,
    leftPhoto: "https://drive.google.com/file/d/1PnPjg1NsuxGER85HZU1acDZ-bf6za_pv/view?usp=drivesdk",
    birthDate: "17/1/2020",
    clientCode: "SA-B-699",
    archiveName: "ساجد هاني حسين",
    fullName: "ساجد هاني حسين",
    phone: "1063497699",
    package: "توازن",
    packagePrice: 1199,
    amountDue: 699,
    paymentState: "لم يتم الدفع",
    paymentWhen: "أول كل شهر",
    billingNote: "أول شهر بسعر انطلاقة — هدية",
    submittedAt: "2026/12/16 18:17"
  }
];

function seedCleanSheet() {
  const sheet = getSheet_();
  const columns = ensureHeaders_(sheet);
  if (sheet.getLastRow() > 1) {
    return "التاب فيه سطور بالفعل — مفيش حاجة اتكتبت.";
  }

  const clientsSheet = portalSheet_(PORTAL.CLIENTS, PORTAL.CLIENT_HEADERS);
  const existing = portalRows_(clientsSheet, PORTAL.CLIENT_HEADERS);

  const written = [];

  SEED_CLIENTS.forEach(function (seed, index) {
    const clientId = "C-" + String(existing.length + index + 1).padStart(4, "0");
    const salt = portalNewSalt_();

    clientsSheet.appendRow([
      clientId, portalCodeHash_(salt, seed.clientCode), salt, "active",
      seed.fullName, seed.package, seed.package, seed.duration || "",
      "", "", Number(seed.age) < 18 ? "true" : "false", seed.guardianName || "",
      "", new Date().toISOString(), "", "", seed.phone, "", "", "", "", ""
    ]);

    sheet.appendRow(buildRow_(seed, {}, "", columns));
    written.push(seed.fullName + " — " + seed.clientCode + " — " + clientId);

  });

  tidyDataSheet_(sheet, columns);
  return "اتكتب:\n" + written.join("\n");
}

/* ============================================================
   One-off: the starting point of each seeded client, as a first period
   in «سجلات العملاء». Values are the ones already in the client's row;
   an empty measurement stays empty. Run from the editor, not the menu.
   ============================================================ */

const SEED_RECORDS = [
  {
    clientId: "C-0001", periodLabel: "بداية", date: "2026-12-01",
    weight: 49, height: 164, bodyFat: 8,
    chest: 74, waist: 61, abdomen: 63, arm: 22.5, thigh: 39.5,
    neck: 30, shoulder: 92, calf: 29, visible: "true"
  },
  {
    clientId: "C-0002", periodLabel: "بداية", date: "2026-12-04",
    weight: 65, height: 162,
    chest: 85, waist: 69, abdomen: 71, arm: 28, thigh: 52,
    neck: 31, shoulder: 45, calf: 36, visible: "true"
  },
  {
    clientId: "C-0003", periodLabel: "بداية", date: "2026-12-16",
    weight: 19, height: 118,
    chest: 62, waist: 66, arm: 20, visible: "true"
  }
];

function seedStartRecords() {
  const sheet = portalSheet_(PORTAL.RECORDS, PORTAL.RECORD_HEADERS);
  const existing = portalRows_(sheet, PORTAL.RECORD_HEADERS);
  const written = [];

  SEED_RECORDS.forEach(function (record) {
    const already = existing.some(function (row) {
      return String(row.clientId || "") === record.clientId &&
        String(row.periodLabel || "") === record.periodLabel;
    });
    if (already) return;

    sheet.appendRow(PORTAL.RECORD_HEADERS.map(function (header) {
      const value = record[header];
      return value === undefined || value === null ? "" : value;
    }));
    written.push(record.clientId + " — " + record.periodLabel);
  });

  if (!written.length) return "السجلات موجودة بالفعل — مفيش حاجة اتكتبت.";
  return "اتكتب:\n" + written.join("\n");
}

/* ---------- telegram, and a clients tab he can actually read ---------- */

const TELEGRAM_HELP =
  "الرسائل بتوصلك على تيليجرام في اللحظة اللي عميل يسجل فيها.\n\n" +
  "١) في تيليجرام: ابحث عن BotFather ← Start ← ابعت /newbot ← اختار اسم، وبعدين اسم مستخدم آخره bot.\n" +
  "٢) هيبعتلك سطر فيه «Use this token to access the HTTP API» — اللي بعده هو التوكن. انسخه كله.\n" +
  "٣) افتح شات البوت اللي عملته، اضغط Start، وابعتله أي كلمة. من غير الخطوة دي تيليجرام مش هيسمح للبوت يبعتلك.\n" +
  "٤) افتح في المتصفح: https://api.telegram.org/bot<التوكن>/getUpdates — دوّر على \"chat\":{\"id\": والرقم اللي بعده هو chat id.\n\n" +
  "التوكن زي الباسورد: ميتحطش في الشيت وميتبعتش في أي شات. والرسالة اللي هتوصلك فيها بيانات العميل ولينكات صوره على درايف، فمتخليش حد يشوفها غيرك.";

function telegramMenu_(ui) {
  return ui.createMenu("تيليجرام")
    .addItem("اربط تيليجرام", "telegramSetupPrompt")
    .addItem("ابعت رسالة تجربة", "telegramTestPrompt");
}


function telegramSetupPrompt() {
  const ui = SpreadsheetApp.getUi();
  ui.alert("ربط تيليجرام", TELEGRAM_HELP, ui.ButtonSet.OK);

  const tokenAnswer = ui.prompt("توكن البوت", "الصق التوكن اللي BotFather بعته (فيه نقطتين في النص).", ui.ButtonSet.OK_CANCEL);
  if (tokenAnswer.getSelectedButton() !== ui.Button.OK) return;
  const token = String(tokenAnswer.getResponseText() || "").trim();
  if (token.indexOf(":") < 0 || token.length < 20) {
    ui.alert("التوكن شكله مش كامل. انسخه من رسالة BotFather زي ما هي، فيها نقطتين.");
    return;
  }

  const chatAnswer = ui.prompt("رقم الشات (chat id)", "الرقم اللي جوه \"chat\":{\"id\":…} من لينك getUpdates.", ui.ButtonSet.OK_CANCEL);
  if (chatAnswer.getSelectedButton() !== ui.Button.OK) return;
  const chatId = String(chatAnswer.getResponseText() || "").replace(/[^0-9-]/g, "");
  if (!chatId) {
    ui.alert("مفيش رقم. من غير chat id الرسائل مش هتوصل.");
    return;
  }

  PropertiesService.getScriptProperties().setProperties({
    TELEGRAM_BOT_TOKEN: token,
    TELEGRAM_CHAT_ID: chatId
  });

  const answer = ui.alert("تم الحفظ", "التوكن ورقم الشات اتحفظوا.\n\nأبعت رسالة تجربة دلوقتي؟", ui.ButtonSet.YES_NO);
  if (answer === ui.Button.YES) sendTelegramTest_(ui);
}

function telegramTestPrompt() {
  sendTelegramTest_(SpreadsheetApp.getUi());
}

function sendTelegramTest_(ui) {
  const props = getProperties_();
  if (!props.TELEGRAM_BOT_TOKEN || !props.TELEGRAM_CHAT_ID) {
    ui.alert("مش مربوط لسه", "من «كود العميل» ← «تيليجرام» ← «اربط تيليجرام».", ui.ButtonSet.OK);
    return;
  }
  const result = telegramSend_(props, "✅ تيليجرام مربوط. أول ما عميل يسجل هتوصلك رسالة هنا.");
  if (result.ok) {
    ui.alert("وصلت", "بعتنا رسالة تجربة. بص على تيليجرام.", ui.ButtonSet.OK);
  } else {
    ui.alert("مابعتتش", "تيليجرام رفض الرسالة:\n\n" + result.description, ui.ButtonSet.OK);
  }
}

function telegramSend_(props, text) {
  try {
    const response = UrlFetchApp.fetch("https://api.telegram.org/bot" + props.TELEGRAM_BOT_TOKEN + "/sendMessage", {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ chat_id: props.TELEGRAM_CHAT_ID, text: text, disable_web_page_preview: true }),
      muteHttpExceptions: true
    });
    let body = {};
    try {
      body = JSON.parse(response.getContentText());
    } catch (error) {
      body = {};
    }
    if (body && body.ok) return { ok: true, description: "" };
    const description = body && body.description ? String(body.description) : "HTTP " + response.getResponseCode();
    return { ok: false, description: description };
  } catch (error) {
    return { ok: false, description: String(error && error.message ? error.message : error) };
  }
}

/* ---------- the clients tab ---------- */

const TECHNICAL_COLUMNS = ["frontPhoto", "backPhoto", "rightPhoto", "leftPhoto", "inbodyPhoto", "transferPhoto", "photoFolderUrl"];

const SHEET_STYLE = {
  header: "#1b1a17",
  headerText: "#f0d78d",
  bandA: "#ffffff",
  bandB: "#fbf7ec",
  active: { bg: "#e8f3ea", fg: "#1f6b34" },
  revoked: { bg: "#fbeceb", fg: "#8c3a34" },
  missing: { bg: "#efefef", fg: "#5f5f5f" }
};

const COLUMN_WIDTHS = {
  fullName: 190, phone: 130, email: 190, package: 110, duration: 100, notes: 300,
  diseaseName: 220, injuryDetails: 220, surgeryDetails: 220, dislikedFoods: 200,
  supplementNames: 170, medicineName: 170, club: 170, transferPhoto: 150
};


function styleHeaderRow_(sheet, width) {
  sheet.getRange(1, 1, 1, width)
    .setBackground(SHEET_STYLE.header)
    .setFontColor(SHEET_STYLE.headerText)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle");
  sheet.setRowHeight(1, 38);
}

function styleBands_(sheet, firstRow, rows, width) {
  if (rows < 1) return;
  sheet.getBandings().forEach(function (banding) {
    if (banding.getRange().getColumn() === 1) banding.remove();
  });
  const banding = sheet.getRange(firstRow, 1, rows, width).applyRowBanding();
  banding.setFirstRowColor(SHEET_STYLE.bandA);
  banding.setSecondRowColor(SHEET_STYLE.bandB);
}



function tidyDataSheet_(sheet, columns) {
  FIELD_DEFINITIONS.forEach(function (field) {
    const column = columns.map[field[1]];
    if (column > 0) sheet.setColumnWidth(column, COLUMN_WIDTHS[field[1]] || 105);
  });

  sheet.setFrozenColumns(3);

  TECHNICAL_COLUMNS.forEach(function (key) {
    const column = columns.map[key];
    if (column > 0) sheet.hideColumns(column);
  });

  sheet.setRightToLeft(true);

  const rows = Math.max(sheet.getLastRow(), 2);
  styleHeaderRow_(sheet, columns.width);
  styleBands_(sheet, 2, rows - 1, columns.width);
  sheet.setRowHeights(2, Math.max(rows - 1, 1), 32);
  sheet.getRange(2, 1, Math.max(rows - 1, 1), columns.width).setVerticalAlignment("middle");

  const stateColumn = columns.map.paymentState;
  if (stateColumn > 0) {
    const stateRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(["مدفوع", "لم يتم الدفع", "متأخر"], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange(2, stateColumn, Math.max(rows - 1, 1), 1).setDataValidation(stateRule);
  }

  const whenColumn = columns.map.paymentWhen;
  if (whenColumn > 0) {
    const whenRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(["مقدمًا", "أول كل شهر"], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange(2, whenColumn, Math.max(rows - 1, 1), 1).setDataValidation(whenRule);
  }
  sheet.getRange(1, 1, rows, columns.width).setFontFamily("Cairo");
}


function parsePayload_(e) {
  if (!e || !e.postData || !e.postData.contents) {
    throw new Error("لم يتم استلام بيانات الإرسال.");
  }
  return JSON.parse(e.postData.contents);
}

function getProperties_() {
  return PropertiesService.getScriptProperties().getProperties();
}

function validateProperties_(props) {
  SETTINGS.REQUIRED_PROPERTIES.forEach(function (key) {
    if (!props[key]) throw new Error("خاصية Script Property غير موجودة: " + key);
  });
}

/**
 * A «كمّل بياناتك» submission: the code is the credential and the identity
 * behind it comes from the client's own file, so only the code and the two
 * fields the sheet cannot be without are required here.
 */
function validateDetailsClient_(client) {
  if (!pcNormalize(client.clientCode)) {
    throw new Error("افتح الصفحة من اللينك اللي بعتهولك الكوتش، أو اكتب كودك الأول.");
  }
  if (!client.fullName) throw new Error("مش عارفين نكتب البيانات على مين. اكتب كودك الأول وجرب تاني.");
  if (!client.phone) throw new Error("رقم الهاتف مش موجود على ملفك. كلم الكوتش يظبطه.");
}

function validateClient_(client, photos) {
  photos = photos || {};
  if (!client.fullName) throw new Error("الاسم مطلوب.");
  if (!client.phone) throw new Error("رقم الهاتف مطلوب.");
  if (!client.clientType) throw new Error("نوع العميل مطلوب.");
  if (!client.goal) throw new Error("الهدف مطلوب.");
  if (!client.transferOnWhatsApp && !photos.transferPhoto) {
    throw new Error("صورة تحويل الدفع مطلوبة، أو اختَر إرسالها على واتساب.");
  }
}

function savePhotos_(props, client, photos, orderNumber, clientCode) {
  const urls = {};
  const safeName = sanitize_((client.fullName || "client").trim());
  let clientFolder = null;

  Object.keys(SETTINGS.PHOTO_FIELDS).forEach(function (field) {
    const photo = photos[field];
    if (!photo || !photo.data || !photo.mimeType) {
      urls[field] = "";
      return;
    }

    if (!props.DRIVE_FOLDER_ID) {
      throw new Error("تم رفع صورة، لكن DRIVE_FOLDER_ID غير مضبوط في Script Properties.");
    }

    if (!clientFolder) {
      clientFolder = getOrCreateClientFolder_(props, clientCode || orderNumber, safeName);
    }

    const extension = extensionFromMime_(photo.mimeType);
    const blob = Utilities.newBlob(
      Utilities.base64Decode(photo.data),
      photo.mimeType,
      (clientCode || "client") + "-" + orderNumber + "-" + field + "-" + safeName + "." + extension
    );
    const file = clientFolder.createFile(blob);
    if (SETTINGS.PRIVATE_PHOTO_FIELDS.indexOf(field) === -1) {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } else {
      // stays private to the coach's account; only he opens it while signed in
      file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    }
    urls[field] = file.getUrl();
  });

  // the folder is private to the coach's account, so this link is for him only
  urls.photoFolderUrl = clientFolder ? clientFolder.getUrl() : "";
  return urls;
}

function getOrCreateClientFolder_(props, clientCode, safeName) {
  const parent = DriveApp.getFolderById(props.DRIVE_FOLDER_ID);
  const prefix = clientCode + "-";

  const sameName = parent.getFoldersByName(prefix + safeName);
  if (sameName.hasNext()) return sameName.next();

  const folders = parent.getFolders();
  while (folders.hasNext()) {
    const folder = folders.next();
    if (folder.getName().indexOf(prefix) === 0) return folder;
  }

  return parent.createFolder(prefix + safeName);
}

/**
 * The file this code works in. It is the one named in CLIENTS_SHEET_ID, so the
 * script can live in one file and keep the data in another. Only when that
 * property is empty does it fall back to the file the script is bound to.
 */
function book_() {
  const id = String(PropertiesService.getScriptProperties().getProperty(SETTINGS.SHEET_ID_PROPERTY) || "").trim();
  if (id) return SpreadsheetApp.openById(id);
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getSheet_() {
  const book = book_();
  let sheet = book.getSheetByName(SETTINGS.SHEET_NAME);
  if (!sheet) sheet = book.insertSheet(SETTINGS.SHEET_NAME);
  return sheet;
}

function headerLabels_() {
  const labels = {};
  FIELD_DEFINITIONS.forEach(function (field) {
    labels[String(field[0]).trim()] = field[1];
  });
  return labels;
}

/**
 * Where each field lives in this sheet, read off its own header row.
 * The header row is the authority: a header that exists keeps its column,
 * whatever the order, and a field with no header has no column yet.
 */
function sheetColumns_(sheet, labels) {
  labels = labels || headerLabels_();
  const lastColumn = Math.max(sheet.getLastColumn(), 0);
  const width = Math.max(lastColumn, FIELD_DEFINITIONS.length);
  const map = {};
  FIELD_DEFINITIONS.forEach(function (field) { map[field[1]] = 0; });

  if (lastColumn > 0) {
    const headerRow = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
    headerRow.forEach(function (value, index) {
      const key = labels[String(value == null ? "" : value).trim()];
      if (key && !map[key]) map[key] = index + 1;
    });
  }

  return { map: map, width: width };
}

/**
 * Adds a header only for a field that has none, at the right edge.
 * Never clears, never reorders, never rewrites a row that already exists.
 */
/** Column position (0-based) of an intake field key, by its header label. */
function fieldIndex_(key) {
  try {
    const sheet = getSheet_();
    ensureHeaders_(sheet);
    const lastColumn = sheet.getLastColumn();
    if (!lastColumn) return -1;
    const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0].map(function (value) {
      return String(value == null ? "" : value).trim();
    });
    const def = FIELD_DEFINITIONS.filter(function (field) { return field[1] === key; })[0];
    if (!def) return -1;
    return headers.indexOf(def[0]);
  } catch (error) {
    return -1;
  }
}

function ensureHeaders_(sheet) {
  const labels = headerLabels_();
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();

  if (lastRow === 0 || lastColumn === 0) {
    const all = FIELD_DEFINITIONS.map(function (field) { return field[0]; });
    sheet.getRange(1, 1, 1, all.length).setValues([all]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, all.length).setFontWeight("bold").setHorizontalAlignment("center");
    sheet.setRightToLeft(true);
    return sheetColumns_(sheet, labels);
  }

  const current = sheet.getRange(1, 1, 1, lastColumn).getValues()[0].map(function (value) {
    return String(value == null ? "" : value).trim();
  });

  const present = {};
  current.forEach(function (header) {
    const key = labels[header];
    if (key) present[key] = true;
  });

  const missing = FIELD_DEFINITIONS.filter(function (field) {
    return !present[field[1]];
  });

  if (missing.length) {
    const start = lastColumn + 1;
    const names = missing.map(function (field) { return field[0]; });
    sheet.getRange(1, start, 1, names.length).setValues([names]);
  }

  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).setFontWeight("bold").setHorizontalAlignment("center");
  sheet.setRightToLeft(true);

  return sheetColumns_(sheet, labels);
}

/**
 * One row as wide as the sheet, each field in the column its header owns.
 * A field with no header yet is simply left empty.
 */
function buildRow_(client, photoUrls, orderNumber, columns) {
  const data = buildData_(client, photoUrls, orderNumber);
  const width = Math.max(columns && columns.width ? columns.width : 0, FIELD_DEFINITIONS.length);
  const row = [];
  for (let i = 0; i < width; i++) row.push("");
  FIELD_DEFINITIONS.forEach(function (field) {
    const column = columns && columns.map ? columns.map[field[1]] : 0;
    if (column > 0) row[column - 1] = data[field[1]] || "";
  });
  return row;
}

function buildData_(client, photoUrls, orderNumber) {
  const data = {};
  FIELD_DEFINITIONS.forEach(function (field) {
    const key = field[1];
    const formatter = field[2];
    let value;

    if (key === "transferPhoto" && !photoUrls.transferPhoto && client.transferOnWhatsApp) {
      value = "هيتبعت على واتساب";
    } else if (key in photoUrls) {
      value = photoUrls[key];
    } else {
      value = client[key];
    }

    data[key] = formatter ? formatter(value) : value || "";
  });
  return data;
}

function confirmMessage_(client, code) {
  const name = client.fullName || "";
  const pkg = client.package || "";
  const duration = client.duration || "";
  return "أهلاً " + name + "، تم تسجيلك في باقة " + pkg + (duration ? " لمدة " + duration : "") + ".\n" +
    "كود العميل: " + (code || "") + " — احتفظ بيه، بيه تفتح صفحتك الخاصة على الموقع وتشوف بياناتك وخطتك.\n" +
    "خطتك توصلك في خلال 48 ساعة بحد أقصى.\n" +
    "أي استفسار أنا موجود على واتساب في مواعيد العمل.\n" +
    "كوتش محمد جودة";
}

function confirmLink_(client, code) {
  let digits = String(client.phone || "").replace(/[^0-9]/g, "");
  if (digits.indexOf("0") === 0) digits = "2" + digits;
  if (digits.length === 10) digits = "20" + digits;
  if (!digits) return "";
  return "https://wa.me/" + digits + "?text=" + encodeURIComponent(confirmMessage_(client, code));
}

function sendTelegram_(props, client, photoUrls, orderNumber, clientCode, detailsOnly) {
  if (!props.TELEGRAM_BOT_TOKEN || !props.TELEGRAM_CHAT_ID) return;

  const data = buildData_(client, photoUrls, orderNumber);
  const text = [
    detailsOnly ? "📝 عميل كمّل بياناته" : "📩 طلب متابعة جديد",
    "رقم الطلب: " + value_(data.orderNumber),
    "تاريخ الإرسال: " + value_(formatDateTime_(client.submittedAt)),
    "",
    "👤 البيانات الشخصية",
    line_("الاسم", data.fullName),
    line_("رقم الهاتف", data.phone),
    line_("اسم ولي الأمر", data.guardianName),
    line_("رقم ولي الأمر", data.guardianPhone),
    line_("البريد الإلكتروني", data.email),
    line_("الجنس", data.gender),
    line_("العمر", data.age),
    line_("تاريخ الميلاد", data.birthDate),
    line_("الطول", withUnit_(data.height, "سم")),
    line_("الوزن", withUnit_(data.weight, "كجم")),
    "",
    "🎯 الهدف",
    line_("نوع العميل", data.clientType),
    line_("الهدف الأساسي", data.goal),
    line_("هدف آخر", data.otherGoal),
    line_("الوزن المستهدف", withUnit_(data.goalWeight, "كجم")),
    "",
    "🏆 البيانات الرياضية",
    line_("هل يمارس رياضة؟", data.isAthlete),
    line_("نوع الرياضة", data.sportName),
    line_("النادي / مكان التدريب", data.club),
    line_("المستوى", data.level),
    line_("عدد الحصص أسبوعياً", data.sessions),
    line_("موعد التمرين", data.trainingTime),
    line_("الفئة العمرية", data.ageCategory),
    "",
    "🥗 التغذية ونمط الحياة",
    line_("عدد الوجبات يومياً", data.dailyMeals),
    line_("هل يتناول الإفطار؟", data.breakfast),
    line_("حساسية من أطعمة", data.allergy),
    line_("أطعمة لا يفضلها", data.dislikedFoods),
    line_("هل يتناول مكملات؟", data.supplements),
    line_("أسماء المكملات", data.supplementNames),
    line_("عدد ساعات النوم", data.sleepHours),
    line_("طبيعة العمل", data.jobType),
    line_("هل يدخن؟", data.smoking),
    line_("مستوى التوتر", data.stress),
    "",
    "❤️ الحالة الصحية",
    line_("هل يوجد مرض مزمن؟", data.disease),
    line_("تفاصيل الحالة الصحية", data.diseaseName),
    line_("هل توجد إصابات سابقة؟", data.injury),
    line_("تفاصيل الإصابة", data.injuryDetails),
    line_("هل أجرى عمليات جراحية؟", data.surgery),
    line_("تفاصيل العملية", data.surgeryDetails),
    line_("هل يتناول أدوية باستمرار؟", data.medicine),
    line_("اسم الدواء", data.medicineName),
    "",
    "📏 القياسات",
    line_("محيط الرقبة", withUnit_(data.neck, "سم")),
    line_("محيط الكتف", withUnit_(data.shoulder, "سم")),
    line_("محيط الصدر", withUnit_(data.chest, "سم")),
    line_("محيط الذراع", withUnit_(data.arm, "سم")),
    line_("محيط الخصر", withUnit_(data.waist, "سم")),
    line_("محيط البطن", withUnit_(data.abdomen, "سم")),
    line_("محيط الأرداف", withUnit_(data.hips, "سم")),
    line_("محيط الفخذ", withUnit_(data.thigh, "سم")),
    line_("محيط السمانة", withUnit_(data.calf, "سم")),
    line_("نسبة الدهون", withUnit_(data.bodyFat, "%")),
    "",
    "📝 ملاحظات إضافية",
    value_(data.notes),
    "",
    "🔑 كود العميل",
    value_(clientCode),
    "",
    "📲 ابعت التأكيد للعميل على واتساب:",
    value_(confirmLink_(client, clientCode)),
    "",
    "📸 الصور",
    line_("الصورة الأمامية", data.frontPhoto),
    line_("الصورة الخلفية", data.backPhoto),
    line_("صورة الجانب الأيمن", data.rightPhoto),
    line_("صورة الجانب الأيسر", data.leftPhoto),
    line_("صورة الانبودي", data.inbodyPhoto),
    line_("صورة تحويل الدفع", data.transferPhoto),
  ].join("\n");

  sendTelegramMessage_(props, text);
}

function sendTelegramMessage_(props, text) {
  const maxLength = 3500;
  const chunks = splitMessage_(text, maxLength);

  chunks.forEach(function (chunk, index) {
    const prefix = chunks.length > 1 ? "جزء " + (index + 1) + " من " + chunks.length + "\n\n" : "";
    UrlFetchApp.fetch("https://api.telegram.org/bot" + props.TELEGRAM_BOT_TOKEN + "/sendMessage", {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({
        chat_id: props.TELEGRAM_CHAT_ID,
        text: prefix + chunk,
        disable_web_page_preview: false,
      }),
      muteHttpExceptions: true,
    });
  });
}

function splitMessage_(text, maxLength) {
  const lines = String(text).split("\n");
  const chunks = [];
  let current = "";

  lines.forEach(function (line) {
    if ((current + "\n" + line).length > maxLength) {
      chunks.push(current);
      current = line;
    } else {
      current = current ? current + "\n" + line : line;
    }
  });

  if (current) chunks.push(current);
  return chunks;
}

const CLIENT_TYPE_LABELS = {
  gym: "لاعب جيم",
  swimmer: "لاعب سباحة",
  athlete: "رياضي",
  normal: "شخص عادي",
};

const GOAL_LABELS = {
  lose: "خسارة الدهون",
  gain: "زيادة الكتلة العضلية",
  fitness: "تحسين اللياقة",
  performance: "تحسين الأداء الرياضي",
  maintain: "تثبيت الوزن",
  health: "تحسين الصحة العامة",
  competition: "الاستعداد لبطولة",
  other: "هدف آخر",
};

function labelClientType_(value) {
  return CLIENT_TYPE_LABELS[value] || value || "";
}

function valueFromLabel_(map, label) {
  const keys = Object.keys(map);
  for (let i = 0; i < keys.length; i++) {
    if (map[keys[i]] === label) return keys[i];
  }
  return label || "";
}

function labelGoal_(value) {
  return GOAL_LABELS[value] || value || "";
}

function labelEntry_(value) {
  return { new: "عميل أول مرة", returning: "متابع معايا", details: "كمّل بياناته" }[value] || value || "";
}

function labelYesNo_(value) {
  return { yes: "نعم", no: "لا" }[value] || value || "";
}

function formatDateTime_(isoDate) {
  if (!isoDate) return "";
  try {
    return Utilities.formatDate(new Date(isoDate), Session.getScriptTimeZone(), "yyyy/MM/dd HH:mm");
  } catch (error) {
    return isoDate;
  }
}

function line_(label, value) {
  return label + ": " + value_(value);
}

function value_(value) {
  return value ? String(value) : "-";
}

function withUnit_(value, unit) {
  return value ? value + " " + unit : "";
}

function buildOrderNumber_() {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const props = PropertiesService.getScriptProperties();
    const nextSequence = Number(props.getProperty("MJ_ORDER_SEQUENCE") || "0") + 1;
    props.setProperty("MJ_ORDER_SEQUENCE", String(nextSequence));

    const now = new Date();
    const year = Utilities.formatDate(now, Session.getScriptTimeZone(), "yyyy");
    const month = String(Number(Utilities.formatDate(now, Session.getScriptTimeZone(), "M")));
    const day = String(Number(Utilities.formatDate(now, Session.getScriptTimeZone(), "d")));

    return "MJ-" + year + "-" + month + "-" + day + "-" + nextSequence;
  } finally {
    lock.releaseLock();
  }
}

function extensionFromMime_(mimeType) {
  const map = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  return map[mimeType] || "jpg";
}

function sanitize_(value) {
  return String(value).replace(/[^\w\u0600-\u06FF-]+/g, "-").replace(/-+/g, "-").slice(0, 80);
}

function json_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

/** Put the four body photos in the sheet as pictures, beside the client name.
    A missing picture must never stop a registration, so this never throws. */
function writePhotoCells_(sheet, rowNumber, photoUrls) {
  var titles = ["معاينة الصورة الأمامية", "معاينة الصورة الخلفية", "معاينة صورة اليمين", "معاينة صورة اليسار", "معاينة صورة الانبودي", "معاينة صورة التحويل"];
  var keys = ["frontPhoto", "backPhoto", "rightPhoto", "leftPhoto", "inbodyPhoto", "transferPhoto"];
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); });
  var wrote = 0;
  for (var i = 0; i < titles.length; i++) {
    var col = headers.indexOf(titles[i]) + 1;
    if (!col) continue;
    var url = photoUrls && photoUrls[keys[i]] ? String(photoUrls[keys[i]]) : "";
    var idm = url.match(/[-\w]{25,}/);
    if (!idm) { sheet.getRange(rowNumber, col).clearContent(); continue; }
    var big = false;
    try { big = DriveApp.getFileById(idm[0]).getSize() > 1024 * 1024; } catch (errSize) { big = false; }
    if (big) {
      sheet.getRange(rowNumber, col).setFormula('=HYPERLINK("' + url + '","افتح الصورة")');
    } else {
      sheet.getRange(rowNumber, col).setFormula('=IMAGE("https://drive.google.com/uc?export=view&id=' + idm[0] + '")');
    }
    wrote++;
  }
  if (wrote) sheet.setRowHeight(rowNumber, 110);
  return wrote;
}

