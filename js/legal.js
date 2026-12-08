// Impressum & Datenschutz (impressum.html, datenschutz.html).
// Die Rechtstexte gibt es nur auf Deutsch – bei Russisch/Englisch steht oben ein Hinweis.
document.addEventListener("DOMContentLoaded", () => {
  const note = document.querySelector(".legal-lang");
  if (!note) return;
  const render = () => {
    note.hidden = I18N.lang === "de";
    note.textContent = I18N.t("legal.germanOnly");
  };
  render();
  document.addEventListener("languagechange", render);
});
