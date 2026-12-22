/* ============================================================
   The second half of the intake: sport and routine, health,
   measurements, photos and notes. It opens from the client
   portal, saves as the client types, and never asks again for
   anything already given at signup.
   ============================================================ */
(function () {
  "use strict";

  var pages = Array.prototype.slice.call(document.querySelectorAll(".page"));
  var formPages = pages.filter(function (p) { return p.dataset.step; });
  var form = document.getElementById("clientForm");
  var current = formPages[0];

  function byName(name) {
    return pages.filter(function (p) { return p.dataset.page === name; })[0];
  }

  function showPage(page) {
    if (!page) return;
    pages.forEach(function (p) { p.classList.toggle("active", p === page); });
    var step = Number(page.dataset.step);
    document.body.classList.toggle("in-form", Number.isInteger(step));
    var progress = document.querySelector(".progress-section");
    if (progress) progress.hidden = !Number.isInteger(step);
    if (Number.isInteger(step)) {
      current = page;
      var i = formPages.indexOf(page);
      if (window.MJUI) window.MJUI.setProgress(i, formPages.length);
      var sc = document.scrollingElement || document.documentElement;
      if (sc) sc.scrollTop = 0;
    }
    if (window.MJUI) window.MJUI.clearMessage();
  }

  function step(delta) {
    var i = formPages.indexOf(current);
    var next = formPages[i + delta];
    if (delta > 0 && window.MJValidation && !window.MJValidation.validateStep(current)) return;
    if (next) showPage(next);
  }

  function submit(event) {
    event.preventDefault();
    if (window.MJValidation && !window.MJValidation.validateStep(current)) return;
    window.MJState.save();
    if (!window.MJ_CONFIG || window.MJ_CONFIG.SUBMISSIONS_OPEN === false) {
      showPage(byName("closed"));
      return;
    }
    showPage(byName("loading"));
    // the open path posts the same payload the signup form sends
    var payload = { client: window.MJState.collect(), photos: null };
    window.MJApi.submit(payload).then(function (result) {
      window.MJState.clear();
      var code = (result && (result.clientCode || result.code)) || "";
      var out = document.getElementById("readyCode");
      if (out) out.textContent = code || "—";
      showPage(byName("ready"));
    }).catch(function (error) {
      var box = document.getElementById("errorText");
      if (box) box.textContent = error.message || "يرجى المحاولة مرة أخرى أو التواصل عبر WhatsApp.";
      showPage(byName("error"));
    });
  }

  function init() {
    if (window.MJState) window.MJState.restore();
    if (window.MJUpload) window.MJUpload.bind();
    form.addEventListener("click", function (event) {
      if (event.target.closest(".next-btn")) step(1);
      if (event.target.closest(".prev-btn")) step(-1);
    });
    form.addEventListener("submit", submit);
    if (window.MJState && window.MJState.bindAutoSave) {
      window.MJState.bindAutoSave(function () { /* saved on every keystroke */ });
    }
    showPage(formPages[0]);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
