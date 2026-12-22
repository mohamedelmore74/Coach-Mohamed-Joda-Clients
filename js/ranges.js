(function () {
  "use strict";

  var form = document.getElementById("clientForm");
  if (!form) return;

  var bodyFat = form.querySelector('input[name="bodyFat"]');
  var gender = form.querySelector('select[name="gender"]');
  if (!bodyFat || !gender) return;

  function sync() {
    if (gender.value === "أنثى") {
      bodyFat.min = "10";
      bodyFat.max = "65";
    } else if (gender.value === "ذكر") {
      bodyFat.min = "4";
      bodyFat.max = "60";
    } else {
      bodyFat.min = "4";
      bodyFat.max = "65";
    }
  }

  gender.addEventListener("change", sync);
  sync();
})();
