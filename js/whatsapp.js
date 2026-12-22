/* ============================================================
   The WhatsApp button, on every page.
   One tap opens a ready message. Once a package is chosen the
   message carries the package, the duration and the price.
   ============================================================ */
(function () {
  "use strict";

  var NUMBER = "201069856507";
  var state = { package: "", duration: "", total: "", key: "" };

  var DEFAULT_TEXT = "أهلاً كوتش محمد، عايز أعرف تفاصيل الباقات.";

  /** On a system page (closed, success, error) no package is in play, so the button stays plain. */
  function onSystemPage() {
    return document.body.classList.contains("in-system");
  }

  function buildText() {
    if (!state.package || onSystemPage()) return DEFAULT_TEXT;
    var parts = ["أهلاً كوتش محمد، عايز أبدأ في باقة " + state.package];
    if (state.duration) parts.push(state.duration);
    if (state.total) parts.push(state.total + " جنيه");
    return parts.join(" — ") + ".";
  }

  function link(text) {
    return "https://wa.me/" + NUMBER + "?text=" + encodeURIComponent(text || buildText());
  }

  var fab = null;

  function paint() {
    if (!fab) return;
    fab.href = link();
    var named = state.package && !onSystemPage();
    var label = named
      ? "كلم الكوتش عن " + state.package
      : "كلم الكوتش على WhatsApp";
    fab.setAttribute("aria-label", label);
    var tip = fab.querySelector(".wa-tip");
    if (tip) {
      tip.textContent = named
        ? "ابعت طلب باقة " + state.package
        : "كلم الكوتش";
    }
  }

  /** Called by the package step whenever the choice changes. */
  function set(selection) {
    var next = selection || {};
    state = {
      package: String(next.package || "").trim(),
      duration: String(next.duration || "").trim(),
      total: String(next.total || "").trim(),
      key: String(next.key || "").trim()
    };
    paint();
  }

  function mount() {
    if (document.querySelector(".wa-fab")) return;
    fab = document.createElement("a");
    fab.className = "wa-fab";
    fab.target = "_blank";
    fab.rel = "noopener";
    fab.href = link();
    fab.innerHTML = '<i class="fa-brands fa-whatsapp" aria-hidden="true"></i>' +
      '<span class="wa-tip">كلم الكوتش</span>';
    document.body.appendChild(fab);
    paint();
    if (window.MutationObserver) {
      new MutationObserver(paint).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }
  }

  /** Reads ?package= and any preselected radio, so the button is right on first paint. */
  function readFromPage() {
    var form = document.getElementById("clientForm");
    if (!form) return;
    var pkg = form.querySelector('input[name="package"]:checked');
    if (!pkg) return;
    var duration = form.querySelector('input[name="duration"]:checked');
    var total = document.getElementById("sumTotal");
    set({
      package: pkg.value,
      duration: duration ? duration.value : "",
      total: total && total.textContent !== "—" ? total.textContent : "",
      key: pkg.dataset ? pkg.dataset.key : ""
    });
  }

  window.MJWhatsApp = {
    set: set,
    link: link,
    text: buildText,
    refresh: readFromPage
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { mount(); readFromPage(); });
  } else {
    mount();
    readFromPage();
  }
})();
