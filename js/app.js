(() => {
  const pages = Array.from(document.querySelectorAll(".page"));
  const formPages = pages.filter((page) => page.dataset.step);
  const form = document.getElementById("clientForm");
  let currentStep = 0;

  function getPageByName(name) {
    return pages.find((page) => page.dataset.page === name);
  }

  function showPage(page) {
    pages.forEach((item) => item.classList.toggle("active", item === page));
    const step = Number(page.dataset.step);
    if (Number.isInteger(step)) {
      currentStep = step;
      document.querySelector(".progress-section").hidden = false;
      window.MJUI.setProgress(currentStep, formPages.length);
    } else {
      document.querySelector(".progress-section").hidden = true;
    }
    window.MJUI.clearMessage();
  }

  function showStep(index) {
    const safeIndex = Math.max(0, Math.min(index, formPages.length - 1));
    showPage(formPages[safeIndex]);
  }

  function toggleSwimming() {
    const selected = form.querySelector('input[name="clientType"]:checked');
    const swimmerOnly = document.querySelector("[data-swimmer-only]");
    if (!swimmerOnly) return;
    const isSwimmer = selected && selected.value === "swimmer";
    swimmerOnly.hidden = !isSwimmer;
    swimmerOnly.querySelectorAll("input, select, textarea").forEach((field) => {
      field.disabled = !isSwimmer;
      if (!isSwimmer) field.value = "";
    });
  }

  function toggleOtherGoal() {
    const selected = form.querySelector('input[name="goal"]:checked');
    const otherGoal = document.getElementById("otherGoal");
    const otherGoalGroup = document.getElementById("otherGoalGroup");
    if (!otherGoal) return;
    const isOther = selected && selected.value === "other";
    if (otherGoalGroup) otherGoalGroup.hidden = !isOther;
    otherGoal.required = Boolean(isOther);
    otherGoal.disabled = !isOther;
    if (!isOther) otherGoal.value = "";
  }

  function getFieldValue(name) {
    const checked = form.querySelector(`[name="${name}"]:checked`);
    if (checked) return checked.value;
    const field = form.querySelector(`[name="${name}"]`);
    return field ? field.value : "";
  }

  function toggleConditionalFields() {
    form.querySelectorAll("[data-visible-if]").forEach((group) => {
      const [fieldName, expectedValue] = group.dataset.visibleIf.split(":");
      const isVisible = getFieldValue(fieldName) === expectedValue;
      group.hidden = !isVisible;
      group.querySelectorAll("input, select, textarea").forEach((field) => {
        field.disabled = !isVisible;
        if (!isVisible) {
          if (field.type === "checkbox" || field.type === "radio") {
            field.checked = false;
          } else {
            field.value = "";
          }
        }
      });
    });
  }

  function next() {
    const page = formPages[currentStep];
    if (!window.MJValidation.validateStep(page)) return;
    window.MJState.save();
    showStep(currentStep + 1);
  }

  function previous() {
    showStep(currentStep - 1);
  }

  async function submit(event) {
    event.preventDefault();
    const valid = window.MJValidation.validateStep(formPages[currentStep]);
    if (!valid) return;

    showPage(getPageByName("loading"));
    try {
      const client = window.MJState.collect();
      const photos = await window.MJUpload.toPayload();
      const result = await window.MJApi.submit({
        client,
        photos,
        meta: {
          app: window.MJ_CONFIG.APP_NAME,
          coach: window.MJ_CONFIG.COACH_NAME,
          version: window.MJ_CONFIG.VERSION
        }
      });

      window.MJState.clear();
      const order = result.orderNumber || result.message || `MJ-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;
      document.getElementById("orderNumber").textContent = order;
      showPage(getPageByName("success"));
    } catch (error) {
      document.getElementById("errorText").textContent = error.message || "يرجى المحاولة مرة أخرى أو التواصل عبر واتساب.";
      showPage(getPageByName("error"));
    }
  }

  function bindEvents() {
    document.getElementById("startBtn").addEventListener("click", () => showStep(1));
    document.getElementById("startForm").addEventListener("click", () => showStep(1));
    document.getElementById("retryBtn").addEventListener("click", () => showStep(formPages.length - 1));

    form.addEventListener("click", (event) => {
      if (event.target.closest(".next-btn")) next();
      if (event.target.closest(".prev-btn")) previous();
    });

    form.addEventListener("change", (event) => {
      if (event.target.name === "goal") toggleOtherGoal();
      if (event.target.matches("select, input[type='radio']")) toggleConditionalFields();
    });

    form.addEventListener("submit", submit);
    window.MJState.bindAutoSave((field) => {
      if (field.name === "clientType") toggleSwimming();
      if (field.name === "goal") toggleOtherGoal();
      toggleConditionalFields();
    });
  }

  function init() {
    window.MJState.restore();
    window.MJUpload.bind();
    bindEvents();
    toggleSwimming();
    toggleOtherGoal();
    toggleConditionalFields();
    showStep(0);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
