/**
 * Private client page: one code in, that client's own record out.
 * The browser never decides what it may see: it renders whatever the server
 * returned for the code, and asks the server again for every file.
 */
(function () {
  "use strict";

  var DEMO = /[?&]demo=1\b/.test(window.location.search);
  var STORE_KEY = "mj_portal_code";

  var gate = document.getElementById("gate");
  var portal = document.getElementById("portal");
  var form = document.getElementById("codeForm");
  var input = document.getElementById("codeInput");
  var codeBtn = document.getElementById("codeBtn");
  var gateMsg = document.getElementById("gateMsg");
  var exitBtn = document.getElementById("exitBtn");

  var demoBar = document.getElementById("demoBar");
  var demoCodes = document.getElementById("demoCodes");
  var pName = document.getElementById("pName");
  var pMeta = document.getElementById("pMeta");
  var pStamp = document.getElementById("pStamp");
  var statsBox = document.getElementById("stats");
  var measBox = document.getElementById("meas");
  var deltaNote = document.getElementById("deltaNote");
  var adviceBox = document.getElementById("advice");
  var adviceSec = document.getElementById("adviceSec");
  var filesBox = document.getElementById("files");
  var filesSec = document.getElementById("filesSec");
  var fileMsg = document.getElementById("fileMsg");
  var coverBox = document.getElementById("cover");
  var coverSec = document.getElementById("coverSec");
  var historyBox = document.getElementById("history");
  var historySec = document.getElementById("historySec");
  var privacy = document.getElementById("privacy");
  var reportSec = document.getElementById("reportSec");
  var reportBox = document.getElementById("report");
  var cmpTable = document.getElementById("cmp");

  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو",
    "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

  var STATS = [
    { key: "weight", label: "الوزن", unit: "كجم", dec: 1 },
    { key: "bodyFat", label: "دهون الجسم", unit: "%", dec: 1 },
    { key: "muscle", label: "العضلات", unit: "كجم", dec: 1 },
    { key: "visceral", label: "الدهون الداخلية", unit: "", dec: 0 },
    { key: "water", label: "الماء", unit: "%", dec: 1 }
  ];

  var MEAS = [
    { key: "chest", label: "الصدر" },
    { key: "waist", label: "الوسط" },
    { key: "hips", label: "الأرداف" },
    { key: "abdomen", label: "البطن" },
    { key: "arm", label: "الذراع" },
    { key: "thigh", label: "الفخذ" },
    { key: "calf", label: "السمانة" },
    { key: "neck", label: "الرقبة" },
    { key: "shoulder", label: "الكتف" }
  ];

  /* ---------- the rest of the record ----------
     Everything the client wrote on the intake form, shown from the payload and
     only from it. A field that is empty in the row is not drawn at all. */
  var PROFILE_ROWS = [
    { key: "goal", label: "الهدف الأساسي" },
    { key: "targetWeight", label: "الوزن المستهدف", unit: "كجم" },
    { key: "mealsPerDay", label: "عدد الوجبات يوميًا", unit: "وجبات" },
    { key: "breakfast", label: "هل يتناول الإفطار" },
    { key: "foodAllergy", label: "حساسية من أطعمة" },
    { key: "dislikedFoods", label: "أطعمة لا يفضلها" },
    { key: "supplements", label: "مكملات" },
    { key: "sleepHours", label: "عدد ساعات النوم" },
    { key: "swimType", label: "نوع السباحة" },
    { key: "swimDistance", label: "المسافة" }
  ];

  var PROFILE_MEAS = [
    { key: "neck", label: "الرقبة" },
    { key: "chest", label: "الصدر" },
    { key: "arm", label: "الذراع" },
    { key: "waist", label: "الخصر" }
  ];

  /* A yes/no answer that came out of the sheet in English reads in Arabic here.
     A technical term — a swim stroke, InBody, PDF — stays Latin, as the page does. */
  var PROFILE_AR = { "no": "لا", "yes": "نعم", "none": "لا يوجد", "n/a": "—" };

  /* a bare number in the record gets its unit; anything else is shown as written */
  function profileValue(row, value) {
    var text = String(value == null ? "" : value).trim();
    if (!text) return "";
    var arabic = PROFILE_AR[text.toLowerCase()];
    if (arabic) text = arabic;
    text = text.replace(/\s+-\s+/g, "–");
    if (row.unit && /^[0-9\u0660-\u0669]+([.,][0-9]+)?$/.test(text)) text += " " + row.unit;
    return arNum(text);
  }

  function renderProfile(data) {
    var host = document.getElementById("profile");
    if (!host) return;
    host.innerHTML = "";
    host.hidden = true;
    var p = data && data.profile;
    if (!p) return;

    PROFILE_ROWS.forEach(function (row) {
      var text = profileValue(row, p[row.key]);
      if (!text) return;
      var line = document.createElement("div");
      line.className = "prow";
      var lab = document.createElement("span");
      lab.textContent = row.label;
      var val = document.createElement("b");
      val.textContent = text;
      line.appendChild(lab);
      line.appendChild(val);
      host.appendChild(line);
    });

    if (!host.children.length) return;
    host.hidden = false;
  }

  /* the measurements the record holds, so a chip appears for each one it has,
     and never twice for the same measurement */
  function profileMeasureChips(data, now) {
    var p = (data && data.profile) || {};
    var have = {};
    MEAS.forEach(function (meta) {
      if (num(now[meta.key], 1) !== "") have[meta.key] = true;
    });

    function add(label, value, unit) {
      var chip = el("span", "m");
      chip.appendChild(document.createTextNode(label + " "));
      chip.appendChild(el("b", "", value));
      if (unit) chip.appendChild(document.createTextNode(" " + unit));
      measBox.appendChild(chip);
    }

    var height = num(now.height, 0) !== "" ? num(now.height, 0) : arNum(String(p.height == null ? "" : p.height).trim());
    if (height) add("الطول", height, "سم");
    var age = arNum(String(p.age == null ? "" : p.age).trim());
    if (age) add("العمر", age, "");

    PROFILE_MEAS.forEach(function (meta) {
      if (have[meta.key]) return;
      var value = arNum(String(p[meta.key] == null ? "" : p[meta.key]).trim());
      if (!value) return;
      add(meta.label, value, "سم");
    });
    measBox.hidden = measBox.children.length === 0;
  }

  var currentCode = "";
  var busy = false;

  /* ---------- small helpers ---------- */

  /* The code reads YZ-A-274. Typed flat or lowercase it is the same code, and
     A letter typed where a digit belongs becomes that digit (O -> 0, I -> 1), and a digit typed where a letter belongs becomes that letter (0 -> O, 1 -> I), so a code that carries a 0 or a 1 still opens its page. */
  function normalize(value) {
    /* Arabic-Indic digits first: a code typed on an Arabic keyboard is the same code. */
    var typed = String(value || "")
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
    var raw = typed
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 7);
    var letters = raw.slice(0, 3).replace(/0/g, "O").replace(/1/g, "I");
    var digits = raw.slice(3).replace(/O/g, "0").replace(/I/g, "1");
    return letters + digits;
  }

  function formatCode(value) {
    var raw = normalize(value);
    if (raw.length === 6) return raw.slice(0, 2) + "-" + raw.slice(2, 3) + "-" + raw.slice(3);
    return raw;
  }

  /* The code stays on the client's own device: typed once, and the box is
     already filled next time. The device only remembers which code to send —
     everything the page shows still comes back from the server for that code. */
  function readSavedCode() {
    var value = "";
    try { value = window.localStorage.getItem(STORE_KEY) || ""; } catch (error) { value = ""; }
    if (!value) {
      try { value = window.sessionStorage.getItem(STORE_KEY) || ""; } catch (error) { value = ""; }
    }
    var kept = normalize(value).length;
    return kept === 6 || kept === 7 ? formatCode(value) : "";
  }

  function saveCode(code) {
    var value = formatCode(code);
    try { window.localStorage.setItem(STORE_KEY, value); } catch (error) {}
    try { window.sessionStorage.setItem(STORE_KEY, value); } catch (error) {}
  }

  function forgetCode() {
    try { window.localStorage.removeItem(STORE_KEY); } catch (error) {}
    try { window.sessionStorage.removeItem(STORE_KEY); } catch (error) {}
  }

  function say(text, kind) {
    if (!gateMsg) return;
    gateMsg.textContent = text || "";
    gateMsg.className = "cmsg" + (kind ? " " + kind : "");
  }

  function sayFile(text, kind) {
    if (!fileMsg) return;
    fileMsg.textContent = text || "";
    fileMsg.className = "cmsg" + (kind ? " " + kind : "");
  }

  function setBusy(state) {
    busy = state;
    if (codeBtn) {
      codeBtn.disabled = state;
      codeBtn.textContent = state ? "بيدخل…" : "ادخل";
    }
  }

  function arDigits(text) {
    return String(text).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; });
  }

  /* a file size the coach can read: 2210441 bytes is «٢.٢ ميجا», not a number */
  function fmtSize(value) {
    if (value === null || value === undefined || value === "") return "";
    var bytes = Number(value);
    if (isNaN(bytes) || bytes <= 0) return String(value);
    if (bytes >= 1000000) return arNum((bytes / 1000000).toFixed(1).replace(/\.0$/, "")) + " ميجا";
    if (bytes >= 1000) return arNum(Math.round(bytes / 1000)) + " كيلو";
    return arDigits(bytes) + " بايت";
  }

  function fmtDate(iso) {
    var match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
    if (!match) return String(iso || "");
    return arDigits(Number(match[3])) + " " + MONTHS[Number(match[2]) - 1] + " " + arDigits(match[1]);
  }

  function num(value, dec) {
    var n = Number(value);
    if (value === "" || value === null || value === undefined || isNaN(n)) return "";
    var text = dec === 0 ? String(Math.round(n)) : n.toFixed(dec);
    /* a card and a chip are no exception: the whole page reads Arabic-Indic */
    return arNum(text.replace(/\.0$/, ""));
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /* ---------- render ---------- */

  /* ---------- the client's photo ---------- */
  /* ---------- a number inside a sentence ----------
     The page speaks Arabic, so a number reads in Arabic-Indic digits with the
     Arabic decimal separator wherever it sits — in a sentence, a card, or a
     chip. Only a client code stays Latin, because it is typed on a keyboard. */
  function arNum(value) {
    return arDigits(String(value == null ? "" : value).replace(/\./g, "\u066B"));
  }

  /* ---------- the coach's note on one client's InBody reading ----------
     Words and the sheet come from js/client-notes.js, keyed by client id, so a
     second client gets one without the page layout moving. */
  function renderInbodyNote(data) {
    var host = document.getElementById("inbodyNoteBlock");
    if (!host) return;
    host.innerHTML = "";
    host.hidden = true;
    var id = String((data && data.clientId) || "").trim();
    var more = document.getElementById("inbodyMore");
    var note = ((window.MJClientNotes || {})[id] || {}).inbody;
    if (!note || !note.blocks || !note.blocks.length) {
      /* no written note, but the scan itself may still be in his own Drive:
         it shows on its own, and the "send your scan" line goes away */
      if (more) { more.hidden = true; more.textContent = ""; }
      picture("inbody").then(function (result) {
        if (!result || !result.found || !result.data) return;
        var src = "data:" + (result.mimeType || "image/jpeg") + ";base64," + result.data;
        var link = document.createElement("a");
        link.className = "inbody-scan";
        link.href = src;
        link.target = "_blank";
        link.rel = "noopener";
        var pic = document.createElement("img");
        pic.alt = "ورقة تحليل InBody";
        pic.loading = "lazy";
        pic.decoding = "async";
        pic.src = src;
        link.appendChild(pic);
        host.appendChild(link);
        host.hidden = false;
      });
      return;
    }

    note.blocks.forEach(function (block) {
      if (block.h) {
        var head = document.createElement("h3");
        head.textContent = block.h;
        host.appendChild(head);
      }
      (block.p || []).forEach(function (line) {
        var para = document.createElement("p");
        para.textContent = line;
        host.appendChild(para);
      });
      if (block.scan && note.scan) {
        var link = document.createElement("a");
        link.className = "inbody-scan";
        link.target = "_blank";
        link.rel = "noopener";
        var pic = document.createElement("img");
        pic.alt = "ورقة تحليل InBody";
        pic.loading = "lazy";
        pic.decoding = "async";
        var zoom = document.createElement("span");
        zoom.className = "zoom";
        zoom.innerHTML = '<i class="fa-solid fa-expand" aria-hidden="true"></i>';
        link.appendChild(pic);
        link.appendChild(zoom);
        host.appendChild(link);
        /* the scan is his own file in Drive: it arrives through his code */
        picture("inbody").then(function (result) {
          if (!result || !result.found || !result.data) {
            link.remove();
            return;
          }
          var src = "data:" + (result.mimeType || "image/jpeg") + ";base64," + result.data;
          pic.src = src;
          link.href = src;
        });
      }
    });

    host.hidden = false;
    more = document.getElementById("inbodyMore");
    if (more) { more.hidden = true; more.textContent = ""; }
  }

  /* One picture request per page: the portrait and the InBody scan share it. */
  var pictureCache = {};

  function picture(kind) {
    if (!currentCode) return Promise.resolve({ ok: true, found: false });
    if (pictureCache[kind]) return pictureCache[kind];
    var request = DEMO
      ? Promise.resolve({ ok: true, found: false })
      : Promise.resolve(window.MJApi.portalPicture(currentCode, kind)).catch(function () {
        return { ok: true, found: false };
      });
    pictureCache[kind] = request;
    return request;
  }

  /* The picture we made for him, from his private Drive, through his own code:
     it is never a public file, and a client without one shows no frame. */
  function renderPortrait(data) {
    var box = document.getElementById("portrait");
    var img = document.getElementById("portraitImg");
    if (!box || !img) return;

    box.hidden = true;
    img.removeAttribute("src");

    picture("portrait").then(function (result) {
      if (!result || !result.found || !result.data) return;
      img.alt = data && data.name ? "صورة " + data.name : "";
      img.onload = function () { box.hidden = false; };
      img.onerror = function () { box.hidden = true; img.removeAttribute("src"); };
      img.src = "data:" + (result.mimeType || "image/png") + ";base64," + result.data;
    });
  }

  /* A package is named in both languages wherever the page names it, the same
     way the packages page does: the Arabic word first, its English name beside it. */
  function packageName(value) {
    var name = String(value || "").trim();
    if (!name) return "";
    var item = null;
    if (window.MJPackages) item = window.MJPackages.byKey(window.MJPackages.normalize(name));
    return item && item.nameEn ? name + " " + item.nameEn : name;
  }

  function renderMeta(data) {
    pName.textContent = data.name || "أهلاً بيك";
    pMeta.innerHTML = "";
    [
      { text: arNum(packageName(data.package || "")), plain: false },
      { text: data.duration ? "مدة: " + arNum(data.duration) : "", plain: true },
      { text: data.startDate ? "بدأنا " + fmtDate(data.startDate) : "", plain: true }
    ].forEach(function (item) {
      if (!item.text) return;
      pMeta.appendChild(el("span", "pchip" + (item.plain ? " plain" : ""), item.text));
    });

    pStamp.innerHTML = "";
    if (data.minorNote) {
      pStamp.appendChild(el("div", "", data.minorNote));
    }
    /* الحالة is the coach's private note ABOUT the client and is never shown here,
       whatever the payload happens to carry. It lives on the coach page only. */
  }

  function renderStats(periods, packageName, data) {
    var now = periods[0] || {};
    var before = periods[1] || null;
    var compareOpen = !window.MJPackages || window.MJPackages.has("portal.compare", packageName);
    if (!compareOpen) before = null;

    statsBox.innerHTML = "";
    STATS.forEach(function (meta) {
      var value = num(now[meta.key], meta.dec);
      if (value === "") return;
      var card = el("div", "stat");
      card.appendChild(el("div", "lab", meta.label));
      card.appendChild(el("div", "val", value));
      if (meta.unit) card.appendChild(el("div", "unit", meta.unit));
      var delta = null;
      if (compareOpen) delta = el("div", "d");
      if (compareOpen && before) {
        var prev = Number(before[meta.key]);
        var cur = Number(now[meta.key]);
        if (!isNaN(prev) && !isNaN(cur)) {
          var diff = cur - prev;
          var text = num(Math.abs(diff), meta.dec);
          if (Math.abs(diff) < 0.05) {
            delta.textContent = "زي ما هو";
          } else {
            delta.textContent = (diff > 0 ? "▲ " : "▼ ") + text;
          }
        }
      } else if (compareOpen) {
        delta.textContent = "أول قياس";
      }
      if (delta) card.appendChild(delta);
      statsBox.appendChild(card);
    });
    statsBox.hidden = statsBox.children.length === 0;

    measBox.innerHTML = "";
    MEAS.forEach(function (meta) {
      var value = num(now[meta.key], 1);
      if (value === "") return;
      var chip = el("span", "m");
      chip.appendChild(document.createTextNode(meta.label + " "));
      chip.appendChild(el("b", "", value));
      chip.appendChild(document.createTextNode(" سم"));
      if (before) {
        var prev = Number(before[meta.key]);
        var cur = Number(now[meta.key]);
        if (!isNaN(prev) && !isNaN(cur) && Math.abs(cur - prev) >= 0.05) {
          var diff = cur - prev;
          chip.appendChild(el("s", "", " " + (diff > 0 ? "+" : "−") + num(Math.abs(diff), 1)));
        }
      }
      measBox.appendChild(chip);
    });
    measBox.hidden = measBox.children.length === 0;

    profileMeasureChips(data, now);

    var bits = [];
    if (now.periodLabel) bits.push("آخر قياس: " + arDigits(now.periodLabel));
    if (before && before.periodLabel) bits.push("المقارنة مع " + arDigits(before.periodLabel));
    deltaNote.innerHTML = "";
    deltaNote.hidden = !compareOpen || bits.length === 0;
    if (compareOpen && bits.length) deltaNote.textContent = bits.join("  ·  ");
  }

  function renderAdvice(periods) {
    var now = periods[0] || {};
    if (!now.advice) {
      adviceSec.hidden = true;
      return;
    }
    adviceSec.hidden = false;
    adviceBox.textContent = arDigits(now.advice);
  }

  function fileIcon(kind) {
    if (kind === "training") return "fa-solid fa-dumbbell";
    if (kind === "report") return "fa-solid fa-chart-simple";
    return "fa-solid fa-file-lines";
  }

  function renderFiles(data) {
    filesBox.innerHTML = "";
    sayFile("");
    var files = data.files || [];
    if (!files.length) {
      filesSec.hidden = true;
      return;
    }
    filesSec.hidden = false;
    files.forEach(function (item) {
      var row = el("div", "file");
      var ico = el("div", "ico");
      ico.innerHTML = '<i class="' + fileIcon(item.kind) + '" aria-hidden="true"></i>';
      row.appendChild(ico);

      var text = el("div", "t");
      text.appendChild(el("b", "", arNum(item.label || "ملف")));
      text.appendChild(el("span", "", [fmtDate(item.date), fmtSize(item.size)].filter(Boolean).join(" • ")));
      row.appendChild(text);

      var wrap = el("div", "dl");
      var button = el("button", "btn ghost small", "");
      button.type = "button";
      button.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i> نزّل';
      button.addEventListener("click", function () { download(item, button); });
      wrap.appendChild(button);
      row.appendChild(wrap);
      filesBox.appendChild(row);
    });
  }

  function renderCover(data) {
    coverBox.innerHTML = "";
    var items = data.cover || [];
    if (!items.length) {
      coverSec.hidden = true;
      return;
    }
    coverSec.hidden = false;
    items.forEach(function (text) {
      coverBox.appendChild(el("li", "", arDigits(text)));
    });
  }

  function renderHistory(periods) {
    historyBox.innerHTML = "";
    var older = periods.slice(1);
    if (!older.length) {
      historySec.hidden = true;
      return;
    }
    historySec.hidden = false;

    older.forEach(function (period) {
      var box = el("details", "h");
      var summary = el("summary");
      summary.appendChild(el("span", "", arDigits(period.periodLabel || fmtDate(period.date))));
      var bits = [];
      if (num(period.weight, 1)) bits.push(num(period.weight, 1) + " كجم");
      if (num(period.bodyFat, 1)) bits.push("دهون " + num(period.bodyFat, 1) + "%");
      summary.appendChild(el("span", "hsum", bits.join(" • ")));
      box.appendChild(summary);

      var body = el("div", "hbody");
      var row = el("div", "hrow");
      STATS.concat(MEAS).forEach(function (meta) {
        var value = num(period[meta.key], meta.dec === 0 ? 0 : 1);
        if (value === "") return;
        var chip = el("span");
        chip.appendChild(document.createTextNode(meta.label + " "));
        chip.appendChild(el("b", "", value));
        row.appendChild(chip);
      });
      if (row.children.length) body.appendChild(row);
      if (period.advice) body.appendChild(el("div", "had", period.advice));
      box.appendChild(body);
      historyBox.appendChild(box);
    });
  }

  /* The two ways into «كمّل بياناتك»: the card when the file has no
     measurements yet, and the quiet line at the bottom for a client whose
     numbers are there but who wants to add or refresh them. */
  function renderDetailsEntry(data) {
    var periods = (data && data.periods) || [];
    var latest = periods[0] || {};
    /* no measurements yet and he has not sent the second half: ask him once,
       then stop asking — the numbers reach the coach, not this page */
    var incomplete = (!periods.length || !latest.weight || !latest.height) && !(data && data.detailsDone);
    var href = "details.html" + (currentCode ? "?code=" + encodeURIComponent(currentCode) : "");
    var card = document.getElementById("missingSec");
    var button = document.getElementById("missingBtn");
    var link = document.getElementById("detailsLink");
    if (button) button.href = href;
    if (link) link.href = href;
    if (card) card.hidden = !incomplete;
  }

  function renderPrivacy(data) {
    privacy.innerHTML = "";
    privacy.appendChild(el("b", "", "الصفحة دي خاصة بيك. "));
    privacy.appendChild(document.createTextNode(
      "الكود بيفتح ملفك لوحده، ومحدش بيشوفه غيرك. الملفات بتاعتك بتوصل لجهازك من غير أي Link مفتوح. " +
      "لو حسّيت إن حد عرف الكود، قول للكوتش على WhatsApp وهو بيعملك كود جديد، والقديم بيقف على طول."
    ));
  }


  /* ---------- mini report and per-number comparison ---------- */

  var READING = {
    weight:   { up: "زاد", down: "نزل", flat: "ثابت" },
    bodyFat:  { up: "زادت", down: "قلّت", flat: "ثابتة" },
    muscle:   { up: "زادت", down: "قلّت", flat: "ثابتة" },
    visceral: { up: "زاد", down: "قلّ", flat: "ثابت" },
    water:    { up: "زاد", down: "قلّ", flat: "ثابت" },
    chest:    { up: "زاد", down: "قلّ", flat: "ثابت" },
    waist:    { up: "زاد", down: "قلّ", flat: "ثابت" },
    hips:     { up: "زاد", down: "قلّ", flat: "ثابت" },
    abdomen:  { up: "زاد", down: "قلّ", flat: "ثابت" },
    arm:      { up: "زاد", down: "قلّ", flat: "ثابت" },
    thigh:    { up: "زاد", down: "قلّ", flat: "ثابت" }
  };

  function renderReport(periods, packageName) {
    var now = periods[0] || {};
    var first = periods[periods.length - 1] || {};
    reportBox.innerHTML = "";

    if (window.MJPackages && !window.MJPackages.has("portal.report", packageName)) {
      reportSec.hidden = true;
      return;
    }
    if (cmpTable) cmpTable.querySelector("tbody").innerHTML = "";

    if (periods.length < 2) {
      reportSec.hidden = false;
      reportBox.appendChild(el("p", "secnote",
        "لسه عندك قياس واحد. التقرير والمقارنة بيتفتحوا بعد القياس اللي بعده."));
      if (cmpTable) cmpTable.closest(".cmpwrap").hidden = true;
      return;
    }

    reportSec.hidden = false;
    if (cmpTable) cmpTable.closest(".cmpwrap").hidden = false;

    var headline = [];
    function add(meta, unit, dec) {
      // an empty cell is missing, not zero
      function strict(value) {
        if (value === "" || value === null || value === undefined) return NaN;
        var parsed = Number(value);
        return isNaN(parsed) ? NaN : parsed;
      }
      var from = strict(first[meta.key]);
      var to = strict(now[meta.key]);
      if (isNaN(from) || isNaN(to)) return;
      var diff = to - from;
      var word = READING[meta.key] || READING.weight;
      var dir = Math.abs(diff) < 0.05 ? "flat" : (diff > 0 ? "up" : "down");
      var reading = word[dir] + (dir === "flat" ? "" : " " + num(Math.abs(diff), dec) + (unit ? " " + unit : ""));
      var arrow = dir === "flat" ? "=" : (diff > 0 ? "▲" : "▼");
      var tbody = cmpTable ? cmpTable.querySelector("tbody") : null;
      if (tbody) {
        var tr = el("tr");
        tr.appendChild(el("th", "", meta.label));
        tr.appendChild(el("td", "", num(from, dec) + (unit ? " " + unit : "")));
        tr.appendChild(el("td", "", num(to, dec) + (unit ? " " + unit : "")));
        tr.appendChild(el("td", "d " + dir, arrow + (dir === "flat" ? "" : " " + num(Math.abs(diff), dec))));
        tr.appendChild(el("td", "r", reading));
        tbody.appendChild(tr);
      }
      return { diff: diff, dir: dir, reading: reading };
    }

    STATS.forEach(function (meta) { add(meta, meta.unit, meta.dec); });
    MEAS.forEach(function (meta) { add(meta, "سم", 1); });

    var w = Number(first.weight), w2 = Number(now.weight);
    if (!isNaN(w) && !isNaN(w2) && Math.abs(w2 - w) >= 0.05) {
      headline.push("الوزن " + (w2 > w ? "زاد " : "نزل ") + num(Math.abs(w2 - w), 1) + " كجم");
    }
    var f = Number(first.bodyFat), f2 = Number(now.bodyFat);
    if (!isNaN(f) && !isNaN(f2) && Math.abs(f2 - f) >= 0.05) {
      headline.push("الدهون " + (f2 > f ? "زادت " : "قلّت ") + num(Math.abs(f2 - f), 1) + "%");
    }
    var m = Number(first.muscle), m2 = Number(now.muscle);
    if (!isNaN(m) && !isNaN(m2) && Math.abs(m2 - m) >= 0.05) {
      headline.push("العضلات " + (m2 > m ? "زادت " : "قلّت ") + num(Math.abs(m2 - m), 1) + " كجم");
    }

    var line = el("p", "rline");
    line.appendChild(el("b", "", "من " + fmtDate(first.date) + " لـ " + fmtDate(now.date) + ": "));
    line.appendChild(document.createTextNode(
      headline.length ? headline.join("، ") + "." : "الأرقام كلها زي ما هي."));
    reportBox.appendChild(line);
    reportBox.appendChild(el("p", "rsub", "عدد القياسات في الملف: " + arNum(periods.length) + "."));
  }



  /* ---------- status, agreement, payment, history ---------- */

  function lines(value) {
    return String(value || "").split(/\r?\n|\|/).map(function (line) {
      return line.trim();
    }).filter(Boolean);
  }

  function renderStatus(data) {
    /* deliberately nothing about the client himself: no assessment, no third-person note */
    /* one plain line: which package she is on, and whether the money is in.
       The state comes from the sheet's payment column; a blank column means it
       has not been paid yet. No selling on a client page. */
    var pay = document.getElementById("payLine");
    if (!pay) return;
    /* Two clear cells: the package and payment status. A blank payment
       column needs review, not a negative label. Nothing here is estimated,
       and nothing is sold. */
    var pkg = data.packageLabel || data.package || "";
    if (!pkg) { pay.hidden = true; pay.innerHTML = ""; return; }
    var state = String(data.paymentStatus || "").trim();
    var isPending = !state;
    if (isPending) state = "تحت المراجعة";
    var paid = /^مدفوع/.test(state);
    var paymentClass = paid ? "is-paid" : (isPending ? "is-neutral" : "is-unpaid");
    pay.innerHTML = "";
    pay.className = "paycard";
    var left = el("div", "paycell");
    left.appendChild(el("span", "plab", "الباقة"));
    left.appendChild(el("b", "pval", arNum(packageName(pkg))));
    var right = el("div", "paycell");
    right.appendChild(el("span", "plab", "الدفع"));
    right.appendChild(el("b", "pval " + paymentClass, arNum(state)));
    pay.appendChild(left);
    pay.appendChild(right);
    pay.hidden = false;
  }

  function renderAgreed(data) {
    var box = document.getElementById("agreedSec");
    var list = document.getElementById("agreedList");
    if (!box || !list) return;
    var items = lines(data.agreedList);
    box.hidden = !items.length;
    list.innerHTML = "";
    items.forEach(function (text) {
      var li = document.createElement("li");
      li.textContent = arDigits(text);
      list.appendChild(li);
    });
  }

  function renderHistory(periods) {
    var host = document.getElementById("history");
    if (!host) return;
    var rows = (periods || []).filter(function (p) {
      return String(p.weight || "") || String(p.height || "");
    });
    host.innerHTML = "";
    if (!rows.length) { host.hidden = true; return; }
    host.hidden = false;
    rows.forEach(function (p) {
      var row = document.createElement("div");
      row.className = "hist-row";
      var when = document.createElement("span");
      when.textContent = p.periodLabel || p.date || "";
      var what = document.createElement("b");
      var bits = [];
      if (p.height) bits.push(arNum(p.height) + " سم");
      if (p.weight) bits.push(arNum(p.weight) + " كجم");
      what.textContent = bits.join(" · ");
      row.appendChild(when);
      row.appendChild(what);
      host.appendChild(row);
    });
  }

  /* ---------- InBody: the latest reading, and the change since the one before ----------
     Numbers only, and a quiet note when a jump is bigger than the device can
     honestly produce in the interval — that is a measurement artefact, not progress. */
  var INBODY = [
    { key: "weight", label: "الوزن", unit: "كجم", good: 0, max: 3 },
    { key: "muscle", label: "كتلة العضلات", unit: "%", good: 1, max: 2 },
    { key: "bodyFat", label: "نسبة الدهون", unit: "%", good: -1, max: 4 },
    { key: "water", label: "مية الجسم", unit: "%", good: 1, max: 4 },
    { key: "visceral", label: "الدهون الحشوية", unit: "", good: -1, max: 2 }
  ];

  /* Named apart on purpose: a second function called num in this same scope
     used to shadow the formatter above, and every card rendered with an empty
     value because the two disagreed about what "missing" looks like. */
  function numInbody(value) {
    var n = parseFloat(String(value == null ? "" : value).replace(",", "."));
    return isFinite(n) ? n : null;
  }

  function renderInbody(periods) {
    var sec = document.getElementById("inbodySec");
    var latestBox = document.getElementById("inbodyLatest");
    var deltaBox = document.getElementById("inbodyDelta");
    var note = document.getElementById("inbodyNote");
    if (!sec || !latestBox || !deltaBox) return;

    var rows = (periods || []).filter(function (p) {
      return INBODY.some(function (m) { return numInbody(p[m.key]) !== null; });
    });
    if (!rows.length) { sec.hidden = true; return; }
    sec.hidden = false;

    var now = rows[0];
    var before = rows[1] || null;
    latestBox.innerHTML = "";
    INBODY.forEach(function (m) {
      var value = numInbody(now[m.key]);
      if (value === null) return;
      var cell = document.createElement("div");
      cell.className = "inbody-cell";
      var label = document.createElement("span");
      label.textContent = m.label;
      var big = document.createElement("b");
      big.textContent = arNum(value + (m.unit ? " " + m.unit : ""));
      cell.appendChild(label);
      cell.appendChild(big);
      latestBox.appendChild(cell);
    });

    var measLine = document.getElementById("inbodyMeas");
    if (measLine) {
      var parts = [];
      MEAS.forEach(function (meta) {
        var v = numInbody(now[meta.key]);
        if (v === null) return;
        parts.push(meta.label + " " + arNum(v) + " سم");
      });
      measLine.hidden = parts.length === 0;
      measLine.textContent = "";
      if (parts.length) {
        measLine.appendChild(document.createTextNode("القياسات اللي عليها التحليل: "));
        parts.forEach(function (part, i) {
          if (i) measLine.appendChild(document.createTextNode("\u00A0\u00B7 "));
          var it = document.createElement("span");
          it.className = "meas-it";
          it.textContent = part;
          measLine.appendChild(it);
        });
      }
    }

    var moreNote = document.getElementById("inbodyMore");
    if (moreNote) {
      var complete = INBODY.every(function (m) { return numInbody(now[m.key]) !== null; });
      moreNote.hidden = complete;
      moreNote.textContent = complete ? ""
        : "التحليل الكامل بيتفتح لما قراءة الجهاز تتسجل كاملة — العضل والمية والدهون الحشوية.";
    }

    deltaBox.innerHTML = "";
    var guarded = false;
    if (before) {
      INBODY.forEach(function (m) {
        var a = numInbody(now[m.key]);
        var b = numInbody(before[m.key]);
        if (a === null || b === null) return;
        var diff = Math.round((a - b) * 10) / 10;
        if (!diff) return;
        var row = document.createElement("div");
        row.className = "inbody-row" + (Math.abs(diff) > m.max ? " odd" : "");
        var name = document.createElement("span");
        name.textContent = m.label;
        var change = document.createElement("b");
        var up = diff > 0;
        var good = m.good === 0 ? "" : ((up && m.good > 0) || (!up && m.good < 0)) ? " good" : " bad";
        change.className = "delta" + good;
        change.textContent = (up ? "▲ " : "▼ ") + arNum(Math.abs(diff)) + (m.unit ? " " + m.unit : "");
        row.appendChild(name);
        row.appendChild(change);
        deltaBox.appendChild(row);
        if (Math.abs(diff) > m.max) guarded = true;
      });
      var since = document.createElement("p");
      since.className = "secnote";
      since.textContent = "المقارنة بقياس " + arDigits(before.periodLabel || before.date || "");
      deltaBox.appendChild(since);
    }
    if (note) {
      note.hidden = !guarded;
      note.textContent = guarded
        ? "في رقم اتغير أكتر من المعتاد في المدة دي — غالبًا فرق في جهاز القياس أو في وقت القياس، مش تغيير حقيقي. القياس الجاي هو اللي هيوضح."
        : "";
    }
  }

  function render(data) {
    renderPortrait(data);
    renderMeta(data);
    renderStatus(data);
    renderAgreed(data);
    renderHistory(data.periods || []);
    renderInbody(data.periods || []);
    renderInbodyNote(data);
    renderProfile(data);
    var periods = data.periods || [];
    if (periods.length) {
      renderStats(periods, data.package || data.packageLabel || "", data);
      renderReport(periods, data.package || data.packageLabel || "");
      renderAdvice(periods);
      renderHistory(periods);
    }
    renderFiles(data);
    renderCover(data);
    if (window.MJUpsell) window.MJUpsell.render(data.package || data.packageLabel || "");
    renderDetailsEntry(data);
    renderPrivacy(data);
  }

  /* ---------- download ---------- */

  function toBlob(base64, mime) {
    var binary = window.atob(base64);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime || "application/octet-stream" });
  }

  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function download(item, button) {
    if (!currentCode) return;
    button.disabled = true;
    sayFile("بنجهز الملف…");
    var request = DEMO ? window.MJPortalDemo.file(currentCode, item.id) : window.MJApi.portalFile(currentCode, item.id);
    Promise.resolve(request).then(function (result) {
      if (!result || result.ok === false) {
        sayFile((result && result.message) || "مش قادر أفتح الملف ده.", "bad");
        return;
      }
      var file = result.file || {};
      var name = file.name || item.label || "file";
      if (!/\.(pdf|png|jpe?g|webp)$/i.test(name)) name += ".pdf";
      saveBlob(toBlob(file.data, file.mimeType), name);
      sayFile("الملف نزل على جهازك.", "ok");
    }).catch(function () {
      sayFile("مش قادر أفتح الملف ده دلوقتي.", "bad");
    }).then(function () {
      button.disabled = false;
    });
  }

  /* ---------- open / close ---------- */

  function showPortal(data) {
    render(data);
    gate.hidden = true;
    portal.hidden = false;
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }

  function showGate() {
    portal.hidden = true;
    gate.hidden = false;
    input.focus();
  }

  function open(code) {
    if (busy) return;
    var clean = normalize(code);
    if (clean.length !== 6 && clean.length !== 7) {
      say("الكود ٦ حروف وأرقام. اتأكد إنك كتبته كله.", "warn");
      return;
    }
    input.value = formatCode(clean);
    setBusy(true);
    say("بندور على كودك…");

    var request = DEMO ? window.MJPortalDemo.request(clean) : window.MJApi.portal(clean);
    Promise.resolve(request).then(function (result) {
      setBusy(false);
      if (!result || result.ok === false) {
        var reason = (result && result.code) || "AUTH";
        say((result && result.message) || "الكود مش صح. اتأكد منه، أو كلم الكوتش.", reason === "RATE" ? "warn" : "bad");
        return;
      }
      currentCode = formatCode(clean);
      saveCode(currentCode);
      say("");
      showPortal(result.portal || {});
    }).catch(function () {
      setBusy(false);
      say("مش قادر أوصل للسيرفر دلوقتي. جرب تاني بعد شوية.", "warn");
    });
  }

  function exit() {
    currentCode = "";
    forgetCode();
    input.value = "";
    say("");
    statsBox.innerHTML = "";
    measBox.innerHTML = "";
    adviceBox.textContent = "";
    filesBox.innerHTML = "";
    coverBox.innerHTML = "";
    historyBox.innerHTML = "";
    showGate();
  }

  /* ---------- wiring ---------- */

  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      open(input.value);
    });
  }

  if (input) {
    input.addEventListener("input", function () {
      var atEnd = input.selectionStart === input.value.length;
      var formatted = formatCode(input.value);
      if (input.value !== formatted) {
 * Private client page: one code in, that client's own record out.
 * The browser never decides what it may see: it renders whatever the server
 * returned for the code, and asks the server again for every file.
 */
(function () {
  "use strict";

  var DEMO = /[?&]demo=1\b/.test(window.location.search);
  var STORE_KEY = "mj_portal_code";

  var gate = document.getElementById("gate");
  var portal = document.getElementById("portal");
  var form = document.getElementById("codeForm");
  var input = document.getElementById("codeInput");
  var codeBtn = document.getElementById("codeBtn");
  var gateMsg = document.getElementById("gateMsg");
  var exitBtn = document.getElementById("exitBtn");

  var demoBar = document.getElementById("demoBar");
  var demoCodes = document.getElementById("demoCodes");
  var pName = document.getElementById("pName");
  var pMeta = document.getElementById("pMeta");
  var pStamp = document.getElementById("pStamp");
  var statsBox = document.getElementById("stats");
  var measBox = document.getElementById("meas");
  var deltaNote = document.getElementById("deltaNote");
  var adviceBox = document.getElementById("advice");
  var adviceSec = document.getElementById("adviceSec");
  var filesBox = document.getElementById("files");
  var filesSec = document.getElementById("filesSec");
  var fileMsg = document.getElementById("fileMsg");
  var coverBox = document.getElementById("cover");
  var coverSec = document.getElementById("coverSec");
  var historyBox = document.getElementById("history");
  var historySec = document.getElementById("historySec");
  var privacy = document.getElementById("privacy");
  var reportSec = document.getElementById("reportSec");
  var reportBox = document.getElementById("report");
  var cmpTable = document.getElementById("cmp");

  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو",
    "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

  var STATS = [
    { key: "weight", label: "الوزن", unit: "كجم", dec: 1 },
    { key: "bodyFat", label: "دهون الجسم", unit: "%", dec: 1 },
    { key: "muscle", label: "العضلات", unit: "كجم", dec: 1 },
    { key: "visceral", label: "الدهون الداخلية", unit: "", dec: 0 },
    { key: "water", label: "الماء", unit: "%", dec: 1 }
  ];

  var MEAS = [
    { key: "chest", label: "الصدر" },
    { key: "waist", label: "الوسط" },
    { key: "hips", label: "الأرداف" },
    { key: "abdomen", label: "البطن" },
    { key: "arm", label: "الذراع" },
    { key: "thigh", label: "الفخذ" },
    { key: "calf", label: "السمانة" },
    { key: "neck", label: "الرقبة" },
    { key: "shoulder", label: "الكتف" }
  ];

  /* ---------- the rest of the record ----------
     Everything the client wrote on the intake form, shown from the payload and
     only from it. A field that is empty in the row is not drawn at all. */
  var PROFILE_ROWS = [
    { key: "goal", label: "الهدف الأساسي" },
    { key: "targetWeight", label: "الوزن المستهدف", unit: "كجم" },
    { key: "mealsPerDay", label: "عدد الوجبات يوميًا", unit: "وجبات" },
    { key: "breakfast", label: "هل يتناول الإفطار" },
    { key: "foodAllergy", label: "حساسية من أطعمة" },
    { key: "dislikedFoods", label: "أطعمة لا يفضلها" },
    { key: "supplements", label: "مكملات" },
    { key: "sleepHours", label: "عدد ساعات النوم" },
    { key: "swimType", label: "نوع السباحة" },
    { key: "swimDistance", label: "المسافة" }
  ];

  var PROFILE_MEAS = [
    { key: "neck", label: "الرقبة" },
    { key: "chest", label: "الصدر" },
    { key: "arm", label: "الذراع" },
    { key: "waist", label: "الخصر" }
  ];

  /* A yes/no answer that came out of the sheet in English reads in Arabic here.
     A technical term — a swim stroke, InBody, PDF — stays Latin, as the page does. */
  var PROFILE_AR = { "no": "لا", "yes": "نعم", "none": "لا يوجد", "n/a": "—" };

  /* a bare number in the record gets its unit; anything else is shown as written */
  function profileValue(row, value) {
    var text = String(value == null ? "" : value).trim();
    if (!text) return "";
    var arabic = PROFILE_AR[text.toLowerCase()];
    if (arabic) text = arabic;
    text = text.replace(/\s+-\s+/g, "–");
    if (row.unit && /^[0-9\u0660-\u0669]+([.,][0-9]+)?$/.test(text)) text += " " + row.unit;
    return arNum(text);
  }

  function renderProfile(data) {
    var host = document.getElementById("profile");
    if (!host) return;
    host.innerHTML = "";
    host.hidden = true;
    var p = data && data.profile;
    if (!p) return;

    PROFILE_ROWS.forEach(function (row) {
      var text = profileValue(row, p[row.key]);
      if (!text) return;
      var line = document.createElement("div");
      line.className = "prow";
      var lab = document.createElement("span");
      lab.textContent = row.label;
      var val = document.createElement("b");
      val.textContent = text;
      line.appendChild(lab);
      line.appendChild(val);
      host.appendChild(line);
    });

    if (!host.children.length) return;
    host.hidden = false;
  }

  /* the measurements the record holds, so a chip appears for each one it has,
     and never twice for the same measurement */
  function profileMeasureChips(data, now) {
    var p = (data && data.profile) || {};
    var have = {};
    MEAS.forEach(function (meta) {
      if (num(now[meta.key], 1) !== "") have[meta.key] = true;
    });

    function add(label, value, unit) {
      var chip = el("span", "m");
      chip.appendChild(document.createTextNode(label + " "));
      chip.appendChild(el("b", "", value));
      if (unit) chip.appendChild(document.createTextNode(" " + unit));
      measBox.appendChild(chip);
    }

    var height = num(now.height, 0) !== "" ? num(now.height, 0) : arNum(String(p.height == null ? "" : p.height).trim());
    if (height) add("الطول", height, "سم");
    var age = arNum(String(p.age == null ? "" : p.age).trim());
    if (age) add("العمر", age, "");

    PROFILE_MEAS.forEach(function (meta) {
      if (have[meta.key]) return;
      var value = arNum(String(p[meta.key] == null ? "" : p[meta.key]).trim());
      if (!value) return;
      add(meta.label, value, "سم");
    });
    measBox.hidden = measBox.children.length === 0;
  }

  var currentCode = "";
  var busy = false;

  /* ---------- small helpers ---------- */

  /* The code reads YZ-A-274. Typed flat or lowercase it is the same code, and
     A letter typed where a digit belongs becomes that digit (O -> 0, I -> 1), and a digit typed where a letter belongs becomes that letter (0 -> O, 1 -> I), so a code that carries a 0 or a 1 still opens its page. */
  function normalize(value) {
    /* Arabic-Indic digits first: a code typed on an Arabic keyboard is the same code. */
    var typed = String(value || "")
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
    var raw = typed
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 7);
    var letters = raw.slice(0, 3).replace(/0/g, "O").replace(/1/g, "I");
    var digits = raw.slice(3).replace(/O/g, "0").replace(/I/g, "1");
    return letters + digits;
  }

  function formatCode(value) {
    var raw = normalize(value);
    if (raw.length === 6) return raw.slice(0, 2) + "-" + raw.slice(2, 3) + "-" + raw.slice(3);
    return raw;
  }

  /* The code stays on the client's own device: typed once, and the box is
     already filled next time. The device only remembers which code to send —
     everything the page shows still comes back from the server for that code. */
  function readSavedCode() {
    var value = "";
    try { value = window.localStorage.getItem(STORE_KEY) || ""; } catch (error) { value = ""; }
    if (!value) {
      try { value = window.sessionStorage.getItem(STORE_KEY) || ""; } catch (error) { value = ""; }
    }
    var kept = normalize(value).length;
    return kept === 6 || kept === 7 ? formatCode(value) : "";
  }

  function saveCode(code) {
    var value = formatCode(code);
    try { window.localStorage.setItem(STORE_KEY, value); } catch (error) {}
    try { window.sessionStorage.setItem(STORE_KEY, value); } catch (error) {}
  }

  function forgetCode() {
    try { window.localStorage.removeItem(STORE_KEY); } catch (error) {}
    try { window.sessionStorage.removeItem(STORE_KEY); } catch (error) {}
  }

  function say(text, kind) {
    if (!gateMsg) return;
    gateMsg.textContent = text || "";
    gateMsg.className = "cmsg" + (kind ? " " + kind : "");
  }

  function sayFile(text, kind) {
    if (!fileMsg) return;
    fileMsg.textContent = text || "";
    fileMsg.className = "cmsg" + (kind ? " " + kind : "");
  }

  function setBusy(state) {
    busy = state;
    if (codeBtn) {
      codeBtn.disabled = state;
      codeBtn.textContent = state ? "بيدخل…" : "ادخل";
    }
  }

  function arDigits(text) {
    return String(text).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; });
  }

  /* a file size the coach can read: 2210441 bytes is «٢.٢ ميجا», not a number */
  function fmtSize(value) {
    if (value === null || value === undefined || value === "") return "";
    var bytes = Number(value);
    if (isNaN(bytes) || bytes <= 0) return String(value);
    if (bytes >= 1000000) return arNum((bytes / 1000000).toFixed(1).replace(/\.0$/, "")) + " ميجا";
    if (bytes >= 1000) return arNum(Math.round(bytes / 1000)) + " كيلو";
    return arDigits(bytes) + " بايت";
  }

  function fmtDate(iso) {
    var match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
    if (!match) return String(iso || "");
    return arDigits(Number(match[3])) + " " + MONTHS[Number(match[2]) - 1] + " " + arDigits(match[1]);
  }

  function num(value, dec) {
    var n = Number(value);
    if (value === "" || value === null || value === undefined || isNaN(n)) return "";
    var text = dec === 0 ? String(Math.round(n)) : n.toFixed(dec);
    /* a card and a chip are no exception: the whole page reads Arabic-Indic */
    return arNum(text.replace(/\.0$/, ""));
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /* ---------- render ---------- */

  /* ---------- the client's photo ---------- */
  /* ---------- a number inside a sentence ----------
     The page speaks Arabic, so a number reads in Arabic-Indic digits with the
     Arabic decimal separator wherever it sits — in a sentence, a card, or a
     chip. Only a client code stays Latin, because it is typed on a keyboard. */
  function arNum(value) {
    return arDigits(String(value == null ? "" : value).replace(/\./g, "\u066B"));
  }

  /* ---------- the coach's note on one client's InBody reading ----------
     Words and the sheet come from js/client-notes.js, keyed by client id, so a
     second client gets one without the page layout moving. */
  function renderInbodyNote(data) {
    var host = document.getElementById("inbodyNoteBlock");
    if (!host) return;
    host.innerHTML = "";
    host.hidden = true;
    var id = String((data && data.clientId) || "").trim();
    var more = document.getElementById("inbodyMore");
    var note = ((window.MJClientNotes || {})[id] || {}).inbody;
    if (!note || !note.blocks || !note.blocks.length) {
      /* no written note, but the scan itself may still be in his own Drive:
         it shows on its own, and the "send your scan" line goes away */
      if (more) { more.hidden = true; more.textContent = ""; }
      picture("inbody").then(function (result) {
        if (!result || !result.found || !result.data) return;
        var src = "data:" + (result.mimeType || "image/jpeg") + ";base64," + result.data;
        var link = document.createElement("a");
        link.className = "inbody-scan";
        link.href = src;
        link.target = "_blank";
        link.rel = "noopener";
        var pic = document.createElement("img");
        pic.alt = "ورقة تحليل InBody";
        pic.loading = "lazy";
        pic.decoding = "async";
        pic.src = src;
        link.appendChild(pic);
        host.appendChild(link);
        host.hidden = false;
      });
      return;
    }

    note.blocks.forEach(function (block) {
      if (block.h) {
        var head = document.createElement("h3");
        head.textContent = block.h;
        host.appendChild(head);
      }
      (block.p || []).forEach(function (line) {
        var para = document.createElement("p");
        para.textContent = line;
        host.appendChild(para);
      });
      if (block.scan && note.scan) {
        var link = document.createElement("a");
        link.className = "inbody-scan";
        link.target = "_blank";
        link.rel = "noopener";
        var pic = document.createElement("img");
        pic.alt = "ورقة تحليل InBody";
        pic.loading = "lazy";
        pic.decoding = "async";
        var zoom = document.createElement("span");
        zoom.className = "zoom";
        zoom.innerHTML = '<i class="fa-solid fa-expand" aria-hidden="true"></i>';
        link.appendChild(pic);
        link.appendChild(zoom);
        host.appendChild(link);
        /* the scan is his own file in Drive: it arrives through his code */
        picture("inbody").then(function (result) {
          if (!result || !result.found || !result.data) {
            link.remove();
            return;
          }
          var src = "data:" + (result.mimeType || "image/jpeg") + ";base64," + result.data;
          pic.src = src;
          link.href = src;
        });
      }
    });

    host.hidden = false;
    more = document.getElementById("inbodyMore");
    if (more) { more.hidden = true; more.textContent = ""; }
  }

  /* One picture request per page: the portrait and the InBody scan share it. */
  var pictureCache = {};

  function picture(kind) {
    if (!currentCode) return Promise.resolve({ ok: true, found: false });
    if (pictureCache[kind]) return pictureCache[kind];
    var request = DEMO
      ? Promise.resolve({ ok: true, found: false })
      : Promise.resolve(window.MJApi.portalPicture(currentCode, kind)).catch(function () {
        return { ok: true, found: false };
      });
    pictureCache[kind] = request;
    return request;
  }

  /* The picture we made for him, from his private Drive, through his own code:
     it is never a public file, and a client without one shows no frame. */
  function renderPortrait(data) {
    var box = document.getElementById("portrait");
    var img = document.getElementById("portraitImg");
    if (!box || !img) return;

    box.hidden = true;
    img.removeAttribute("src");

    picture("portrait").then(function (result) {
      if (!result || !result.found || !result.data) return;
      img.alt = data && data.name ? "صورة " + data.name : "";
      img.onload = function () { box.hidden = false; };
      img.onerror = function () { box.hidden = true; img.removeAttribute("src"); };
      img.src = "data:" + (result.mimeType || "image/png") + ";base64," + result.data;
    });
  }

  /* A package is named in both languages wherever the page names it, the same
     way the packages page does: the Arabic word first, its English name beside it. */
  function packageName(value) {
    var name = String(value || "").trim();
    if (!name) return "";
    var item = null;
    if (window.MJPackages) item = window.MJPackages.byKey(window.MJPackages.normalize(name));
    return item && item.nameEn ? name + " " + item.nameEn : name;
  }

  function renderMeta(data) {
    pName.textContent = data.name || "أهلاً بيك";
    pMeta.innerHTML = "";
    [
      { text: arNum(packageName(data.package || "")), plain: false },
      { text: data.duration ? "مدة: " + arNum(data.duration) : "", plain: true },
      { text: data.startDate ? "بدأنا " + fmtDate(data.startDate) : "", plain: true }
    ].forEach(function (item) {
      if (!item.text) return;
      pMeta.appendChild(el("span", "pchip" + (item.plain ? " plain" : ""), item.text));
    });

    pStamp.innerHTML = "";
    if (data.minorNote) {
      pStamp.appendChild(el("div", "", data.minorNote));
    }
    /* الحالة is the coach's private note ABOUT the client and is never shown here,
       whatever the payload happens to carry. It lives on the coach page only. */
  }

  function renderStats(periods, packageName, data) {
    var now = periods[0] || {};
    var before = periods[1] || null;
    var compareOpen = !window.MJPackages || window.MJPackages.has("portal.compare", packageName);
    if (!compareOpen) before = null;

    statsBox.innerHTML = "";
    STATS.forEach(function (meta) {
      var value = num(now[meta.key], meta.dec);
      if (value === "") return;
      var card = el("div", "stat");
      card.appendChild(el("div", "lab", meta.label));
      card.appendChild(el("div", "val", value));
      if (meta.unit) card.appendChild(el("div", "unit", meta.unit));
      var delta = null;
      if (compareOpen) delta = el("div", "d");
      if (compareOpen && before) {
        var prev = Number(before[meta.key]);
        var cur = Number(now[meta.key]);
        if (!isNaN(prev) && !isNaN(cur)) {
          var diff = cur - prev;
          var text = num(Math.abs(diff), meta.dec);
          if (Math.abs(diff) < 0.05) {
            delta.textContent = "زي ما هو";
          } else {
            delta.textContent = (diff > 0 ? "▲ " : "▼ ") + text;
          }
        }
      } else if (compareOpen) {
        delta.textContent = "أول قياس";
      }
      if (delta) card.appendChild(delta);
      statsBox.appendChild(card);
    });
    statsBox.hidden = statsBox.children.length === 0;

    measBox.innerHTML = "";
    MEAS.forEach(function (meta) {
      var value = num(now[meta.key], 1);
      if (value === "") return;
      var chip = el("span", "m");
      chip.appendChild(document.createTextNode(meta.label + " "));
      chip.appendChild(el("b", "", value));
      chip.appendChild(document.createTextNode(" سم"));
      if (before) {
        var prev = Number(before[meta.key]);
        var cur = Number(now[meta.key]);
        if (!isNaN(prev) && !isNaN(cur) && Math.abs(cur - prev) >= 0.05) {
          var diff = cur - prev;
          chip.appendChild(el("s", "", " " + (diff > 0 ? "+" : "−") + num(Math.abs(diff), 1)));
        }
      }
      measBox.appendChild(chip);
    });
    measBox.hidden = measBox.children.length === 0;

    profileMeasureChips(data, now);

    var bits = [];
    if (now.periodLabel) bits.push("آخر قياس: " + arDigits(now.periodLabel));
    if (before && before.periodLabel) bits.push("المقارنة مع " + arDigits(before.periodLabel));
    deltaNote.innerHTML = "";
    deltaNote.hidden = !compareOpen || bits.length === 0;
    if (compareOpen && bits.length) deltaNote.textContent = bits.join("  ·  ");
  }

  function renderAdvice(periods) {
    var now = periods[0] || {};
    if (!now.advice) {
      adviceSec.hidden = true;
      return;
    }
    adviceSec.hidden = false;
    adviceBox.textContent = arDigits(now.advice);
  }

  function fileIcon(kind) {
    if (kind === "training") return "fa-solid fa-dumbbell";
    if (kind === "report") return "fa-solid fa-chart-simple";
    return "fa-solid fa-file-lines";
  }

  function renderFiles(data) {
    filesBox.innerHTML = "";
    sayFile("");
    var files = data.files || [];
    if (!files.length) {
      filesSec.hidden = true;
      return;
    }
    filesSec.hidden = false;
    files.forEach(function (item) {
      var row = el("div", "file");
      var ico = el("div", "ico");
      ico.innerHTML = '<i class="' + fileIcon(item.kind) + '" aria-hidden="true"></i>';
      row.appendChild(ico);

      var text = el("div", "t");
      text.appendChild(el("b", "", arNum(item.label || "ملف")));
      text.appendChild(el("span", "", [fmtDate(item.date), fmtSize(item.size)].filter(Boolean).join(" • ")));
      row.appendChild(text);

      var wrap = el("div", "dl");
      var button = el("button", "btn ghost small", "");
      button.type = "button";
      button.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i> نزّل';
      button.addEventListener("click", function () { download(item, button); });
      wrap.appendChild(button);
      row.appendChild(wrap);
      filesBox.appendChild(row);
    });
  }

  function renderCover(data) {
    coverBox.innerHTML = "";
    var items = data.cover || [];
    if (!items.length) {
      coverSec.hidden = true;
      return;
    }
    coverSec.hidden = false;
    items.forEach(function (text) {
      coverBox.appendChild(el("li", "", arDigits(text)));
    });
  }

  function renderHistory(periods) {
    historyBox.innerHTML = "";
    var older = periods.slice(1);
    if (!older.length) {
      historySec.hidden = true;
      return;
    }
    historySec.hidden = false;

    older.forEach(function (period) {
      var box = el("details", "h");
      var summary = el("summary");
      summary.appendChild(el("span", "", arDigits(period.periodLabel || fmtDate(period.date))));
      var bits = [];
      if (num(period.weight, 1)) bits.push(num(period.weight, 1) + " كجم");
      if (num(period.bodyFat, 1)) bits.push("دهون " + num(period.bodyFat, 1) + "%");
      summary.appendChild(el("span", "hsum", bits.join(" • ")));
      box.appendChild(summary);

      var body = el("div", "hbody");
      var row = el("div", "hrow");
      STATS.concat(MEAS).forEach(function (meta) {
        var value = num(period[meta.key], meta.dec === 0 ? 0 : 1);
        if (value === "") return;
        var chip = el("span");
        chip.appendChild(document.createTextNode(meta.label + " "));
        chip.appendChild(el("b", "", value));
        row.appendChild(chip);
      });
      if (row.children.length) body.appendChild(row);
      if (period.advice) body.appendChild(el("div", "had", period.advice));
      box.appendChild(body);
      historyBox.appendChild(box);
    });
  }

  /* The two ways into «كمّل بياناتك»: the card when the file has no
     measurements yet, and the quiet line at the bottom for a client whose
     numbers are there but who wants to add or refresh them. */
  function renderDetailsEntry(data) {
    var periods = (data && data.periods) || [];
    var latest = periods[0] || {};
    /* no measurements yet and he has not sent the second half: ask him once,
       then stop asking — the numbers reach the coach, not this page */
    var incomplete = (!periods.length || !latest.weight || !latest.height) && !(data && data.detailsDone);
    var href = "details.html" + (currentCode ? "?code=" + encodeURIComponent(currentCode) : "");
    var card = document.getElementById("missingSec");
    var button = document.getElementById("missingBtn");
    var link = document.getElementById("detailsLink");
    if (button) button.href = href;
    if (link) link.href = href;
    if (card) card.hidden = !incomplete;
  }

  function renderPrivacy(data) {
    privacy.innerHTML = "";
    privacy.appendChild(el("b", "", "الصفحة دي خاصة بيك. "));
    privacy.appendChild(document.createTextNode(
      "الكود بيفتح ملفك لوحده، ومحدش بيشوفه غيرك. الملفات بتاعتك بتوصل لجهازك من غير أي Link مفتوح. " +
      "لو حسّيت إن حد عرف الكود، قول للكوتش على WhatsApp وهو بيعملك كود جديد، والقديم بيقف على طول."
    ));
  }


  /* ---------- mini report and per-number comparison ---------- */

  var READING = {
    weight:   { up: "زاد", down: "نزل", flat: "ثابت" },
    bodyFat:  { up: "زادت", down: "قلّت", flat: "ثابتة" },
    muscle:   { up: "زادت", down: "قلّت", flat: "ثابتة" },
    visceral: { up: "زاد", down: "قلّ", flat: "ثابت" },
    water:    { up: "زاد", down: "قلّ", flat: "ثابت" },
    chest:    { up: "زاد", down: "قلّ", flat: "ثابت" },
    waist:    { up: "زاد", down: "قلّ", flat: "ثابت" },
    hips:     { up: "زاد", down: "قلّ", flat: "ثابت" },
    abdomen:  { up: "زاد", down: "قلّ", flat: "ثابت" },
    arm:      { up: "زاد", down: "قلّ", flat: "ثابت" },
    thigh:    { up: "زاد", down: "قلّ", flat: "ثابت" }
  };

  function renderReport(periods, packageName) {
    var now = periods[0] || {};
    var first = periods[periods.length - 1] || {};
    reportBox.innerHTML = "";

    if (window.MJPackages && !window.MJPackages.has("portal.report", packageName)) {
      reportSec.hidden = true;
      return;
    }
    if (cmpTable) cmpTable.querySelector("tbody").innerHTML = "";

    if (periods.length < 2) {
      reportSec.hidden = false;
      reportBox.appendChild(el("p", "secnote",
        "لسه عندك قياس واحد. التقرير والمقارنة بيتفتحوا بعد القياس اللي بعده."));
      if (cmpTable) cmpTable.closest(".cmpwrap").hidden = true;
      return;
    }

    reportSec.hidden = false;
    if (cmpTable) cmpTable.closest(".cmpwrap").hidden = false;

    var headline = [];
    function add(meta, unit, dec) {
      // an empty cell is missing, not zero
      function strict(value) {
        if (value === "" || value === null || value === undefined) return NaN;
        var parsed = Number(value);
        return isNaN(parsed) ? NaN : parsed;
      }
      var from = strict(first[meta.key]);
      var to = strict(now[meta.key]);
      if (isNaN(from) || isNaN(to)) return;
      var diff = to - from;
      var word = READING[meta.key] || READING.weight;
      var dir = Math.abs(diff) < 0.05 ? "flat" : (diff > 0 ? "up" : "down");
      var reading = word[dir] + (dir === "flat" ? "" : " " + num(Math.abs(diff), dec) + (unit ? " " + unit : ""));
      var arrow = dir === "flat" ? "=" : (diff > 0 ? "▲" : "▼");
      var tbody = cmpTable ? cmpTable.querySelector("tbody") : null;
      if (tbody) {
        var tr = el("tr");
        tr.appendChild(el("th", "", meta.label));
        tr.appendChild(el("td", "", num(from, dec) + (unit ? " " + unit : "")));
        tr.appendChild(el("td", "", num(to, dec) + (unit ? " " + unit : "")));
        tr.appendChild(el("td", "d " + dir, arrow + (dir === "flat" ? "" : " " + num(Math.abs(diff), dec))));
        tr.appendChild(el("td", "r", reading));
        tbody.appendChild(tr);
      }
      return { diff: diff, dir: dir, reading: reading };
    }

    STATS.forEach(function (meta) { add(meta, meta.unit, meta.dec); });
    MEAS.forEach(function (meta) { add(meta, "سم", 1); });

    var w = Number(first.weight), w2 = Number(now.weight);
    if (!isNaN(w) && !isNaN(w2) && Math.abs(w2 - w) >= 0.05) {
      headline.push("الوزن " + (w2 > w ? "زاد " : "نزل ") + num(Math.abs(w2 - w), 1) + " كجم");
    }
    var f = Number(first.bodyFat), f2 = Number(now.bodyFat);
    if (!isNaN(f) && !isNaN(f2) && Math.abs(f2 - f) >= 0.05) {
      headline.push("الدهون " + (f2 > f ? "زادت " : "قلّت ") + num(Math.abs(f2 - f), 1) + "%");
    }
    var m = Number(first.muscle), m2 = Number(now.muscle);
    if (!isNaN(m) && !isNaN(m2) && Math.abs(m2 - m) >= 0.05) {
      headline.push("العضلات " + (m2 > m ? "زادت " : "قلّت ") + num(Math.abs(m2 - m), 1) + " كجم");
    }

    var line = el("p", "rline");
    line.appendChild(el("b", "", "من " + fmtDate(first.date) + " لـ " + fmtDate(now.date) + ": "));
    line.appendChild(document.createTextNode(
      headline.length ? headline.join("، ") + "." : "الأرقام كلها زي ما هي."));
    reportBox.appendChild(line);
    reportBox.appendChild(el("p", "rsub", "عدد القياسات في الملف: " + arNum(periods.length) + "."));
  }



  /* ---------- status, agreement, payment, history ---------- */

  function lines(value) {
    return String(value || "").split(/\r?\n|\|/).map(function (line) {
      return line.trim();
    }).filter(Boolean);
  }

  function renderStatus(data) {
    /* deliberately nothing about the client himself: no assessment, no third-person note */
    /* one plain line: which package she is on, and whether the money is in.
       The state comes from the sheet's payment column; a blank column means its
       status is unknown and needs review. No selling on a client page. */
    var pay = document.getElementById("payLine");
    if (!pay) return;
    /* Two clear cells: the package and payment status. A blank payment
       column needs review, not a negative label. Nothing here is estimated,
       and nothing is sold. */
    var pkg = data.packageLabel || data.package || "";
    if (!pkg) { pay.hidden = true; pay.innerHTML = ""; return; }
    var state = String(data.paymentStatus || "").trim();
    var isPending = !state;
    if (isPending) state = "تحت المراجعة";
    var paid = /^مدفوع/.test(state);
    var paymentClass = paid ? "is-paid" : (isPending ? "is-neutral" : "is-unpaid");
    pay.innerHTML = "";
    pay.className = "paycard";
    var left = el("div", "paycell");
    left.appendChild(el("span", "plab", "الباقة"));
    left.appendChild(el("b", "pval", arNum(packageName(pkg))));
    var right = el("div", "paycell");
    right.appendChild(el("span", "plab", "الدفع"));
    right.appendChild(el("b", "pval " + paymentClass, arNum(state)));
    pay.appendChild(left);
    pay.appendChild(right);
    pay.hidden = false;
  }

  function renderAgreed(data) {
    var box = document.getElementById("agreedSec");
    var list = document.getElementById("agreedList");
    if (!box || !list) return;
    var items = lines(data.agreedList);
    box.hidden = !items.length;
    list.innerHTML = "";
    items.forEach(function (text) {
      var li = document.createElement("li");
      li.textContent = arDigits(text);
      list.appendChild(li);
    });
  }

  function renderHistory(periods) {
    var host = document.getElementById("history");
    if (!host) return;
    var rows = (periods || []).filter(function (p) {
      return String(p.weight || "") || String(p.height || "");
    });
    host.innerHTML = "";
    if (!rows.length) { host.hidden = true; return; }
    host.hidden = false;
    rows.forEach(function (p) {
      var row = document.createElement("div");
      row.className = "hist-row";
      var when = document.createElement("span");
      when.textContent = p.periodLabel || p.date || "";
      var what = document.createElement("b");
      var bits = [];
      if (p.height) bits.push(arNum(p.height) + " سم");
      if (p.weight) bits.push(arNum(p.weight) + " كجم");
      what.textContent = bits.join(" · ");
      row.appendChild(when);
      row.appendChild(what);
      host.appendChild(row);
    });
  }

  /* ---------- InBody: the latest reading, and the change since the one before ----------
     Numbers only, and a quiet note when a jump is bigger than the device can
     honestly produce in the interval — that is a measurement artefact, not progress. */
  var INBODY = [
    { key: "weight", label: "الوزن", unit: "كجم", good: 0, max: 3 },
    { key: "muscle", label: "كتلة العضلات", unit: "%", good: 1, max: 2 },
    { key: "bodyFat", label: "نسبة الدهون", unit: "%", good: -1, max: 4 },
    { key: "water", label: "مية الجسم", unit: "%", good: 1, max: 4 },
    { key: "visceral", label: "الدهون الحشوية", unit: "", good: -1, max: 2 }
  ];

  /* Named apart on purpose: a second function called num in this same scope
     used to shadow the formatter above, and every card rendered with an empty
     value because the two disagreed about what "missing" looks like. */
  function numInbody(value) {
    var n = parseFloat(String(value == null ? "" : value).replace(",", "."));
    return isFinite(n) ? n : null;
  }

  function renderInbody(periods) {
    var sec = document.getElementById("inbodySec");
    var latestBox = document.getElementById("inbodyLatest");
    var deltaBox = document.getElementById("inbodyDelta");
    var note = document.getElementById("inbodyNote");
    if (!sec || !latestBox || !deltaBox) return;

    var rows = (periods || []).filter(function (p) {
      return INBODY.some(function (m) { return numInbody(p[m.key]) !== null; });
    });
    if (!rows.length) { sec.hidden = true; return; }
    sec.hidden = false;

    var now = rows[0];
    var before = rows[1] || null;
    latestBox.innerHTML = "";
    INBODY.forEach(function (m) {
      var value = numInbody(now[m.key]);
      if (value === null) return;
      var cell = document.createElement("div");
      cell.className = "inbody-cell";
      var label = document.createElement("span");
      label.textContent = m.label;
      var big = document.createElement("b");
      big.textContent = arNum(value + (m.unit ? " " + m.unit : ""));
      cell.appendChild(label);
      cell.appendChild(big);
      latestBox.appendChild(cell);
    });

    var measLine = document.getElementById("inbodyMeas");
    if (measLine) {
      var parts = [];
      MEAS.forEach(function (meta) {
        var v = numInbody(now[meta.key]);
        if (v === null) return;
        parts.push(meta.label + " " + arNum(v) + " سم");
      });
      measLine.hidden = parts.length === 0;
      measLine.textContent = "";
      if (parts.length) {
        measLine.appendChild(document.createTextNode("القياسات اللي عليها التحليل: "));
        parts.forEach(function (part, i) {
          if (i) measLine.appendChild(document.createTextNode("\u00A0\u00B7 "));
          var it = document.createElement("span");
          it.className = "meas-it";
          it.textContent = part;
          measLine.appendChild(it);
        });
      }
    }

    var moreNote = document.getElementById("inbodyMore");
    if (moreNote) {
      var complete = INBODY.every(function (m) { return numInbody(now[m.key]) !== null; });
      moreNote.hidden = complete;
      moreNote.textContent = complete ? ""
        : "التحليل الكامل بيتفتح لما قراءة الجهاز تتسجل كاملة — العضل والمية والدهون الحشوية.";
    }

    deltaBox.innerHTML = "";
    var guarded = false;
    if (before) {
      INBODY.forEach(function (m) {
        var a = numInbody(now[m.key]);
        var b = numInbody(before[m.key]);
        if (a === null || b === null) return;
        var diff = Math.round((a - b) * 10) / 10;
        if (!diff) return;
        var row = document.createElement("div");
        row.className = "inbody-row" + (Math.abs(diff) > m.max ? " odd" : "");
        var name = document.createElement("span");
        name.textContent = m.label;
        var change = document.createElement("b");
        var up = diff > 0;
        var good = m.good === 0 ? "" : ((up && m.good > 0) || (!up && m.good < 0)) ? " good" : " bad";
        change.className = "delta" + good;
        change.textContent = (up ? "▲ " : "▼ ") + arNum(Math.abs(diff)) + (m.unit ? " " + m.unit : "");
        row.appendChild(name);
        row.appendChild(change);
        deltaBox.appendChild(row);
        if (Math.abs(diff) > m.max) guarded = true;
      });
      var since = document.createElement("p");
      since.className = "secnote";
      since.textContent = "المقارنة بقياس " + arDigits(before.periodLabel || before.date || "");
      deltaBox.appendChild(since);
    }
    if (note) {
      note.hidden = !guarded;
      note.textContent = guarded
        ? "في رقم اتغير أكتر من المعتاد في المدة دي — غالبًا فرق في جهاز القياس أو في وقت القياس، مش تغيير حقيقي. القياس الجاي هو اللي هيوضح."
        : "";
    }
  }

  function render(data) {
    renderPortrait(data);
    renderMeta(data);
    renderStatus(data);
    renderAgreed(data);
    renderHistory(data.periods || []);
    renderInbody(data.periods || []);
    renderInbodyNote(data);
    renderProfile(data);
    var periods = data.periods || [];
    if (periods.length) {
      renderStats(periods, data.package || data.packageLabel || "", data);
      renderReport(periods, data.package || data.packageLabel || "");
      renderAdvice(periods);
      renderHistory(periods);
    }
    renderFiles(data);
    renderCover(data);
    if (window.MJUpsell) window.MJUpsell.render(data.package || data.packageLabel || "");
    renderDetailsEntry(data);
    renderPrivacy(data);
  }

  /* ---------- download ---------- */

  function toBlob(base64, mime) {
    var binary = window.atob(base64);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime || "application/octet-stream" });
  }

  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function download(item, button) {
    if (!currentCode) return;
    button.disabled = true;
    sayFile("بنجهز الملف…");
    var request = DEMO ? window.MJPortalDemo.file(currentCode, item.id) : window.MJApi.portalFile(currentCode, item.id);
    Promise.resolve(request).then(function (result) {
      if (!result || result.ok === false) {
        sayFile((result && result.message) || "مش قادر أفتح الملف ده.", "bad");
        return;
      }
      var file = result.file || {};
      var name = file.name || item.label || "file";
      if (!/\.(pdf|png|jpe?g|webp)$/i.test(name)) name += ".pdf";
      saveBlob(toBlob(file.data, file.mimeType), name);
      sayFile("الملف نزل على جهازك.", "ok");
    }).catch(function () {
      sayFile("مش قادر أفتح الملف ده دلوقتي.", "bad");
    }).then(function () {
      button.disabled = false;
    });
  }

  /* ---------- open / close ---------- */

  function showPortal(data) {
    render(data);
    gate.hidden = true;
    portal.hidden = false;
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }

  function showGate() {
    portal.hidden = true;
    gate.hidden = false;
    input.focus();
  }

  function open(code) {
    if (busy) return;
    var clean = normalize(code);
    if (clean.length !== 6 && clean.length !== 7) {
      say("الكود ٦ حروف وأرقام. اتأكد إنك كتبته كله.", "warn");
      return;
    }
    input.value = formatCode(clean);
    setBusy(true);
    say("بندور على كودك…");

    var request = DEMO ? window.MJPortalDemo.request(clean) : window.MJApi.portal(clean);
    Promise.resolve(request).then(function (result) {
      setBusy(false);
      if (!result || result.ok === false) {
        var reason = (result && result.code) || "AUTH";
        say((result && result.message) || "الكود مش صح. اتأكد منه، أو كلم الكوتش.", reason === "RATE" ? "warn" : "bad");
        return;
      }
      currentCode = formatCode(clean);
      saveCode(currentCode);
      say("");
      showPortal(result.portal || {});
    }).catch(function () {
      setBusy(false);
      say("مش قادر أوصل للسيرفر دلوقتي. جرب تاني بعد شوية.", "warn");
    });
  }

  function exit() {
    currentCode = "";
    forgetCode();
    input.value = "";
    say("");
    statsBox.innerHTML = "";
    measBox.innerHTML = "";
    adviceBox.textContent = "";
    filesBox.innerHTML = "";
    coverBox.innerHTML = "";
    historyBox.innerHTML = "";
    showGate();
  }

  /* ---------- wiring ---------- */

  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      open(input.value);
    });
  }

  if (input) {
    input.addEventListener("input", function () {
      var atEnd = input.selectionStart === input.value.length;
      var formatted = formatCode(input.value);
      if (input.value !== formatted) {
        input.value = formatted;
        if (atEnd) input.setSelectionRange(formatted.length, formatted.length);
      }
    });
    input.addEventListener("paste", function (event) {
      var text = (event.clipboardData || window.clipboardData).getData("text");
      if (!text) return;
      event.preventDefault();
      input.value = formatCode(text);
    });
  }

  if (exitBtn) exitBtn.addEventListener("click", exit);

  if (DEMO) {
    if (demoBar) demoBar.hidden = false;
    if (demoCodes && window.MJPortalDemo) {
      window.MJPortalDemo.codes.forEach(function (item) {
        var button = el("button", "", item.code);
        button.type = "button";
        button.title = item.name;
        button.addEventListener("click", function () {
          input.value = item.code;
          open(item.code);
        });
        demoCodes.appendChild(button);
      });
    }
    if (input) input.value = "";
    showGate();

    // preview convenience: ?demo=1&code=... opens one sample record
    var wanted = "";
    try { wanted = new URLSearchParams(window.location.search).get("code") || ""; } catch (error) { wanted = ""; }
    var wantedLen = wanted ? normalize(wanted).length : 0;
    if (wanted && (wantedLen === 6 || wantedLen === 7)) {
      input.value = formatCode(wanted);
      open(wanted);
    }
    return;
  }

  /* A returning client finds his code already written in the box: one tap on
     ادخل and he is in. خروج forgets it, so a shared phone keeps nothing. */
  var saved = readSavedCode();
  if (saved) {
    input.value = saved;
    say("كودك محفوظ على الجهاز ده. دوس ادخل.", "ok");
  }
  showGate();
})();
