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
  var fileMsg = document.getElementById("fileMsg");
  var coverBox = document.getElementById("cover");
  var coverSec = document.getElementById("coverSec");
  var historyBox = document.getElementById("history");
  var historySec = document.getElementById("historySec");
  var privacy = document.getElementById("privacy");
  var reportSec = document.getElementById("reportSec");
  var reportBox = document.getElementById("report");
  var cmpTable = document.getElementById("cmp");
  var nextPlanSec = document.getElementById("nextPlanSec");
  var nextPlanBox = document.getElementById("nextPlan");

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

  var currentCode = "";
  var busy = false;

  /* ---------- small helpers ---------- */

  /* The code reads YZ-A-274. Typed flat or lowercase it is the same code, and
     O, 0, I and 1 never appear in one, so they are dropped rather than guessed at. */
  function normalize(value) {
    return String(value || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .replace(/[O0I1]/g, "")
      .slice(0, 6);
  }

  function formatCode(value) {
    var raw = normalize(value);
    if (raw.length === 6) return raw.slice(0, 2) + "-" + raw.slice(2, 3) + "-" + raw.slice(3);
    return raw;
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
    if (bytes >= 1000000) return arDigits((bytes / 1000000).toFixed(1).replace(/\.0$/, "")) + " ميجا";
    if (bytes >= 1000) return arDigits(Math.round(bytes / 1000)) + " كيلو";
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
    return text.replace(/\.0$/, "");
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /* ---------- render ---------- */

  /* ---------- the client's photo ---------- */

  /* One photo per client, and no photo means no frame at all. The file is
     photos/<clientId>.jpg, or any name set in js/client-photos.js. Adding a
     photo is dropping the file in; nothing here changes again. */
  /* ---------- Arabic-Indic digits in prose ----------
     The page speaks Arabic, so a number inside a sentence reads in Arabic-Indic
     digits. A figure that sits alone in a card or a chip stays Latin. */
  var AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
  function arDigits(value) {
    return String(value == null ? "" : value)
      .replace(/[0-9]/g, function (d) { return AR_DIGITS.charAt(+d); })
      .replace(/\./g, "\u066B");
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
    var note = ((window.MJClientNotes || {})[id] || {}).inbody;
    if (!note || !note.blocks || !note.blocks.length) return;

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
        link.href = note.scan;
        link.target = "_blank";
        link.rel = "noopener";
        var pic = document.createElement("img");
        pic.src = note.scan;
        pic.alt = "ورقة تحليل InBody";
        pic.loading = "lazy";
        pic.decoding = "async";
        var zoom = document.createElement("span");
        zoom.className = "zoom";
        zoom.innerHTML = '<i class="fa-solid fa-expand" aria-hidden="true"></i>';
        link.appendChild(pic);
        link.appendChild(zoom);
        host.appendChild(link);
      }
    });

    host.hidden = false;
    var more = document.getElementById("inbodyMore");
    if (more) { more.hidden = true; more.textContent = ""; }
  }

  function renderPortrait(data) {
    var box = document.getElementById("portrait");
    var img = document.getElementById("portraitImg");
    if (!box || !img) return;
    var id = String((data && data.clientId) || "").trim();
    var named = (window.MJClientPhotos || {})[id];
    var src = id ? (named || ("photos/" + id.toLowerCase() + ".jpg")) : "";

    box.hidden = true;
    img.removeAttribute("src");
    if (!src) return;

    img.alt = data.name ? "صورة " + data.name : "";
    img.onload = function () { box.hidden = false; };
    img.onerror = function () { box.hidden = true; img.removeAttribute("src"); };
    img.src = src;
  }

  function renderMeta(data) {
    pName.textContent = data.name || "أهلاً بيك";
    pMeta.innerHTML = "";
    [
      { text: data.package || "", plain: false },
      { text: data.duration ? "مدة: " + data.duration : "", plain: true },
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

  function renderStats(periods, packageName) {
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

    var bits = [];
    if (now.periodLabel) bits.push("آخر قياس: " + now.periodLabel);
    if (before && before.periodLabel) bits.push("المقارنة مع " + before.periodLabel);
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
    adviceBox.textContent = now.advice;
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
      filesBox.appendChild(el("p", "secnote", "مفيش ملفات في الفترة دي لسه."));
      return;
    }
    files.forEach(function (item) {
      var row = el("div", "file");
      var ico = el("div", "ico");
      ico.innerHTML = '<i class="' + fileIcon(item.kind) + '" aria-hidden="true"></i>';
      row.appendChild(ico);

      var text = el("div", "t");
      text.appendChild(el("b", "", item.label || "ملف"));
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
      coverBox.appendChild(el("li", "", text));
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
      summary.appendChild(el("span", "", period.periodLabel || fmtDate(period.date)));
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
      reportSec.hidden = false;
      if (cmpTable) cmpTable.closest(".cmpwrap").hidden = true;
      if (window.MJLocked) {
        window.MJLocked.render(reportBox, {
          feature: "portal.report",
          title: "التقرير والمقارنة والتحليل",
          ownPackage: packageName,
          hint: "المقارنة مع الفترة اللي فاتت، وتقرير مصغر، وتحليل لكل رقم في قياساتك."
        });
      }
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
    reportBox.appendChild(el("p", "rsub", "عدد القياسات في الملف: " + periods.length + "."));
  }

  function renderNextPlan(data) {
    var files = data.files || [];
    var packageName = data.package || data.packageLabel || "";
    var next = null;
    for (var i = 0; i < files.length; i++) {
      if (files[i].kind === "next") { next = files[i]; break; }
    }

    if (window.MJPackages && !window.MJPackages.has("portal.nextPlan", packageName)) {
      nextPlanSec.hidden = false;
      if (window.MJLocked) {
        window.MJLocked.render(nextPlanBox, {
          feature: "portal.nextPlan",
          title: "خطة الشهر القادم",
          ownPackage: packageName,
          hint: "خطة الشهر اللي جاي بتبقى جاهزة في صفحتك قبل ما يبدأ."
        });
      }
      return;
    }

    if (!next) {
      nextPlanSec.hidden = true;
      return;
    }
    nextPlanSec.hidden = false;
    nextPlanBox.innerHTML = "";
    var row = el("div", "file");
    var ico = el("div", "ico");
    ico.innerHTML = '<i class="fa-solid fa-calendar-check" aria-hidden="true"></i>';
    row.appendChild(ico);
    var text = el("div", "t");
    text.appendChild(el("b", "", next.label || "خطة الشهر القادم"));
    text.appendChild(el("span", "", [fmtDate(next.date), fmtSize(next.size)].filter(Boolean).join(" • ")));
    row.appendChild(text);
    var wrap = el("div", "dl");
    var button = el("button", "btn ghost small", "");
    button.type = "button";
    button.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i> نزّل';
    button.addEventListener("click", function () { download(next, button); });
    wrap.appendChild(button);
    row.appendChild(wrap);
    nextPlanBox.appendChild(row);
  }

  /* ---------- status, agreement, payment, history ---------- */

  function lines(value) {
    return String(value || "").split(/\r?\n|\|/).map(function (line) {
      return line.trim();
    }).filter(Boolean);
  }

  function renderStatus(data) {
    /* deliberately nothing about the client himself: no assessment, no third-person note */
    var pay = document.getElementById("payState");
    if (pay) {
      var parts = [];
      var pkg = data.packageLabel || data.package || "";
      if (pkg) parts.push("الباقة: " + pkg);
      if (data.duration) parts.push("المدة: " + data.duration);
      var state = String(data.paymentStatus || "").trim();
      var until = String(data.paidUntil || "").trim();
      if (state) parts.push("الدفع: " + state + (until ? " حتى " + until : ""));
      pay.textContent = parts.join(" · ");
      pay.hidden = !parts.length;
    }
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
      li.textContent = text;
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
      if (p.height) bits.push(arDigits(p.height) + " سم");
      if (p.weight) bits.push(arDigits(p.weight) + " كجم");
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
      big.textContent = value + (m.unit ? " " + m.unit : "");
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
        parts.push(meta.label + " " + arDigits(v) + " سم");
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
        change.textContent = (up ? "▲ " : "▼ ") + Math.abs(diff) + (m.unit ? " " + m.unit : "");
        row.appendChild(name);
        row.appendChild(change);
        deltaBox.appendChild(row);
        if (Math.abs(diff) > m.max) guarded = true;
      });
      var since = document.createElement("p");
      since.className = "secnote";
      since.textContent = "المقارنة بقياس " + (before.periodLabel || before.date || "");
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
    renderInbodyNote(data);
    renderMeta(data);
    renderStatus(data);
    renderAgreed(data);
    renderHistory(data.periods || []);
    renderInbody(data.periods || []);
    var periods = data.periods || [];
    if (periods.length) {
      renderStats(periods, data.package || data.packageLabel || "");
      renderReport(periods, data.package || data.packageLabel || "");
      renderAdvice(periods);
      renderHistory(periods);
    }
    renderNextPlan(data);
    if (window.MJUpsell) window.MJUpsell.render(data.package || data.packageLabel || "");
    renderFiles(data);
    renderCover(data);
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
    if (clean.length !== 6) {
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
      try { window.sessionStorage.setItem(STORE_KEY, currentCode); } catch (error) {}
      say("");
      showPortal(result.portal || {});
    }).catch(function () {
      setBusy(false);
      say("مش قادر أوصل للسيرفر دلوقتي. جرب تاني بعد شوية.", "warn");
    });
  }

  function exit() {
    currentCode = "";
    try { window.sessionStorage.removeItem(STORE_KEY); } catch (error) {}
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
    if (wanted && normalize(wanted).length === 8) {
      input.value = formatCode(wanted);
      open(wanted);
    }
    return;
  }

  var saved = "";
  try { saved = window.sessionStorage.getItem(STORE_KEY) || ""; } catch (error) { saved = ""; }
  if (saved && normalize(saved).length === 8) {
    open(saved);
  } else {
    showGate();
  }
})();
