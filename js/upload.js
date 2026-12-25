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

  /* ---------- shrinking a photo before it leaves the phone ----------
     A camera picture is 3-8 MB. Six of them in one JSON body is far more than
     a request may carry: our own bridge (/api/gas) is refused by the host with
     413 above 4.5 MB, and the direct Google call gets slow and flaky on a
     phone network. So every picture is redrawn at a sane size and re-encoded
     as JPEG first. 1600 px on the long side at quality 0.8 keeps a body photo
     (and an InBody report's numbers) readable while landing around 200-450 KB,
     which puts a full six-photo registration at roughly 1-2 MB. */
  const SHRINK = {
    maxSide: 1600,
    quality: 0.8,
    targetBytes: 420 * 1024,
    minQuality: 0.55,
    keepUnder: 200 * 1024
  };

  let lastStats = [];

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

  function decodeWithImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("تعذر قراءة الصورة.")); };
      img.src = url;
    });
  }

  /** Decode with the camera's orientation applied, not sideways. */
  function decode(file) {
    if (typeof createImageBitmap === "function") {
      return createImageBitmap(file, { imageOrientation: "from-image" })
        .catch(() => createImageBitmap(file))
        .catch(() => decodeWithImage(file));
    }
    return decodeWithImage(file);
  }

  function encode(canvas, quality) {
    return new Promise((resolve) => {
      if (!canvas.toBlob) { resolve(null); return; }
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
    });
  }

  function paint(source, width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    /* a PNG with transparency turns white, not black */
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, width, height);
    return canvas;
  }

  /**
   * One picture in, a small JPEG out. Quality is given up first, then size,
   * until the file is under targetBytes. If the browser cannot do it, the
   * original file is handed back untouched rather than losing the photo.
   */
  async function shrink(file) {
    let source = null;
    try {
      source = await decode(file);
    } catch (error) {
      return { blob: file, original: file.size, changed: false, width: 0, height: 0 };
    }
    const width = source.width || source.naturalWidth || 0;
    const height = source.height || source.naturalHeight || 0;
    if (!width || !height) return { blob: file, original: file.size, changed: false, width: 0, height: 0 };

    const longest = Math.max(width, height);
    const alreadyFine = longest <= SHRINK.maxSide && file.size <= SHRINK.keepUnder &&
      /^image\/(jpeg|webp)$/.test(file.type);
    if (alreadyFine) {
      if (source.close) { try { source.close(); } catch (error) {} }
      return { blob: file, original: file.size, changed: false, width, height };
    }

    let scale = Math.min(1, SHRINK.maxSide / longest);
    let quality = SHRINK.quality;
    let blob = null;
    let outWidth = width;
    let outHeight = height;
    for (let attempt = 0; attempt < 6; attempt++) {
      outWidth = Math.max(1, Math.round(width * scale));
      outHeight = Math.max(1, Math.round(height * scale));
      const canvas = paint(source, outWidth, outHeight);
      if (!canvas) break;
      blob = await encode(canvas, quality);
      if (!blob) break;
      if (blob.size <= SHRINK.targetBytes) break;
      if (quality > SHRINK.minQuality + 0.001) {
        quality = Math.max(SHRINK.minQuality, quality - 0.1);
      } else {
        scale = scale * 0.8;
      }
    }
    if (source.close) { try { source.close(); } catch (error) {} }
    if (!blob) return { blob: file, original: file.size, changed: false, width, height };
    /* never make a file bigger than it already was */
    if (blob.size >= file.size && file.size <= SHRINK.targetBytes) {
      return { blob: file, original: file.size, changed: false, width, height };
    }
    return { blob: blob, original: file.size, changed: true, width: outWidth, height: outHeight };
  }

  function jpegName(name) {
    const base = String(name || "photo").replace(/\.[^.]+$/, "");
    return (base || "photo") + ".jpg";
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

    const entry = { file: file, shrunk: null };
    /* start shrinking at once, so the wait is over by the time the form is
       submitted; a failure falls back to the untouched file */
    entry.ready = shrink(file)
      .then((result) => { entry.shrunk = result; return result; })
      .catch(() => null);
    files.set(input.id, entry);

    if (preview) {
      const shown = await readAsDataUrl(file);
      preview.innerHTML = `<img src="${shown}" alt="معاينة ${labels[input.id]}">`;
      preview.classList.add("has-image");
      entry.ready.then(async (result) => {
        if (!result || !result.blob || result.blob === file) return;
        const small = await readAsDataUrl(result.blob);
        preview.innerHTML = `<img src="${small}" alt="معاينة ${labels[input.id]}">`;
      }).catch(() => {});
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
    const stats = [];
    for (const id of allIds) {
      const entry = files.get(id);
      if (!entry) continue;
      const shrunk = entry.ready ? await entry.ready : null;
      const blob = (shrunk && shrunk.blob) || entry.file;
      const dataUrl = await readAsDataUrl(blob);
      const parsed = parseDataUrl(dataUrl);
      const sent = blob === entry.file ? entry.file.name : jpegName(entry.file.name);
      photos[id] = {
        fileName: sent,
        mimeType: parsed.mimeType,
        data: parsed.data
      };
      stats.push({
        id: id,
        before: entry.file.size,
        after: Math.round((parsed.data.length * 3) / 4),
        width: shrunk ? shrunk.width : 0,
        height: shrunk ? shrunk.height : 0
      });
    }
    lastStats = stats;
    return photos;
  }

  /** What each photo weighed before and after shrinking, for the console. */
  function stats() {
    return lastStats.map((item) => Object.assign({}, item));
  }

  function summary() {
    return allIds
      .map((id) => files.get(id) ? labels[id] : "")
      .filter(Boolean)
      .join("، ");
  }

  return { bind, validate, toPayload, summary, stats, shrink };
})();
