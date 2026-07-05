const SETTINGS = {
  SHEET_NAME: "بيانات العملاء",
  REQUIRED_PROPERTIES: [],
  PHOTO_FIELDS: {
    frontPhoto: "الصورة الأمامية",
    backPhoto: "الصورة الخلفية",
    rightPhoto: "صورة الجانب الأيمن",
    leftPhoto: "صورة الجانب الأيسر",
  },
};

const FIELD_DEFINITIONS = [
  ["رقم الطلب", "orderNumber"],
  ["تاريخ الإرسال", "submittedAt", formatDateTime_],
  ["نوع العميل", "clientType", labelClientType_],
  ["الاسم الثلاثي", "fullName"],
  ["رقم الهاتف", "phone"],
  ["البريد الإلكتروني", "email"],
  ["العمر", "age"],
  ["الجنس", "gender"],
  ["تاريخ الميلاد", "birthDate"],
  ["الطول (سم)", "height"],
  ["الوزن (كجم)", "weight"],
  ["الهدف الأساسي", "goal", labelGoal_],
  ["هدف آخر", "otherGoal"],
  ["الوزن المستهدف", "goalWeight"],
  ["هل يمارس رياضة؟", "isAthlete", labelYesNo_],
  ["نوع الرياضة", "sportName"],
  ["اسم النادي / مكان التدريب", "club"],
  ["المستوى", "level"],
  ["عدد الحصص أسبوعياً", "sessions"],
  ["موعد التمرين المعتاد", "trainingTime"],
  ["نوع السباحة", "swimStyle"],
  ["مسافة السباحة", "distance"],
  ["أفضل زمن", "bestTime"],
  ["الفئة العمرية", "ageCategory"],
  ["عدد الوجبات يومياً", "dailyMeals"],
  ["هل يتناول الإفطار؟", "breakfast"],
  ["حساسية من أطعمة", "allergy"],
  ["أطعمة لا يفضلها", "dislikedFoods"],
  ["هل يتناول مكملات؟", "supplements"],
  ["أسماء المكملات", "supplementNames"],
  ["عدد ساعات النوم", "sleepHours"],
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
  ["محيط الفخذ (سم)", "thigh"],
  ["محيط السمانة (سم)", "calf"],
  ["نسبة الدهون %", "bodyFat"],
  ["ملاحظات إضافية", "notes"],
  ["الصورة الأمامية", "frontPhoto"],
  ["الصورة الخلفية", "backPhoto"],
  ["صورة الجانب الأيمن", "rightPhoto"],
  ["صورة الجانب الأيسر", "leftPhoto"],
  ["بيانات المتصفح", "userAgent"],
];

function doGet() {
  return json_({ ok: true, message: "واجهة استقبال بيانات Coach Mohamed Joda تعمل بنجاح." });
}

function doPost(e) {
  try {
    const payload = parsePayload_(e);
    const client = payload.client || {};
    const photos = payload.photos || {};
    const props = getProperties_();

    validateProperties_(props);
    validateClient_(client);

    const orderNumber = buildOrderNumber_();
    const photoUrls = savePhotos_(props, client, photos, orderNumber);
    const sheet = getSheet_();

    ensureHeaders_(sheet);
    sheet.appendRow(buildRow_(client, photoUrls, orderNumber));
    sendTelegram_(props, client, photoUrls, orderNumber);

    return json_({ ok: true, orderNumber: orderNumber, message: "تم استلام بيانات العميل بنجاح." });
  } catch (error) {
    return json_({ ok: false, message: error.message });
  }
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

function validateClient_(client) {
  if (!client.fullName) throw new Error("الاسم مطلوب.");
  if (!client.phone) throw new Error("رقم الهاتف مطلوب.");
  if (!client.clientType) throw new Error("نوع العميل مطلوب.");
  if (!client.goal) throw new Error("الهدف مطلوب.");
}

function savePhotos_(props, client, photos, orderNumber) {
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
      const folder = DriveApp.getFolderById(props.DRIVE_FOLDER_ID);
      clientFolder = folder.createFolder(orderNumber + "-" + safeName);
    }

    const extension = extensionFromMime_(photo.mimeType);
    const blob = Utilities.newBlob(
      Utilities.base64Decode(photo.data),
      photo.mimeType,
      field + "-" + safeName + "." + extension
    );
    const file = clientFolder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    urls[field] = file.getUrl();
  });

  return urls;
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

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
  } else {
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
    } else if (key in photoUrls) {
      value = photoUrls[key];
    } else {
      value = client[key];
    }

    data[key] = formatter ? formatter(value) : value || "";
  });
  return data;
}

function sendTelegram_(props, client, photoUrls, orderNumber) {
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
    line_("نوع السباحة", data.swimStyle),
    line_("المسافة", data.distance),
    line_("أفضل زمن", data.bestTime),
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
    line_("محيط الفخذ", withUnit_(data.thigh, "سم")),
    line_("محيط السمانة", withUnit_(data.calf, "سم")),
    line_("نسبة الدهون", withUnit_(data.bodyFat, "%")),
    "",
    "📝 ملاحظات إضافية",
    value_(data.notes),
    "",
    "📸 الصور",
    line_("الصورة الأمامية", data.frontPhoto),
    line_("الصورة الخلفية", data.backPhoto),
    line_("صورة الجانب الأيمن", data.rightPhoto),
    line_("صورة الجانب الأيسر", data.leftPhoto),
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

function labelClientType_(value) {
  return {
    gym: "لاعب جيم",
    swimmer: "لاعب سباحة",
    athlete: "رياضي",
    normal: "شخص عادي",
  }[value] || value || "";
}

function labelGoal_(value) {
  return {
    lose: "خسارة الدهون",
    gain: "زيادة الكتلة العضلية",
    fitness: "تحسين اللياقة",
    performance: "تحسين الأداء الرياضي",
    maintain: "تثبيت الوزن",
    health: "تحسين الصحة العامة",
    competition: "الاستعداد لبطولة",
    other: "هدف آخر",
  }[value] || value || "";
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
