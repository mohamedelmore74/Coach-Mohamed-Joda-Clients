window.MJApi = (() => {
  function getEndpoint() {
    return window.MJ_CONFIG.GOOGLE_SCRIPT_URL.trim();
  }

  async function submit(payload) {
    if (window.MJ_CONFIG && window.MJ_CONFIG.SUBMISSIONS_OPEN === false) {
      return { ok: false, closed: true, message: "التسجيل مش مفتوح دلوقتي." };
    }
    const endpoint = getEndpoint();
    if (!endpoint) {
      throw new Error("لم يتم ضبط رابط Google Apps Script في ملف config.js.");
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    const text = await response.text();
    let result = {};
    try {
      result = JSON.parse(text);
    } catch (error) {
      result = { ok: response.ok, message: text };
    }

    if (!response.ok || result.ok === false) {
      throw new Error(result.message || "تعذر إرسال البيانات.");
    }

    return result;
  }

  async function lookup(code) {
    const endpoint = getEndpoint();
    if (!endpoint) {
      throw new Error("لم يتم ضبط رابط Google Apps Script في ملف config.js.");
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "lookup", code: code })
    });

    const text = await response.text();
    let result = {};
    try {
      result = JSON.parse(text);
    } catch (error) {
      result = { ok: response.ok, message: text };
    }

    if (!response.ok || result.ok === false) {
      throw new Error(result.message || "تعذر التحقق من الكود.");
    }

    return result;
  }

  async function call(payload) {
    const endpoint = getEndpoint();
    if (!endpoint) {
      throw new Error("لم يتم ضبط رابط Google Apps Script في ملف config.js.");
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    const text = await response.text();
    let result = {};
    try {
      result = JSON.parse(text);
    } catch (error) {
      result = { ok: false, code: "ERROR", message: "تعذر الاتصال بالسيرفر." };
    }

    if (!response.ok) {
      throw new Error(result.message || "تعذر الاتصال بالسيرفر.");
    }

    return result;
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
