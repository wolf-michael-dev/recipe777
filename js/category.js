document.addEventListener("DOMContentLoaded", async () => {
  const listContainer = document.getElementById("recipe-list");
  const headerTitle = document.getElementById("cat-title");

  // 1. Kategorie aus der URL auslesen (?cat=soups)
  const urlParams = new URLSearchParams(window.location.search);
  const currentCategory = urlParams.get("cat");

  // Überschrift = Name der Kategorie (läuft parallel, Fehler sind egal;
  // bei "Erneut versuchen" wird sie noch einmal geholt)
  let titleShown = false;
  function loadTitle() {
    if (!currentCategory || !headerTitle || titleShown) return;
    RecipeUI.loadCategories()
      .then((cats) => {
        const cat = cats.find((c) => c.id === currentCategory);
        if (cat) {
          titleShown = true;
          headerTitle.textContent = `${cat.icon || ""} ${I18N.catTitle(cat)}`.trim();
          document.title = I18N.t("title.categoryOf", { cat: I18N.catTitle(cat) });
        }
      })
      .catch(() => {});
  }

  // 2. Passende Rezepte vom Backend laden
  const apiUrl = currentCategory
    ? `${API_BASE}/api/recipes?cat=${encodeURIComponent(currentCategory)}&lang=${I18N.lang}`
    : `${API_BASE}/api/recipes?lang=${I18N.lang}`;

  const searchInput = document.getElementById("search-input");
  const clearBtn = document.getElementById("search-clear");
  const countEl = document.getElementById("search-count");
  const filterBar = document.getElementById("filter-bar");
  const { matchesRecipe, listCardHTML, bindSearchInput, readFilters, hasFilters, matchesFilters, renderFilterBar } =
    RecipeUI;
  const { loadingHTML, errorHTML, noResultsHTML, bindEmptyActions, clearSearchInput, resetFilters } = RecipeUI;
  const t = I18N.t;
  let recipes = [];
  let filters = readFilters();
  let lastQuery = "";

  // Liste anzeigen – gefiltert nach Suchbegriff und Filter-Chips
  function render(query = lastQuery) {
    lastQuery = query;
    const hits = recipes.filter((r) => matchesRecipe(r, query) && matchesFilters(r, filters));
    const filtered = query || hasFilters(filters);

    // Nur Tags anbieten, die in dieser Kategorie vorkommen
    const present = new Set(recipes.flatMap((r) => r.tags || []));
    // Leere Kategorie: nichts zu filtern
    if (!recipes.length) filterBar.hidden = true;
    else RecipeUI.loadTags()
      .then((tags) =>
        renderFilterBar(filterBar, tags.filter((tag) => present.has(tag.id)), filters, (next) => {
          filters = next;
          render();
        }),
      )
      .catch(() => {});

    if (filtered && hits.length) {
      countEl.hidden = false;
      countEl.textContent = t("search.count", { n: hits.length });
    } else {
      countEl.hidden = true;
    }

    if (!hits.length) {
      listContainer.innerHTML = filtered
        ? noResultsHTML(query, filters)
        : `<div class="search-empty">
             <span class="search-empty-icon" aria-hidden="true">🍽️</span>
             <p class="search-empty-title">${RecipeUI.esc(t("category.empty"))}</p>
             <p class="search-empty-hint">${RecipeUI.esc(t("category.emptyHint"))}</p>
             <a class="empty-action" href="submit-recipe.html">${RecipeUI.esc(t("profile.submit"))}</a>
           </div>`;
      return;
    }

    listContainer.innerHTML = hits.map((r) => listCardHTML(r, query, { showChip: false })).join("");
  }

  bindEmptyActions(listContainer, {
    retry: () => load(),
    "clear-search": () => clearSearchInput(searchInput),
    "reset-filters": () => {
      filters = resetFilters();
      render();
    },
  });

  let searchBound = false;
  async function load() {
    loadTitle();
    listContainer.innerHTML = loadingHTML(3);
    try {
      const response = await fetch(apiUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      recipes = await response.json();
      await RecipeUI.loadTags().catch(() => {}); // für Suche nach Tag-Namen

      if (!searchBound) {
        searchBound = true;
        lastQuery = bindSearchInput(searchInput, clearBtn, render);
      }
      render(lastQuery);
    } catch (err) {
      console.error(err);
      countEl.hidden = true;
      listContainer.innerHTML = errorHTML();
    }
  }
  load();
});
