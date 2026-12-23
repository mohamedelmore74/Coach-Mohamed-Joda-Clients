(function () {
  "use strict";

  var form = document.getElementById("clientForm");
  var page = document.getElementById("clientCodePage");
  if (!form || !page) return;

  var input = document.getElementById("clientCodeInput");
  var checkBtn = document.getElementById("codeCheckBtn");
  var nextBtn = document.getElementById("codeNextBtn");
  var msg = document.getElementById("codeMsg");
  var who = document.getElementById("codeWho");
  var nameOut = document.getElementById("codeName");
  var codeBlock = document.getElementById("codeBlock");
  var newInstead = document.getElementById("codeNewInstead");
  var lockedNote = document.getElementById("lockedNote");
  var planCurrent = document.getElementById("planCurrent");
  var planCurrentText = document.getElementById("planCurrentText");
  var lockedChips = document.getElementById("lockedChips");

  var LOCKED = ["fullName", "phone", "gender", "age", "height", "email"];
  var CHOICES = ["clientType", "goal", "package", "duration", "planColour"];

  var verified = null;
  var busy = false;

  function field(name) {
    return form.querySelector('[name="' + name + '"]');
  }

  function entry() {
    var checked = form.querySelector('input[name="entryType"]:checked');
    return checked ? checked.value : "";
  }

  function setEntry(value) {
    var radio = form.querySelector('input[name="entryType"][value="' + value + '"]');
    if (radio) radio.checked = true;
  }

  function say(text, kind) {
    if (!msg) return;
    msg.textContent = text || "";
    msg.className = "code-msg" + (kind ? " " + kind : "");
  }

  function setBusy(state) {
    busy = state;
    if (checkBtn) {
      checkBtn.disabled = state;
      checkBtn.textContent = state ? "بيتحقق" : (verified ? "تغيير" : "تحقق");
    }
    if (nextBtn) nextBtn.disabled = state;
  }

  function lockIdentity(client) {
    var any = false;
    LOCKED.forEach(function (name) {
      var el = field(name);
      if (!el) return;
      var value = client[name];
      if (value === undefined || value === null || value === "") return;
      el.value = value;
      el.disabled = true;
      el.setAttribute("readonly", "readonly");
      var group = el.closest(".form-group");
      if (group) group.classList.add("is-locked");
      any = true;
    });
    if (lockedNote) lockedNote.hidden = !any;
  }

  function unlockIdentity() {
    LOCKED.forEach(function (name) {
      var el = field(name);
      if (!el) return;
      el.disabled = false;
      el.removeAttribute("readonly");
      var group = el.closest(".form-group");
      if (group) group.classList.remove("is-locked");
    });
    if (lockedNote) lockedNote.hidden = true;
  }

  function setRadio(name, value) {
    if (!value) return false;
    var radios = form.querySelectorAll('input[name="' + name + '"]');
    for (var i = 0; i < radios.length; i++) {
      if (radios[i].value === value) {
        radios[i].checked = true;
        return true;
      }
    }
    return false;
  }

  function applyClient(client) {
    lockIdentity(client);
    setReturning(true);
    fillCurrentPlan(client);
    CHOICES.slice(0, 4).forEach(function (name) {
      setRadio(name, client[name]);
    });
    form.dispatchEvent(new Event("change", { bubbles: true }));
    if (setRadio("planColour", client.planColour)) {
      form.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (window.MJState) window.MJState.save();
  }

  /* The code reads YZ-A-274: two initials, the package letter, three digits,
     and 7 characters when two clients collide. Typed without dashes or in lower
     case it is the same code. 0 and 1 in the letters are read as O and I, and O
     and I in the digits are read as 0 and 1 - the same rule the server applies. */
  function normalizeCode(value) {
    var raw = String(value == null ? "" : value)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 7);
    var letters = raw.slice(0, 3).replace(/0/g, "O").replace(/1/g, "I");
    var digits = raw.slice(3).replace(/O/g, "0").replace(/I/g, "1");
    return letters + digits;
  }

  function formatCode(value) {
    var raw = normalizeCode(value);
    if (raw.length >= 6) return raw.slice(0, 2) + "-" + raw.slice(2, 3) + "-" + raw.slice(3);
    return raw;
  }

  async function verify() {
    var code = normalizeCode(input.value);
    if (!code) {
      say("اكتب الكود الأول.", "warn");
      return false;
    }
    input.value = formatCode(code);
    setBusy(true);
    say("بندور على كودك…", "");

    try {
      var result = await window.MJApi.lookup(code);
      if (result && result.found) {
        verified = result;
        applyClient(result.client || {});
        say("", "");
        if (who) who.hidden = false;
        if (nameOut) {
          nameOut.textContent = result.client && result.client.fullName
            ? "أهلاً بيك يا " + result.client.fullName
            : "أهلاً بيك تاني";
        }
        input.setAttribute("readonly", "readonly");
        setBusy(false);
        return true;
      }

      verified = null;
      if (who) who.hidden = true;
      say("الكود ده مش موجود عندنا. اتأكد منه، أو اضغط «مش لاقي كودك» وتكمّل كعميل جديد.", "bad");
      setBusy(false);
      return false;
    } catch (error) {
      verified = null;
      if (who) who.hidden = true;
      say("مش قادر أتحقق من الكود دلوقتي. تقدر تكمّل كعميل جديد، وهنظبط الكود مع الكوتش.", "warn");
      setBusy(false);
      return false;
    }
  }

  function resetCode() {
    verified = null;
    setReturning(false);
    unlockIdentity();
    if (who) who.hidden = true;
    input.removeAttribute("readonly");
    input.value = "";
    say("");
    setBusy(false);
    if (checkBtn) checkBtn.textContent = "تحقق";
  }

  function showCodeBlock(show) {
    if (!codeBlock) return;
    codeBlock.hidden = !show;
    if (show) {
      if (input) input.focus();
    } else {
      resetCode();
    }
  }

  function setReturning(on) {
    window.MJFlow = window.MJFlow || { returning: false };
    window.MJFlow.returning = Boolean(on);
    if (planCurrent) planCurrent.hidden = !on;
  }

  function fillCurrentPlan(client) {
    if (planCurrentText) {
      var pkg = client.package || "—";
      var dur = client.duration || "";
      planCurrentText.textContent = dur ? pkg + " — " + dur : pkg;
    }
    if (lockedChips) {
      lockedChips.innerHTML = "";
      [
        ["الاسم", client.fullName],
        ["الموبايل", client.phone],
        ["العمر", client.age],
        ["الطول", client.height ? client.height + " سم" : ""]
      ].forEach(function (pair) {
        if (!pair[1]) return;
        var chip = document.createElement("span");
        chip.className = "lock-chip";
        chip.innerHTML = '<i class="fa-solid fa-lock" aria-hidden="true"></i>';
        chip.appendChild(document.createTextNode(pair[0] + ": " + pair[1]));
        lockedChips.appendChild(chip);
      });
    }
  }

  function advance(target) {
    var to = target || "who";
    if (window.MJApp && window.MJApp.show) {
      window.MJApp.show(to);
    } else if (window.MJApp && window.MJApp.showStep) {
      window.MJApp.showStep(to === "who" ? 1 : 2);
    }
  }

  function goNext() {
    if (busy) return;

    if (entry() === "new") {
      setReturning(false);
      advance("who");
      return;
    }

    if (entry() === "returning") {
      var code = String(input.value || "").trim();
      if (!code) {
        say("اكتب كودك، أو اختار «عميل أول مرة» فوق.", "warn");
        return;
      }
      if (verified) {
        advance("packages");
        return;
      }
      verify().then(function (ok) {
        if (ok) advance("packages");
      });
      return;
    }

    say("اختار الأول: عميل أول مرة، ولا متابع معايا؟", "warn");
  }

  form.querySelectorAll('input[name="entryType"]').forEach(function (radio) {
    radio.addEventListener("change", function () {
      showCodeBlock(radio.value === "returning" && radio.checked);
    });
  });

  if (checkBtn) {
    checkBtn.addEventListener("click", function () {
      if (verified) {
        resetCode();
        if (input) input.focus();
      } else {
        verify();
      }
    });
  }

  if (nextBtn) nextBtn.addEventListener("click", goNext);

  if (newInstead) {
    newInstead.addEventListener("click", function () {
      setEntry("new");
      setReturning(false);
      showCodeBlock(false);
      advance("who");
    });
  }

  if (input) {
    input.addEventListener("input", function () {
      var formatted = formatCode(input.value);
      if (input.value !== formatted) input.value = formatted;
    });
    input.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        goNext();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var stored = normalizeCode(input && input.value);
    if (stored.length >= 6) {
      setEntry("returning");
      showCodeBlock(true);
      verify();
    } else {
      showCodeBlock(false);
      setBusy(false);
    }
  });
})();
