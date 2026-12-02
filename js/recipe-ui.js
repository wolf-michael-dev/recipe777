// =========================================
// Recipe777 – gemeinsame Helfer für Rezept-Darstellung
// =========================================
// Wird auf Startseite, Kategorie- und Detailseite genutzt.
// Benötigt js/i18n.js (für die Kategorienamen).
(function () {
  // Farbe, Emoji und Übersetzungs-Schlüssel je Kategorie
  const CATEGORY_STYLE = {
    mains: { emoji: "🍴", color: "#f59e0b", key: "home.catMains" },
    soups: { emoji: "🥣", color: "#ef4444", key: "home.catSoups" },
    seafood: { emoji: "🐟", color: "#0fb8cc", key: "home.catFish" },
    salads: { emoji: "🥗", color: "#22c55e", key: "home.catSalads" },
    baking: { emoji: "🧁", color: "#ec4899", key: "home.catBaking" },
  };
  const DEFAULT_STYLE = { emoji: "🍽️", color: "#0fb8cc", key: null };

  // Text aus der Datenbank sicher ins HTML einsetzen
  const esc = (str) =>
    String(str ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );

  const styleFor = (category) => CATEGORY_STYLE[category] || DEFAULT_STYLE;

  // Foto, falls vorhanden – sonst Verlauf in Kategoriefarbe mit großem Emoji
  function mediaHTML(recipe, imgClass) {
    if (recipe.imageUrl) {
      return `<img src="${esc(recipe.imageUrl)}" alt="" class="${imgClass}" loading="lazy" />`;
    }
    const s = styleFor(recipe.category);
    return `<div class="card-placeholder" style="--cat-color: ${s.color}" aria-hidden="true"><span>${s.emoji}</span></div>`;
  }

  // Kategorie-Chip, z. B. "🥗 Salate"
  function chipHTML(category) {
    const s = styleFor(category);
    if (!s.key || !window.I18N) return "";
    return `<span class="card-chip">${s.emoji} ${esc(I18N.t(s.key))}</span>`;
  }

  window.RecipeUI = { esc, styleFor, mediaHTML, chipHTML };
})();
