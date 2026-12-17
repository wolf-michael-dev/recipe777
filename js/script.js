// 1. Übersetzungen kommen aus js/i18n.js (window.I18N)

const dailyVerses = [
  {
    de: {
      text: "„Wir wissen aber, dass denen, die Gott lieben, alle Dinge zum Besten dienen.“",
      ref: "Römer 8:28",
    },
    en: {
      text: "“And we know that in all things God works for the good of those who love him.”",
      ref: "Romans 8:28",
    },
    ru: {
      text: "«Любящим Бога, призванным по Его изволению, все содействует ко благу.»",
      ref: "Римлянам 8:28",
    },
  },
  {
    de: {
      text: "„Der Herr ist mein Hirte, mir wird nichts mangeln.“",
      ref: "Psalm 23:1",
    },
    en: {
      text: "“The Lord is my shepherd, I lack nothing.”",
      ref: "Psalm 23:1",
    },
    ru: {
      text: "«Господь — Пастырь мой; я ни в чем не буду нуждаться.»",
      ref: "Псалом 22:1",
    },
  },
  {
    de: {
      text: "„Alle eure Dinge lasst in der Liebe geschehen!“",
      ref: "1. Korinther 16:14",
    },
    en: { text: "“Do everything in love.”", ref: "1 Corinthians 16:14" },
    ru: { text: "«Все у вас да будет с любовью.»", ref: "1 Коринфянам 16:14" },
  },
  {
    de: {
      text: "„Befiehl dem Herrn deine Wege und hoffe auf ihn, er wird's wohlmachen.“",
      ref: "Psalm 37:5",
    },
    en: {
      text: "“Commit your way to the Lord; trust in him and he will do this.”",
      ref: "Psalm 37:5",
    },
    ru: {
      text: "«Предай Господу путь твой и уповай на Него, и Он совершит.»",
      ref: "Псалом 36:5",
    },
  },
  {
    de: {
      text: "„Gott ist unsere Zuversicht und Stärke, eine Hilfe in den großen Nöten.“",
      ref: "Psalm 46:2",
    },
    en: {
      text: "“God is our refuge and strength, an ever-present help in trouble.”",
      ref: "Psalm 46:1",
    },
    ru: {
      text: "«Бог нам прибежище и сила, скорый помощник в бедах.»",
      ref: "Псалом 45:2",
    },
  },
  {
    de: {
      text: "„Was bei den Menschen unmöglich ist, das ist bei Gott möglich.“",
      ref: "Lukas 18:27",
    },
    en: {
      text: "“What is impossible with man is possible with God.”",
      ref: "Luke 18:27",
    },
    ru: {
      text: "«Невозможное человекам возможно Богу.»",
      ref: "Луки 18:27",
    },
  },
];

// 2. Aktuelle Sprache (aus i18n.js)
const lang = I18N.lang;
const t = I18N.t;

const setText = (id, value) => {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
};

// 3. Betriebssystem erkennen
function applyOSTheme() {
  const urlParams = new URLSearchParams(window.location.search);
  const forceTheme = urlParams.get("theme");

  if (forceTheme === "apple") {
    document.body.classList.add("theme-apple");
    return;
  }
  if (forceTheme === "android") {
    document.body.classList.add("theme-android");
    return;
  }

  const userAgent = navigator.userAgent || navigator.vendor || window.opera;
  if (/iPad|iPhone|iPod|Macintosh/.test(userAgent)) {
    document.body.classList.add("theme-apple");
  } else {
    document.body.classList.add("theme-android");
  }
}

