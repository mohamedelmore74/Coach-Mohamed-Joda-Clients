/* ============================================================
   Counting — anonymous, aggregate only.
   No cookie, no id, no fingerprint, no per-person record: the
   server keeps one integer per day per event. Nothing here can
   tell one visitor from another, and nothing is stored in the
   browser except one flag that marks our own test visits.

   Our own visits: open any page once with ?mj_internal=1 and this
   browser is marked; every page it opens after that is sent with the
   mark so the sheet can tell them apart. The mark changes no number:
   the coach's totals count every visit, ours included.
   ?mj_internal=0 takes the mark off again.
   ============================================================ */
(function () {
  "use strict";

  var url = window.MJ_CONFIG && window.MJ_CONFIG.GOOGLE_SCRIPT_URL;
  if (!url) return;

  var KEY = "mj_internal";

  function internalFlag() {
    var fromUrl = "";
    var match = /[?&]mj_internal=([01])\b/.exec(window.location.search || "");
    if (match) fromUrl = match[1];
    try {
      if (fromUrl === "1") localStorage.setItem(KEY, "1");
      if (fromUrl === "0") localStorage.removeItem(KEY);
      return localStorage.getItem(KEY) === "1";
    } catch (error) {
      /* storage blocked: the URL still marks this one page */
      return fromUrl === "1";
    }
  }

  var internal = internalFlag();

  var page = (document.body && document.body.getAttribute("data-page")) || "";
  if (!page) {
    var file = (window.location.pathname || "").split("/").pop() || "index.html";
    page = file.replace(/\.html$/, "") || "index";
  }

  function send(event, step) {
    var payload = { action: "track", event: event, page: page, step: step || "" };
    if (internal) payload.internal = true;
    var body = JSON.stringify(payload);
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
    internal: internal,
    step: function (number) { send("step", String(number)); },
    submit: function () { send("submit"); }
  };
})();
