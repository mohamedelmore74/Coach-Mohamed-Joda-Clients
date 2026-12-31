/* ============================================================
   Results data and cards.

   To publish a real case, add one object to MJ_RESULTS and drop
   the two photos in assets/results/. Nothing else changes.

   {
     name:   "يازن",                       // first name, as the client agreed
     package:"توازن",
     months: 3,
     quote:  "كلمة العميل بنصّها",
     before: "assets/results/yazan-before.jpg",
     after:  "assets/results/yazan-after.jpg",
     numbers: [
       { label: "الوزن",  from: 52.4, to: 47.1, unit: "كجم" },
       { label: "الوسط",  from: 68,   to: 61,   unit: "سم"  }
     ]
   }

   Leave MJ_RESULTS empty and the page keeps its empty state: no
   invented person, no stock photo, no made-up number.
   ============================================================ */
window.MJ_RESULTS = [];

(function () {
  "use strict";

  var grid = document.getElementById("resGrid");
  var empty = document.getElementById("resEmpty");
  if (!grid || !empty) return;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function num(value) {
    var n = Number(value);
    if (!isFinite(n)) return "—";
    return String(Math.round(n * 10) / 10);
  }

  function delta(item) {
    var from = Number(item.from);
    var to = Number(item.to);
    if (!isFinite(from) || !isFinite(to)) return "";
    var diff = Math.round((to - from) * 10) / 10;
    if (!diff) return "";
    var sign = diff < 0 ? "−" : "+";
    return sign + Math.abs(diff) + " " + (item.unit || "");
  }

  function photo(src, label) {
    if (!src) return "";
    return '<figure class="res-photo"><img src="' + esc(src) + '" alt="' + esc(label) +
      '" loading="lazy"><figcaption>' + esc(label) + "</figcaption></figure>";
  }

  function card(entry) {
    var numbers = (entry.numbers || []).slice(0, 4).map(function (item) {
      return '<div class="res-num"><span>' + esc(item.label) + "</span><b>" +
        esc(num(item.from)) + " ← " + esc(num(item.to)) + "</b><i>" + esc(delta(item)) + "</i></div>";
    }).join("");

    var photos = photo(entry.before, "قبل") + photo(entry.after, "بعد");

    return '<article class="res-card">' +
      (photos ? '<div class="res-photos">' + photos + "</div>" : "") +
      '<div class="res-body">' +
        '<div class="res-top"><b class="res-name">' + esc(entry.name) + "</b>" +
          '<span class="res-pkg">' + esc(entry.package || "") +
          (entry.months ? " · " + esc(entry.months) + " شهور" : "") + "</span></div>" +
        (numbers ? '<div class="res-nums">' + numbers + "</div>" : "") +
        (entry.quote ? '<blockquote class="res-quote">«' + esc(entry.quote) + "»</blockquote>" : "") +
      "</div></article>";
  }

  function render() {
    var list = Array.isArray(window.MJ_RESULTS) ? window.MJ_RESULTS : [];
    var usable = list.filter(function (entry) {
      return entry && entry.name && (entry.numbers && entry.numbers.length || entry.quote);
    });

    if (!usable.length) {
      grid.hidden = true;
      grid.innerHTML = "";
      empty.hidden = false;
      return;
    }

    grid.innerHTML = usable.map(card).join("");
    grid.hidden = false;
    empty.hidden = true;
  }

  render();
  window.MJResults = { render: render };
})();
