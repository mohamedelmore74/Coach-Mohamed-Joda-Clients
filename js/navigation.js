window.MJState = (() => {
  const STORAGE_KEY = "MJ_CLIENT_DATA_V2";
  const fileFields = new Set(window.MJ_CONFIG.REQUIRED_PHOTOS);

  function getForm() {
    return document.getElementById("clientForm");
  }

  function getFields() {
    return Array.from(getForm().elements).filter((field) => field.name && !fileFields.has(field.name));
  }

  function collect() {
    const data = {};
    getFields().forEach((field) => {
      if (field.type === "radio") {
        if (field.checked) data[field.name] = field.value;
        return;
      }
      if (field.type === "checkbox") {
        data[field.name] = field.checked;
        return;
      }
      data[field.name] = field.value.trim();
    });
    data.submittedAt = new Date().toISOString();
    data.userAgent = navigator.userAgent;
    data.app = window.MJ_CONFIG.APP_NAME;
    data.coach = window.MJ_CONFIG.COACH_NAME;
    if (data.birthDay || data.birthMonth || data.birthYear) {
      data.birthDate = [data.birthDay, data.birthMonth, data.birthYear].filter(Boolean).join("/");
    }
    return data;
  }

  function save() {
    const data = collect();
    delete data.agree;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function restore() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;

    let data = {};
    try {
      data = JSON.parse(saved);
    } catch (error) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }

    getFields().forEach((field) => {
      if (!(field.name in data)) return;
      if (field.type === "radio") {
        field.checked = field.value === data[field.name];
        return;
      }
      if (field.type === "checkbox") {
        field.checked = Boolean(data[field.name]);
        return;
      }
      field.value = data[field.name] || "";
    });
  }

  function clear() {
    localStorage.removeItem(STORAGE_KEY);
    getForm().reset();
  }

  function bindAutoSave(onChange) {
    getForm().addEventListener("input", (event) => {
      if (!event.target.name || fileFields.has(event.target.name)) return;
      save();
      if (onChange) onChange(event.target);
    });
    getForm().addEventListener("change", (event) => {
      if (!event.target.name || fileFields.has(event.target.name)) return;
      save();
      if (onChange) onChange(event.target);
    });
  }

  return { collect, save, restore, clear, bindAutoSave };
})();
