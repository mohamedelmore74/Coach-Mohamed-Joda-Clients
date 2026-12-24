window.MJUpload = (() => {
  const files = new Map();
  const extra = window.MJ_CONFIG.UPLOAD_FIELDS || {};
  const labels = {
    frontPhoto: "الصورة الأمامية",
    backPhoto: "الصورة الخلفية",
    rightPhoto: "صورة الجانب الأيمن",
    leftPhoto: "صورة الجانب الأيسر"
  };
  Object.keys(extra).forEach((id) => { labels[id] = extra[id].label; });
  const allIds = window.MJ_CONFIG.REQUIRED_PHOTOS.concat(Object.keys(extra));

  function readAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("تعذر قراءة الصورة."));
      reader.readAsDataURL(file);
    });
  }

  function parseDataUrl(dataUrl) {
    const parts = String(dataUrl).split(",");
    const header = parts[0] || "";
    const mimeMatch = header.match(/data:(.*);base64/);
    return {
      mimeType: mimeMatch ? mimeMatch[1] : "image/jpeg",
      data: parts[1] || ""
    };
  }

  function validateFile(file) {
    if (!window.MJ_CONFIG.ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return "يرجى رفع صور بصيغة JPG أو PNG أو WEBP فقط.";
    }
    if (file.size > window.MJ_CONFIG.MAX_IMAGE_SIZE) {
      return "حجم كل صورة يجب ألا يزيد عن 5MB.";
    }
    return "";
  }

  async function handleChange(input) {
    const file = input.files && input.files[0];
    const preview = document.querySelector(`[data-preview-for="${input.id}"]`);
    if (!file) {
      files.delete(input.id);
      if (preview) {
        preview.classList.remove("has-image");
        preview.innerHTML = "";
      }
      return;
    }

    const error = validateFile(file);
    if (error) {
      input.value = "";
      files.delete(input.id);
      window.MJUI.showMessage(error);
      return;
    }

    files.set(input.id, file);
    if (preview) {
      const src = await readAsDataUrl(file);
      preview.innerHTML = `<img src="${src}" alt="معاينة ${labels[input.id]}">`;
      preview.classList.add("has-image");
    }
  }

  function bind() {
    allIds.forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener("change", () => handleChange(input));
    });
  }

  function isRequired(id, spec) {
    if (!spec.required) return false;
    if (spec.waivableBy) {
      const waiver = document.getElementById(spec.waivableBy);
      if (waiver && waiver.checked) return false;
    }
    return true;
  }

  function validate(page) {
    window.MJValidation.clearErrors(page);
    let ok = true;
    Object.keys(extra).forEach((id) => {
      const spec = extra[id];
      if (!isRequired(id, spec)) return;
      if (files.get(id)) return;
      /* a page that does not ask for this photo cannot require it: the
         completion page has no payment-transfer upload, so demanding one
         there would block a client forever */
      const input = document.getElementById(id);
      if (!input) return;
      const host = input.closest(".upload-card");
      if (host) {
        host.classList.add("field-error");
        const error = document.createElement("small");
        error.className = "error-text";
        error.textContent = "لازم ترفع " + spec.label + "، أو علّم على إنك هتبعت على WhatsApp.";
        host.appendChild(error);
      }
      ok = false;
    });
    return ok;
  }

  async function toPayload() {
    const photos = {};
    for (const id of allIds) {
      const file = files.get(id);
      if (!file) continue;
      const dataUrl = await readAsDataUrl(file);
      const parsed = parseDataUrl(dataUrl);
      photos[id] = {
        fileName: file.name,
        mimeType: parsed.mimeType,
        data: parsed.data
      };
    }
    return photos;
  }

  function summary() {
    return allIds
      .map((id) => files.get(id) ? labels[id] : "")
      .filter(Boolean)
      .join("، ");
  }

  return { bind, validate, toPayload, summary };
})();
