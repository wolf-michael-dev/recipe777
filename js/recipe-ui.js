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

  // =========================================
  // SUCHE
  // =========================================
  // Klein, ohne Akzente, ё = е – damit "ежик" auch "Ёжик" findet
  const normalize = (str) =>
    String(str ?? "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "");

  const queryWords = (query) => normalize(query).split(/\s+/).filter(Boolean);

  // Treffer, wenn ALLE Suchwörter im Titel oder in den Zutaten vorkommen
  function matchesRecipe(recipe, query) {
    const words = queryWords(query);
    if (!words.length) return true;
    const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
    const haystack = normalize(`${recipe.title} ${ingredients.join(" ")}`);
    return words.every((w) => haystack.includes(w));
  }

  function matchesText(text, query) {
    const words = queryWords(query);
    const haystack = normalize(text);
    return words.every((w) => haystack.includes(w));
  }

  // Text escapen und Suchwörter mit <mark> hervorheben
  function highlight(text, query) {
    const raw = String(text ?? "");
    const words = String(query ?? "").trim().split(/\s+/).filter(Boolean);
    if (!words.length) return esc(raw);
    const pattern = new RegExp(
      `(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
      "gi",
    );
    return raw
      .split(pattern)
      .map((part, i) => (i % 2 === 1 ? `<mark>${esc(part)}</mark>` : esc(part)))
      .join("");
  }

  function debounce(fn, ms) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), ms);
    };
  }

  // Rezept-Karte für Listen (Kategorie-Seite & Suchergebnisse)
  function listCardHTML(recipe, query, { showChip = true } = {}) {
    const t = window.I18N ? I18N.t : (k) => k;
    return `
      <a href="recipe-detail.html?id=${encodeURIComponent(recipe.id)}" class="list-card">
        <div class="list-card-image-wrapper">
          ${mediaHTML(recipe, "list-card-img")}
          ${showChip ? chipHTML(recipe.category) : ""}
        </div>
        <div class="list-card-info">
          <div class="list-card-text">
            <h3 class="list-card-title">${highlight(recipe.title, query)}</h3>
            <span class="list-card-meta">⏱ ${esc(recipe.prepTime)} ${t("unit.min")} • 👤 ${esc(recipe.portions || 4)} ${t("unit.persons")}</span>
          </div>
          <div class="list-card-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></div>
        </div>
      </a>`;
  }

  // Verbindet ein Suchfeld mit seinem ×-Button, Esc und ?q= in der URL
  function bindSearchInput(input, clearBtn, onSearch) {
    const urlQuery = new URLSearchParams(location.search).get("q") || "";
    input.value = urlQuery;

    const sync = () => {
      const q = input.value.trim();
      if (clearBtn) clearBtn.hidden = !input.value;
      // Suchbegriff in der URL merken, damit "Zurück" die Suche wiederherstellt
      const url = new URL(location.href);
      if (q) url.searchParams.set("q", q);
      else url.searchParams.delete("q");
      history.replaceState(null, "", url);
      onSearch(q);
    };
    const debounced = debounce(sync, 150);

    input.addEventListener("input", () => {
      if (clearBtn) clearBtn.hidden = !input.value;
      debounced();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && input.value) {
        input.value = "";
        sync();
      } else if (e.key === "Enter") {
        input.blur(); // Tastatur am Handy schließen
      }
    });
    clearBtn?.addEventListener("click", () => {
      input.value = "";
      sync();
      input.focus();
    });

    if (clearBtn) clearBtn.hidden = !input.value;
    return urlQuery.trim();
  }

  window.RecipeUI = {
    esc,
    styleFor,
    mediaHTML,
    chipHTML,
    normalize,
    matchesRecipe,
    matchesText,
    highlight,
    listCardHTML,
    bindSearchInput,
  };
})();
