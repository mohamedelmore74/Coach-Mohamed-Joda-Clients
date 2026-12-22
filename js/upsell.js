/* ============================================================
   The three packages inside the client page.
   His own package is open. Anything above it is shown locked,
   with the same feature list the packages page uses — no invented
   price, no discount, no deadline. Below his package is marked as
   already included.
   ============================================================ */
(function () {
  "use strict";

  var box = document.getElementById("upkgs");
  var sec = document.getElementById("packagesSec");
  if (!box || !sec) return;

  var ORDER = [
    { key: "start", name: "انطلاقة", en: "start" },
    { key: "balance", name: "توازن", en: "balance" },
    { key: "transform", name: "تحوّل", en: "transform" }
  ];

  function normalize(name) {
    var text = String(name || "").replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").trim();
    if (text.indexOf("انطلا") === 0) return "start";
    if (text.indexOf("توازن") === 0) return "balance";
    if (text.indexOf("تحول") === 0 || text.indexOf("تحوّل") === 0) return "transform";
    return "";
  }

  function card(item, state, ownKey) {
    var node = document.createElement("article");
    node.className = "upkg " + state;

    var head = document.createElement("div");
    head.className = "uhead";

    var title = document.createElement("div");
    title.className = "unm";
    title.textContent = item.name;
    head.appendChild(title);

    var badge = document.createElement("span");
    badge.className = "ubadge";
    if (state === "own") badge.textContent = "باقتك";
    if (state === "locked") {
      badge.className = "ubadge locked";
      badge.innerHTML = '<i class="ic" data-ic="lock"></i> مقفولة';
    }
    if (state === "included") badge.textContent = "متضمنة في باقتك";
    head.appendChild(badge);
    node.appendChild(head);

    var list = document.createElement("ul");
    list.className = "ufeats";
    (window.MJ_PACKAGES[item.key] || []).forEach(function (text) {
      var li = document.createElement("li");
      li.textContent = text;
      list.appendChild(li);
    });
    node.appendChild(list);

    if (state === "locked") {
      var note = document.createElement("p");
      note.className = "unote";
      note.textContent = "دي مش متاحة في باقتك الحالية.";
      node.appendChild(note);

      var ask = document.createElement("a");
      ask.className = "btn gold usmall";
      ask.target = "_blank";
      ask.rel = "noopener";
      var msg = "أهلاً كوتش محمد، أنا على باقة " + (ownKey ? ORDER.filter(function (o) { return o.key === ownKey; })[0].name : "") +
        " وعايز أعرف تفاصيل الترقية لباقة " + item.name + ".";
      ask.href = "https://wa.me/201069856507?text=" + encodeURIComponent(msg);
      ask.textContent = "اسأل عن الترقية";
      node.appendChild(ask);
    }

    return node;
  }

  function render(packageName) {
    var ownKey = normalize(packageName);
    if (!ownKey) {
      sec.hidden = true;
      return;
    }
    sec.hidden = false;
    box.innerHTML = "";
    var ownIndex = ORDER.map(function (o) { return o.key; }).indexOf(ownKey);

    ORDER.forEach(function (item, index) {
      var state = index === ownIndex ? "own" : (index > ownIndex ? "locked" : "included");
      box.appendChild(card(item, state, ownKey));
    });

    if (window.MJIcons && window.MJIcons.refresh) window.MJIcons.refresh();
  }

  window.MJUpsell = { render: render };
})();
