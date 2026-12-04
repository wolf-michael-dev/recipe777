// Favoriten-Seite: zeigt die gemerkten Rezepte (neueste zuerst)
document.addEventListener("DOMContentLoaded", async () => {
  const list = document.getElementById("fav-list");
  const countEl = document.getElementById("fav-count");
  const { esc, listCardHTML } = RecipeUI;
  const t = I18N.t;
  let byId = null; // alle Rezepte aus der API, nach ID

  function emptyHTML() {
    return `
      <div class="search-empty fav-empty">
        <span class="fav-empty-icon" aria-hidden="true"><svg class="heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5l-1.3-1.2C5.6 14.7 2.5 11.9 2.5 8.4 2.5 5.6 4.7 3.5 7.4 3.5c1.6 0 3.1.7 4.1 1.9 1-1.2 2.5-1.9 4.1-1.9 2.8 0 4.9 2.1 4.9 4.9 0 3.5-3.1 6.3-8.2 10.9L12 20.5z"/></svg></span>
        <p class="search-empty-title">${esc(t("fav.emptyTitle"))}</p>
        <p class="search-empty-hint">${esc(t("fav.emptyHint"))}</p>
        <a class="fav-browse" href="recipes.html">${esc(t("fav.browse"))}</a>
      </div>`;
  }

  function render() {
    const recipes = Favorites.list()
      .map((id) => byId[id])
      .filter(Boolean);

    countEl.hidden = recipes.length === 0;
    countEl.textContent = recipes.length === 1 ? t("fav.countOne") : t("fav.count", { n: recipes.length });

    list.innerHTML = recipes.length
      ? recipes.map((r) => listCardHTML(r, "")).join("")
      : emptyHTML();
  }

  if (!Favorites.list().length) {
    byId = {};
    render();
  }

  let listening = false;
  async function load() {
    if (Favorites.list().length) list.innerHTML = RecipeUI.loadingHTML(Math.min(Favorites.list().length, 3));
    try {
      const res = await fetch(`${API_BASE}/api/recipes?lang=${I18N.lang}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const recipes = await res.json();
      byId = Object.fromEntries(recipes.map((r) => [String(r.id), r]));
      Favorites.keepOnly(Object.keys(byId)); // gelöschte Rezepte entfernen
      await RecipeUI.loadCategories().catch(() => {}); // Kategorie-Chips mit Titel
      render();
    } catch (err) {
      console.error("Favoriten konnten nicht geladen werden:", err);
      list.innerHTML = RecipeUI.errorHTML();
      return;
    }
    // Herz auf dieser Seite abgewählt (oder in anderem Tab) -> Liste neu zeichnen
    if (!listening) {
      listening = true;
      Favorites.onChange(render);
    }
  }
  RecipeUI.bindEmptyActions(list, { retry: load });
  load();
});
