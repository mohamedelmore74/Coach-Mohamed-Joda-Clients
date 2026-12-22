window.MJValidation = (() => {
  const messages = {
    valueMissing: "يرجى إكمال هذا الحقل.",
    typeMismatch: "يرجى إدخال قيمة صحيحة.",
    patternMismatch: "يرجى إدخال رقم هاتف صحيح.",
    rangeUnderflow: "القيمة أقل من الحد المطلوب.",
    rangeOverflow: "القيمة أكبر من الحد المطلوب.",
    tooShort: "القيمة قصيرة جداً."
  };

  function clearErrors(scope) {
    scope.querySelectorAll(".field-error").forEach((field) => field.classList.remove("field-error"));
    scope.querySelectorAll(".error-text").forEach((node) => node.remove());
  }

  function messageFor(field) {
    const validity = field.validity;
    const key = Object.keys(messages).find((name) => validity[name]);
    return messages[key] || "يرجى مراجعة هذا الحقل.";
  }

  function showFieldError(field, message) {
    field.classList.add("field-error");
    const error = document.createElement("small");
    error.className = "error-text";
    error.textContent = message;
    const host = field.closest(".form-group, .upload-card, .agree, fieldset") || field.parentElement;
    host.appendChild(error);
  }

  function validateStep(page) {
    clearErrors(page);

    if (page.dataset.page === "photos" || page.dataset.page === "payment") {
      return window.MJUpload.validate(page);
    }

    const fields = Array.from(page.querySelectorAll("input, select, textarea"));
    const invalid = [];

    fields.forEach((field) => {
      if (field.disabled || field.type === "hidden" || field.type === "file") return;
      if (field.type === "radio") {
        const group = page.querySelectorAll(`input[type="radio"][name="${field.name}"]`);
        if (field.required && !Array.from(group).some((input) => input.checked) && !invalid.includes(field.name)) {
          invalid.push(field.name);
          showFieldError(group[group.length - 1], "يرجى اختيار إجابة.");
        }
        return;
      }
      if (!field.checkValidity()) {
        invalid.push(field.name);
        showFieldError(field, messageFor(field));
      }
    });

    if (invalid.length) {
      const first = page.querySelector(".field-error");
      if (first) first.focus({ preventScroll: true });
      return false;
    }

    return true;
  }

  function validateAll(formPages) {
    return formPages.every((page) => validateStep(page));
  }

  return { validateStep, validateAll, clearErrors };
})();
