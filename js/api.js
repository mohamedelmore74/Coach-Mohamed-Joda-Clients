window.MJApi = (() => {
  function getEndpoint() {
    return window.MJ_CONFIG.GOOGLE_SCRIPT_URL.trim();
  }

  async function submit(payload) {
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

  return { submit };
})();
