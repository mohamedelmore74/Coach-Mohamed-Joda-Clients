const SETTINGS = {
  SHEET_NAME: "بيانات العملاء",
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
  ["رقم الطلب", "orderNumber"],
  ["تاريخ الإرسال", "submittedAt", formatDateTime_],
  ["نوع العميل", "clientType", labelClientType_],
  ["الباقة", "package"],
  ["مدة الاشتراك", "duration"],
  ["سعر الباقة للمدة (جنيه)", "packagePrice"],
  ["الإجمالي (جنيه)", "packageTotal"],
  ["لون الملف", "planColour"],
  ["الاسم الثلاثي", "fullName"],
  ["رقم الهاتف", "phone"],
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
  ["بيانات المتصفح", "userAgent"],
  ["كود العميل", "clientCode"],
  ["clientId", "clientId"],
  ["نوع التسجيل", "entryType", labelEntry_],
  ["اسم ولي الأمر", "guardianName"],
  ["رقم ولي الأمر", "guardianPhone"],
  // kept from the old sheet so a deploy never drops what those 28 clients already have
  ["تاريخ الميلاد", "birthDate"],
  ["هل يمارس رياضة؟", "isAthlete"],
  ["اسم النادي / مكان التدريب", "club"],
  ["الفئة العمرية", "ageCategory"],
];

function doGet(e) {
  const page = e && e.parameter ? String(e.parameter.page || "") : "";
  if (page === "admin") {
    return adminPage_();
  }
  return json_({ ok: true, message: "واجهة استقبال بيانات Coach Mohamed Joda تعمل بنجاح." });
}

/**
 * Anonymous counting. One integer per day, page, event and step.
 * No IP, no cookie, no id, nothing that can be tied to a person.
 */
function trackRequest_(payload) {
  const event = String(payload.event || "").slice(0, 12);
  if (["view", "step", "submit"].indexOf(event) === -1) return { ok: false };
  const page = String(payload.page || "").slice(0, 20) || "index";
  const step = event === "step" ? String(payload.step || "").slice(0, 2) : "";

  const sheet = portalSheet_("الزيارات", ["day", "page", "event", "step", "count"]);
  const tz = Session.getScriptTimeZone() || "Africa/Cairo";
  const day = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  const last = sheet.getLastRow();
  const rows = last > 1 ? sheet.getRange(2, 1, last - 1, 5).getValues() : [];

  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === day && String(rows[i][1]) === page &&
        String(rows[i][2]) === event && String(rows[i][3]) === step) {
      sheet.getRange(i + 2, 5).setValue(Number(rows[i][4] || 0) + 1);
      return { ok: true };
    }
  }
  sheet.appendRow([day, page, event, step, 1]);
  return { ok: true };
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

    const client = payload.client || {};
    const photos = payload.photos || {};
    const props = getProperties_();

    validateProperties_(props);
    validateClient_(client, photos);

    const sheet = getSheet_();
    ensureHeaders_(sheet);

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

    client.clientId = clientId;
    client.clientCode = "";

    const orderNumber = buildOrderNumber_();
    const photoUrls = savePhotos_(props, client, photos, orderNumber, clientCode);

    sheet.appendRow(buildRow_(client, photoUrls, orderNumber));
    sendTelegram_(props, client, photoUrls, orderNumber, issuedCode);

    return json_({
      ok: true,
      orderNumber: orderNumber,
      clientCode: issuedCode,
      clientId: clientId,
      returning: returning,
      message: returning
        ? "تم استلام بياناتك الجديدة على نفس ملفك."
        : "تم استلام بيانات العميل بنجاح. كودك الجديد ظاهر على الشاشة — احتفظ بيه.",
    });
  } catch (error) {
    return json_({ ok: false, message: error.message });
  }
}

/* ---------- returning clients ---------- */

function fieldIndex_(key) {
  for (let i = 0; i < FIELD_DEFINITIONS.length; i++) {
    if (FIELD_DEFINITIONS[i][1] === key) return i;
  }
  return -1;
}

