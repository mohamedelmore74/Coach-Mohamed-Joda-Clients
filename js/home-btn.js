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
  /* ---------------------------------------------------------------
     Keep the fixed controls off the last line of the page.
     The old rule used a guessed padding (92px) and the two round
     buttons sat 96px up, so on a phone the end of a page could slide
     under them. Measure what is actually fixed on screen and give
     the body exactly that much room, every time the size changes.
     --------------------------------------------------------------- */
  var BASE_PAD = null;

  function clearFixed() {
    var vh = window.innerHeight || document.documentElement.clientHeight;
    if (BASE_PAD === null) {
      BASE_PAD = parseFloat(window.getComputedStyle(document.body).paddingBottom) || 0;
    }
    var reach = 0;
    var nodes = document.querySelectorAll(".wa-fab, .music-btn, .home-fab");
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect();
      if (!r.height) continue;
      if (r.top < 0 || r.top > vh) continue;
      reach = Math.max(reach, vh - r.top);
    }
    if (!reach) return;
    var want = Math.max(BASE_PAD, Math.ceil(reach + 16));
    document.body.style.paddingBottom = want + "px";
  }

  var timer = null;
  function soon() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(clearFixed, 120);
  }

  clearFixed();
  window.addEventListener("load", soon);
  window.addEventListener("resize", soon);
  window.addEventListener("orientationchange", soon);
  setTimeout(clearFixed, 400);
  setTimeout(clearFixed, 1400);
})();
