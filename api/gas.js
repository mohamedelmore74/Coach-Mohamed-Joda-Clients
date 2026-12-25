// Same-origin bridge to the Apps Script backend.
// The portal talks only to this site; this function talks to Google, follows the
// redirect Apps Script answers with, and hands the JSON back unchanged.
// Why it exists: some phones and carriers cannot complete the second hop to
// script.googleusercontent.com, so the browser saw a network error even though
// the script itself had run.

const SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbwrpShMOAfybCBbvfcrZXcquLs0BjZRYUNlLgF8oQ9osk3AyrA34t_do2YnXoEdayHpbA/exec";

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, code: "METHOD", message: "POST only." });
    return;
  }

  let raw = "";
  if (typeof req.body === "string") {
    raw = req.body;
  } else if (req.body && typeof req.body === "object") {
    raw = JSON.stringify(req.body);
  }
  if (!raw) {
    res.status(400).json({ ok: false, code: "EMPTY", message: "Empty request." });
    return;
  }

  try {
    const upstream = await fetch(SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: raw,
      redirect: "follow"
    });
    const text = await upstream.text();
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.status(upstream.ok ? 200 : 502).send(text);
  } catch (error) {
    res.status(502).json({ ok: false, code: "UPSTREAM", message: "تعذر الوصول للسيرفر." });
  }
};
