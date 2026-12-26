/**
 * The private page. The browser holds no secret: the code goes to the server,
 * the server answers with the payload key only when the code is right, and the
 * key opens the file that holds the letters and the photos.
 */
(function () {
  "use strict";

  var API_URL = "/api/private";
  var PAYLOAD_URL = "/private/payload.bin";
  var CODE_KEY = "kaber.code";
  var OPENED_KEY = "kaber.opened";
  var STAR_KEY = "kaber.stars";

  var boot = document.getElementById("boot");
  var gate = document.getElementById("gate");
  var gateForm = document.getElementById("gateForm");
  var gateInput = document.getElementById("gateInput");
  var gateBtn = document.getElementById("gateBtn");
  var gateMsg = document.getElementById("gateMsg");
  var experience = document.getElementById("experience");
  var expName = document.getElementById("expName");
  var expSubtitle = document.getElementById("expSubtitle");
  var expClosing = document.getElementById("expClosing");
  var expSignature = document.getElementById("expSignature");
  var chain = document.getElementById("chain");
  var songBtn = document.getElementById("songBtn");
  var songFrame = document.getElementById("songFrame");
  var songClose = document.getElementById("songClose");
  var ambientBtn = document.getElementById("ambientBtn");
  var ambientAudio = document.getElementById("ambientAudio");
  var quiet = document.getElementById("quiet");
  var quietMsg = document.getElementById("quietMsg");

  var data = null;
  var busy = false;
  var songOn = false;

  /* ---------- small helpers ---------- */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function readJson(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* private mode */ }
  }

  function readSession(key) {
    try { return window.sessionStorage.getItem(key) || ""; } catch (error) { return ""; }
  }

  function writeSession(key, value) {
    try { window.sessionStorage.setItem(key, value); } catch (error) { /* private mode */ }
  }

  function hexToBytes(hex) {
    var clean = String(hex || "").replace(/[^0-9a-fA-F]/g, "");
    if (clean.length % 2) throw new Error("KEY");
    var out = new Uint8Array(clean.length / 2);
    for (var i = 0; i < out.length; i += 1) {
      out[i] = parseInt(clean.substr(i * 2, 2), 16);
    }
    return out;
  }

  // Today where she is, not where the server is.
  function cairoToday() {
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Cairo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(new Date());
    } catch (error) {
      var now = new Date();
      return [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0")
      ].join("-");
    }
  }

  function showOnly(node) {
    [boot, gate, experience].forEach(function (section) {
      if (section) section.hidden = section !== node;
    });
  }

  /* ---------- background stars ---------- */

  function paintSky() {
    var sky = document.getElementById("sky");
    if (!sky) return;
    var count = window.innerWidth < 520 ? 26 : 42;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < count; i += 1) {
      var dot = document.createElement("i");
      var size = Math.random() < 0.8 ? 1 : 2;
      dot.style.width = size + "px";
      dot.style.height = size + "px";
      dot.style.left = (Math.random() * 100).toFixed(2) + "%";
      dot.style.top = (Math.random() * 78).toFixed(2) + "%";
      dot.style.setProperty("--dur", (7 + Math.random() * 8).toFixed(1) + "s");
      dot.style.setProperty("--delay", (Math.random() * 6).toFixed(1) + "s");
      dot.style.opacity = (0.1 + Math.random() * 0.25).toFixed(2);
      frag.appendChild(dot);
    }
    sky.replaceChildren(frag);
  }

  /* ---------- the gate ---------- */

  function gateSay(message) {
    if (gateMsg) gateMsg.textContent = message || "";
  }

  function requestKey(code) {
    return fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code }),
      cache: "no-store",
      credentials: "same-origin"
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (body) {
        return { status: response.status, body: body || {} };
      });
    });
  }

  async function unlock(code) {
    var typed = String(code || "").trim();
    if (!typed || busy) return;
    busy = true;
    if (gateBtn) gateBtn.disabled = true;
    gateSay("بنتأكد من الكود…");

    try {
      var answer = await requestKey(typed);
      if (answer.status === 200 && answer.body.ok && answer.body.key) {
        var content = await openPayload(answer.body.key);
        writeSession(CODE_KEY, typed);
        render(content);
        return;
      }
      if (answer.status === 429) {
        gateSay("حاولتي كتير. استني شوية وجربي تاني.");
      } else if (answer.status === 401) {
        gateSay("الكود مش صح.");
      } else {
        gateSay("مش قادر أفتح دلوقتي. جربي تاني بعد شوية.");
      }
    } catch (error) {
      gateSay("مش قادر أفتح دلوقتي. جربي تاني بعد شوية.");
    } finally {
      busy = false;
      if (gateBtn) gateBtn.disabled = false;
    }
  }

  async function openPayload(keyHex) {
    var response = await fetch(PAYLOAD_URL, { cache: "no-store" });
    if (!response.ok) throw new Error("PAYLOAD");
    var bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length < 30) throw new Error("PAYLOAD");

    var iv = bytes.slice(0, 12);
    var sealed = bytes.slice(12);
    var key = await window.crypto.subtle.importKey(
      "raw",
      hexToBytes(keyHex),
      { name: "AES-GCM" },
      false,
      ["decrypt"]
    );
    var plain = await window.crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, key, sealed);
    return JSON.parse(new TextDecoder("utf-8").decode(plain));
  }

  /* ---------- rendering ---------- */

  function render(content) {
    data = content;
    if (expName) expName.textContent = content.name || "";
    if (expSubtitle) expSubtitle.textContent = content.subtitle || "";
    if (expClosing) expClosing.textContent = content.closing || "";
    if (expSignature) expSignature.textContent = content.signature || "";
    document.title = content.title || "حاجة خاصة";

    var today = cairoToday();
    var opened = readJson(OPENED_KEY, []);
    var stars = readJson(STAR_KEY, {});
    var letters = Array.isArray(content.letters) ? content.letters : [];

    chain.replaceChildren();
    letters.forEach(function (letter, index) {
      chain.appendChild(buildLetter(letter, index, today, opened, stars));
    });

    showOnly(experience);
    wireQuietStar(content.hiddenMessage || "");
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function lockIcon() {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.6");
    svg.setAttribute("aria-hidden", "true");
    var rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", "5");
    rect.setAttribute("y", "11");
    rect.setAttribute("width", "14");
    rect.setAttribute("height", "9");
    rect.setAttribute("rx", "2");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M8 11V8a4 4 0 0 1 8 0v3");
    svg.appendChild(rect);
    svg.appendChild(path);
    return svg;
  }

  function buildLetter(letter, index, today, opened, stars) {
    var item = el("li", "letter");
    item.setAttribute("data-date", letter.date || "");
    item.style.animationDelay = Math.min(index * 0.12, 0.6) + "s";

    item.appendChild(el("span", "letter-date", letter.label || letter.date || ""));

    var isUnlocked = String(today) >= String(letter.date || "");
    var wasOpened = opened.indexOf(letter.date) !== -1;

    if (!isUnlocked) {
      item.classList.add("is-locked");
      var lockRow = el("p", "letter-lock");
      lockRow.appendChild(lockIcon());
      lockRow.appendChild(el("span", null, "لسه مقفولة"));
      item.appendChild(lockRow);
      return item;
    }

    if (wasOpened) item.classList.add("is-open");

    var lit = wasOpened ? 3 : Number(stars[letter.date] || 0);
    var starRow = el("div", "letter-stars");
    starRow.setAttribute("role", "group");
    starRow.setAttribute("aria-label", "تلات نجوم لرسالة " + (letter.label || ""));

    var lines = Array.isArray(letter.stars) ? letter.stars : [];
    var message = el("p", "star-line", "");
    message.hidden = true;
    message.setAttribute("role", "status");
    message.setAttribute("aria-live", "polite");

    for (var i = 0; i < 3; i += 1) {
      (function (position) {
        var button = el("button", "star" + (position < lit ? " is-lit" : ""), "✦");
        button.type = "button";
        button.setAttribute("aria-label", "نجمة " + (position + 1) + " من ٣");
        if (position < lit) button.setAttribute("aria-pressed", "true");
        button.addEventListener("click", function () {
          var count = Number(stars[letter.date] || 0);
          var alreadyOpen = item.classList.contains("is-open");
          if (!alreadyOpen) {
            if (position > count) return;
            if (position === count) {
              count += 1;
              stars[letter.date] = count;
              writeJson(STAR_KEY, stars);
            }
          }
          button.classList.add("is-lit");
          button.setAttribute("aria-pressed", "true");
          if (lines[position]) {
            message.textContent = lines[position];
            message.hidden = false;
          }
          var hintLine = item.querySelector(".letter-hint");
          if (hintLine) hintLine.remove();
          if (!alreadyOpen && count >= 3) openLetter(item, letter, opened);
        });
        starRow.appendChild(button);
      })(i);
    }

    item.appendChild(starRow);
    if (!wasOpened) item.appendChild(el("p", "letter-hint", "دوسي على التلات نجوم، والرسالة تفتح."));
    item.appendChild(message);

    if (wasOpened) appendBody(item, letter);
    return item;
  }

  function openLetter(item, letter, opened) {
    if (item.classList.contains("is-open")) return;
    item.classList.add("is-open");
    var hint = item.querySelector(".letter-hint");
    if (hint) hint.remove();
    appendBody(item, letter);

    if (opened.indexOf(letter.date) === -1) {
      opened.push(letter.date);
      writeJson(OPENED_KEY, opened);
    }
  }

  function appendBody(item, letter) {
    if (item.querySelector(".letter-body")) return;
    var body = el("div", "letter-body");
    String(letter.text || "").split(/\n{2,}/).forEach(function (block) {
      if (block.trim()) body.appendChild(el("p", null, block.trim()));
    });

    if (letter.photo && data && data.photos && data.photos[letter.photo]) {
      var figure = el("figure", "letter-photo");
      var img = document.createElement("img");
      img.src = data.photos[letter.photo];
      img.alt = letter.photoAlt || "";
      img.loading = "lazy";
      img.decoding = "async";
      figure.appendChild(img);
      body.appendChild(figure);
    }

    if (letter.nextLabel) {
      var next = el("p", "letter-next");
      next.appendChild(document.createTextNode("الرسالة اللي بعدها: "));
      next.appendChild(el("b", null, letter.nextLabel));
      body.appendChild(next);
    } else {
      body.appendChild(el("p", "letter-next", "مفيش رسالة بعد كده."));
    }

    item.appendChild(body);
  }

  /* ---------- hidden star ---------- */

  function wireQuietStar(text) {
    if (!quiet || !quietMsg || !text) return;
    var timer = null;
    var lastTouch = 0;

    function clear() {
      if (timer) window.clearTimeout(timer);
      timer = null;
    }

    function hold() {
      if (timer) return;
      timer = window.setTimeout(function () {
        quietMsg.textContent = text;
        quietMsg.hidden = false;
        quiet.classList.add("is-found");
      }, 3000);
    }

    quiet.addEventListener("touchstart", function (event) {
      lastTouch = Date.now();
      if (event.touches && event.touches.length > 1) return;
      hold();
    }, { passive: true });
    quiet.addEventListener("touchend", clear, { passive: true });
    quiet.addEventListener("touchcancel", clear, { passive: true });
    quiet.addEventListener("mousedown", function () {
      if (Date.now() - lastTouch < 900) return;
      hold();
    });
    quiet.addEventListener("mouseup", clear);
    quiet.addEventListener("mouseleave", clear);
    quiet.addEventListener("blur", clear);
    quiet.addEventListener("contextmenu", function (event) { event.preventDefault(); });
  }

  /* ---------- song and background music ---------- */

  function stopAmbient() {
    if (!ambientAudio) return;
    try { ambientAudio.pause(); } catch (error) { /* nothing playing */ }
    if (ambientBtn) ambientBtn.setAttribute("aria-pressed", "false");
  }

  function startSong() {
    if (!songFrame || songOn) return;
    stopAmbient();
    if (ambientBtn) ambientBtn.disabled = true;
    songOn = true;
    songBtn.hidden = true;
    songFrame.replaceChildren();
    var frame = document.createElement("iframe");
    frame.title = "خليك جنبي — هيثم شاكر";
    frame.src = "https://www.youtube-nocookie.com/embed/YT4EQHuYEvk?autoplay=1&start=238&rel=0&modestbranding=1&playsinline=1";
    frame.allow = "autoplay; encrypted-media; picture-in-picture; web-share";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.loading = "lazy";
    songFrame.appendChild(frame);
    songFrame.hidden = false;
    songClose.hidden = false;
  }

  function closeSong() {
    if (!songFrame) return;
    songFrame.replaceChildren();
    songFrame.hidden = true;
    songClose.hidden = true;
    songBtn.hidden = false;
    songOn = false;
    if (ambientBtn) ambientBtn.disabled = false;
  }

  function toggleAmbient() {
    if (!ambientAudio || !ambientBtn) return;
    if (!ambientAudio.src) ambientAudio.src = "assets/audio/mj-ambient-lite.mp3";
    if (ambientAudio.paused) {
      ambientAudio.volume = 0.16;
      ambientAudio.play().then(function () {
        ambientBtn.setAttribute("aria-pressed", "true");
      }).catch(function () {
        ambientBtn.setAttribute("aria-pressed", "false");
      });
    } else {
      stopAmbient();
    }
  }

  /* ---------- boot ---------- */

  function start() {
    paintSky();
    if (songBtn) songBtn.addEventListener("click", startSong);
    if (songClose) songClose.addEventListener("click", closeSong);
    if (ambientBtn) ambientBtn.addEventListener("click", toggleAmbient);
    if (gateForm) {
      gateForm.addEventListener("submit", function (event) {
        event.preventDefault();
        unlock(gateInput ? gateInput.value : "");
      });
    }

    var params = new URLSearchParams(window.location.search);
    var fromUrl = (params.get("c") || "").trim();
    var fromSession = readSession(CODE_KEY);

    if (fromUrl) {
      // The code is used once, then taken out of the address bar.
      try {
        var clean = new URL(window.location.href);
        clean.searchParams.delete("c");
        window.history.replaceState({}, "", clean.pathname + (clean.search || ""));
      } catch (error) { /* older browser */ }
      unlock(fromUrl);
      return;
    }

    if (fromSession) {
      unlock(fromSession);
      return;
    }

    showOnly(gate);
    if (gateInput) window.setTimeout(function () { gateInput.focus(); }, 300);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
