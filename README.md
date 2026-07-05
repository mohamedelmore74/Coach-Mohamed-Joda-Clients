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

## Notes

- Browser security prevents file inputs from being restored after refresh. The system auto-saves normal form answers, but users may need to choose photos again after reloading.
- Do not put Telegram tokens, Drive IDs, or other secrets in frontend files.
- Apps Script must be redeployed after changes to `Code.gs`.
