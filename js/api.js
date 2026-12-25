window.MJApi = (() => {
  // Two ways to reach the same script: this site's own bridge (/api/gas) and,
  // if that is not there, the Apps Script URL itself. Apps Script answers a call
  // with a redirect to a second Google host; on some phones and networks that
  // second hop never lands, and the browser only sees a dead connection even
  // though the script already ran. The bridge does that hop server-side, so a
  // client's phone only has to reach this site.
  var BRIDGE = "/api/gas";
  var DIRECT_ATTEMPTS = 2;
  var TIMEOUT_MS = 25000;
  var RETRY_DELAYS = [900, 1800];

  function getEndpoint() {
    return ((window.MJ_CONFIG && window.MJ_CONFIG.GOOGLE_SCRIPT_URL) || "").trim();
  }

  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  /** One POST, one response, with a hard ceiling so a hung connection ends. */
  async function post(url, payload, timeoutMs) {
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
        body: JSON.stringify(payload),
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

  /**
   * Ask the backend, whatever it takes: the bridge first (a plain same-origin
   * call), then the script URL itself with a retry. A real answer - including
   * "the code is wrong" - comes back as JSON and is never retried.
   */
  async function send(payload) {
    var direct = getEndpoint();
    var lastError = null;

    if (!direct) {
      throw new Error("لم يتم ضبط رابط Google Apps Script في ملف config.js.");
    }

    try {
      var bridged = readJson(await post(BRIDGE, payload, TIMEOUT_MS));
      if (bridged) return bridged;
    } catch (error) {
      lastError = error;
    }

    for (var attempt = 0; attempt < DIRECT_ATTEMPTS; attempt++) {
      try {
        var hop = await post(direct, payload, TIMEOUT_MS);
        var result = readJson(hop);
        if (result) return result;
        lastError = new Error("HTTP " + (hop && hop.response ? hop.response.status : "?"));
      } catch (error) {
        lastError = error;
      }
      if (attempt < DIRECT_ATTEMPTS - 1) await wait(RETRY_DELAYS[attempt] || 1800);
    }

    throw lastError || new Error("تعذر الاتصال بالسيرفر.");
  }

  async function submit(payload) {
    if (window.MJ_CONFIG && window.MJ_CONFIG.SUBMISSIONS_OPEN === false) {
      return { ok: false, closed: true, message: "التسجيل مش مفتوح دلوقتي." };
    }
    var result = await send(payload);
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
