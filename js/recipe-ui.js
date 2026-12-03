// =========================================
// Recipe777 – gemeinsame Helfer für Rezept-Darstellung
// =========================================
// Wird auf Startseite, Kategorie- und Detailseite genutzt.
// Benötigt js/i18n.js (für die Kategorienamen).
(function () {
  // Kategorien kommen aus der Datenbank (loadCategories). Diese Liste ist nur
  // der Ersatz, falls das Backend (noch) nicht antwortet.
  const CATEGORY_STYLE = {
    mains: { emoji: "🍴", color: "#f59e0b", key: "home.catMains" },
    soups: { emoji: "🥣", color: "#ef4444", key: "home.catSoups" },
    seafood: { emoji: "🐟", color: "#0fb8cc", key: "home.catFish" },
    salads: { emoji: "🥗", color: "#22c55e", key: "home.catSalads" },
    baking: { emoji: "🧁", color: "#ec4899", key: "home.catBaking" },
  };
  const DEFAULT_STYLE = { emoji: "🍽️", color: "#0fb8cc", key: null };

  // Text aus der Datenbank sicher ins HTML einsetzen
  const HEART =
    '<svg class="heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5l-1.3-1.2C5.6 14.7 2.5 11.9 2.5 8.4 2.5 5.6 4.7 3.5 7.4 3.5c1.6 0 3.1.7 4.1 1.9 1-1.2 2.5-1.9 4.1-1.9 2.8 0 4.9 2.1 4.9 4.9 0 3.5-3.1 6.3-8.2 10.9L12 20.5z"/></svg>';

  const esc = (str) =>
    String(str ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );

  // Kategorien einmal pro Seite laden und für Chips/Platzhalter merken
  let categoriesPromise = null;
  const loadedStyles = {};

  function loadCategories() {
    if (!categoriesPromise) {
      categoriesPromise = fetch(`${window.API_BASE}/api/categories`)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((cats) => {
          cats.forEach((c) => {
            loadedStyles[c.id] = {
              emoji: c.icon || DEFAULT_STYLE.emoji,
              color: c.color || DEFAULT_STYLE.color,
              title: window.I18N ? I18N.catTitle(c) : c.id,
            };
          });
          return cats;
        })
        .catch((err) => {
          categoriesPromise = null; // beim nächsten Mal neu versuchen
          throw err;
        });
    }
    return categoriesPromise;
  }

  // Tags (Küche, Ernährung, Zutat, Anlass) einmal pro Seite laden
  const TAG_KIND_ORDER = ["diet", "cuisine", "ingredient", "occasion"];
  const QUICK_MINUTES = 30;
  let tagsPromise = null;
  const tagById = {};

  function loadTags() {
    if (!tagsPromise) {
      tagsPromise = fetch(`${window.API_BASE}/api/tags`)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((tags) => {
          tags.sort(
            (a, b) => TAG_KIND_ORDER.indexOf(a.kind) - TAG_KIND_ORDER.indexOf(b.kind) || a.sortOrder - b.sortOrder,
          );
          tags.forEach((t) => (tagById[t.id] = t));
          return tags;
        })
        .catch((err) => {
          tagsPromise = null;
          throw err;
        });
    }
    return tagsPromise;
  }

  const tagTitle = (id) => {
    const tag = tagById[id];
    return tag ? tag.titles[window.I18N ? I18N.lang : "en"] || id : id;
  };

  const styleFor = (category) => loadedStyles[category] || CATEGORY_STYLE[category] || DEFAULT_STYLE;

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
    const title = s.title || (s.key && window.I18N ? I18N.t(s.key) : "");
    if (!title) return "";
    return `<span class="card-chip">${s.emoji} ${esc(title)}</span>`;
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
    const tagNames = (recipe.tags || []).map(tagTitle).join(" "); // "вегетар" findet vegetarische Rezepte
    const haystack = normalize(`${recipe.title} ${ingredients.join(" ")} ${tagNames}`);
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
      <div class="list-card-wrap">
      ${favButtonHTML(recipe.id, "on-image")}
      <a href="recipe-detail.html?id=${encodeURIComponent(recipe.id)}" class="list-card">
        <div class="list-card-image-wrapper">
          ${mediaHTML(recipe, "list-card-img")}
          ${showChip ? chipHTML(recipe.category) : ""}
        </div>
        <div class="list-card-info">
          <div class="list-card-text">
            <h3 class="list-card-title" lang="${esc(recipe.lang || "")}">${highlight(recipe.title, query)}</h3>
            <span class="list-card-meta">⏱ ${esc(recipe.prepTime)} ${t("unit.min")} • 👤 ${esc(recipe.portions || 4)} ${t("unit.persons")}</span>
          </div>
          <div class="list-card-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></div>
        </div>
      </a>
      </div>`;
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

  // =========================================
  // FILTER-CHIPS (Schnell + Tags), Zustand in der URL (?tag=a,b&quick=1)
  // =========================================
  function readFilters() {
    const params = new URLSearchParams(location.search);
    return {
      quick: params.get("quick") === "1",
      tags: (params.get("tag") || "").split(",").filter(Boolean),
    };
  }

  function writeFilters({ quick, tags }) {
    const url = new URL(location.href);
    if (quick) url.searchParams.set("quick", "1");
    else url.searchParams.delete("quick");
    if (tags.length) url.searchParams.set("tag", tags.join(","));
    else url.searchParams.delete("tag");
    history.replaceState(null, "", url);
  }

  const hasFilters = (f) => f.quick || f.tags.length > 0;

  // Rezept passt, wenn es schnell ist (falls gewählt) und ALLE gewählten Tags hat
  function matchesFilters(recipe, f) {
    if (f.quick && !(recipe.prepTime <= QUICK_MINUTES)) return false;
    return f.tags.every((t) => (recipe.tags || []).includes(t));
  }

  // Leiste zeichnen. availableTags = nur Tags, die in der aktuellen Liste vorkommen.
  function renderFilterBar(container, availableTags, filters, onChange) {
    const t = window.I18N ? I18N.t : (k) => k;
    const chip = (key, label, active) =>
      `<button type="button" class="filter-chip${active ? " active" : ""}" data-key="${esc(key)}" aria-pressed="${active}">${esc(label)}</button>`;

    // Gewählte Tags immer zeigen, auch wenn sie gerade keine Treffer haben
    const ids = new Set([...availableTags.map((tag) => tag.id), ...filters.tags]);
    const ordered = Object.values(tagById).filter((tag) => ids.has(tag.id));

    container.innerHTML =
      chip("quick", `⏱ ${t("filter.quick")}`, filters.quick) +
      ordered.map((tag) => chip(`tag:${tag.id}`, tagTitle(tag.id), filters.tags.includes(tag.id))).join("") +
      (hasFilters(filters) ? `<button type="button" class="filter-reset" data-key="reset">${esc(t("filter.reset"))}</button>` : "");
    container.hidden = false;

    container.onclick = (e) => {
      const btn = e.target.closest("[data-key]");
      if (!btn) return;
      const key = btn.dataset.key;
      let next = { quick: filters.quick, tags: [...filters.tags] };
      if (key === "reset") next = { quick: false, tags: [] };
      else if (key === "quick") next.quick = !next.quick;
      else {
        const id = key.slice(4);
        next.tags = next.tags.includes(id) ? next.tags.filter((x) => x !== id) : [...next.tags, id];
      }
      writeFilters(next);
      onChange(next);
    };
  }

  // Tags eines Rezepts als Links (Detailseite)
  function tagLinksHTML(recipe) {
    const t = window.I18N ? I18N.t : (k) => k;
    const quick = recipe.prepTime <= QUICK_MINUTES
      ? `<a class="tag-link" href="recipes.html?quick=1">⏱ ${esc(t("filter.quick"))}</a>`
      : "";
    return (
      quick +
      (recipe.tags || [])
        .filter((id) => tagById[id])
        .map((id) => `<a class="tag-link" href="recipes.html?tag=${encodeURIComponent(id)}">${esc(tagTitle(id))}</a>`)
        .join("")
    );
  }

  // =========================================
  // FAVORITEN (im Browser gespeichert, neueste zuerst)
  // =========================================
  const FAV_KEY = "recipe777.favorites";
  const favListeners = new Set();

  function readFavs() {
    try {
      const ids = JSON.parse(localStorage.getItem(FAV_KEY));
      return Array.isArray(ids) ? ids.map(String) : [];
    } catch {
      return [];
    }
  }

  function writeFavs(ids) {
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(ids));
    } catch {
      /* privater Modus: Herz wirkt nur bis zum Neuladen */
    }
  }

  let favIds = readFavs();

  const Favorites = {
    list: () => [...favIds],
    has: (id) => favIds.includes(String(id)),
    toggle(id) {
      id = String(id);
      const on = !Favorites.has(id);
      favIds = on ? [id, ...favIds] : favIds.filter((x) => x !== id);
      writeFavs(favIds);
      favChanged();
      pushFav(id, on);
      return on;
    },
    // Gelöschte Rezepte aus der Liste werfen
    keepOnly(validIds) {
      const valid = new Set(validIds.map(String));
      const next = favIds.filter((id) => valid.has(id));
      if (next.length !== favIds.length) {
        favIds = next;
        writeFavs(favIds);
      }
    },
    onChange: (fn) => favListeners.add(fn),
  };

  // ---------- Abgleich mit dem Nutzer-Konto (auth.js) ----------
  // Angemeldet: der Server ist die Quelle, localStorage nur der schnelle Zwischenspeicher.
  const loggedIn = () => !!(window.Auth && Auth.isLoggedIn());

  function setFromServer(ids) {
    const next = ids.map(String);
    if (next.join() === favIds.join()) return;
    favIds = next;
    writeFavs(favIds);
    favChanged();
  }

  async function pushFav(id, on) {
    if (!loggedIn()) return;
    try {
      const r = on
        ? await Auth.api("/favorites", { method: "POST", body: { ids: [Number(id)] } })
        : await Auth.api(`/favorites/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (r.ok) setFromServer(r.data.ids);
    } catch {
      /* offline: Herz gilt lokal, beim nächsten Laden gleicht pullFavs ab */
    }
  }

  // Beim Laden: Serverstand übernehmen (Änderungen von anderen Geräten)
  async function pullFavs() {
    if (!loggedIn()) return;
    try {
      const r = await Auth.api("/favorites");
      if (r.ok) setFromServer(r.data.ids);
    } catch {
      /* offline */
    }
  }
  pullFavs();

  // Alle Herz-Knöpfe auf der Seite auf den aktuellen Stand bringen
  function syncFavButtons(root = document) {
    const t = window.I18N ? I18N.t : (k) => k;
    root.querySelectorAll("[data-fav-id]").forEach((btn) => {
      const on = Favorites.has(btn.dataset.favId);
      btn.classList.toggle("is-fav", on);
      btn.setAttribute("aria-pressed", String(on));
      const label = t(on ? "fav.remove" : "fav.add");
      btn.setAttribute("aria-label", label);
      btn.title = label;
    });
  }

  function favChanged() {
    syncFavButtons();
    favListeners.forEach((fn) => fn(Favorites.list()));
  }

  // Ein Klick-Handler für alle Herz-Knöpfe (auch später eingefügte Karten)
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-fav-id]");
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const on = Favorites.toggle(btn.dataset.favId);
    if (on) {
      btn.classList.remove("pop");
      void btn.offsetWidth; // Animation neu starten
      btn.classList.add("pop");
    }
  });

  // Änderungen aus einem anderen Tab übernehmen
  window.addEventListener("storage", (e) => {
    if (e.key !== FAV_KEY) return;
    favIds = readFavs();
    favChanged();
  });

  // Nach dem Rendern von Karten: Herzen korrekt füllen
  const observer = new MutationObserver((records) => {
    if (records.some((r) => [...r.addedNodes].some((n) => n.nodeType === 1 && (n.matches?.("[data-fav-id]") || n.querySelector?.("[data-fav-id]"))))) {
      syncFavButtons();
    }
  });
  const startObserver = () => observer.observe(document.body, { childList: true, subtree: true });
  if (document.body) startObserver();
  else document.addEventListener("DOMContentLoaded", startObserver);

  const favButtonHTML = (id, extraClass = "") =>
    `<button type="button" class="fav-btn ${extraClass}" data-fav-id="${esc(id)}" aria-pressed="false">${HEART}</button>`;

  window.Favorites = Favorites;

  window.RecipeUI = {
    esc,
    loadCategories,
    loadTags,
    tagTitle,
    readFilters,
    hasFilters,
    matchesFilters,
    renderFilterBar,
    tagLinksHTML,
    styleFor,
    mediaHTML,
    chipHTML,
    normalize,
    matchesRecipe,
    matchesText,
    highlight,
    listCardHTML,
    favButtonHTML,
    syncFavButtons,
    bindSearchInput,
  };
})();
