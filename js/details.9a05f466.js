/* ============================================================
   The second half of the intake: sport and routine, health,
   measurements, photos and notes. It opens from the client
   portal (and from the coach's link), saves as the client types,
   and never asks again for anything already given at signup.

   It opens with the client's own code (?code=XX-X-XXX): the code
   is checked with the same server call the signup form uses, the
   identity it returns rides along in hidden fields, and the answer
   is filed on that client's own record — not as a new client.
   ============================================================ */
(function () {
  "use strict";

  var pages = Array.prototype.slice.call(document.querySelectorAll(".page"));
  var formPages = pages.filter(function (p) { return p.dataset.step; });
  var form = document.getElementById("clientForm");
  var current = formPages[0];
  var DEMO = /[?&]demo=1\b/.test(window.location.search);
  var verified = false;

  var IDENTITY = ["fullName", "phone", "gender", "age", "height", "email",
    "clientType", "goal", "package", "duration", "planColour"];

  /* The code arrives in the address (?code=XX-X-XXX). It is kept in this tab's
     session only, and taken out of the address bar the moment it checks out, so
     it does not sit in the browser's history or in a link someone forwards. */
  var CODE_KEY = "mj_details_code";

  function rememberCode(code) {
    try {
      if (code) sessionStorage.setItem(CODE_KEY, code);
      else sessionStorage.removeItem(CODE_KEY);
    } catch (error) { /* the code still lives in the form */ }
  }

  function rememberedCode() {
    try { return sessionStorage.getItem(CODE_KEY) || ""; } catch (error) { return ""; }
  }

  function dropCodeFromAddress() {
    try {
      if (!window.location.search) return;
      history.replaceState(null, "", window.location.pathname + (window.location.hash || ""));
    } catch (error) { /* the code is still only in memory and in the form */ }
  }

  var codeBar = document.getElementById("codeBar");
  var codeInput = document.getElementById("detailsCode");
  var codeBtn = document.getElementById("detailsCodeBtn");
  var codeMsg = document.getElementById("detailsCodeMsg");
  var whoLine = document.getElementById("whoLine");

  function param(name) {
    var match = new RegExp("[?&]" + name + "=([^&]*)").exec(window.location.search || "");
    return match ? decodeURIComponent(match[1].replace(/\+/g, " ")) : "";
  }

  function byName(name) {
    return pages.filter(function (p) { return p.dataset.page === name; })[0];
  }

  function field(name) {
    return form.querySelector('input[name="' + name + '"]');
  }

  function setField(name, value) {
    var input = field(name);
    if (input) input.value = value == null ? "" : String(value);
  }

  function sayCode(text, kind) {
    if (!codeMsg) return;
    codeMsg.textContent = text || "";
    codeMsg.className = "codemsg" + (kind ? " " + kind : "");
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

  /* ---------- the code: whose file is this? ---------- */

  function showWho(code, name) {
    if (codeBar) codeBar.classList.add("done");
    if (!whoLine) return;
    whoLine.textContent = "";
    var lead = document.createElement("span");
    lead.textContent = "بتكمّل بيانات ";
    var who = document.createElement("b");
    who.textContent = name || "ملفك";
    var tag = document.createElement("b");
    tag.className = "who-code";
    tag.setAttribute("dir", "ltr");
    tag.textContent = code || "";
    whoLine.appendChild(lead);
    whoLine.appendChild(who);
    if (code) {
      whoLine.appendChild(document.createTextNode(" · "));
      whoLine.appendChild(tag);
    }
    whoLine.hidden = false;
  }

  function applyProfile(result) {
    var client = (result && result.client) || {};
    var code = (result && result.clientCode) || "";
    setField("clientCode", code);
    IDENTITY.forEach(function (name) { setField(name, client[name]); });
    verified = true;
    rememberCode(code);
    dropCodeFromAddress();
    showWho(code, client.fullName || "");
    sayCode("");
  }

  function verify(raw) {
    var code = String(raw == null ? "" : raw).trim().toUpperCase();
    if (!code) {
      sayCode("اكتب كودك الأول، وبعدها تكمّل بياناتك.", "warn");
      return;
    }
    if (DEMO) {
      applyProfile({
        found: true,
        clientCode: "TJ-A-482",
        client: { fullName: "عميل تجريبي", phone: "01000000482", gender: "male", age: "28",
          height: "176", email: "", clientType: "nutrition", goal: "fatloss",
          package: "انطلاقة", duration: "شهر", planColour: "gold" }
      });
      return;
    }
    if (codeBtn) { codeBtn.disabled = true; codeBtn.textContent = "بيتحقق"; }
    sayCode("بندور على كودك…");
    window.MJApi.lookup(code).then(function (result) {
      if (codeBtn) { codeBtn.disabled = false; codeBtn.textContent = "تحقق"; }
      if (!result || result.found === false) {
        sayCode((result && result.message) || "الكود مش صح. اتأكد منه، أو كلم الكوتش.", "bad");
        return;
      }
      applyProfile(result);
    }).catch(function (error) {
      if (codeBtn) { codeBtn.disabled = false; codeBtn.textContent = "تحقق"; }
      /* the server's own message is Arabic and useful; a dead connection
         arrives in English, and that one is replaced with plain Arabic */
      var said = String((error && error.message) || "");
      sayCode(/[\u0600-\u06FF]/.test(said) ? said : "مش قادر أوصل للسيرفر دلوقتي. جرب تاني بعد شوية.", "warn");
    });
  }

  /* ---------- moving through the form ---------- */

  function step(delta) {
    var i = formPages.indexOf(current);
    if (delta > 0 && !verified) {
      sayCode("اكتب كودك الأول عشان نعرف نكتب البيانات على ملفك.", "warn");
      if (codeInput && !codeBar.classList.contains("done")) codeInput.focus();
      var sc = document.scrollingElement || document.documentElement;
      if (sc) sc.scrollTop = 0;
      return;
    }
    var next = formPages[i + delta];
    if (delta > 0 && window.MJValidation && !window.MJValidation.validateStep(current)) return;
    if (next) showPage(next);
  }

  async function submit(event) {
    event.preventDefault();
    if (!verified) {
      showPage(formPages[0]);
      sayCode("اكتب كودك الأول عشان نعرف نكتب البيانات على ملفك.", "warn");
      if (codeInput) codeInput.focus();
      return;
    }
    if (window.MJValidation && !window.MJValidation.validateStep(current)) return;
    window.MJState.save();
    if (!window.MJ_CONFIG || window.MJ_CONFIG.SUBMISSIONS_OPEN === false) {
      showPage(byName("closed"));
      return;
    }
    showPage(byName("loading"));
    // the same payload the signup form sends, marked as a completion so the
    // server files it on this client's record instead of asking for payment
    var photos = {};
    try {
      photos = window.MJUpload ? await window.MJUpload.toPayload() : {};
    } catch (error) {
      var box0 = document.getElementById("errorText");
      if (box0) box0.textContent = "مش قادر أقرا الصور. جرب تختارها تاني.";
      showPage(byName("error"));
      return;
    }
    var payload = { client: window.MJState.collect(), photos: photos, mode: "details" };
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
    if (codeBtn) codeBtn.addEventListener("click", function () { verify(codeInput && codeInput.value); });
    if (codeInput) {
      codeInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
          event.preventDefault();
          verify(codeInput.value);
        }
      });
    }
    showPage(formPages[0]);
    var code = param("code") || param("clientCode");
    if (code) {
      verify(code);
    } else if (rememberedCode()) {
      /* the address was cleaned after the first check: this tab still knows him */
      verify(rememberedCode());
    } else if (codeInput) {
      codeInput.focus({ preventScroll: true });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
