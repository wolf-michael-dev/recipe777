// Kategorien-Übersicht mit globaler Suche über alle Rezepte
document.addEventListener("DOMContentLoaded", async () => {
  const { esc, highlight, matchesRecipe, matchesText, listCardHTML, bindSearchInput } = RecipeUI;
  const { readFilters, hasFilters, matchesFilters, renderFilterBar } = RecipeUI;
  const { loadingHTML, errorHTML, noResultsHTML, bindEmptyActions, clearSearchInput, resetFilters } = RecipeUI;
  const t = I18N.t;
  const filterBar = document.getElementById("filter-bar");
  let filters = readFilters();
  let lastQuery = "";

  // Filter-Chips: alle Tags, die mindestens ein Rezept haben
  function drawFilterBar() {
    RecipeUI.loadTags()
      .then((tags) =>
        renderFilterBar(filterBar, tags.filter((tag) => tag.count > 0), filters, (next) => {
          filters = next;
          drawFilterBar();
          runSearch(lastQuery);
        }),
      )
      .catch(() => {});
  }

  const listContainer = document.getElementById("dynamic-category-list");
  const resultsBox = document.getElementById("search-results");
  const input = document.getElementById("search-input");
  const clearBtn = document.getElementById("search-clear");

  let categories = [];
  let allRecipes = null; // wird erst bei der ersten Suche geladen
  let recipesPromise = null;

  function categoryItemHTML(cat, query) {
    return `
      <a href="category.html?cat=${encodeURIComponent(cat.id)}&lang=${I18N.lang}" class="list-item">
        <div class="item-info">
          <h3 class="item-title">${highlight(I18N.catTitle(cat), query)}</h3>
          <span class="item-count" style="color: ${esc(cat.color)};">${t("recipes.viewRecipes")}</span>
        </div>
        <div class="item-icon" style="background-color: ${esc(cat.color)}26; color: ${esc(cat.color)};">
          ${esc(cat.icon)}
        </div>
      </a>`;
  }

  function loadAllRecipes() {
    if (!recipesPromise) {
      recipesPromise = fetch(`${API_BASE}/api/recipes?lang=${I18N.lang}`)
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
    lastQuery = query;
    const filtered = hasFilters(filters);
    if (!query && !filtered) {
      resultsBox.hidden = true;
      resultsBox.innerHTML = "";
      listContainer.hidden = false;
      return;
    }

    listContainer.hidden = true;
    resultsBox.hidden = false;

    if (!allRecipes) {
      resultsBox.innerHTML = loadingHTML(3);
      try {
        await loadAllRecipes();
      } catch (err) {
        console.error("Suche fehlgeschlagen:", err);
        if (lastQuery === query) resultsBox.innerHTML = errorHTML();
        return;
      }
      // Inzwischen weitergetippt? Dann zählt nur die neueste Suche.
      if (lastQuery !== query) return;
    }

    // Kategorien nur bei Textsuche zeigen; Filter-Chips wirken auf Rezepte
    const catHits = query && !filtered ? categories.filter((c) => matchesText(I18N.catTitle(c), query)) : [];
    const recipeHits = allRecipes.filter((r) => matchesRecipe(r, query) && matchesFilters(r, filters));

    if (!catHits.length && !recipeHits.length) {
      resultsBox.innerHTML = noResultsHTML(query, filters);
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

  // Auswege in den Zuständen "Fehler" / "nichts gefunden"
  bindEmptyActions(resultsBox, {
    retry: () => runSearch(lastQuery),
    "clear-search": () => clearSearchInput(input),
    "reset-filters": () => {
      filters = resetFilters();
      drawFilterBar();
      runSearch(lastQuery);
    },
  });
  bindEmptyActions(listContainer, {
    retry: () => {
      loadCategoryList();
      drawFilterBar();
    },
  });

  // Kategorien laden
  async function loadCategoryList() {
    listContainer.innerHTML = loadingHTML(4);
    try {
      categories = await RecipeUI.loadCategories();
      listContainer.innerHTML = categories.map((c) => categoryItemHTML(c, "")).join("");
    } catch (error) {
      console.error("Fehler:", error);
      listContainer.innerHTML = errorHTML();
    }
  }
  await loadCategoryList();

  drawFilterBar();

  // Suchfeld verbinden (inkl. ?q=, ?tag= und ?quick= aus der URL, z. B. nach "Zurück")
  const initialQuery = bindSearchInput(input, clearBtn, runSearch);
  if (initialQuery || hasFilters(filters)) runSearch(initialQuery);
});
