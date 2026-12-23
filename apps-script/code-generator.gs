/* ============================================================
   Client codes — YZ-A-456
   ------------------------------------------------------------
   Shape: two initials · package letter · last three digits of the phone.
   Letters never contain O, 0, I or 1, so a code cannot be misread aloud
   or mistyped on a phone.

   DETERMINISTIC: the same client row always produces the same code, on
   any machine, with no randomness and no sequence. That is what lets the
   coach show a client his code again, and lets «ابعتلي كودي» work from a
   phone number alone, without the sheet ever holding a working code in
   clear — only a hash and the collision suffix below.

   IF THE PHONE NUMBER OR THE PACKAGE CHANGES, THE CODE CHANGES.
   Regenerate it and tell the client; the old code stops working. He will
   change a package one day and expect the old code to keep opening the
   file, so say it out loud when it happens.

   COLLISIONS: two clients can share initials and a phone tail. The newer
   one gets an extra digit appended (1, 2, 3 …) until the code is unique.
   That suffix is stored on the row, because without it the code cannot be
   reproduced. Never reuse or overwrite a code that already exists.
   ============================================================ */

var MJ_PACKAGE_LETTER = {
  "انطلاقة": "A",
  "توازن": "B",
  "تحوّل": "C",
  "تحول": "C"
};

var MJ_ARABIC_TO_LATIN = {
  "ا": "A", "أ": "A", "إ": "A", "آ": "A", "ب": "B", "ت": "T", "ث": "T",
  "ج": "G", "ح": "H", "خ": "K", "د": "D", "ذ": "D", "ر": "R", "ز": "Z",
  "س": "S", "ش": "S", "ص": "S", "ض": "D", "ط": "T", "ظ": "Z", "ع": "A",
  "غ": "G", "ف": "F", "ق": "K", "ك": "K", "ل": "L", "م": "M", "ن": "N",
  "ه": "H", "و": "W", "ي": "Y", "ى": "Y", "ة": "H", "ء": "A"
};

/** A letter that is safe in a code: no O and no I. */
function mjSafeLetter_(letter) {
  var up = String(letter || "").toUpperCase();
  if (up === "O") return "Q";
  if (up === "I") return "J";
  return up.replace(/[^A-Z]/g, "");
}

/** First letter of a word, Latin or Arabic. */
function mjWordLetter_(word) {
  var text = String(word || "").trim();
  if (!text) return "";
  var first = text.charAt(0);
  if (/[A-Za-z]/.test(first)) return mjSafeLetter_(first);
  return mjSafeLetter_(MJ_ARABIC_TO_LATIN[first] || "");
}

/** The first two letters of the first name, transliterated: يزن gives YZ, محمد gives MH.
    The family name is never used, so two clients from the same family still differ. */
function mjInitials_(fullName) {
  var words = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  var first = String(words[0] || "");
  var letters = "";
  for (var i = 0; i < first.length && letters.length < 2; i++) {
    var letter = mjWordLetter_(first.charAt(i));
    if (letter) letters += letter;
  }
  if (!letters) letters = "X";
  while (letters.length < 2) letters += letters.charAt(0);
  return letters;
}

/** Last three digits of the phone, ignoring the country code and any punctuation. */
function mjPhoneTail_(phone) {
  var digits = String(phone || "").replace(/[^0-9]/g, "");
  if (digits.length < 3) throw new Error("رقم الموبايل مش كامل — الكود محتاج آخر ٣ أرقام.");
  return digits.slice(-3);
}

/**
 * Build the code for a row.
 * row = { fullName, package, phone, codeSuffix }  (codeSuffix optional)
 */
function mjBuildCode_(row) {
  var initials = mjInitials_(row.fullName);
  var letter = MJ_PACKAGE_LETTER[String(row.package || "").trim()] || "A";
  var tail = mjPhoneTail_(row.phone);
  var suffix = String(row.codeSuffix || "").replace(/[^0-9]/g, "");
  return initials + "-" + letter + "-" + tail + suffix;
}

/**
 * The code for a client record, using the suffix stored on the row.
 * This is the one function the portal, the coach page and the recovery
 * lookup all call, so there is exactly one place a code can come from.
 */
function mjCodeForClient_(client) {
  return mjBuildCode_({
    fullName: client.fullName || client.name || "",
    package: client.package || client.packageLabel || "",
    phone: client.phone || "",
    codeSuffix: client.codeSuffix || ""
  });
}

/**
 * Find a free code for a new client: try the plain code, then append 1, 2, 3 …
 * Returns { code, suffix }. The caller stores the suffix and the hash, never
 * the code itself.
 */
function mjAssignCode_(client, codeExists) {
  var base = mjBuildCode_(client);
  if (!codeExists(base)) return { code: base, suffix: "" };
  for (var n = 1; n <= 99; n++) {
    var candidate = mjBuildCode_({ fullName: client.fullName, package: client.package, phone: client.phone, codeSuffix: String(n) });
    if (!codeExists(candidate)) return { code: candidate, suffix: String(n) };
  }
  throw new Error("مش لاقي كود فاضي للعميل ده — راجع رقمه أو اسمه.");
}

