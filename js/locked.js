/* ============================================================
   A locked feature: visible, named, and empty.
   It shows that the thing exists and which package carries it,
   and it never renders the thing itself.
   ============================================================ */
(function () {
  "use strict";

  function waLink(ownPackage, target) {
    var msg = "أهلاً كوتش محمد، أنا على باقة " + (ownPackage || "") +
      " وعايز أعرف تفاصيل الترقية لباقة " + (target || "") + ".";
    return "https://wa.me/201069856507?text=" + encodeURIComponent(msg);
  }

  function upgradeTarget(featureKey) {
    var owners = (window.MJPackages && window.MJPackages.owners(featureKey)) || [];
    return owners.length ? owners[0].name : "";
  }

  function render(container, options) {
    if (!container) return;
    options = options || {};
    var note = (window.MJPackages && window.MJPackages.note(options.feature)) || "";
    container.innerHTML = "";

    var box = document.createElement("div");
    box.className = "lockedbox";

    var head = document.createElement("div");
    head.className = "lk-head";
    var icon = document.createElement("i");
    icon.className = "ic";
    icon.setAttribute("data-ic", "lock");
    head.appendChild(icon);
    var title = document.createElement("b");
    title.textContent = options.title || "مقفولة";
    head.appendChild(title);
    box.appendChild(head);

    var line = document.createElement("p");
    line.className = "lk-note";
    line.textContent = note ? note + "." : "";
    box.appendChild(line);

    if (options.hint) {
      var hint = document.createElement("p");
      hint.className = "lk-hint";
      hint.textContent = options.hint;
      box.appendChild(hint);
    }

    var target = upgradeTarget(options.feature);
    if (target && options.ownPackage) {
      var ask = document.createElement("a");
      ask.className = "btn gold usmall";
      ask.target = "_blank";
      ask.rel = "noopener";
      ask.href = waLink(options.ownPackage, target);
      ask.textContent = "اسأل عن الترقية";
      box.appendChild(ask);
    }

    container.appendChild(box);
    if (window.MJIcons && window.MJIcons.refresh) window.MJIcons.refresh();
  }

  window.MJLocked = { render: render };
})();
