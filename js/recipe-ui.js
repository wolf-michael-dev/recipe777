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
  // Kleines Vorschaubild (max. 640 px, WEBP) statt des Originals (bis 1600 px) für
  // Karten und Listen. SVG und fremde Adressen bleiben, wie sie sind.
  const thumbUrl = (url) => String(url || "").replace(/\/uploads\/([\w.-]+\.(?:jpe?g|png|webp))$/i, "/uploads/thumb/$1");

  function mediaHTML(recipe, imgClass) {
    if (recipe.imageUrl) {
      return `<img src="${esc(thumbUrl(recipe.imageUrl))}" alt="${esc(recipe.title || "")}" class="${imgClass}" loading="lazy" decoding="async" />`;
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
  // Klein, ohne Akzente, ё = е, ß = ss – damit "ежик" auch "Ёжик" und
  // "kase" auch "Käse" findet. Zeichenweise, damit highlight() die Stellen im
  // Originaltext wiederfindet.
  const normChar = (ch) =>
    ch
      .toLowerCase()
      .replace("ё", "е")
      .replace("ß", "ss")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  const normalize = (str) => Array.from(String(str ?? ""), normChar).join("");

  const queryWords = (query) => normalize(query).split(/\s+/).filter(Boolean);

  // Treffer, wenn ALLE Suchwörter im Titel oder in den Zutaten vorkommen
  function matchesRecipe(recipe, query) {
    const words = queryWords(query);
    if (!words.length) return true;
    const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
    const tagNames = (recipe.tags || []).map(tagTitle).join(" "); // "вегетар" findet vegetarische Rezepte
    const others = (recipe.otherTitles || []).join(" ");
    const haystack = normalize(`${recipe.title} ${ingredients.join(" ")} ${tagNames} ${others}`);
    return words.every((w) => haystack.includes(w));
  }

  function matchesText(text, query) {
    const words = queryWords(query);
    const haystack = normalize(text);
    return words.every((w) => haystack.includes(w));
  }

  // Text escapen und Suchwörter mit <mark> hervorheben
  // Fundstellen markieren – mit derselben Normalisierung wie die Suche
  // ("ежик" markiert "Ёжик", "kase" markiert "Käse").
  function highlight(text, query) {
    const raw = String(text ?? "");
    const words = queryWords(query);
    if (!words.length) return esc(raw);
    const chars = Array.from(raw);
    let norm = "";
    const owner = []; // owner[i] = Index des Originalzeichens zu norm[i]
    chars.forEach((ch, i) => {
      const n = normChar(ch);
      norm += n;
      for (let k = 0; k < n.length; k++) owner.push(i);
    });
    const marked = new Array(chars.length).fill(false);
    for (const w of words) {
      for (let pos = norm.indexOf(w); pos !== -1; pos = norm.indexOf(w, pos + 1)) {
        for (let k = pos; k < pos + w.length; k++) marked[owner[k]] = true;
      }
    }
    let out = "";
    let open = false;
    chars.forEach((ch, i) => {
      if (marked[i] && !open) (out += "<mark>"), (open = true);
      if (!marked[i] && open) (out += "</mark>"), (open = false);
      out += esc(ch);
    });
    return open ? `${out}</mark>` : out;
  }

  // ---------- Zustände für Listen: Laden, Fehler, nichts gefunden ----------
  // Platzhalter-Karten in Form der echten Karten (ruhiger als ein Text)
  function loadingHTML(count = 3) {
    const t = window.I18N ? I18N.t : (k) => k;
    const card = `
      <div class="skeleton-card" aria-hidden="true">
        <div class="skeleton-img"></div>
        <div class="skeleton-lines"><span></span><span></span></div>
      </div>`;
    return `<div class="skeleton-list" role="status"><span class="visually-hidden">${esc(t("category.loading"))}</span>${card.repeat(count)}</div>`;
  }

  // Fehler mit "Erneut versuchen" – Klick löst onRetry aus (siehe bindRetry)
  function errorHTML() {
    const t = window.I18N ? I18N.t : (k) => k;
    return `
      <div class="search-empty is-error" role="alert">
        <span class="search-empty-icon" aria-hidden="true">📡</span>
        <p class="search-empty-title">${esc(t("error.backend"))}</p>
        <p class="search-empty-hint">${esc(t("error.backendHint"))}</p>
        <button type="button" class="empty-action" data-empty-action="retry">${esc(t("common.retry"))}</button>
      </div>`;
  }

  // Keine Treffer: passende Auswege anbieten (Suche leeren / Filter zurücksetzen)
  function noResultsHTML(query, filters) {
    const t = window.I18N ? I18N.t : (k) => k;
    const filtered = hasFilters(filters);
    const actions = [];
    if (query) actions.push(["clear-search", "search.clearAction"]);
    if (filtered) actions.push(["reset-filters", "filter.resetAction"]);
    return `
      <div class="search-empty">
        <span class="search-empty-icon" aria-hidden="true">🔍</span>
        <p class="search-empty-title">${esc(query ? t("search.noResults", { q: query }) : t("filter.noResults"))}</p>
        <p class="search-empty-hint">${esc(t(query && filtered ? "search.noResultsBothHint" : query ? "search.noResultsHint" : "filter.noResultsHint"))}</p>
        ${actions.length ? `<div class="empty-actions">${actions.map(([a, key]) => `<button type="button" class="empty-action" data-empty-action="${a}">${esc(t(key))}</button>`).join("")}</div>` : ""}
      </div>`;
  }

  // Klicks auf die Knöpfe oben an einen Container binden (einmal pro Container)
  function bindEmptyActions(container, handlers) {
    container.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-empty-action]");
      if (!btn) return;
      const fn = handlers[btn.dataset.emptyAction];
      if (fn) fn();
    });
  }

  // "Suche leeren" (Suchfeld wie per Hand leeren -> Debounce, URL, Suche)
  function clearSearchInput(input) {
    input.value = "";
    input.dispatchEvent(new Event("input"));
    input.focus();
  }

  // "Filter zurücksetzen": URL leeren, neuen (leeren) Zustand zurückgeben
  function resetFilters() {
    const next = { quick: false, tags: [] };
    writeFilters(next);
    return next;
  }

  function debounce(fn, ms) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), ms);
    };
  }

  // Rezept-Karte für Listen (Kategorie-Seite & Suchergebnisse)
  // Aufrufe & Likes (öffentlich, vom Server). Kompakt: 1,2 Tsd. / 1.2K
  let compactNf = null;
  function compactNum(n) {
    const locale = window.I18N?.locale || undefined;
    if (!compactNf || compactNf.resolvedOptions().locale !== new Intl.NumberFormat(locale).resolvedOptions().locale) {
      compactNf = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
    }
    return compactNf.format(n || 0);
  }

  // "👁 158 ❤️ 2" – leer, wenn der Server (noch) keine Zahlen liefert
  function statsHTML(recipe, cls = "recipe-stats") {
    if (recipe.views === undefined && recipe.likes === undefined) return "";
    const t = window.I18N ? I18N.t : (k) => k;
    const views = recipe.views || 0;
    const likes = recipe.likes || 0;
    return `<span class="${cls}">
      <span title="${esc(t("stats.views", { n: views }))}"><span aria-hidden="true">👁</span> ${esc(compactNum(views))}<span class="visually-hidden"> ${esc(t("my.views"))}</span></span>
      <span title="${esc(t("stats.likes", { n: likes }))}"><span aria-hidden="true">❤️</span> ${esc(compactNum(likes))}<span class="visually-hidden"> ${esc(t("my.likes"))}</span></span>
      ${ratingStatHTML(recipe)}
    </span>`;
  }

  // "★ 4,3" – nur, wenn es schon Bewertungen gibt (backend/ratings.js)
  function formatRating(avg) {
    return new Intl.NumberFormat(window.I18N?.locale || undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(avg || 0);
  }
  function ratingStatHTML(recipe) {
    if (!recipe.ratingCount) return "";
    const t = window.I18N ? I18N.t : (k) => k;
    const label = t("stats.rating", { avg: formatRating(recipe.ratingAvg), n: recipe.ratingCount });
    return `<span title="${esc(label)}"><span class="stat-star" aria-hidden="true">★</span> ${esc(formatRating(recipe.ratingAvg))}<span class="visually-hidden"> ${esc(label)}</span></span>`;
  }

  function listCardHTML(recipe, query, { showChip = true } = {}) {
    const t = window.I18N ? I18N.t : (k) => k;
    return `
      <div class="list-card-wrap">
      ${favButtonHTML(recipe.id, "on-image")}
      <a href="recipe-detail.html?id=${encodeURIComponent(recipe.id)}&lang=${I18N.lang}" class="list-card">
        <div class="list-card-image-wrapper">
          ${mediaHTML(recipe, "list-card-img")}
          ${showChip ? chipHTML(recipe.category) : ""}
        </div>
        <div class="list-card-info">
          <div class="list-card-text">
            <h3 class="list-card-title" lang="${esc(recipe.lang || "")}">${highlight(recipe.title, query)}</h3>
            <span class="list-card-meta">⏱ ${esc(recipe.prepTime)} ${t("unit.min")} • 👤 ${esc(recipe.portions || 4)} ${t("unit.persons")}</span>
            ${statsHTML(recipe, "recipe-stats list-card-stats")}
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
    // Ohne Konto: nur lokal gespeichert, aber als Like gezählt (backend/stats.js)
    if (!loggedIn()) return countStat(id, on ? "like" : "unlike");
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
      window.PWA?.suggest("favorite"); // dezenter App-Hinweis, siehe pwa.js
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

  // Zähler für "Meine Rezepte" (backend/stats.js): kind = "view" | "cooked".
  // Mit Token, damit eigene Aufrufe der Autorin/des Autors nicht zählen. Fehler egal.
  function countStat(recipeId, kind) {
    // Eigene Geräte (Admin) zählen nicht – Aufrufe, "Gekocht" und Likes (auth.js)
    if (window.Auth?.countsVisits && !Auth.countsVisits()) return;
    try {
      const headers = window.Auth?.isLoggedIn() ? { Authorization: `Bearer ${Auth.token()}` } : {};
      fetch(`${API_BASE}/api/recipes/${encodeURIComponent(recipeId)}/${kind}`, { method: "POST", headers, keepalive: true }).catch(() => {});
    } catch {
      /* ignorieren */
    }
  }

  window.RecipeUI = {
    countStat,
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
    thumbUrl,
    chipHTML,
    normalize,
    loadingHTML,
    errorHTML,
    noResultsHTML,
    bindEmptyActions,
    clearSearchInput,
    resetFilters,
    matchesRecipe,
    matchesText,
    highlight,
    listCardHTML,
    favButtonHTML,
    statsHTML,
    formatRating,
    compactNum,
    syncFavButtons,
    bindSearchInput,
  };
})();
