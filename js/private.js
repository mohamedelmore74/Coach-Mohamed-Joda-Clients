/**
 * The private page. The browser holds no secret: the code goes to the server,
 * the server answers with the payload key only when the code is right, and the
 * key opens the file that holds the words.
 */
(function () {
  "use strict";

  var API_URL = "/api/private";
  var PAYLOAD_URL = "/private/payload.dc06793f.bin";
  var CODE_KEY = "pv.code";
  var START_KEY = "pv.started";
  var READ_KEY = "pv.read";

  var boot = document.getElementById("boot");
  var gate = document.getElementById("gate");
  var gateForm = document.getElementById("gateForm");
  var gateInput = document.getElementById("gateInput");
  var gateBtn = document.getElementById("gateBtn");
  var gateMsg = document.getElementById("gateMsg");
  var experience = document.getElementById("experience");
  var heroKicker = document.getElementById("heroKicker");
  var heroName = document.getElementById("heroName");
  var poem = document.getElementById("poem");
  var skyKicker = document.getElementById("skyKicker");
  var skyPrompt = document.getElementById("skyPrompt");
  var starRing = document.getElementById("starRing");
  var starCounter = document.getElementById("starCounter");
  var starCard = document.getElementById("starCard");
  var songBtn = document.getElementById("songBtn");
  var songTitle = document.getElementById("songTitle");
  var songNote = document.getElementById("songNote");
  var songFrame = document.getElementById("songFrame");
  var songClose = document.getElementById("songClose");
  var ambientBtn = document.getElementById("ambientBtn");
  var ambientLabel = document.getElementById("ambientLabel");
  var ambientAudio = document.getElementById("ambientAudio");
  var quiet = document.getElementById("quiet");
  var quietMsg = document.getElementById("quietMsg");
  var footClosing = document.getElementById("footClosing");
  var footSign = document.getElementById("footSign");
  var portrait = document.getElementById("portrait");
  var portraitImg = document.getElementById("portraitImg");

  var BUILD = "private 2.3.0";
  try {
    document.documentElement.setAttribute("data-build", BUILD);
    if (window.console && console.info) console.info("[MJ] " + BUILD);
  } catch (error) { /* nothing to say */ }

  function tech(text) {
    var node = document.getElementById("gateTech");
    if (!node) return;
    node.textContent = text || "";
  }

  function paintStamp() {
    var stamp = document.getElementById("buildStamp");
    if (stamp) stamp.textContent = BUILD;
  }

  var content = null;
  var busy = false;
  var songOn = false;
  var songTried = false;

  /* ---------- helpers ---------- */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function readStore(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) { return fallback; }
  }

  function writeStore(key, value) {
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
    for (var i = 0; i < out.length; i += 1) out[i] = parseInt(clean.substr(i * 2, 2), 16);
    return out;
  }

  // Today where she is, in Cairo, not where the server is.
  function cairoDay(offsetDays) {
    var date = new Date(Date.now() + (offsetDays || 0) * 86400000);
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Cairo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(date);
    } catch (error) {
      return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
      ].join("-");
    }
  }

  function dayNumber(stamp) {
    var parts = String(stamp || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return 0;
    return Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000;
  }

  function showOnly(node) {
    [boot, gate, experience].forEach(function (section) {
      if (section) section.hidden = section !== node;
    });
  }

  function paintSky() {
    var sky = document.getElementById("sky");
    if (!sky) return;
    var count = window.innerWidth < 520 ? 24 : 38;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < count; i += 1) {
      var dot = document.createElement("i");
      var size = Math.random() < 0.82 ? 1 : 2;
      dot.style.width = size + "px";
      dot.style.height = size + "px";
      dot.style.left = (Math.random() * 100).toFixed(2) + "%";
      dot.style.top = (Math.random() * 74).toFixed(2) + "%";
      dot.style.setProperty("--dur", (7 + Math.random() * 8).toFixed(1) + "s");
      dot.style.setProperty("--delay", (Math.random() * 6).toFixed(1) + "s");
      dot.style.opacity = (0.08 + Math.random() * 0.24).toFixed(2);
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
    gateSay("نتحقّق من الكود…");

    var startedAt = Date.now();
    try {
      var answer = await requestKey(typed);
      if (answer.status === 200 && answer.body.ok && answer.body.key) {
        var opened = await openPayload(answer.body.key);
        writeSession(CODE_KEY, typed);
        render(opened);
        return;
      }
      if (answer.status === 429) {
        gateSay("حاولتِ كثيرًا. انتظري قليلًا ثم أعيدي المحاولة.");
        tech(BUILD + " · " + ((Date.now() - startedAt) / 1000).toFixed(1) + "s · 429");
      }
      else if (answer.status === 401) {
        gateSay("الكود غير صحيح.");
        tech(BUILD + " · " + ((Date.now() - startedAt) / 1000).toFixed(1) + "s · 401");
      }
      else gateSay("تعذّر الفتح الآن. أعيدي المحاولة بعد قليل.");
    } catch (error) {
      gateSay("تعذّر الفتح الآن. أعيدي المحاولة بعد قليل.");
      tech(BUILD + " · " + ((Date.now() - startedAt) / 1000).toFixed(1) + "s · network");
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

    var key = await window.crypto.subtle.importKey(
      "raw", hexToBytes(keyHex), { name: "AES-GCM" }, false, ["decrypt"]
    );
    var plain = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12)
    );
    return JSON.parse(new TextDecoder("utf-8").decode(plain));
  }

  /* ---------- rendering ---------- */

  function render(data) {
    content = data;
    document.title = data.title || "حاجة خاصة";

    if (heroKicker) heroKicker.textContent = data.kicker || "";
    if (heroName) heroName.textContent = data.name || "";

    poem.replaceChildren();
    (Array.isArray(data.poem) ? data.poem : []).forEach(function (line) {
      if (line && line.trim()) poem.appendChild(el("p", null, line.trim()));
    });

    if (skyKicker) skyKicker.textContent = (data.sky && data.sky.kicker) || "";
    if (skyPrompt) skyPrompt.textContent = (data.sky && data.sky.prompt) || "";

    buildStars(Array.isArray(data.stars) ? data.stars : []);

    if (songTitle) songTitle.textContent = (data.song && data.song.title) || "";
    if (songNote) songNote.textContent = (data.song && data.song.note) || "";

    if (footClosing) footClosing.textContent = data.closing || "";
    if (footSign) footSign.textContent = data.signature || "";

    var photos = data.photos || {};
    if (portrait && portraitImg && photos.her) {
      portraitImg.src = photos.her;
      portraitImg.alt = "";
      portrait.hidden = false;
    }

    wireQuietStar(data.hiddenMessage || "");
    showOnly(experience);
    window.scrollTo({ top: 0, behavior: "auto" });
    if (!songTried) {
      songTried = true;
      window.setTimeout(startSong, 900);
    }
  }

  function earnedStars() {
    var started = readStore(START_KEY, "");
    var today = cairoDay(0);
    if (!started) {
      started = today;
      writeStore(START_KEY, started);
    }
    var days = Math.max(1, dayNumber(today) - dayNumber(started) + 1);
    return Math.max(0, days * 3);
  }

  function buildStars(lines) {
    if (!starRing) return;
    var total = lines.length;
    if (!total) return;
    var earned = Math.min(earnedStars(), total);
    var read = readStore(READ_KEY, []);
    starRing.replaceChildren();
    if (starCard) {
      starCard.hidden = true;
      starCard.textContent = "";
    }

    for (var i = 0; i < total; i += 1) {
      (function (index) {
        var angle = (-90 + index * (360 / total)) * (Math.PI / 180);
        var button = el("button", "star" + (index < earned ? " is-lit" : ""), index < earned ? "✦" : "✧");
        button.type = "button";
        button.style.left = (50 + 44 * Math.cos(angle)).toFixed(2) + "%";
        button.style.top = (50 + 38 * Math.sin(angle)).toFixed(2) + "%";
        button.setAttribute("aria-label", index < earned ? "نجمة مضاءة" : "نجمة لم تُفتح بعد");
        if (index >= earned) button.disabled = true;

        if (index < earned) {
          if (read.indexOf(index) !== -1) button.classList.add("is-read");
          button.addEventListener("click", function () {
            if (starCard && lines[index]) {
              starCard.textContent = lines[index];
              starCard.hidden = false;
            }
            button.classList.add("is-read");
            if (read.indexOf(index) === -1) {
              read.push(index);
              writeStore(READ_KEY, read);
            }
          });
        }
        starRing.appendChild(button);
      })(i);
    }

    if (starCounter) {
      var left = total - earned;
      starCounter.textContent = left > 0 ? "ثلاثٌ تنتظر الغد." : "";
    }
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

  /* ---------- music ---------- */

  function stopAmbient() {
    if (!ambientAudio) return;
    try { ambientAudio.pause(); } catch (error) { /* nothing playing */ }
    if (ambientBtn) ambientBtn.setAttribute("aria-pressed", "false");
  }

  /* The song opens at the start of the track. The
     page asks it to start there by itself; a browser that blocks sound on its
     own leaves the player sitting at that same second, and the first tap
     anywhere on the page starts it there too. Nothing ever starts at 0:00. */
  var SONG_START_SEC = 24;
  var songPlayer = null;
  var songApi = null;

  function loadSongApi() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (songApi) return songApi;
    songApi = new Promise(function (resolve, reject) {
      var prior = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (typeof prior === "function") { try { prior(); } catch (error) { /* theirs */ } }
        resolve();
      };
      var tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      tag.async = true;
      tag.onerror = function () { reject(new Error("api")); };
      document.head.appendChild(tag);
    });
    return songApi;
  }

  function playFromVerse() {
    if (!songPlayer) return;
    try {
      if (typeof songPlayer.seekTo === "function") songPlayer.seekTo(SONG_START_SEC, true);
      if (typeof songPlayer.playVideo === "function") songPlayer.playVideo();
    } catch (error) { /* the player keeps its own controls */ }
  }

  function startSong() {
    if (!songFrame) return;
    stopAmbient();
    songOn = true;
    if (songBtn) songBtn.hidden = true;
    songFrame.replaceChildren();
    var host = document.createElement("div");
    host.className = "song-host";
    songFrame.appendChild(host);
    songFrame.hidden = false;
    if (songClose) songClose.hidden = false;

    loadSongApi().then(function () {
      songPlayer = new window.YT.Player(host, {
        videoId: "YT4EQHuYEvk",
        playerVars: {
          start: SONG_START_SEC,
          autoplay: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          origin: window.location.origin
        },
        events: {
          onReady: function () { playFromVerse(); }
        }
      });
      /* a blocked autoplay is finished by the first real tap, at the same second */
      document.addEventListener("pointerdown", function once() {
        document.removeEventListener("pointerdown", once, true);
        playFromVerse();
      }, true);
    }).catch(function () {
      var frame = document.createElement("iframe");
      frame.title = "خليك جنبي — هيثم شاكر";
      frame.src = "https://www.youtube-nocookie.com/embed/YT4EQHuYEvk?autoplay=1&start=" + SONG_START_SEC + "&rel=0&modestbranding=1&playsinline=1";
      frame.allow = "autoplay; encrypted-media; picture-in-picture; web-share";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      if (host.parentNode) host.parentNode.replaceChild(frame, host);
    });
  }

  function closeSong() {
    if (!songFrame) return;
    if (songPlayer) {
      try { if (typeof songPlayer.destroy === "function") songPlayer.destroy(); } catch (error) { /* gone */ }
      songPlayer = null;
    }
    songFrame.replaceChildren();
    songFrame.hidden = true;
    songClose.hidden = true;
    songBtn.hidden = false;
    songOn = false;
  }

  function toggleAmbient() {
    if (!ambientAudio || !ambientBtn) return;
    if (songOn) closeSong();
    if (!ambientAudio.src) ambientAudio.src = "assets/audio/mj-ambient-lite.mp3";
    if (ambientAudio.paused) {
      ambientAudio.volume = 0.16;
      ambientAudio.play().then(function () {
        ambientBtn.setAttribute("aria-pressed", "true");
        if (ambientLabel) ambientLabel.textContent = "إيقاف الموسيقى الهادئة";
      }).catch(function () {
        ambientBtn.setAttribute("aria-pressed", "false");
      });
    } else {
      stopAmbient();
      if (ambientLabel) ambientLabel.textContent = "تشغيل الموسيقى الهادئة";
    }
  }

  /* ---------- boot ---------- */

  // Nothing decrypted stays behind when the tab is closed: drop the data and
  // empty the page. A back/forward restore (bfcache) keeps it, so she can
  // still go back to it inside the same tab.
  function forget() {
    content = null;
    [poem, starCard, quietMsg, heroName, heroKicker, footClosing, footSign].forEach(function (node) {
      if (node) node.replaceChildren();
    });
    [portraitImg].forEach(function (img) {
      if (img) img.removeAttribute("src");
    });
    if (starRing) starRing.replaceChildren();
  }

  function wireForget() {
    window.addEventListener("pagehide", function (event) {
      if (!event.persisted) forget();
    });
    window.addEventListener("beforeunload", forget);
  }

  function start() {
    paintStamp();
    paintSky();
    wireForget();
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
