# MJ Smart Client System

Premium Arabic RTL client intake system for Coach Mohamed Joda.

## Features

- Multi-step Arabic RTL intake form
- Animated progress bar
- Dynamic swimmer-specific fields
- Required field validation
- Auto-save for text/select/radio answers
- Four body photo uploads with previews
- Review page before submission
- Loading, success, and error states
- Google Sheets storage
- Google Drive photo upload
- Optional Telegram Bot notification
- Static deployment support for Vercel, GitHub Pages, or any static host

## Project Structure

```text
MJ-Smart-Client-System/
  index.html
  css/
    style.css
  js/
    config.js
    navigation.js
    validation.js
    upload.js
    api.js
    ui.js
    app.js
  assets/
    logo.jpg
  apps-script/
    Code.gs
  vercel.json
  .env.example
```

## Frontend Setup

1. Open `js/config.js`.
2. Set `GOOGLE_SCRIPT_URL` to your deployed Google Apps Script Web App URL.
3. Keep all private keys and tokens out of frontend files.

Example:

```js
window.MJ_CONFIG = Object.freeze({
  GOOGLE_SCRIPT_URL: "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"
});
```

## Google Apps Script Setup

1. Create a Google Sheet.
2. Open `Extensions > Apps Script`.
3. Replace the default code with `apps-script/Code.gs`.
4. Create a Google Drive folder for uploaded client photos.
5. Copy the Drive folder ID from its URL.
6. In Apps Script, open `Project Settings > Script Properties`.
7. Add these properties:

```text
DRIVE_FOLDER_ID=your_google_drive_folder_id
TELEGRAM_BOT_TOKEN=optional_telegram_bot_token
TELEGRAM_CHAT_ID=optional_telegram_chat_id
```

Only `DRIVE_FOLDER_ID` is required. Telegram is skipped automatically if the Telegram properties are empty.

## Deploy Apps Script API

1. In Apps Script, click `Deploy > New deployment`.
2. Select `Web app`.
3. Set `Execute as` to `Me`.
4. Set access to the audience that should submit the form. For public client intake, choose `Anyone`.
5. Deploy and authorize requested Google permissions.
6. Copy the Web App URL.
7. Paste it into `js/config.js` as `GOOGLE_SCRIPT_URL`.

## Vercel Deployment

This is a static project, so no build step is required.

1. Push the project to GitHub.
2. Import the repository in Vercel.
3. Use the project root as the output directory.
4. Keep build command empty.
5. Deploy.

The included `vercel.json` adds static hosting headers and clean URL behavior.

## Local Testing

Because the project is static, you can open `index.html` directly in a browser for visual checks. For the full submission flow, configure `GOOGLE_SCRIPT_URL` first and test with a real Apps Script deployment.

Recommended checks before sharing with clients:

- Start button opens the form.
- Previous and next buttons move correctly.
- Progress bar updates on every step.
- Required fields block navigation when empty.
- Swimmer selection shows the swimmer-specific fields.
- Non-swimmer selection hides swimmer-specific fields.
- Four photos are required and show previews.
- Review page displays the entered data.
- Submit shows the loading page.
- Successful Apps Script response shows the success page and order number.
- Failed Apps Script response shows the error page.
- Layout works on mobile, tablet, and desktop.

## The two halves of the intake

- `index.html` is the signup: code, package, identity, sport, health, measurements, photos, payment. A successful submission issues the client code.
- `details.html` («كمّل بياناتك») is the second half on its own, for a client who registered but never finished. It opens with the client's code — `details?code=XX-X-XXX` — checks it with the same `lookup` call the signup form uses, carries the identity it returns in hidden fields, and posts with `mode: "details"` so the server files the answers on that client's own record instead of asking again for payment.

The link carries the client's code. The page checks it with the same `lookup` call the signup form uses, keeps it in that tab's session only, and takes it out of the address bar with `history.replaceState` the moment it checks out, so it does not sit in browser history or in a copied link. The page declares `referrer: no-referrer`, so nothing it loads can carry the code on as a referrer, and the counter sends no URL at all.

Both ways in are on the coach's side and the client's side:

- The coach panel marks a client «ناقص» when his file has no measurements. Beside that flag sits «ابعتله اللينك», which opens WhatsApp with his own `/details?code=` link and a ready message.
- The client page shows the same «فاضل بيانات ناقصة» card, and every portal carries the quiet «كمّل بياناتك أو حدّث قياساتك» line at the bottom.

## The coach panel

One client at a time, top to bottom:

- **ملخص الملف** — package, dates, phone, payment state, amount due, last submission. One cell per fact.
- **صورة العميل** — the picture we made for him, not a photo he sent. One source only: the private Drive original named after his client id (`C-0003.png`, never `c-0003-inbody.jpg`). Its bytes come back through `adminMadePhoto`, the panel's own authenticated call, and are drawn from a data URL, so the panel never points a browser at a public copy of a child's portrait and does not depend on third-party cookies. A client with no Drive original gets a quiet line, never an empty frame, and `js/client-photos.js` (the public asset the client page uses) is not loaded by the panel at all.
- **الصور اللي رفعها العميل** — the six uploads, from the newest submission.
- **ملف العميل كامل** — every field the sheet holds, for every submission: one collapsible block per submission, grouped (identity, package and payment, goal and sport, nutrition and day, health, measurements, notes), empty fields hidden, and a last group for any column the groups do not name. The groups and labels come from the server (`adminIntakeFields_`), so the panel never carries its own copy of the field list.
- **الفترات والقياسات**, **الملفات**, **الحالة**, **بيانات العميل**, and the edit log.

## Counting visits

`js/track.js` posts one anonymous event per page view, form step and submit. The server keeps one integer per day, page, event, step and audience in the «الزيارات» sheet — no cookie, no id, no IP.

Our own test visits are marked in the sheet, and the mark changes no number:

1. Open any page once with `?mj_internal=1`; that browser is marked and every page it opens afterwards carries the mark in the sheet.
2. `?mj_internal=0` takes the mark off again.
3. The mark changes no number: the panel counts every visit, ours included.

The coach panel counts every visit, our own testing included, in one number. The step rows under the totals are a funnel (one visit walks several steps), not a breakdown of the visits above them, and the card says so.

The counter writes one row per day, page, event, step and audience, under a script lock. The «الزيارات» tab held one row per visit until Dec 24 2026 (354 rows, every count 1); the next write for a key folds those rows into one row with the summed count and deletes the extras, so the tab shrinks as visits come in. Rows from days that no longer get visits stay as they are, and their totals are unaffected because the panel sums them.

## Notes

- Browser security prevents file inputs from being restored after refresh. The system auto-saves normal form answers, but users may need to choose photos again after reloading.
- Do not put Telegram tokens, Drive IDs, or other secrets in frontend files.
- Apps Script must be redeployed after changes to `Code.gs`.
