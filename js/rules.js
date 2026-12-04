// Community-Regeln (rules.html). Texte stehen in i18n.js als rules.intro,
// rules.h1 … rules.hN (Überschrift) und rules.p1 … rules.pN (Text).
// Im Text: eine Zeile pro Absatz, Zeilen mit "• " werden zur Aufzählung.
document.addEventListener("DOMContentLoaded", () => {
  const box = document.getElementById("rules");
  const t = I18N.t;
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const exists = (key) => t(key) !== key;

  function body(text) {
    let html = "";
    let list = [];
    const flush = () => {
      if (list.length) html += `<ul>${list.map((li) => `<li>${esc(li)}</li>`).join("")}</ul>`;
      list = [];
    };
    for (const line of text.split("\n")) {
      if (line.startsWith("• ")) list.push(line.slice(2));
      else {
        flush();
        if (line.trim()) html += `<p>${esc(line)}</p>`;
      }
    }
    flush();
    return html;
  }

  function render() {
    let html = `<p class="rules-intro">${esc(t("rules.intro"))}</p>`;
    for (let i = 1; exists(`rules.h${i}`); i++) {
      html += `<section><h2>${esc(t(`rules.h${i}`))}</h2>${body(t(`rules.p${i}`))}</section>`;
    }
    html += `<p class="rules-date">${esc(t("rules.updated"))}</p>`;
    box.innerHTML = html;
    box.lang = I18N.lang;
  }

  render();
  document.addEventListener("languagechange", render);
});
