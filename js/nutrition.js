// =========================================
// Nährwerte (Seite recipe-detail.html, Druckansicht)
// =========================================
// Der Admin trägt Werte pro Portion ein (admin.html, backend/db.js cleanNutrition):
//   recipe.nutrition = { kcal, protein, fat, carbs } oder null
// Angezeigt: pro Portion + "für alle N Portionen", das sich mit dem
// Portionsrechner (js/portions.js) mitändert. Immer als "ca." gekennzeichnet.
(function () {
  const esc = (s) => RecipeUI.esc(s);
  const t = (k, v) => I18N.t(k, v);
  const FIELDS = [
    { key: "kcal", unit: "kcal" },
    { key: "protein", unit: "g" },
    { key: "fat", unit: "g" },
    { key: "carbs", unit: "g" },
  ];

  const num = (n, digits = 0) =>
    new Intl.NumberFormat(I18N.locale, { maximumFractionDigits: digits }).format(n);

  const present = (recipe) => recipe?.nutrition && recipe.nutrition.kcal != null;

  function tableHTML(nut, persons) {
    return FIELDS.filter((f) => nut[f.key] != null)
      .map(
        (f) => `<div class="nut-cell nut-${f.key}">
          <span class="nut-value">${esc(num(nut[f.key], f.key === "kcal" ? 0 : 1))}<small>${esc(f.unit === "g" ? " g" : " kcal")}</small></span>
          <span class="nut-label">${esc(t(`nutrition.${f.key}`))}</span>
        </div>`
      )
      .join("");
  }

  function init(recipe, section) {
    if (!section || !present(recipe)) return;
    const nut = recipe.nutrition;
    const grid = section.querySelector(".nut-grid");
    const total = section.querySelector(".nut-total");
    grid.innerHTML = tableHTML(nut);
    const paintTotal = () => {
      const n = window.Portions?.state.current || recipe.portions || 4;
      total.textContent = t("nutrition.total", { n, kcal: num(nut.kcal * n) });
    };
    paintTotal();
    document.addEventListener("portions:change", paintTotal);
    section.hidden = false;
  }

  // Für die Druckansicht (js/print.js)
  function printHTML(recipe) {
    if (!present(recipe)) return "";
    const nut = recipe.nutrition;
    const rows = FIELDS.filter((f) => nut[f.key] != null)
      .map((f) => `<tr><td>${esc(t(`nutrition.${f.key}`))}</td><td>${esc(num(nut[f.key], f.key === "kcal" ? 0 : 1))} ${esc(f.unit)}</td></tr>`)
      .join("");
    return `<h2 class="print-nut-title">${esc(t("nutrition.title"))}</h2><table class="print-nut">${rows}</table>`;
  }

  window.Nutrition = { init, printHTML };
})();
