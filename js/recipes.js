// Kategorien-Übersicht mit globaler Suche über alle Rezepte
document.addEventListener("DOMContentLoaded", async () => {
  const { esc, highlight, matchesRecipe, matchesText, listCardHTML, bindSearchInput } = RecipeUI;
  const t = I18N.t;

  const listContainer = document.getElementById("dynamic-category-list");
  const resultsBox = document.getElementById("search-results");
  const input = document.getElementById("search-input");
  const clearBtn = document.getElementById("search-clear");

  let categories = [];
  let allRecipes = null; // wird erst bei der ersten Suche geladen
  let recipesPromise = null;

  function categoryItemHTML(cat, query) {
    return `
      <a href="category.html?cat=${encodeURIComponent(cat.id)}" class="list-item">
        <div class="item-info">
          <h3 class="item-title">${highlight(cat.title, query)}</h3>
          <span class="item-count" style="color: ${esc(cat.color)};">${t("recipes.viewRecipes")}</span>
        </div>
        <div class="item-icon" style="background-color: ${esc(cat.color)}26; color: ${esc(cat.color)};">
          ${esc(cat.icon)}
        </div>
      </a>`;
  }

  function loadAllRecipes() {
    if (!recipesPromise) {
      recipesPromise = fetch(`${API_BASE}/api/recipes`)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((data) => (allRecipes = data))
        .catch((err) => {
          recipesPromise = null; // beim nächsten Tippen erneut versuchen
          throw err;
        });
    }
    return recipesPromise;
  }

  async function runSearch(query) {
    if (!query) {
      resultsBox.hidden = true;
      resultsBox.innerHTML = "";
      listContainer.hidden = false;
      return;
    }

    listContainer.hidden = true;
    resultsBox.hidden = false;

    if (!allRecipes) {
      resultsBox.innerHTML = `<p class="search-status">${t("category.loading")}</p>`;
      try {
        await loadAllRecipes();
      } catch (err) {
        console.error("Suche fehlgeschlagen:", err);
        resultsBox.innerHTML = `<p class="search-status is-error">${t("error.backend")}</p>`;
        return;
      }
      // Inzwischen weitergetippt? Dann zählt nur die neueste Suche.
      if (input.value.trim() !== query) return;
    }

    const catHits = categories.filter((c) => matchesText(c.title, query));
    const recipeHits = allRecipes.filter((r) => matchesRecipe(r, query));

    if (!catHits.length && !recipeHits.length) {
      resultsBox.innerHTML = `
        <div class="search-empty">
          <span class="search-empty-icon" aria-hidden="true">🔍</span>
          <p class="search-empty-title">${esc(t("search.noResults", { q: query }))}</p>
          <p class="search-empty-hint">${t("search.noResultsHint")}</p>
        </div>`;
      return;
    }

    let html = "";
    if (catHits.length) {
      html += `<h2 class="search-section-title">${t("search.categories")}</h2>
        <div class="category-list">${catHits.map((c) => categoryItemHTML(c, query)).join("")}</div>`;
    }
    if (recipeHits.length) {
      html += `<h2 class="search-section-title">${t("search.recipes")} <span class="search-section-count">${recipeHits.length}</span></h2>
        <div class="search-recipe-list">${recipeHits.map((r) => listCardHTML(r, query)).join("")}</div>`;
    }
    resultsBox.innerHTML = html;
  }

  // Kategorien laden
  try {
    const response = await fetch(`${API_BASE}/api/categories`);
    if (!response.ok) throw new Error("Netzwerkfehler");
    categories = await response.json();
    listContainer.innerHTML = categories.map((c) => categoryItemHTML(c, "")).join("");
  } catch (error) {
    console.error("Fehler:", error);
    listContainer.innerHTML = `<p class="search-status is-error">${t("error.backend")}</p>`;
  }

  // Suchfeld verbinden (inkl. ?q= aus der URL, z. B. nach "Zurück")
  const initialQuery = bindSearchInput(input, clearBtn, runSearch);
  if (initialQuery) runSearch(initialQuery);
});
