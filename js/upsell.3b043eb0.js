/* ============================================================
   The three packages inside the client page.
   His own package is open. Anything above it is shown locked,
   with the same feature list the packages page uses — no invented
   price, no discount, no deadline. Below his package is marked as
   already included.
   ============================================================ */
(function () {
  /* Data can arrive as a list, as an object keyed by name, or as a single
     string. Never let a shape difference kill the page: read it as a list. */
  function asArray(value) {
    if (Array.isArray(value)) return value;
    if (value && typeof value === "object") return Object.keys(value).map(function (k) { return value[k]; });
    if (typeof value === "string" && value) return [value];
    return [];
  }

  "use strict";

  var box = document.getElementById("upkgs");
  var sec = document.getElementById("packagesSec");
  if (!box || !sec) return;

  var ORDER = (window.MJPackages && window.MJPackages.list()) || [];
  function normalize(name) { return window.MJPackages ? window.MJPackages.normalize(name) : ""; }

  function card(item, state, ownKey) {
    var node = document.createElement("article");
    node.className = "upkg " + state;

    var head = document.createElement("div");
    head.className = "uhead";

    var title = document.createElement("div");
    title.className = "unm";
    /* the package is named in both languages: Arabic first, English beside it */
    title.textContent = item.name + (item.nameEn ? " " + item.nameEn : "");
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
    asArray(item.features).forEach(function (text) {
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