function rowToObject_(row) {
  const out = {};
  FIELD_DEFINITIONS.forEach(function (field, index) {
    out[field[1]] = row[index];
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
  ensureHeaders_(sheet);
  try {
    const info = activeRowValues_(sheet);
    const data = rowToObject_(info.values);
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
  ensureHeaders_(sheet);
  try {
    const info = activeRowValues_(sheet);
    const data = rowToObject_(info.values);
    let clientId = String(data.clientId || "").trim();

    if (!clientId) {
      const created = portalCreateClient_({
        name: data.fullName || "",
        package: data.package || "",
        duration: data.duration || "",
        isMinor: Number(data.age) < 18
      });
      clientId = created.clientId;
      sheet.getRange(info.row, fieldIndex_("clientId") + 1).setValue(clientId);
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
    clientsSheet.getRange(rowNumber, PORTAL.CLIENT_HEADERS.indexOf("codeHash") + 1).setValue(portalHash_(salt, code));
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
  ensureHeaders_(sheet);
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
    const data = rowToObject_(row);
    if (String(data.phone || "").replace(/\D/g, "").indexOf(phone) !== -1) {
      hits.push((data.fullName || "بدون اسم") + " — " + (data.clientCode || "ملوش كود") + " — " + (data.orderNumber || ""));
    }
  });

  ui.alert(hits.length ? "النتايج:\n\n" + hits.join("\n") : "مفيش عميل بالرقم ده.");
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
      orderNumber + "-" + field + "-" + safeName + "." + extension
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

function getSheet_() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(SETTINGS.SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(SETTINGS.SHEET_NAME);
  return sheet;
}

function ensureHeaders_(sheet) {
  const headers = FIELD_DEFINITIONS.map(function (field) {
    return field[0];
  });
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();

  if (lastRow === 0) {
    sheet.appendRow(headers);
  } else {
    // remap existing rows by header name so adding or moving a column never shifts a client's data
    const current = sheet.getRange(1, 1, 1, Math.max(lastColumn, 1)).getValues()[0].map(function (value) {
      return String(value);
    });
    const sameLayout = current.length === headers.length && headers.every(function (header, index) {
      return current[index] === header;
    });

    if (!sameLayout && lastRow > 1) {
      const rows = sheet.getRange(2, 1, lastRow - 1, lastColumn).getValues();
      const position = {};
      current.forEach(function (header, index) {
        if (header) position[header] = index;
      });
      const remapped = rows.map(function (row) {
        return headers.map(function (header) {
          const index = position[header];
          return index === undefined ? "" : row[index];
        });
      });
      sheet.getRange(2, 1, lastRow - 1, lastColumn).clearContent();
      sheet.getRange(2, 1, remapped.length, headers.length).setValues(remapped);
    }

    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }

  if (sheet.getLastColumn() > headers.length) {
    sheet.getRange(1, headers.length + 1, 1, sheet.getLastColumn() - headers.length).clearContent();
  }

  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold").setHorizontalAlignment("center");
  sheet.setRightToLeft(true);
}

function buildRow_(client, photoUrls, orderNumber) {
  const data = buildData_(client, photoUrls, orderNumber);
  return FIELD_DEFINITIONS.map(function (field) {
    return data[field[1]] || "";
  });
}

function buildData_(client, photoUrls, orderNumber) {
  const data = {};
  FIELD_DEFINITIONS.forEach(function (field) {
    const key = field[1];
    const formatter = field[2];
    let value;

    if (key === "orderNumber") {
      value = orderNumber;
    } else if (key === "transferPhoto" && !photoUrls.transferPhoto && client.transferOnWhatsApp) {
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

function sendTelegram_(props, client, photoUrls, orderNumber, clientCode) {
  if (!props.TELEGRAM_BOT_TOKEN || !props.TELEGRAM_CHAT_ID) return;

  const data = buildData_(client, photoUrls, orderNumber);
  const text = [
    "📩 طلب متابعة جديد",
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
  return { new: "عميل أول مرة", returning: "متابع معايا" }[value] || value || "";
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
