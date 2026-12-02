// Einstellungen: App-Sprache wählen.
// Speichern und Übersetzen übernimmt I18N (js/i18n.js); die Wahl gilt auf allen Seiten.
document.addEventListener("DOMContentLoaded", () => {
  const openBtn = document.getElementById("open-lang-sheet");
  const sheet = document.getElementById("lang-sheet");
  const backdrop = document.getElementById("lang-backdrop");
  const currentLabel = document.getElementById("current-lang");
  const options = sheet.querySelectorAll(".lang-option");

  function render() {
    currentLabel.textContent = I18N.names[I18N.lang];
    options.forEach((opt) => {
      const selected = opt.dataset.lang === I18N.lang;
      opt.classList.toggle("selected", selected);
      opt.setAttribute("aria-checked", String(selected));
    });
  }

  function openSheet() {
    sheet.hidden = false;
    backdrop.hidden = false;
    // Nächster Frame, damit die Einblend-Animation greift
    requestAnimationFrame(() => {
      sheet.classList.add("open");
      backdrop.classList.add("open");
    });
    sheet.querySelector(".lang-option.selected")?.focus();
  }

  function closeSheet() {
    sheet.classList.remove("open");
    backdrop.classList.remove("open");
    setTimeout(() => {
      sheet.hidden = true;
      backdrop.hidden = true;
    }, 250);
    openBtn.focus();
  }

  openBtn.addEventListener("click", openSheet);
  backdrop.addEventListener("click", closeSheet);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sheet.hidden) closeSheet();
  });

  options.forEach((opt) => {
    opt.addEventListener("click", () => {
      // Übersetzt auch diese Seite sofort neu
      I18N.setLang(opt.dataset.lang);
      render();
      setTimeout(closeSheet, 150);
    });
  });

  render();
});
