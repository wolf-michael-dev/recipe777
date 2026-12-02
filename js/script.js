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

  // --- DYNAMISCHES KARUSSELL & LAZY LOADING ---
  const carousel = document.getElementById("featured-carousel");
  const observerTarget = document.getElementById("carousel-observer-target");

  let loadedRecipeIds = [];
  let isLoading = false;
  let observer;

  async function loadRandomRecipes() {
    if (isLoading || !carousel) return;
    isLoading = true;

    try {
      const excludeParam =
        loadedRecipeIds.length > 0
          ? `&exclude=${loadedRecipeIds.join(",")}`
          : "";
      const response = await fetch(
        `https://recipe777-test.loca.lt/`,
      );
      const recipes = await response.json();

      if (recipes.length === 0) {
        if (observer) observer.disconnect();
        return;
      }

      recipes.forEach((recipe) => {
        loadedRecipeIds.push(recipe.id);

        const card = document.createElement("article");
        card.className = "recipe-card snap-card";

        card.innerHTML = `
          <div class="card-image-wrapper">
            <a href="pages/recipe-detail.html?id=${recipe.id}" style="display: block; text-decoration: none;">
              <img src="${recipe.imageUrl || "assets/images/torte.webp"}" alt="${recipe.title}" class="card-img" loading="lazy" />
              <div class="card-overlay">
                <span class="badge">${t("home.badge")}</span>
                <h2 class="card-title">${recipe.title}</h2>
              </div>
            </a>
          </div>
          
          <button class="expand-btn" type="button">
            ${t("home.btnExpand")}
          </button>
          
          <div class="card-details">
            <div class="details-content">
              <p><strong>${t("home.timeLbl")}</strong> ${recipe.prepTime} ${t("unit.min")}</p>
              <ul>
                ${recipe.ingredients.map((ing) => `<li>${ing}</li>`).join("")}
              </ul>
            </div>
          </div>
        `;

        carousel.insertBefore(card, observerTarget);
      });
    } catch (err) {
      console.error("Fehler beim Laden der Empfehlungen:", err);
    } finally {
      isLoading = false;
    }
  }

  // Initiales Laden
  loadRandomRecipes();

  // Observer für Infinite Scroll (Lazy Loading)
  if (carousel && observerTarget) {
    observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadRandomRecipes();
        }
      },
      {
        root: carousel,
        rootMargin: "0px 150px 0px 0px",
        threshold: 0,
      },
    );

    setTimeout(() => {
      observer.observe(observerTarget);
    }, 500);
  }

  // --- AKKORDEON & SCROLL LOGIK ---
  if (carousel) {
    carousel.addEventListener(
      "wheel",
      (evt) => {
        evt.preventDefault();
        carousel.scrollBy({
          left: evt.deltaY > 0 ? 300 : -300,
          behavior: "smooth",
        });
      },
      { passive: false },
    );

    carousel.addEventListener("click", (e) => {
      if (e.target.classList.contains("expand-btn")) {
        const btn = e.target;
        const details = btn.nextElementSibling;
        const isOpen = details.classList.contains("open");

        btn.style.opacity = "0";

        setTimeout(() => {
          if (isOpen) {
            details.classList.remove("open");
            btn.textContent = t("home.btnExpand");
          } else {
            details.classList.add("open");
            btn.textContent = t("home.btnCollapse");
          }
          btn.style.opacity = "1";
        }, 150);
      }
    });
  }
});
