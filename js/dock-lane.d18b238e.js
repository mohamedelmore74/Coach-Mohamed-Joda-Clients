/* ============================================================
   The lane the floating controls sit in on a phone, and the room
   the page gives it.

   css/music.css draws the lane; this file puts the element on the
   page and reserves space for it. The space is measured from the
   controls themselves, never a guessed padding, so whatever the
   last element of a page is, it ends above them.
   ============================================================ */
(function () {
  "use strict";

  var LANE = "dock-lane";

  function lane() {
    var found = document.querySelector("." + LANE);
    if (found) return found;
    var el = document.createElement("div");
    el.className = LANE;
    el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);
    return el;
  }

  var BASE = null;

  function clear() {
    var vh = window.innerHeight || document.documentElement.clientHeight;
    if (BASE === null) {
      BASE = parseFloat(window.getComputedStyle(document.body).paddingBottom) || 0;
    }
    var reach = 0;
    var nodes = document.querySelectorAll(".dock-lane, .wa-fab, .music-btn, .home-fab");
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect();
      if (!r.height) continue;
      if (r.top < 0 || r.top > vh) continue;
      if (vh - r.top > reach) reach = vh - r.top;
    }
    if (!reach) return;
    var want = Math.max(BASE, Math.ceil(reach + 16));
    document.body.style.paddingBottom = want + "px";
  }

  var timer = null;
  function soon() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(clear, 120);
  }

  lane();
  clear();
  window.addEventListener("load", soon);
  window.addEventListener("resize", soon);
  window.addEventListener("orientationchange", soon);
  setTimeout(clear, 400);
  setTimeout(clear, 1400);
})();
