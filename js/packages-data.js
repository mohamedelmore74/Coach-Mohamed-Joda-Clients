/* ============================================================
   The three packages: one definition for the whole site.
   The feature lists are word for word what the packages page states,
   and every locked note is generated from the same "unlocks" lists,
   so a note can never disagree with the page that sold the package.
   ============================================================ */
window.MJ_PACKAGES = {
  "start": {
    "name": "انطلاقة",
    "nameEn": "Launch",
    "order": 1,

    "line": "للي عايز يبدأ صح، بمتابعة مرة في الشهر.",
    "features": [
      "استمارة بيانات وتحليل القياسات وInBody",
      "خطة غذائية مخصصة PDF",
      "متابعة على WhatsApp في مواعيد العمل",
      "تحديث للخطة ورسالة متابعة — مرة في الشهر",
      "جلسة دعم نفسي وسلوكي مرة في الشهر",
      "بوابة العميل بالكود: بياناتك وملفك، القديم والجديد"
    ],
    "unlocks": [
      "portal.base"
    ]
  },
  "balance": {
    "name": "توازن",
    "nameEn": "Balance",
    "order": 2,

    "line": "متابعة أقرب، وتغيير أسرع.",
    "features": [
      "كل ما في انطلاقة",
      "تحديث للخطة ورسالة متابعة — كل نص شهر",
      "جلسة دعم نفسي وسلوكي كل نص شهر",
      "مكالمة هاتفية كل أسبوع",
      "برنامج تدريبي للنادي الرياضي في ملف منفصل",
      "تختار لون ملفك بنفسك",
      "بوابة العميل: مقارنة الفترة الحالية بالسابقة، تحليل لكل رقم، وتقرير مصغر"
    ],
    "unlocks": [
      "form.colour",
      "portal.report",
      "portal.compare",
      "portal.analysis"
    ]
  },
  "transform": {
    "name": "تحوّل",
    "nameEn": "Transform",
    "order": 3,

    "line": "الكوتش معاك كل أسبوع، لحد المنافسة.",
    "features": [
      "كل ما في توازن",
      "كل أسبوع: مكالمة Video، جلسة دعم نفسي وسلوكي، مراجعة للقياسات والصور بتقرير بالفرق، وتحديث للخطة",
      "خطة للمناسبات والسفر",
      "تقرير شهري مصمم",
      "بوابة العميل: كل قياساتك من أول يوم لآخره في مكان واحد، وتحليل لكل رقم",
      "أولوية قصوى في الرد"
    ],
    "unlocks": [
      "portal.nextPlan",
      "portal.allNumbers"
    ]
  }
};

window.MJPackages = (function () {
  "use strict";

  var KEYS = ["start", "balance", "transform"];

  function list() {
    return KEYS.map(function (key) {
      var item = window.MJ_PACKAGES[key];
      return { key: key, name: item.name, nameEn: item.nameEn, order: item.order, features: item.features, unlocks: item.unlocks };
    });
  }

  function normalize(name) {
    var text = String(name || "").replace(/[\u0625\u0623\u0622]/g, "\u0627").replace(/\u0629/g, "\u0647").trim();
    if (!text) return "";
    if (text.indexOf("\u0627\u0646\u0637\u0644\u0627") === 0) return "start";
    if (text.indexOf("\u062a\u0648\u0627\u0632\u0646") === 0) return "balance";
    if (text.indexOf("\u062a\u062d\u0648\u0644") === 0) return "transform";
    return "";
  }

  function byKey(key) { return window.MJ_PACKAGES[key] || null; }

  /** every package that unlocks this feature, lowest first */
  function owners(featureKey) {
    return list().filter(function (item) {
      return item.unlocks.indexOf(featureKey) !== -1;
    });
  }

  /** the lowest package that unlocks this feature — the packages are cumulative */
  function minOwnerOrder(featureKey) {
    var found = owners(featureKey);
    if (!found.length) return 0;
    return found.reduce(function (low, item) { return Math.min(low, item.order); }, 99);
  }

  function has(featureKey, packageName) {
    var key = normalize(packageName);
    if (!key) return false;
    var lowest = minOwnerOrder(featureKey);
    return lowest > 0 && window.MJ_PACKAGES[key].order >= lowest;
  }

  /** «متاح في باقة توازن وتحوّل» / «متاح في باقة تحوّل لوحدها» */
  function note(featureKey) {
    var lowest = minOwnerOrder(featureKey);
    var names = list().filter(function (item) { return item.order >= lowest; })
      .map(function (item) { return item.name; });
    if (!names.length) return "";
    if (names.length === 1) return "\u0645\u062a\u0627\u062d \u0641\u064a \u0628\u0627\u0642\u0629 " + names[0] + " \u0644\u0648\u062d\u062f\u0647\u0627";
    return "\u0645\u062a\u0627\u062d \u0641\u064a \u0628\u0627\u0642\u0629 " + names.join(" \u0648");
  }

  return { list: list, normalize: normalize, byKey: byKey, owners: owners, has: has, note: note, minOwnerOrder: minOwnerOrder };
})();
