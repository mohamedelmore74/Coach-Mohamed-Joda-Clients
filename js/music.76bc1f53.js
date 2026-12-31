/* ============================================================
   Background music — four tracks in a fixed order, never shuffled.
   Nothing loads until the visitor taps the note: the first track is
   fetched then, and each following track only when the one before it
   is nearly over. The joins are crossfaded, and the levels are matched
   so nothing jumps between tracks.
   If a track cannot load it is skipped; if none can, the button goes.
   ============================================================ */
(function () {
  "use strict";

  var PLAYLIST = [
    "assets/audio/mj-ambient-lite.mp3",
    "assets/audio/calm-pad.mp3",
    "assets/audio/satie-gymnopedie3.mp3",
    "assets/audio/chopin-nocturne.mp3"
  ];
  var KEY = "mj_music";
  var LEVEL = 0.35;
  var FADE_MS = 2000;
  var FADE_STEP = 60;

  var index = 0;
  var playing = false;
  var dead = false;
  var fading = null;
  var waiting = false;

  function makeAudio() {
    var el = document.createElement("audio");
    el.preload = "none";
    el.setAttribute("playsinline", "");
    el.style.display = "none";
    document.body.appendChild(el);
    return el;
  }

  var a = makeAudio();
  var b = makeAudio();
  var current = a;
  var next = b;

  var button = document.createElement("button");
  button.type = "button";
  button.className = "music-btn";
  button.setAttribute("aria-pressed", "false");
  button.setAttribute("aria-label", "تشغيل الموسيقى الهادية");
  button.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>' +
    '<span class="music-slash" aria-hidden="true"></span>';

  var userPaused = false;
  var autoTried = false;

  function storedValue() {
    try { return window.localStorage.getItem(KEY); } catch (error) { return null; }
  }

  function remember(on) {
    try { window.localStorage.setItem(KEY, on ? "on" : "off"); } catch (error) { /* private mode */ }
  }

  function wanted() {
    try { return window.localStorage.getItem(KEY) === "on"; } catch (error) { return false; }
  }

  function starting(on) {
    button.classList.toggle("starting", !!on);
    if (on) button.setAttribute("aria-label", "جاري تشغيل الموسيقى");
  }

  function paint(on) {
    button.classList.toggle("on", on);
    button.setAttribute("aria-pressed", on ? "true" : "false");
    button.setAttribute("aria-label", on ? "إيقاف الموسيقى" : "تشغيل الموسيقى الهادية");
  }

  function fail() {
    if (dead) return;
    dead = true;
    stopFade();
    try { a.pause(); b.pause(); } catch (error) { /* nothing to stop */ }
    if (button.parentNode) button.parentNode.removeChild(button);
    remember(false);
  }

  function stopFade() {
    if (fading) { clearInterval(fading); fading = null; }
  }

  function fade(from, to, done) {
    stopFade();
    var steps = Math.max(1, Math.round(FADE_MS / FADE_STEP));
    var i = 0;
    var startFrom = from.volume;
    fading = setInterval(function () {
      i += 1;
      var t = i / steps;
      try {
        from.volume = Math.max(0, startFrom * (1 - t));
        if (to) to.volume = Math.min(LEVEL, LEVEL * t);
      } catch (error) { stopFade(); return; }
      if (i >= steps) {
        stopFade();
        if (done) done();
      }
    }, FADE_STEP);
  }

  /* a fresh track starts at zero and is lifted to the level; fade() only ever lowers */
  function rise(el) {
    stopFade();
    var steps = Math.max(1, Math.round(FADE_MS / FADE_STEP));
    var i = 0;
    fading = setInterval(function () {
      i += 1;
      var t = i / steps;
      try { el.volume = Math.min(LEVEL, LEVEL * t); } catch (error) { stopFade(); return; }
      if (i >= steps) stopFade();
    }, FADE_STEP);
  }

  function startTrack(el, at, onFail, instant) {
    if (el.getAttribute("src") !== PLAYLIST[at]) {
      el.src = PLAYLIST[at];
      el.loop = false;
      el.volume = 0;
    }
    el.preload = "auto";
    var attempt = el.play();
    if (attempt && attempt.catch) attempt.catch(onFail);
    // the first track is already in memory, so it comes up at full level with no wait
    if (instant) { try { el.volume = LEVEL; } catch (error) { /* ignored */ } } else { rise(el); }
  }

  function advance() {
    if (dead || !playing) return;
    var nextIndex = (index + 1) % PLAYLIST.length;
    next.src = PLAYLIST[nextIndex];
    next.volume = 0;
    var attempt = next.play();
    if (attempt && attempt.catch) {
      attempt.catch(function () {
        // skip a track that will not load, and try the one after it
        waiting = true;
        setTimeout(function () { waiting = false; index = nextIndex; advance(); }, 400);
      });
    }
    // crossfade: the outgoing track down, the incoming one up
    fade(current, next);
    var outgoing = current;
    current = next;
    next = outgoing;
    index = nextIndex;
    setTimeout(function () {
      try { outgoing.pause(); outgoing.removeAttribute("src"); outgoing.load(); } catch (error) { /* already gone */ }
    }, FADE_MS + 120);
  }

  function watch() {
    var el = current;
    if (!playing || dead || waiting) return;
    if (!el.duration || !isFinite(el.duration)) return;
    if (el.duration - el.currentTime <= FADE_MS / 1000 + 0.2) advance();
  }

  setInterval(watch, 400);

  current.addEventListener("playing", function () { starting(false); });
  next.addEventListener("playing", function () { starting(false); });

  current.addEventListener("error", function () {
    // the first track failing means nothing can play at all
    if (!playing) return;
    advance();
  });

  button.addEventListener("click", function () {
    if (dead) return;
    if (!playing) {
      playing = true;
      paint(true);
      remember(true);
      starting(true);
      if (!current.getAttribute("src")) {
        startTrack(current, index, function () { fail(); }, true);
      } else {
        var attempt = current.play();
        if (attempt && attempt.catch) attempt.catch(function () { fail(); });
        try { current.volume = LEVEL; } catch (error) { /* ignored */ }
      }
    } else {
      playing = false;
      userPaused = true;
      paint(false);
      remember(false);
      fade(current, null);
      setTimeout(function () {
        try { current.pause(); } catch (error) { /* nothing playing */ }
      }, 200);
    }
  });

  /* Browsers block sound before a real gesture, so the first tap, key or scroll starts it once.
     If the gesture is not enough (or the track fails), the listeners stay for the next one. */
  var GESTURES = ["pointerdown", "touchstart", "keydown", "scroll", "wheel"];

  function tryAutoStart() {
    if (dead || playing || userPaused || autoTried) return;
    if (storedValue() === "off") { detachGestures(); return; }
    autoTried = true;
    playing = true;
    paint(true);
    remember(true);
    starting(true);
    if (!current.getAttribute("src")) {
      startTrack(current, index, function () { autoTried = false; playing = false; paint(false); starting(false); }, true);
    } else {
      var attempt = current.play();
      if (attempt && attempt.catch) {
        attempt.catch(function () { autoTried = false; playing = false; paint(false); });
      }
      try { current.volume = LEVEL; } catch (error) { /* ignored */ }
    }
    setTimeout(function () { if (playing) detachGestures(); }, 1200);
  }

  function onGesture(event) {
    if (button.contains(event.target)) { detachGestures(); return; }
    tryAutoStart();
  }

  function attachGestures() {
    GESTURES.forEach(function (name) {
      window.addEventListener(name, onGesture, { passive: true });
    });
  }

  function detachGestures() {
    GESTURES.forEach(function (name) {
      window.removeEventListener(name, onGesture, { passive: true });
    });
  }

  function mount() {
    document.body.appendChild(button);
    paint(false);
    if (storedValue() !== "off") attachGestures();
    // the first track rides along with the page so a tap has nothing to wait for
    current.preload = "auto";
    current.src = PLAYLIST[index];
    try { current.load(); } catch (error) { /* the tap will retry */ }
    if (wanted()) {
      playing = true;
      paint(true);
      startTrack(current, index, function () { paint(false); playing = false; }, true);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();
