/* ============================================================
   حاسبة السعرات والماكروز
   Mifflin-St Jeor for BMR, an activity factor for TDEE, then a
   goal adjustment. Nothing leaves the browser; no data is stored.
   ============================================================ */
(function () {
  "use strict";

  var form = document.getElementById("calcForm");
  if (!form) return;

  var ACTIVITY = 0; // read from the select
  var out = {
    kcal: document.getElementById("calcKcal"),
    protein: document.getElementById("calcProtein"),
    carbs: document.getElementById("calcCarbs"),
    fat: document.getElementById("calcFat"),
    note: document.getElementById("calcNote"),
    panel: document.getElementById("calcResult"),
    error: document.getElementById("calcError"),
    whats: document.getElementById("calcWhats")
  };

  function val(id) {
    var el = document.getElementById(id);
    var n = parseFloat(el && el.value);
    return isFinite(n) ? n : null;
  }

  function radio(name) {
    var el = form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : null;
  }

  function round5(n) {
    return Math.round(n / 5) * 5;
  }

  function showError(text) {
    out.error.textContent = text;
    out.error.hidden = false;
    out.panel.hidden = true;
  }

  function clearError() {
    out.error.textContent = "";
    out.error.hidden = true;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    clearError();

    var age = val("cAge");
    var height = val("cHeight");
    var weight = val("cWeight");
    var sex = radio("sex");
    var goal = radio("goal");
    var activity = parseFloat(document.getElementById("cActivity").value);

    if (!age || age < 18 || age > 90) {
      showError("اكتب عمرك بين 18 و90 سنة.");
      return;
    }
    if (!height || height < 120 || height > 220) {
      showError("اكتب طولك بالسنتيمتر بين 120 و220.");
      return;
    }
    if (!weight || weight < 35 || weight > 250) {
      showError("اكتب وزنك بالكيلو بين 35 و250.");
      return;
    }
    if (!isFinite(activity)) activity = 1.375;

    // Mifflin-St Jeor
    var bmr = 10 * weight + 6.25 * height - 5 * age + (sex === "female" ? -161 : 5);
    var tdee = bmr * activity;

    var target = tdee;
    var note = "";
    if (goal === "loss") {
      target = tdee * 0.8;
      if (target < bmr) target = bmr;
      note = "ده عجز حوالي 20% تحت احتياجك، وده المعدل اللي بينزل من غير ما يحسّسك بالهبوط.";
    } else if (goal === "gain") {
      target = tdee * 1.1;
      note = "ده زيادة حوالي 10% فوق احتياجك، عشان تزود من غير ما تزوّد دهون كتير.";
    } else {
      note = "ده احتياجك اليومي اللي بيخلّي وزنك ثابت.";
    }

    var kcal = round5(target);
    var protein = Math.round(weight * 1.8);
    var fat = Math.round((kcal * 0.25) / 9);
    var carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));

    out.kcal.textContent = kcal;
    out.protein.textContent = protein;
    out.carbs.textContent = carbs;
    out.fat.textContent = fat;
    out.note.textContent = note + " الرقم تقديري، والكوتش بيظبّطه على قياساتك.";
    out.panel.hidden = false;

    if (out.whats) {
      var msg = "أهلاً كوتش محمد، حسبت احتياجي على الحاسبة في الموقع: " +
        kcal + " سعرة في اليوم — Protein " + protein + " جم، كارب " + carbs + " جم، دهون " + fat + " جم. " +
        "عايز أعرف إزاي أطبّقها.";
      out.whats.href = "https://wa.me/201069856507?text=" + encodeURIComponent(msg);
    }

    out.panel.scrollIntoView({ behavior: "smooth", block: "center" });
  });
})();
