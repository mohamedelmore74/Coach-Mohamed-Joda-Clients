window.MJUI = (() => {
  function showMessage(message) {
    const node = document.getElementById("formMessage");
    if (node) node.textContent = message || "";
  }

  function clearMessage() {
    showMessage("");
  }

  function setProgress(currentIndex, total) {
    const percent = Math.round((currentIndex / Math.max(total - 1, 1)) * 100);
    const fill = document.getElementById("progressFill");
    const percentText = document.getElementById("percentText");
    const stepText = document.getElementById("stepText");
    const bar = document.querySelector(".progress-bar");

    if (fill) fill.style.width = `${percent}%`;
    if (percentText) percentText.textContent = `${percent}%`;
    if (stepText) stepText.textContent = `القسم ${currentIndex + 1} من ${total}`;
    if (bar) bar.setAttribute("aria-valuenow", String(percent));
  }

  return { showMessage, clearMessage, setProgress };
})();
