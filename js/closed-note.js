/* ============================================================
   The same one-line closed notice on the pages that carry a
   «ابدأ التسجيل» button. It appears only while the flag says
   registration is closed, and vanishes by itself when it opens.
   ============================================================ */
(function () {
  "use strict";

  function note() {
    var p = document.createElement("p");
    p.className = "reg-note reg-note-inline";
    p.innerHTML = '<i class="fa-solid fa-circle-info" aria-hidden="true"></i>' +
      '<span>التسجيل مش مفتوح دلوقتي — هيفتح قريب إن شاء الله.</span>' +
      '<a href="https://wa.me/201069856507" target="_blank" rel="noopener">كلم الكوتش على WhatsApp</a>';
    return p;
  }

  function styles() {
    if (document.getElementById("reg-note-style")) return;
    var s = document.createElement("style");
    s.id = "reg-note-style";
    s.textContent =
      ".reg-note{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 10px;" +
      "width:fit-content;max-width:100%;margin:14px auto 0;padding:9px 16px;font-size:14px;line-height:1.7;" +
      "color:#e6dcc4;border:1px solid rgba(212,175,55,.26);border-radius:999px;background:rgba(212,175,55,.05)}" +
      ".reg-note i{color:#d4af37;font-size:13px}" +
      ".reg-note a{color:#d4af37;font-weight:700;text-decoration:none;white-space:nowrap}" +
      ".reg-note a:hover,.reg-note a:focus-visible{text-decoration:underline}" +
      ".soon{display:inline-block;margin-inline-start:7px;padding:1px 8px;border-radius:999px;font-size:11px;" +
      "font-weight:700;color:#d4af37;border:1px solid rgba(212,175,55,.45);background:rgba(212,175,55,.08);vertical-align:middle}";
    document.head.appendChild(s);
  }

  function run() {
    var cfg = window.MJ_CONFIG || {};
    if (cfg.SUBMISSIONS_OPEN !== false) return;
    var anchors = document.querySelectorAll("[data-closed-after]");
    if (!anchors.length) return;
    styles();
    Array.prototype.forEach.call(anchors, function (el) {
      if (el.nextElementSibling && el.nextElementSibling.classList.contains("reg-note")) return;
      el.parentNode.insertBefore(note(), el.nextSibling);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
})();
