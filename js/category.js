document.addEventListener("DOMContentLoaded", async () => {
  const listContainer = document.getElementById("recipe-list");
  const headerTitle = document.getElementById("cat-title");

  // 1. Kategorie aus der URL auslesen (?cat=soups)
  const urlParams = new URLSearchParams(window.location.search);
  const currentCategory = urlParams.get("cat");

  // Überschrift = Name der Kategorie (läuft parallel, Fehler sind egal)
  if (currentCategory && headerTitle) {
    RecipeUI.loadCategories()
      .then((cats) => {
        const cat = cats.find((c) => c.id === currentCategory);
        if (cat) {
          headerTitle.textContent = `${cat.icon || ""} ${I18N.catTitle(cat)}`.trim();
          document.title = `${I18N.catTitle(cat)} - Recipe777`;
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
  const { esc, matchesRecipe, listCardHTML, bindSearchInput, readFilters, hasFilters, matchesFilters, renderFilterBar } =
    RecipeUI;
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
    RecipeUI.loadTags()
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
        ? `<div class="search-empty">
             <span class="search-empty-icon" aria-hidden="true">🔍</span>
             <p class="search-empty-title">${esc(query ? t("search.noResults", { q: query }) : t("filter.noResults"))}</p>
             <p class="search-empty-hint">${t(query ? "search.noResultsHint" : "filter.noResultsHint")}</p>
           </div>`
        : `<p class="search-status">${t("category.empty")}</p>`;
      return;
    }

    listContainer.innerHTML = hits.map((r) => listCardHTML(r, query, { showChip: false })).join("");
  }

  try {
    const response = await fetch(apiUrl);
    if (!response.ok) throw new Error("Fehler beim Abruf");
    recipes = await response.json();
    await RecipeUI.loadTags().catch(() => {}); // für Suche nach Tag-Namen

    const initialQuery = bindSearchInput(searchInput, clearBtn, render);
    render(initialQuery);
  } catch (err) {
    console.error(err);
    listContainer.innerHTML = `<p class="search-status is-error">${t("error.backend")}</p>`;
  }
});
