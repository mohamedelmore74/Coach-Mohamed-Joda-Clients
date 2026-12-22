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
      "متابعة على واتساب في مواعيد العمل",
      "صفحتك الخاصة: بياناتك وخطتك",
      "جلسة دعم نفسي وسلوكي كل شهر",
      "رسالة متابعة من الكوتش مرة في الشهر"
    ],
    "توازن": [
      "كل اللي في انطلاقة",
      "تحديث الخطة كل نص شهر",
      "برنامج تدريب الجيم كملف منفصل",
      "مكالمة تليفون أسبوعية",
      "جلسة دعم نفسي وسلوكي كل نص شهر",
      "مقارنة الفترات وصور قبل وبعد في صفحتك",
      "رسالة متابعة من الكوتش كل نص شهر"
    ],
    "تحوّل": [
      "كل اللي في توازن",
      "مكالمة فيديو أسبوعية",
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
      code: "MJ4K-7Q2X",
      clientId: "C-0001",
      name: "يزن مصطفى يونس",
      package: "انطلاقة",
      packageLabel: "انطلاقة",
      duration: "شهر",
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      isMinor: true,
      guardianName: "ولي أمر يزن",
      agreedList: "الباقة الأولى (انطلاقة) — شهر، مدفوع ديسمبر.\nالخطة من ٢١ ديسمبر ٢٠٢٦ لـ ٤ يناير ٢٠٢٧.\n٤ سباحة + ٢ فيتنس + يوم راحة.\nقياسات ووزن كل أسبوعين مع صورة.\nأي استفسار على واتساب مباشرة.",
      periods: [
        { periodLabel: "ديسمبر 2026", date: "2026-12-01", weight: 52.4, height: 152, bodyFat: 19.5, muscle: 21.3, visceral: 4, water: 56.2, chest: 78, waist: 68, hips: 76, abdomen: 72, arm: 24.5, thigh: 43,
          advice: "جسمك جاهز. اللي فاضل في دماغك — والسباح اللي بيكمّل هو اللي بيفوز، مش اللي بيبدأ أسرع.\nالفينش مش قوة، الفينش عادة. في كل تمرين خلّي آخر ٥٠ متر أقوى من أول ٥٠. مش أسرع — أقوى.\nنام ٨–٩ ساعات. النوم هو اللي بيبني التركيز، أكتر من أي تمرين.\nاشرب كل نص ساعة أثناء التمرين. أول حاجة بتضيع منك لما تقل مية هي تركيزك.\nلو حسيت إنك مش مركز، قف ١٠ ثواني، خد نفس، وارجع. مش مطلوب منك تكون مركز ١٠٠٪ طول الوقت، المطلوب ترجع بسرعة.\nقيس كل أسبوعين وابعتلي. الأرقام بتوريك إنك بتتحسن في الأيام اللي حاسس فيها إنك واقف." },,
        { periodLabel: "نوفمبر 2026", date: "2026-11-01", weight: 54.1, height: 151, bodyFat: 21.4, muscle: 20.8, visceral: 5, water: 55.1, chest: 78, waist: 71, hips: 77, abdomen: 75, arm: 24, thigh: 43.5,
          advice: "أول شهر: ثبّتنا مواعيد الأكل. الهدف كان نوقف المشروبات الغازية، وده حصل." },
        { periodLabel: "أكتوبر 2026", date: "2026-10-01", weight: 55.6, height: 151, bodyFat: 22.8, muscle: 20.4, visceral: 5, water: 54.6, chest: 79, waist: 73, hips: 78, abdomen: 77, arm: 23.5, thigh: 44,
          advice: "قياسات البداية قبل ما نبدأ." }
      ],
      files: [
        { id: "yazan-plan", label: "خطة ديسمبر", kind: "plan", date: "2026-12-01", size: "1.2 ميجا" },
        { id: "yazan-gym", label: "برنامج التدريب — ديسمبر", kind: "training", date: "2026-12-01", size: "0.9 ميجا" }
      ]
    },
    {
      code: "PN8H-3VY6",
      clientId: "C-0002",
      name: "ساجد",
      package: "انطلاقة",
      packageLabel: "انطلاقة",
      duration: "شهر",
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      isMinor: true,
      guardianName: "ولي أمر ساجد",
      periods: [
        { periodLabel: "ديسمبر 2026", date: "2026-12-01", weight: 22.8, height: 121, bodyFat: 17.2, muscle: 15.1, visceral: 2, water: 58.4, chest: 60, waist: 56, hips: 62, abdomen: 58, arm: 17, thigh: 32,
          advice: "الأسبوع الأول كان صعب شوية في الفطار، وبعدها بقى عادي. زوّدنا اللبن والجبن والبيض، وقللنا الحلويات لمرتين في الأسبوع.\n\nالحركة: سباحة مرتين + لعب في النادي. مفيش أي تمرين أثقال في السن ده." },
        { periodLabel: "نوفمبر 2026", date: "2026-11-01", weight: 23.5, height: 120.5, bodyFat: 18.1, muscle: 14.9, visceral: 2, water: 57.9, chest: 60, waist: 58, hips: 62, abdomen: 60, arm: 16.8, thigh: 32,
          advice: "قياسات البداية." }
      ],
      files: [
        { id: "sajed-plan", label: "خطة ديسمبر", kind: "plan", date: "2026-12-01", size: "1.1 ميجا" }
      ]
    },
    {
      code: "TW5D-9BXN",
      clientId: "C-0003",
      name: "زينب",
      package: "تحوّل",
      packageLabel: "تحوّل",
      duration: "3 شهور",
      startDate: "2026-10-01",
      endDate: "2026-12-31",
      isMinor: true,
      guardianName: "ولي أمر زينب",
      periods: [
        { periodLabel: "ديسمبر 2026", date: "2026-12-01", weight: 61.2, height: 163, bodyFat: 27.4, muscle: 24.6, visceral: 6, water: 52.8, chest: 90, waist: 74, hips: 96, abdomen: 82, arm: 28, thigh: 56,
          advice: "الشهر التالت والأخير في الباقة. الالتزام كان عالي جداً، 92% من الأيام.\n\nبنشتغل دلوقتي على تثبيت الوزن: سعرات أعلى شوية، ونفس عدد أيام التمرين. الهدف من الشهر الجاي إن الوزن يفضل ثابت مش ينزل." },
        { periodLabel: "نوفمبر 2026", date: "2026-11-01", weight: 63.8, height: 163, bodyFat: 29.1, muscle: 24.1, visceral: 7, water: 51.9, chest: 91, waist: 78, hips: 97, abdomen: 86, arm: 27.5, thigh: 56.5,
          advice: "الشهر التاني: زوّدنا الكارديو وثبّتنا البروتين. الفرق بان في الوسط والأرداف." },
        { periodLabel: "أكتوبر 2026", date: "2026-10-01", weight: 66, height: 162, bodyFat: 31.2, muscle: 23.8, visceral: 8, water: 51.2, chest: 92, waist: 82, hips: 98, abdomen: 90, arm: 27, thigh: 57,
          advice: "قياسات البداية قبل الباقة." }
      ],
      files: [
        { id: "zainab-next", label: "خطة يناير — التثبيت", kind: "next", date: "2026-12-20", size: "1.3 ميجا" },
        { id: "zainab-plan", label: "خطة ديسمبر", kind: "plan", date: "2026-12-01", size: "1.3 ميجا" },
        { id: "zainab-report", label: "تقرير التقدّم — 3 شهور", kind: "report", date: "2026-12-15", size: "0.8 ميجا" }
      ]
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
