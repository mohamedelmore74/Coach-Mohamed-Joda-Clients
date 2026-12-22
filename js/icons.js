/* ============================================================
   Icons — one drawn set, injected once, used everywhere.
   Markup stays readable:  <i class="ic" data-ic="scale"></i>
   Nothing here loads a font or a picture; every icon is a path.
   ============================================================ */
(function () {
  "use strict";

  var PATHS = {
    /* people and clients */
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.4 20c0-3 2.5-5.2 5.6-5.2S14.6 17 14.6 20"/><path d="M16 5.4a3 3 0 0 1 0 5.6"/><path d="M17.6 14.9c1.9.7 3.2 2.4 3.2 4.6"/>',
    person: '<circle cx="12" cy="8" r="3.4"/><path d="M5.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/>',

    /* nutrition and training */
    salad: '<path d="M3.6 11.6h16.8a8.4 8.4 0 0 1-16.8 0Z"/><path d="M9 8.8c0-1.6 1-2.7 2.4-3.4"/><path d="M12.7 8.8c1.5-.7 2.7-1.7 3.1-3.2"/><path d="M8 20.4h8"/>',
    dumbbell: '<path d="M6.6 8.6v6.8M4 10v4M17.4 8.6v6.8M20 10v4M6.6 12h10.8"/>',
    wave: '<path d="M2.5 14.6c2 0 2.6-2 4.5-2s2.5 2 4.5 2 2.6-2 4.5-2 2.5 2 4.5 2"/><path d="M2.5 18.6c2 0 2.6-2 4.5-2s2.5 2 4.5 2 2.6-2 4.5-2 2.5 2 4.5 2"/><circle cx="16.2" cy="6.4" r="2.2"/>',
    award: '<circle cx="12" cy="9" r="5"/><path d="m8.9 13.6-1.3 6.1L12 17.6l4.4 2.1-1.3-6.1"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.6"/><circle cx="12" cy="12" r="0.9"/>',
    scale: '<rect x="3.5" y="4.4" width="17" height="15.2" rx="3"/><path d="M8.2 9.6a4 4 0 0 1 7.6 0"/><path d="M12 9.6v2.3"/>',
    ruler: '<rect x="2.8" y="8.6" width="18.4" height="6.8" rx="1.6"/><path d="M7 8.6v3M11 8.6v3M15 8.6v3M19 8.6v3"/>',

    /* the portal and its files */
    file: '<path d="M14 3.6H7.6A1.6 1.6 0 0 0 6 5.2v13.6a1.6 1.6 0 0 0 1.6 1.6h8.8a1.6 1.6 0 0 0 1.6-1.6V7.6Z"/><path d="M14 3.6v4h4"/><path d="M9 12.6h6M9 16h4"/>',
    chart: '<path d="M4 19.6V4.4M4 19.6h16"/><path d="m7 15 3.5-4 3 2.4L19 7"/>',
    lock: '<rect x="4.5" y="10.4" width="15" height="9.6" rx="2.4"/><path d="M8 10.4V8a4 4 0 0 1 8 0v2.4"/><circle cx="12" cy="15.2" r="1.1"/>',
    shield: '<path d="M12 3.5 19 6v6c0 4-3 7-7 8.5C8 19 5 16 5 12V6Z"/><path d="m9 12 2.2 2.2L15.6 10"/>',
    camera: '<path d="M3.6 8.6h3.1l1.4-2h7.8l1.4 2h3.1v10.8H3.6Z"/><circle cx="12" cy="13.6" r="3.3"/>',

    /* contact and rhythm */
    chat: '<path d="M20.4 12c0 3.9-3.8 7-8.4 7-1 0-2-.1-2.9-.4L4.5 20l1.3-3.4A6.6 6.6 0 0 1 3.6 12c0-3.9 3.8-7 8.4-7s8.4 3.1 8.4 7Z"/>',
    phone: '<path d="M8.2 3.9 6 4.7c-1 .4-1.5 1.4-1.3 2.4.9 5.6 5.1 9.8 10.7 10.7 1 .2 2-.3 2.4-1.3l.8-2.2-3.6-1.6-1.2 1.6a11.2 11.2 0 0 1-3.6-3.6l1.6-1.2Z"/>',
    video: '<rect x="2.8" y="6.5" width="12.4" height="11" rx="2.6"/><path d="m15.2 12 6-3.2v6.4Z"/>',
    calendar: '<rect x="3.5" y="5.6" width="17" height="14.8" rx="2.5"/><path d="M3.5 10h17M8 3.5v4M16 3.5v4"/>',
    clock: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.4V12l3.2 2.1"/>',

    /* extras */
    heart: '<path d="M12 20s-7.6-4.4-7.6-9.3A4.3 4.3 0 0 1 12 8a4.3 4.3 0 0 1 7.6 2.7C19.6 15.6 12 20 12 20Z"/>',
    money: '<rect x="2.8" y="6.6" width="18.4" height="10.8" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.6v4.8M18 9.6v4.8"/>',
    cup: '<path d="M4.6 8.2h10.8v5.9a5.4 5.4 0 0 1-10.8 0Z"/><path d="M15.4 9.6h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M4 20.2h12.6"/>',
    book: '<path d="M4.2 5.6A2.1 2.1 0 0 1 6.3 3.5H19v15H6.3a2.1 2.1 0 0 0-2.1 2.1Z"/><path d="M4.2 18.6A2.1 2.1 0 0 1 6.3 16.5H19"/>',
    spark: '<path d="m12 3.6 1.7 5.6 5.6 1.7-5.6 1.7L12 18.2l-1.7-5.6-5.6-1.7 5.6-1.7Z"/>',
    star: '<path d="m12 3.7 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.8Z"/>',
    check: '<path d="m4.8 12.6 4.5 4.5L19.4 6.6"/>',
    /* solid weight for the four cards on the welcome screen */
    usersSolid: '<circle cx="9.3" cy="7.5" r="3.5"/><path d="M9.3 13.1c-3.5 0-6.3 2.3-6.3 5.4 0 .6.5 1.1 1.1 1.1h10.4c.6 0 1.1-.5 1.1-1.1 0-3.1-2.8-5.4-6.3-5.4Z"/><circle cx="17.3" cy="8.6" r="2.6"/><path d="M17.3 12.9c2.4 0 4.3 1.9 4.3 4.3 0 .6-.5 1-1 1h-3.4c.2-.7.3-1.4.3-2.1 0-1.2-.1-2.3-.2-3.2Z"/>',
    saladSolid: '<path d="M12.6 3.2c1.2-.6 2.7-.3 3.6.7-.9 1.1-2.5 1.3-3.6-.7Z"/><path d="M11.4 5.2c.9 0 1.8.3 2.4.8-.7 1-1.9 1.5-3.1 1.5-1.2 0-2.2-.5-2.8-1.3 1-.6 2.2-1 3.5-1Z"/><path d="M3.4 10.9h17.2c0 4.8-3.8 8.6-8.6 8.6S3.4 15.7 3.4 10.9Z"/><path d="M2.6 21.2h18.8a1 1 0 0 1 0 2H2.6a1 1 0 0 1 0-2Z"/>',
    waveSolid: '<circle cx="16.3" cy="6" r="2.4"/><path d="M2 12.9c1.7 0 2.6-1.5 4.6-1.5s3 1.5 4.6 1.5 2.6-1.5 4.6-1.5 3 1.5 4.6 1.5v2.3c-1.7 0-2.6-1.5-4.6-1.5s-3 1.5-4.6 1.5-2.6-1.5-4.6-1.5-3 1.5-4.6 1.5Z"/><path d="M2 18.2c1.7 0 2.6-1.5 4.6-1.5s3 1.5 4.6 1.5 2.6-1.5 4.6-1.5 3 1.5 4.6 1.5v2.3c-1.7 0-2.6-1.5-4.6-1.5s-3 1.5-4.6 1.5-2.6-1.5-4.6-1.5-3 1.5-4.6 1.5Z"/>',
    calendarSolid: '<path d="M8.1 2.4c.7 0 1.3.6 1.3 1.3v1h5.2v-1a1.3 1.3 0 0 1 2.6 0v1h.9A2.9 2.9 0 0 1 21 7.6v1.1H3V7.6a2.9 2.9 0 0 1 2.9-2.9h.9v-1c0-.7.6-1.3 1.3-1.3Z"/><path d="M21 10.8v8.3A2.9 2.9 0 0 1 18.1 22H5.9A2.9 2.9 0 0 1 3 19.1v-8.3Z"/>',
    mobile: '<rect x="7.4" y="2.8" width="9.2" height="18.4" rx="2.3"/><path d="M10.6 18.6h2.8"/>'
  };

  function spriteMarkup() {
    var symbols = Object.keys(PATHS).map(function (name) {
      return '<symbol id="i-' + name + '" viewBox="0 0 24 24">' + PATHS[name] + "</symbol>";
    }).join("");
    return '<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false">' +
      symbols + "</svg>";
  }

  function refresh(root) {
    var scope = root || document;
    var slots = scope.querySelectorAll("[data-ic]");
    for (var i = 0; i < slots.length; i++) {
      var slot = slots[i];
      if (slot.getAttribute("data-filled") === "1") continue;
      var name = slot.getAttribute("data-ic");
      if (!PATHS[name]) continue;
      slot.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
      slot.setAttribute("data-filled", "1");
    }
  }

  function boot() {
    if (!document.getElementById("mj-icon-sprite")) {
      var holder = document.createElement("div");
      holder.id = "mj-icon-sprite";
      holder.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
      holder.innerHTML = spriteMarkup();
      document.body.insertBefore(holder, document.body.firstChild);
    }
    refresh(document);
    /* the form and the portal draw some blocks after load; fill those too */
    setTimeout(function () { refresh(document); }, 400);
    setTimeout(function () { refresh(document); }, 1500);
  }

  window.MJIcons = { refresh: refresh, names: Object.keys(PATHS) };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
