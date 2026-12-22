/* ============================================================
   Counting — anonymous, aggregate only.
   No cookie, no id, no fingerprint, no per-person record: the
   server keeps one integer per day per event. Nothing here can
   tell one visitor from another, and nothing is stored in the
   browser.
   ============================================================ */
(function () {
  "use strict";

  var url = window.MJ_CONFIG && window.MJ_CONFIG.GOOGLE_SCRIPT_URL;
  if (!url) return;

  var page = (document.body && document.body.getAttribute("data-page")) || "";
  if (!page) {
    var file = (window.location.pathname || "").split("/").pop() || "index.html";
    page = file.replace(/\.html$/, "") || "index";
  }

  function send(event, step) {
    var body = JSON.stringify({ action: "track", event: event, page: page, step: step || "" });
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(url, new Blob([body], { type: "text/plain;charset=UTF-8" }));
        return;
      }
    } catch (error) { /* fall through to fetch */ }
    try {
      fetch(url, { method: "POST", mode: "no-cors", body: body, keepalive: true });
    } catch (error) { /* counting must never break the page */ }
  }

  send("view");

  /* the form's own step changes: js/app.js announces them */
  window.MJTrack = {
    step: function (number) { send("step", String(number)); },
    submit: function () { send("submit"); }
  };
})();
