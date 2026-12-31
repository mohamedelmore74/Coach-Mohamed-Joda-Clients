(() => {
  const pages = Array.from(document.querySelectorAll(".page"));
  const formPages = pages.filter((page) => page.dataset.step);
  const form = document.getElementById("clientForm");
  let currentPage = formPages[0];

  window.MJFlow = window.MJFlow || { returning: false };

  function getPageByName(name) {
    return pages.find((page) => page.dataset.page === name);
  }

  function isSkipped(page) {
    return window.MJFlow.returning && page.dataset.returningSkip === "1";
  }

  function flowPages() {
    return formPages.filter((page) => !isSkipped(page));
  }

  var lastShownPage = null;

  /** Put the scroll back where the visitor left it after a keystroke changed the page. */
  function keepScroll() {
    var sc = document.scrollingElement || document.documentElement;
    var y = sc.scrollTop || window.pageYOffset || 0;
    requestAnimationFrame(function () {
      var now = sc.scrollTop || window.pageYOffset || 0;
      if (Math.abs(now - y) > 2) sc.scrollTop = y;
    });
  }

  function showPage(page) {
    pages.forEach((item) => item.classList.toggle("active", item === page));
    const step = Number(page.dataset.step);
    document.body.classList.toggle("in-form", Number.isInteger(step));
    document.body.classList.toggle("in-system", page.classList.contains("system-page"));
    if (Number.isInteger(step)) {
      currentPage = page;
      const list = flowPages();
      const index = Math.max(list.indexOf(page), 0);
      document.querySelector(".progress-section").hidden = false;
      window.MJUI.setProgress(index, list.length);
    } else {
      document.querySelector(".progress-section").hidden = true;
      if (page.classList.contains("system-page")) {
        var sc = document.scrollingElement || document.documentElement;
        if (sc) sc.scrollTop = 0;
        window.scrollTo(0, 0);
      }
    }
    window.MJUI.clearMessage();

    if (page !== lastShownPage) {
      lastShownPage = page;
      if (Number.isInteger(step)) {
        requestAnimationFrame(function () {
          try { page.scrollIntoView({ block: "start", behavior: "instant" }); }
          catch (error) { page.scrollIntoView(); }
        });
      }
    }
  }

  function showStep(index) {
    const list = flowPages();
    const safeIndex = Math.max(0, Math.min(index, list.length - 1));
    showPage(list[safeIndex]);
  }

  function show(name) {
    const page = getPageByName(name);
    if (page) showPage(page);
  }

  function currentIndex() {
    return Math.max(flowPages().indexOf(currentPage), 0);
  }

  function toggleGuardian() {
    const block = document.getElementById("guardianBlock");
    const ageField = document.getElementById("age");
    if (!block || !ageField) return;
    const age = Number(ageField.value);
    const minor = age > 0 && age < 18;
    block.hidden = !minor;
    if (!minor) {
      const nameField = document.getElementById("guardianName");
      const phoneField = document.getElementById("guardianPhone");
      if (nameField) nameField.value = "";
      if (phoneField) phoneField.value = "";
    }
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
        if (field === document.activeElement && isVisible) return;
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
    if (!window.MJValidation.validateStep(currentPage)) return;
    window.MJState.save();
    showStep(currentIndex() + 1);
    if (window.MJTrack) window.MJTrack.step(currentIndex() + 1);
  }

  function previous() {
    showStep(currentIndex() - 1);
  }

  async function submit(event) {
    event.preventDefault();
    const valid = window.MJValidation.validateStep(currentPage);
    if (!valid) return;

    // nothing leaves the page while registration is closed: the answers stay in
    // this browser and the visitor is told plainly that nothing was sent
    if (window.MJ_CONFIG.SUBMISSIONS_OPEN === false) {
      window.MJState.save();
      showPage(getPageByName("closed"));
      return;
    }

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

      if (window.MJTrack) window.MJTrack.submit();
      window.MJState.clear();
      const order = result.orderNumber || result.message || `MJ-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;
      document.getElementById("orderNumber").textContent = order;

      const codeBox = document.getElementById("codeResult");
      const codeOut = document.getElementById("clientCodeOut");
      if (codeBox && codeOut && result.clientCode) {
        codeOut.textContent = result.clientCode;
        codeBox.hidden = false;
      }

      showPage(getPageByName("success"));
    } catch (error) {
      document.getElementById("errorText").textContent = error.message || "يرجى المحاولة مرة أخرى أو التواصل عبر WhatsApp.";
      showPage(getPageByName("error"));
    }
  }

  function bindEvents() {
    document.getElementById("startBtn").addEventListener("click", () => showStep(0));
    document.getElementById("startForm").addEventListener("click", () => showStep(0));
    document.getElementById("retryBtn").addEventListener("click", () => show(getPageByName("agreement") ? "agreement" : "packages"));

    form.addEventListener("click", (event) => {
      if (event.target.closest(".next-btn")) next();
      if (event.target.closest(".prev-btn")) previous();
    });

    form.addEventListener("change", (event) => {
      if (event.target.name === "goal") toggleOtherGoal();
      if (event.target.name === "age") toggleGuardian();
      if (event.target.matches("select, input[type='radio']")) toggleConditionalFields();
      keepScroll();
    });

    form.addEventListener("input", (event) => {
      if (event.target.name === "age") toggleGuardian();
    });

    form.addEventListener("submit", submit);
    window.MJState.bindAutoSave((field) => {
      if (field.name === "age") toggleGuardian();
      if (field.name === "clientType") toggleSwimming();
      if (field.name === "goal") toggleOtherGoal();
      toggleConditionalFields();
      keepScroll();
    });
  }

  function applySubmissionFlag() {
    var note = document.getElementById("regNote");
    if (note) note.hidden = !(window.MJ_CONFIG && window.MJ_CONFIG.SUBMISSIONS_OPEN === false);
  }

  function init() {
    applySubmissionFlag();
    window.MJState.restore();
    window.MJUpload.bind();
    bindEvents();
    toggleSwimming();
    toggleOtherGoal();
    toggleGuardian();
    toggleConditionalFields();
    showPage(getPageByName("welcome"));
  }

  window.MJApp = { showStep: showStep, show: show, refresh: () => showPage(currentPage) };

  document.addEventListener("DOMContentLoaded", init);
})();
