/**
 * Demo data for the client portal preview.
 * Synthetic records only: invented numbers for three made-up profiles.
 * Loaded on the real page too, but only reachable with ?demo=1.
 */
window.MJPortalDemo = (function () {
  "use strict";

  var FILES = window.MJ_DEMO_FILES || {};

  var COVER = {
    "انطلاقة": [
      "تحليل القياسات والـ InBody",
      "خطة غذائية مخصصة PDF",
      "تحديث الخطة مرة في الشهر",
      "متابعة على WhatsApp في مواعيد العمل",
      "صفحتك الخاصة: بياناتك وخطتك",
      "جلسة دعم نفسي وسلوكي كل شهر",
      "رسالة متابعة من الكوتش مرة في الشهر"
    ],
    "توازن": [
      "كل اللي في انطلاقة",
      "تحديث الخطة كل نص شهر",
      "برنامج تدريب Gym كملف منفصل",
      "مكالمة Phone أسبوعية",
      "جلسة دعم نفسي وسلوكي كل نص شهر",
      "مقارنة الفترات وصور قبل وبعد في صفحتك",
      "رسالة متابعة من الكوتش كل نص شهر"
    ],
    "تحوّل": [
      "كل اللي في توازن",
      "مكالمة Video أسبوعية",
      "جلسة دعم نفسي وسلوكي أسبوعية",
      "مراجعة القياسات والصور أسبوعياً بتقرير تقدّم",
      "أولوية في الردود",
      "تحليل كل رقم وخطة الشهر الجاي جاهزة في صفحتك",
      "قبل وبعد جنب بعض",
      "رسالة مكتوبة من الكوتش كل أسبوع"
    ]
  };

  var CLIENTS = [
    {
      code: "TJ-A-482",
      clientId: "C-0001",
      name: "عميل تجريبي",
      package: "انطلاقة",
      packageLabel: "انطلاقة",
      duration: "شهر — ديسمبر ٢٠٢٦",
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      isMinor: false,
      guardianName: "",
      paymentStatus: "مدفوع",
      paidUntil: "ديسمبر ٢٠٢٦",
      agreedList: "دي صفحة تجريبية للعرض بس — مش عميل حقيقي.\nالباقة (انطلاقة) — شهر.\nالخطة بتتحدّث مرة في الشهر.\nالقياسات كل أسبوعين مع صورة.\nأي استفسار على WhatsApp مباشرة.",
      periods: [
        { periodLabel: "ديسمبر ٢٠٢٦", date: "2026-12-01", weight: 62.4, height: 165, bodyFat: 21.5, muscle: 34.8, visceral: 5, water: 56.2, chest: 88, waist: 74, hips: 92, abdomen: 80, arm: 27, thigh: 52,
          advice: "دي صفحة تجريبية عشان تشوف شكل الصفحة بس.\nالأرقام والنصيحة اللي هنا معمولة للعرض، مش بتاعة حد.\nلما يبقى فيه عميل حقيقي، نصيحته بتتكتب له من الكوتش." }
      ],
      files: [
        { id: "demo-plan", label: "ملف تجريبي", kind: "plan", date: "2026-12-01", size: "0.2 ميجا" }
      ]
    },
    {
      /* a client who registered and paid but never filled the second half:
         no measurements yet, so the portal shows the «فاضل بيانات ناقصة» card */
      code: "TJ-A-999",
      clientId: "C-0002",
      name: "عميل ناقص",
      package: "انطلاقة",
      packageLabel: "انطلاقة",
      duration: "شهر — ديسمبر ٢٠٢٦",
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      isMinor: false,
      guardianName: "",
      paymentStatus: "مدفوع",
      paidUntil: "ديسمبر ٢٠٢٦",
      agreedList: "عميل تجريبي للعرض بس — مش عميل حقيقي.\nالباقة (انطلاقة) — شهر.",
      periods: [],
      files: []
    }
  ];

  function clean(value) {
    return String(value == null ? "" : value).toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  function find(code) {
    var wanted = clean(code);
    for (var i = 0; i < CLIENTS.length; i++) {
      if (clean(CLIENTS[i].code) === wanted) return CLIENTS[i];
    }
    return null;
  }

  function payloadOf(client) {
    return {
      clientId: client.clientId,
      name: client.name,
      package: client.package,
      packageLabel: client.packageLabel,
      duration: client.duration,
      startDate: client.startDate,
      endDate: client.endDate,
      isMinor: client.isMinor,
      guardianName: client.guardianName,
      agreedList: client.agreedList || "",
      paymentStatus: client.paymentStatus || "",
      paidUntil: client.paidUntil || "",
      cover: COVER[client.package] || [],
      periods: client.periods,
      files: client.files,
      detailsDone: Boolean(client.detailsDone),
      minorNote: client.isMinor && client.guardianName
        ? "الصفحة دي بتاعة " + client.guardianName + " المسؤول عن " + client.name + "، والكود بيفتح الملف لصاحبه."
        : ""
    };
  }

  function request(code) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        var client = find(code);
        if (!client) {
          resolve({ ok: false, code: "AUTH", message: "الكود مش صح. اتأكد منه، أو كلم الكوتش." });
          return;
        }
        resolve({ ok: true, portal: payloadOf(client) });
      }, 380);
    });
  }

  function file(code, fileId) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        var client = find(code);
        if (!client) {
          resolve({ ok: false, code: "AUTH", message: "مش قادر أفتح الملف ده." });
          return;
        }
        var owned = client.files.filter(function (item) { return item.id === fileId; })[0];
        var data = FILES[fileId];
        if (!owned || !data) {
          resolve({ ok: false, code: "AUTH", message: "مش قادر أفتح الملف ده." });
          return;
        }
        resolve({ ok: true, file: { name: owned.label + ".pdf", mimeType: "application/pdf", data: data } });
      }, 300);
    });
  }

  return {
    codes: CLIENTS.map(function (client) { return { code: client.code, name: client.name }; }),
    request: request,
    file: file
  };
})();
