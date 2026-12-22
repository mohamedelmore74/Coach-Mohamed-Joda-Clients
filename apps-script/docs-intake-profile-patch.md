# Intake profile fields — insert-only patch

Nothing here deletes or restructures a line. Each piece is an insertion into the
file version 5 already has, or a one-line replacement shown with both sides.
Apply on top of version 5, never on top of my earlier upload.

## portal-core.gs

### 1. Inside `var PC = { ... }`, after the `RECORD_FIELDS: [...]` array, add:

```js
  /* The intake form, by its own column titles. Only these leave the server:
     no phone, no payment, no photos, no health details, nothing about anyone else. */
  INTAKE_FIELDS: {
    "العمر": "age",
    "الطول (سم)": "height",
    "الوزن (كجم)": "weight",
    "الهدف الأساسي": "goal",
    "الوزن المستهدف": "targetWeight",
    "عدد الوجبات يومياً": "mealsPerDay",
    "هل يتناول الإفطار؟": "breakfast",
    "حساسية من أطعمة": "foodAllergy",
    "أطعمة لا يفضلها": "dislikedFoods",
    "هل يتناول مكملات؟": "supplements",
    "عدد ساعات النوم": "sleepHours",
    "نوع السباحة": "swimType",
    "مسافة السباحة": "swimDistance"
  },
```

### 2. Immediately above `function pcPayload(...)`, add:

```js
/**
 * Read one client's own intake row into the small set of fields the page shows.
 * Column titles are matched exactly, so a renamed column stops being shown
 * rather than silently showing the wrong value.
 */
function pcIntakeProfile(row, header) {
  var out = {};
  if (!row || !header || !header.length) return out;
  for (var i = 0; i < header.length; i++) {
    var key = PC.INTAKE_FIELDS[String(header[i] == null ? "" : header[i]).trim()];
    if (!key) continue;
    var text = String(row[i] == null ? "" : row[i]).trim();
    if (text) out[key] = text;
  }
  return out;
}
```

### 3. `pcPayload` — add the third parameter and one line before the return.

Version 5 line:
```js
function pcPayload(store, client) {
```
becomes:
```js
function pcPayload(store, client, profile) {
```

Version 5 lines:
```js
  payload.periods = records;
  payload.files = files;
  return payload;
```
become:
```js
  payload.periods = records;
  payload.files = files;
  if (profile && Object.keys(profile).length) payload.profile = profile;
  return payload;
```

### 4. In `module.exports`, add one entry so the tests can reach it:

```js
    pcIntakeProfile: pcIntakeProfile
```

## portal.gs

### 5. Inside `var PORTAL = { ... }`, after `CLIENTS: "بوابة العملاء",`, add:

```js
  INTAKE: "العملاء",
```

### 6. Immediately above `function portalResolveRequest_(payload) {`, add:

```js
/* The intake form row that belongs to this code. Matched on the code itself, so
   a client can only ever reach his own row. Anything else on that row stays here. */
function portalIntakeRow_(code) {
  try {
    const book = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName(PORTAL.INTAKE);
    if (!sheet) return null;
    const values = sheet.getDataRange().getValues();
    if (!values.length) return null;
    const header = values[0];
    const col = header.indexOf("كود العميل");
    if (col < 0) return null;
    const want = pcNormalize(code);
    for (let r = 1; r < values.length; r++) {
      if (pcNormalize(values[r][col]) !== want) continue;
      return { header: header, row: values[r] };
    }
  } catch (error) {
    return null;
  }
  return null;
}
```

If version 5 already has a function that reads the intake rows (an older line
had `portalIntakeRows_` and `portalLookupForForm_`), use that one instead and
leave its behaviour alone — this insert is only a fallback.

### 7. In `portalResolveRequest_`, the payload build.

Version 5 line:
```js
  const payloadOut = pcPayload(portalStore_(), client);
```
becomes:
```js
  const intake = portalIntakeRow_(code);
  const payloadOut = pcPayload(portalStore_(), client, intake ? pcIntakeProfile(intake.row, intake.header) : null);
```

## Checks before it goes near the editor

1. `SA-B-699` and `YZ-A-274` must both still resolve, exactly as they do today.
2. A client with no intake row must get a payload with no `profile` key at all.
3. The payload must carry no phone, no payment, no photo id: only the thirteen
   keys in `INTAKE_FIELDS`.
4. The page shows a field only when the row has a value; an empty field is not drawn.

## The test block (append to the portal-core test file)

```js
console.log("intake profile");
const intakeHeader = ["كود العميل", "الاسم الثلاثي", "رقم الهاتف", "حالة الدفع",
  "العمر", "الطول (سم)", "الوزن (كجم)", "الهدف الأساسي", "الوزن المستهدف",
  "عدد الوجبات يومياً", "هل يتناول الإفطار؟", "حساسية من أطعمة", "أطعمة لا يفضلها",
  "هل يتناول مكملات؟", "عدد ساعات النوم", "نوع السباحة", "مسافة السباحة",
  "محيط الرقبة (سم)", "صورة الانبودي"];
const intakeRow = ["SA-B-699", "ساجد هاني حسين", "0100000000", "لم يتم الدفع",
  "7", "118", "21.1", "تحسين الصحة العامة", "25",
  "2", "أحياناً", "يوجد", "لا يوجد",
  "لا", "7 - 8 ساعات", "Freestyle", "50 متر",
  "27", "drive-file-id"];
const prof = pcIntakeProfile(intakeRow, intakeHeader);
check("the fields the page shows come through", prof.goal === "تحسين الصحة العامة" && prof.swimType === "Freestyle");
check("phone, payment and photos never come through", !Object.values(prof).includes("0100000000") && !Object.values(prof).includes("drive-file-id"));
check("only whitelisted keys exist", Object.keys(prof).every((k) => Object.values(PC.INTAKE_FIELDS).includes(k)));
const blank = pcIntakeProfile(intakeRow.map((v, i) => (i > 3 ? "" : v)), intakeHeader);
check("an all-empty row yields nothing at all", Object.keys(blank).length === 0);
const renamed = pcIntakeProfile(intakeRow, intakeHeader.map((h) => (h === "الهدف الأساسي" ? "الهدف" : h)));
check("a renamed column stops being shown", !("goal" in renamed));
const withProfile = pcPayload(store, store.clients[0], prof);
check("the payload carries it", withProfile.profile && withProfile.profile.goal === "تحسين الصحة العامة");
const withoutProfile = pcPayload(store, store.clients[0]);
check("no intake row means no profile key at all", !("profile" in withoutProfile));
```