// 4. Skript ausführen, sobald die Seite geladen ist
document.addEventListener("DOMContentLoaded", () => {
  applyOSTheme();
  // Statische Texte setzt i18n.js über data-i18n-Attribute

  // Dynamischen Vers des Tages berechnen
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const diff =
    now -
    start +
    (start.getTimezoneOffset() - now.getTimezoneOffset()) * 60 * 1000;
  const oneDay = 1000 * 60 * 60 * 24;
  const dayOfYear = Math.floor(diff / oneDay);

  const verseIndex = dayOfYear % dailyVerses.length;
  const verseOfTheDay = dailyVerses[verseIndex][lang];

  setText("thought-quote", verseOfTheDay.text);
  setText("thought-ref", verseOfTheDay.ref);

  // --- EMPFEHLUNGEN-KARUSSELL (Lazy Loading) ---
  const carousel = document.getElementById("featured-carousel");
  const observerTarget = document.getElementById("carousel-observer-target");
  const prevBtn = document.getElementById("carousel-prev");
  const nextBtn = document.getElementById("carousel-next");

  // RecipeUI gibt es nur auf Seiten mit Rezeptkarten (Startseite)
  const { esc, mediaHTML, chipHTML } = window.RecipeUI || {};

  let loadedRecipeIds = [];
  let isLoading = false;
  let exhausted = false; // alle Rezepte geladen (oder Fehler) – nicht weiter nachladen
  let observer;

  function buildCard(recipe) {
    const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];

    const card = document.createElement("a");
    card.className = "recipe-card snap-card";
    card.href = `pages/recipe-detail.html?id=${encodeURIComponent(recipe.id)}&lang=${I18N.lang}`;
    card.innerHTML = `
      <div class="card-media">${mediaHTML(recipe, "card-img")}${chipHTML(recipe.category)}</div>
      <div class="card-body">
        <h2 class="card-title" lang="${esc(recipe.lang)}">${esc(recipe.title)}</h2>
        <div class="card-meta">
          <span>⏱ ${esc(recipe.prepTime)} ${t("unit.min")}</span>
          <span>👤 ${esc(recipe.portions || 4)} ${t("unit.persons")}</span>
          ${ingredients.length ? `<span>🧺 ${t("home.ingredientsCount", { n: ingredients.length })}</span>` : ""}
        </div>
        ${RecipeUI.statsHTML(recipe, "recipe-stats card-stats")}
        ${ingredients.length ? `<p class="card-ingredients">${ingredients.slice(0, 4).map(esc).join(" · ")}${ingredients.length > 4 ? " …" : ""}</p>` : ""}
      </div>
    `;
    return card;
  }

  function clearSkeletons() {
    carousel.querySelectorAll(".is-skeleton").forEach((el) => el.remove());
  }

  function updateArrows() {
    if (!prevBtn || !nextBtn) return;
    const max = carousel.scrollWidth - carousel.clientWidth - 2;
    prevBtn.disabled = carousel.scrollLeft <= 2;
    nextBtn.disabled = carousel.scrollLeft >= max;
  }

  async function loadRandomRecipes() {
    if (isLoading || exhausted || !carousel) return;
    isLoading = true;

    try {
      const excludeParam =
        loadedRecipeIds.length > 0 ? `&exclude=${loadedRecipeIds.join(",")}` : "";
      // Desktop: gleich mehr laden (3 Karten sind sofort sichtbar), Handy: wenige, der Rest beim Wischen
      const wide = matchMedia("(min-width: 768px)").matches;
      const limit = loadedRecipeIds.length ? 6 : wide ? 9 : 4;
      const response = await fetch(`${API_BASE}/api/recipes/random?limit=${limit}&lang=${lang}${excludeParam}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const recipes = await response.json();

      clearSkeletons();

      if (recipes.length === 0) {
        exhausted = true;
        if (observer) observer.disconnect();
        return;
      }

      recipes.forEach((recipe) => {
        loadedRecipeIds.push(recipe.id);
        carousel.insertBefore(buildCard(recipe), observerTarget);
      });
    } catch (err) {
      console.error("Fehler beim Laden der Empfehlungen:", err);
      exhausted = true; // kein Dauer-Nachladen bei Fehlern
      // Nur beim ersten Laden eine Meldung zeigen, sonst bleiben die vorhandenen Karten
      if (loadedRecipeIds.length === 0) {
        clearSkeletons();
        // Für Besucher verständlich (kein "Backend"), mit "Erneut versuchen"
        const msg = document.createElement("div");
        msg.className = "carousel-empty";
        msg.setAttribute("role", "alert");
        msg.innerHTML = `
          <p class="carousel-empty-title">📡 ${esc(t("home.unavailable"))}</p>
          <p>${esc(t("home.unavailableHint"))}</p>
          <button type="button" class="empty-action">${esc(t("common.retry"))}</button>`;
        msg.querySelector("button").addEventListener("click", () => location.reload());
        carousel.insertBefore(msg, observerTarget);
        if (observer) observer.disconnect();
      }
    } finally {
      isLoading = false;
      requestAnimationFrame(() => {
        updateArrows();
        // Füllt das Geladene das Karussell nicht ganz (breiter Bildschirm)? Dann gleich
        // mehr holen – sonst gäbe es nichts zum Weiterblättern und nichts lädt nach
        const room = carousel.scrollWidth - carousel.clientWidth;
        if (loadedRecipeIds.length && room < 300 && !exhausted) {
          loadRandomRecipes();
        }
      });
    }
  }

  // --- KATEGORIEN (aus der Datenbank) ---
  const HOME_CATEGORY_COUNT = 4;
  const categoriesGrid = document.getElementById("categories-grid");
  const categoriesReady = window.RecipeUI ? RecipeUI.loadCategories() : Promise.reject(new Error("no RecipeUI"));

  if (categoriesGrid) {
    categoriesReady
      .then((cats) => {
        // Bei jedem Besuch 4 zufällige Kategorien (Kopie mischen, Cache bleibt unverändert)
        const shuffled = cats.slice();
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        categoriesGrid.innerHTML = shuffled
          .slice(0, HOME_CATEGORY_COUNT)
          .map(
            (c) => `
          <a class="category-card" href="pages/category.html?cat=${encodeURIComponent(c.id)}&lang=${I18N.lang}">
            <span class="category-icon" aria-hidden="true">${esc(c.icon || "🍽️")}</span>
            <span class="category-name">${esc(I18N.catTitle(c))}</span>
          </a>`,
          )
          .join("");
      })
      .catch(() => {
        categoriesGrid.innerHTML = `<p class="carousel-empty">${t("error.backend")}</p>`;
      });
  } else {
    categoriesReady.catch(() => {}); // z. B. Profilseite: kein Fehler in der Konsole
  }

  if (carousel) {
    // Erst Kategorien abwarten (für die Chips auf den Karten), dann Rezepte
    categoriesReady.catch(() => {}).finally(loadRandomRecipes);

    // Weitere Rezepte nachladen, wenn das Ende des Karussells in Sicht kommt
    if (observerTarget) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries[0].isIntersecting && loadedRecipeIds.length > 0) loadRandomRecipes();
        },
        { root: carousel, rootMargin: "0px 300px 0px 0px", threshold: 0 },
      );
      observer.observe(observerTarget);
    }

    // Pfeile (Desktop): um eine Kartenbreite weiterblättern
    const scrollStep = (dir) => {
      const card = carousel.querySelector(".recipe-card");
      const step = card ? card.getBoundingClientRect().width + 16 : carousel.clientWidth * 0.8;
      carousel.scrollBy({ left: dir * step, behavior: "smooth" });
    };
    prevBtn?.addEventListener("click", () => scrollStep(-1));
    nextBtn?.addEventListener("click", () => scrollStep(1));
    carousel.addEventListener("scroll", updateArrows, { passive: true });
    window.addEventListener("resize", updateArrows);
    updateArrows();
  }
});
