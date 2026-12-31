/* ============================================================
   A way back to the main page from anywhere, sitting with the
   music button and never over the content on a phone.
   ============================================================ */
(function () {
  "use strict";

  if (document.body.getAttribute("data-page") === "index") return;
  if (document.querySelector(".home-fab")) return;

  var a = document.createElement("a");
  a.className = "home-fab";
  a.href = "index.html";
  a.setAttribute("aria-label", "رجوع للقائمة الرئيسية");
  a.title = "رجوع للقائمة الرئيسية";
  a.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.8 20v-5.5h4.4V20"/></svg>';
  document.body.appendChild(a);
})();
