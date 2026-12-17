// =========================================
// Druckansicht / PDF (Seite recipe-detail.html)
// =========================================
// Drucker-Knopf oben -> schlichte Rezeptkarte ohne Navigation, Fotos-Galerie,
// Kommentare usw.: Titel, Zeit, Portionen (wie gerade eingestellt), Zutaten zum
// Abhaken, Schritte, Nährwerte und ein QR-Code zurück zum Rezept.
// "Als PDF sichern" bietet der Druckdialog jedes Browsers selbst an.
(function () {
  const esc = (s) => RecipeUI.esc(s);
  const t = (k, v) => I18N.t(k, v);

  function recipeLink(recipe) {
    return `${location.origin}${location.pathname}?id=${encodeURIComponent(recipe.id)}&lang=${encodeURIComponent(recipe.lang || I18N.lang)}`;
  }

  function sheetHTML(recipe) {
    const factor = window.Portions?.state.factor || 1;
    const persons = window.Portions?.state.current || recipe.portions || 4;
    const ingredients = (recipe.ingredients || [])
      .map((ing) => `<li><span class="print-box"></span>${window.Portions ? Portions.scaleHTML(ing, factor) : esc(ing)}</li>`)
      .join("");
    const steps = (recipe.instructions || [])
      .filter((s) => s && s.text)
      .map((s) => `<li>${esc(s.text)}</li>`)
      .join("");
    const link = recipeLink(recipe);
    let qr = "";
    try {
      qr = window.QR ? QR.svg(link, { size: 110, label: t("print.qrLabel") }) : "";
    } catch (err) {
      console.warn("QR-Code:", err);
    }
    const rating = recipe.ratingCount
      ? ` · ★ ${esc(RecipeUI.formatRating ? RecipeUI.formatRating(recipe.ratingAvg) : recipe.ratingAvg)} (${esc(recipe.ratingCount)})`
      : "";
    const nutrition = window.Nutrition?.printHTML(recipe) || "";

    return `
      <header class="print-head">
        <div>
          <p class="print-brand">Recipe777</p>
          <h1 class="print-title" lang="${esc(recipe.lang || "")}">${esc(recipe.title)}</h1>
          <p class="print-meta">⏱ ${esc(recipe.prepTime)} ${esc(t("unit.min"))} · 👤 ${esc(persons)} ${esc(t("unit.persons"))}${rating}</p>
        </div>
        ${qr ? `<figure class="print-qr">${qr}<figcaption>${esc(t("print.qrHint"))}</figcaption></figure>` : ""}
      </header>
      <div class="print-body">
        <section class="print-ingredients">
          <h2>${esc(t("detail.ingredients"))}</h2>
          <ul>${ingredients}</ul>
          ${nutrition}
        </section>
        <section class="print-steps">
          <h2>${esc(t("detail.instructions"))}</h2>
          <ol>${steps}</ol>
        </section>
      </div>
      <footer class="print-foot">${esc(link.replace(/^https?:\/\//, ""))}</footer>`;
  }

  function build(recipe) {
    let sheet = document.getElementById("print-sheet");
    if (!sheet) {
      sheet = document.createElement("article");
      sheet.id = "print-sheet";
      sheet.className = "print-sheet";
      document.body.appendChild(sheet);
    }
    sheet.innerHTML = sheetHTML(recipe); // jedes Mal neu: Portionen können sich geändert haben
  }

  function init(recipe, button) {
    // Auch Strg/Cmd+P druckt die Rezeptkarte statt der ganzen Seite
    window.addEventListener("beforeprint", () => build(recipe));
    if (!button) return;
    button.hidden = false;
    button.addEventListener("click", () => {
      build(recipe);
      window.print();
    });
  }

  window.RecipePrint = { init, sheetHTML };
})();
