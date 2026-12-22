window.MJ_CONFIG = Object.freeze({
  APP_NAME: "MJ Smart Client System",
  COACH_NAME: "Coach Mohamed Joda",
  VERSION: "2.0.0",
  // registration is closed until the Apps Script behind it is deployed
  SUBMISSIONS_OPEN: false,
  GOOGLE_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbySVUu0qC7i_j2tWIvGyUI6vGyZApd_RMkp309ayCub9eT2WkpeX4YwLqVW1nTs_sAr/exec",
  WHATSAPP: "201069856507",
  FACEBOOK: "https://www.facebook.com/profile.php?id=61589409436523",
  INSTAGRAM: "https://www.instagram.com/coach_mohamed_joda",
  TIKTOK: "https://vt.tiktok.com/ZSCQErKAA/",
  REQUIRED_PHOTOS: ["frontPhoto", "backPhoto", "rightPhoto", "leftPhoto"],
  UPLOAD_FIELDS: {
    inbodyPhoto: { label: "صورة الانبودي", required: false },
    transferPhoto: { label: "صورة تحويل الدفع", required: true, waivableBy: "transferOnWhatsApp" }
  },
  PAYMENT_METHODS: [
    { id: "vodafone", name: "فودافون كاش", value: "+201069856507" },
    { id: "instapay", name: "إنستاباي", value: "+201555271633" }
  ],
  MAX_IMAGE_SIZE: 5 * 1024 * 1024,
  ALLOWED_IMAGE_TYPES: ["image/jpeg", "image/png", "image/webp"]
});
