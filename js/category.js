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

  const searchInput = document.getElementById("search-input");
  const clearBtn = document.getElementById("search-clear");
  const countEl = document.getElementById("search-count");
  const { esc, matchesRecipe, listCardHTML, bindSearchInput } = RecipeUI;
  const t = I18N.t;
  let recipes = [];

  // Liste anzeigen – gefiltert nach dem Suchbegriff
  function render(query) {
    const hits = recipes.filter((r) => matchesRecipe(r, query));

    if (query && hits.length) {
      countEl.hidden = false;
      countEl.textContent = t("search.count", { n: hits.length });
    } else {
      countEl.hidden = true;
    }

    if (!hits.length) {
      listContainer.innerHTML = query
        ? `<div class="search-empty">
             <span class="search-empty-icon" aria-hidden="true">🔍</span>
             <p class="search-empty-title">${esc(t("search.noResults", { q: query }))}</p>
             <p class="search-empty-hint">${t("search.noResultsHint")}</p>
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

    const initialQuery = bindSearchInput(searchInput, clearBtn, render);
    render(initialQuery);
  } catch (err) {
    console.error(err);
    listContainer.innerHTML = `<p class="search-status is-error">${t("error.backend")}</p>`;
  }
});
