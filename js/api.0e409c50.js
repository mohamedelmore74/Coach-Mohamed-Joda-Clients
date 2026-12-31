window.MJApi = (() => {
  // Two ways to reach the same script: this site's own bridge (/api/gas) and,
  // if that is not there, the Apps Script URL itself. Apps Script answers a call
  // with a redirect to a second Google host; on some phones and networks that
  // second hop never lands, and the browser only sees a dead connection even
  // though the script already ran. The bridge does that hop server-side, so a
  // client's phone only has to reach this site.
  //
  // Which way a call goes:
  //   - small calls (lookup, portal, portalPicture, ...) go over the bridge
  //     first: one same-origin hop, nothing for a carrier to block.
  //   - a registration (with its photos) goes straight to Apps Script first:
  //     saving six photos to Drive takes longer than the bridge's own request
  //     may run, and the browser can wait longer than the serverless function.
  //     The bridge is still the fallback, and now fits: photos are shrunk in
  //     the browser before they are sent (js/upload.js).
  var BRIDGE = "/api/gas";
  /* The host refuses a request body over 4.5 MB with 413
     FUNCTION_PAYLOAD_TOO_LARGE before the bridge function ever runs, so the
     bridge is only offered a body that comfortably fits. */
  var BRIDGE_MAX_BYTES = 3800000;
  var TIMEOUT_MS = 40000;
  var SUBMIT_TIMEOUT_MS = 45000;
  var RETRY_DELAYS = [900, 1800];

  function getEndpoint() {
    return ((window.MJ_CONFIG && window.MJ_CONFIG.GOOGLE_SCRIPT_URL) || "").trim();
  }

  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  /** One POST, one response, with a hard ceiling so a hung connection ends. */
  async function post(url, body, timeoutMs) {
    var controller = null;
    var timer = null;
    if (typeof AbortController === "function") {
      controller = new AbortController();
      timer = setTimeout(function () { controller.abort(); }, timeoutMs);
    }
    try {
      var response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: body,
        cache: "no-store",
        signal: controller ? controller.signal : undefined
      });
      var text = await response.text();
      return { response: response, text: text };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function readJson(hop) {
    if (!hop || !hop.response || !hop.response.ok) return null;
    try {
      var parsed = JSON.parse(hop.text);
      if (parsed && typeof parsed === "object") return parsed;
    } catch (error) {}
    return null;
  }

  /** One route, tried until it gives a real answer or runs out of attempts. */
  async function runRoute(route, direct, body, timeoutMs, attempts) {
    var url = route === "bridge" ? BRIDGE : direct;
    var lastError = null;
    for (var attempt = 0; attempt < attempts; attempt++) {
      var startedAt = Date.now();
      try {
        var hop = await post(url, body, timeoutMs);
        var result = readJson(hop);
        if (result) return { result: result };
        var status = hop && hop.response ? hop.response.status : 0;
        lastError = new Error("HTTP " + (status || "?"));
        lastError.status = status || 0;
        lastError.elapsed = Date.now() - startedAt;
        lastError.route = route;
        try { console.warn("[MJ] " + route + " attempt " + (attempt + 1) + " failed: HTTP " + (status || "?") + " in " + (Date.now() - startedAt) + "ms"); } catch (error) {}
        /* 413 means the body is too big for this route: asking again changes
           nothing, so hand it to the other one */
        if (status === 413) return { error: lastError, tooBig: true };
      } catch (error) {
        lastError = error;
        try { error.elapsed = Date.now() - startedAt; error.route = route; } catch (e2) {}
        try { console.warn("[MJ] " + route + " attempt " + (attempt + 1) + " threw: " + (error && error.message) + " in " + (Date.now() - startedAt) + "ms"); } catch (e3) {}
      }
      if (attempt < attempts - 1) await wait(RETRY_DELAYS[attempt] || 1800);
    }
    return { error: lastError };
  }

  /**
   * Ask the backend, whatever it takes. A real answer - including "the code is
   * wrong" - comes back as JSON and is never retried.
   */
  async function send(payload, options) {
    options = options || {};
    var direct = getEndpoint();
    if (!direct) {
      throw new Error("لم يتم ضبط رابط Google Apps Script في ملف config.js.");
    }

    var body = JSON.stringify(payload);
    var fitsBridge = body.length <= BRIDGE_MAX_BYTES;
    var order = options.preferDirect ? ["direct", "bridge"] : ["bridge", "direct"];
    if (!fitsBridge) {
      order = order.filter(function (route) { return route !== "bridge"; });
    }

    var lastError = null;
    for (var i = 0; i < order.length; i++) {
      var route = order[i];
      /* the bridge is the route phones actually use: give it two retries with
         backoff, so a slow mobile connection is not read as a failure */
      var attempts = route === "bridge" ? 3 : (route === "direct" && !options.preferDirect ? 2 : 1);
      var tried = await runRoute(route, direct, body, route === "bridge" ? TIMEOUT_MS : (options.preferDirect ? SUBMIT_TIMEOUT_MS : TIMEOUT_MS), attempts);
      if (tried.result) {
        try { console.info("[MJ] " + (payload.action || "submit") + " sent via " + route + ", " + body.length + " bytes"); } catch (error) {}
        return tried.result;
      }
      if (tried.error) lastError = tried.error;
    }

    if (!fitsBridge) {
      throw new Error("البيانات كبيرة على الإرسال. جرب تختار صور أصغر.");
    }
    throw lastError || new Error("تعذر الاتصال بالسيرفر.");
  }

  async function submit(payload) {
    if (window.MJ_CONFIG && window.MJ_CONFIG.SUBMISSIONS_OPEN === false) {
      return { ok: false, closed: true, message: "التسجيل مش مفتوح دلوقتي." };
    }
    var result = await send(payload, { preferDirect: true });
    if (result.ok === false) {
      throw new Error(result.message || "تعذر إرسال البيانات.");
    }
    return result;
  }

  async function lookup(code) {
    var result = await send({ action: "lookup", code: code });
    if (result.ok === false) {
      throw new Error(result.message || "تعذر التحقق من الكود.");
    }
    return result;
  }

  async function call(payload) {
    return send(payload);
  }

  /** Open one client's portal. The server decides what comes back. */
  function portal(code) {
    return call({ action: "portal", code: code });
  }

  /** The picture we made for this client (portrait) or his InBody scan, as bytes. */
  function portalPicture(code, kind) {
    return call({ action: "portalPicture", code: code, kind: kind || "portrait" });
  }

  /** Fetch one file's bytes. The server checks that the code owns the file. */
  function portalFile(code, fileId) {
    return call({ action: "portalFile", code: code, fileId: fileId });
  }

  return { submit, lookup, call, portal, portalFile, portalPicture };
})();
