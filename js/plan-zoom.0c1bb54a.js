/* ============================================================
   Plan proof: tap the frame, read the page at full size.
   The frame is a normal link to the image, so with no script the
   tap still opens the page; this only keeps the visitor on the site.
   ============================================================ */
(function () {
  "use strict";

  function boot() {
    var frame = document.querySelector(".pp-frame");
    if (!frame) return;

    var fullSrc = frame.getAttribute("href");
    var thumb = frame.querySelector("img");
    if (thumb && thumb.getAttribute("data-full")) fullSrc = thumb.getAttribute("data-full");

    var viewer = document.createElement("div");
    viewer.className = "pp-viewer";
    viewer.setAttribute("hidden", "");
    viewer.setAttribute("role", "dialog");
    viewer.setAttribute("aria-modal", "true");
    viewer.setAttribute("aria-label", "صفحة الخطة بالحجم الكامل");
    viewer.innerHTML =
      '<div class="pp-viewer-bar">' +
        '<button type="button" class="pp-close" aria-label="إغلاق">✕</button>' +
        '<span class="pp-viewer-note">نموذج توضيحي — اسحب الصفحة تشوفها كلها</span>' +
      "</div>" +
      '<img alt="صفحة من خطة التغذية" loading="eager" decoding="async">';
    document.body.appendChild(viewer);

    var img = viewer.querySelector("img");
    var closeBtn = viewer.querySelector(".pp-close");
    var lastFocus = null;

    function open(e) {
      if (e) e.preventDefault();
      lastFocus = document.activeElement;
      img.src = fullSrc;
      viewer.removeAttribute("hidden");
      document.body.classList.add("pp-locked");
      closeBtn.focus();
      viewer.scrollTop = 0;
      viewer.scrollLeft = viewer.scrollWidth;
    }

    function close() {
      viewer.setAttribute("hidden", "");
      document.body.classList.remove("pp-locked");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    frame.addEventListener("click", open);
    closeBtn.addEventListener("click", close);
    viewer.addEventListener("click", function (e) {
      if (e.target === viewer) close();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !viewer.hasAttribute("hidden")) close();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
