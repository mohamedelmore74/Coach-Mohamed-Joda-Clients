(function () {
  "use strict";

  var PRICES = {
    start: { "شهر واحد": 699, "3 شهور": 1890, "6 شهور": 3570 },
    balance: { "شهر واحد": 1199, "3 شهور": 3240, "6 شهور": 6110 },
    transform: { "شهر واحد": 1599, "3 شهور": 4320, "6 شهور": 8150 }
  };

  var COLOUR_PACKAGES = { balance: true, transform: true };
  var DEFAULT_DURATION = "شهر واحد";

  var form = document.getElementById("clientForm");
  var page = document.getElementById("packagesPage");

  if (!form || !page) return;

  function checked(name) {
    return form.querySelector('input[name="' + name + '"]:checked');
  }

  function setText(id, text) {
    var node = document.getElementById(id);
    if (node) node.textContent = text;
  }

  function setValue(id, value) {
    var node = document.getElementById(id);
    if (node) node.value = value;
  }

  function updateDurationCards(pkgKey) {
    page.querySelectorAll(".dur-card").forEach(function (card) {
      var input = card.querySelector("input");
      var out = card.querySelector(".dur-total");
      if (!input || !out) return;
      var total = pkgKey && PRICES[pkgKey] ? PRICES[pkgKey][input.value] : null;
      out.textContent = total ? total + " جنيه" : "—";
    });
  }

  function toggleColourBlock(pkgKey) {
    var block = document.getElementById("pkgColourBlock");
    if (!block) return;
    // the colour choice is always on screen: locked, never hidden
    var open = Boolean(COLOUR_PACKAGES[pkgKey]);
    block.hidden = false;
    block.classList.toggle("locked", !open);
    block.querySelectorAll("input").forEach(function (input) {
      input.disabled = !open;
      if (!open) input.checked = false;
    });
    if (open && !block.querySelector("input:checked")) {
      var first = block.querySelector("input");
      if (first) first.checked = true;
    }
    var note = document.getElementById("colourLock");
    if (note) {
      var locked = !open && Boolean(pkgKey);
      note.hidden = !locked;
      if (locked && window.MJPackages) {
        var own = window.MJPackages.byKey(pkgKey);
        var target = window.MJPackages.owners("form.colour")[0];
        var text = window.MJPackages.note("form.colour") + ". لو عايز اللون، ";
        note.textContent = text;
        if (target) {
          var link = document.createElement("a");
          link.href = "https://wa.me/201069856507?text=" + encodeURIComponent(
            "أهلاً كوتش محمد، أنا على باقة " + (own ? own.name : "") + " وعايز أعرف تفاصيل الترقية لباقة " + target.name + "."
          );
          link.target = "_blank";
          link.rel = "noopener";
          link.textContent = "اسأل عن الترقية";
          note.appendChild(link);
        }
      }
    }
  }

  function update() {
    var pkg = checked("package");
    var pkgKey = pkg ? pkg.dataset.key : "";

    toggleColourBlock(pkgKey);
    updateDurationCards(pkgKey);

    var duration = checked("duration");
    var durationValue = duration ? duration.value : DEFAULT_DURATION;
    var colour = checked("planColour");

    var base = pkgKey && PRICES[pkgKey] ? PRICES[pkgKey][durationValue] : null;
    var total = base;

    setText("sumPackage", pkg ? pkg.value : "لسه ما اخترتش");
    setText("sumDuration", durationValue);
    setText("sumTotal", total === null ? "—" : String(total));

    var colourRow = document.getElementById("sumColourRow");
    if (colourRow) {
      colourRow.hidden = !colour;
      if (colour) setText("sumColour", colour.dataset.label || colour.value);
    }

    setValue("packagePrice", base === null ? "" : String(base));
    setValue("packageTotal", total === null ? "" : String(total));

    if (window.MJWhatsApp) {
      window.MJWhatsApp.set({
        package: pkg ? pkg.value : "",
        duration: durationValue,
        total: total === null ? "" : String(total),
        key: pkgKey
      });
    }

    if (window.MJState) window.MJState.save();
  }

  function applyRequestedPackage() {
    var requested = new URLSearchParams(window.location.search).get("package");
    if (!requested) return;
    var radio = form.querySelector('input[name="package"][data-key="' + requested + '"]');
    if (!radio) return;
    radio.checked = true;
    if (!checked("duration")) {
      var firstDuration = page.querySelector('input[name="duration"]');
      if (firstDuration) firstDuration.checked = true;
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    applyRequestedPackage();
    update();
    form.addEventListener("change", update);
    form.addEventListener("input", update);
  });
})();
