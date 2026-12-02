document.addEventListener("DOMContentLoaded", async () => {
  const listContainer = document.getElementById("recipe-list");
  const headerTitle = document.getElementById("cat-title");

  // 1. Kategorie aus der URL auslesen (?cat=soups)
  const urlParams = new URLSearchParams(window.location.search);
  const currentCategory = urlParams.get("cat");

  // Überschrift = Name der Kategorie (läuft parallel, Fehler sind egal)
  if (currentCategory && headerTitle) {
    fetch(`${API_BASE}/api/categories`)
      .then((res) => (res.ok ? res.json() : []))
      .then((cats) => {
        const cat = cats.find((c) => c.id === currentCategory);
        if (cat) {
          headerTitle.textContent = `${cat.icon || ""} ${cat.title}`.trim();
          document.title = `${cat.title} - Recipe777`;
        }
      })
      .catch(() => {});
  }

  // 2. Passende Rezepte vom Backend laden
  const apiUrl = currentCategory
    ? `${API_BASE}/api/recipes?cat=${currentCategory}`
    : `${API_BASE}/api/recipes`;

  try {
    const response = await fetch(apiUrl);
    if (!response.ok) throw new Error("Fehler beim Abruf");
    const recipes = await response.json();

    if (recipes.length === 0) {
      listContainer.innerHTML = `<p style='text-align: center; color: #9ca3af; margin-top: 40px;'>${I18N.t("category.empty")}</p>`;
      return;
    }

    // 3. Karten dynamisch rendern
    listContainer.innerHTML = recipes
      .map(
        (recipe) => `
        <a href="recipe-detail.html?id=${recipe.id}" class="list-card">
          <div class="list-card-image-wrapper">
            ${RecipeUI.mediaHTML(recipe, "list-card-img")}
          </div>
          <div class="list-card-info">
            <div class="list-card-text">
              <h3 class="list-card-title">${RecipeUI.esc(recipe.title)}</h3>
              <span class="list-card-meta">⏱ ${recipe.prepTime} ${I18N.t("unit.min")} • 👤 ${recipe.portions || 4} ${I18N.t("unit.persons")}</span>
            </div>
            <div class="list-card-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></div>
          </div>
        </a>
      `
      )
      .join("");
  } catch (err) {
    console.error(err);
    listContainer.innerHTML = `<p style='text-align: center; color: #ef4444;'>${I18N.t("error.backend")}</p>`;
  }
});