(function () {
  "use strict";

  var form = document.getElementById("clientForm");
  var box = document.getElementById("payMethods");
  var amount = document.getElementById("payAmount");
  if (!form || !box) return;

  function flash(btn) {
    var original = btn.textContent;
    btn.textContent = "اتنسخ ✓";
    setTimeout(function () { btn.textContent = original; }, 1400);
  }

  function fallbackCopy(text) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); } catch (error) { /* ignore */ }
    document.body.removeChild(area);
  }

  function copy(text, btn) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { flash(btn); }, function () {
        fallbackCopy(text);
        flash(btn);
      });
      return;
    }
    fallbackCopy(text);
    flash(btn);
  }

  function render() {
    var methods = window.MJ_CONFIG.PAYMENT_METHODS || [];
    box.innerHTML = "";
    methods.forEach(function (method) {
      var row = document.createElement("div");
      row.className = "pay-method";

      var name = document.createElement("span");
      name.className = "pay-name";
      name.textContent = method.name;

      var value = document.createElement("b");
      value.className = "pay-value";
      value.dir = "ltr";
      value.textContent = method.value;

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pay-copy";
      btn.textContent = "نسخ";
      btn.setAttribute("aria-label", "انسخ " + method.name);
      btn.addEventListener("click", function () { copy(method.value, btn); });

      row.appendChild(name);
      row.appendChild(value);
      row.appendChild(btn);
      box.appendChild(row);
    });
    box.hidden = methods.length === 0;
  }

  function updateAmount() {
    if (!amount) return;
    var total = document.getElementById("sumTotal");
    var text = total ? String(total.textContent || "").trim() : "";
    amount.textContent = text && text !== "—" ? text + " جنيه" : "—";
  }

  render();
  updateAmount();
  function scheduleUpdate() {
    Promise.resolve().then(updateAmount);
  }

  form.addEventListener("change", scheduleUpdate);
  form.addEventListener("input", scheduleUpdate);
  document.addEventListener("click", function (event) {
    if (event.target.closest(".next-btn, .prev-btn")) Promise.resolve().then(updateAmount);
  });
})();
