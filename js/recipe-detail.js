// Eigener Schritt-Titel ("Vorbereiten") oder leer bei automatischen ("Schritt 1", "Step 1", "Шаг 1")
function stepTitle(title) {
  if (!title || /^(Schritt|Step|Шаг)\s*\d+$/i.test(title.trim())) return "";
  return title;
}

// Ein Schritt: oben "Schritt 2" (mit Haken, wenn erledigt), darunter der Text.
// Ein eigener Titel aus älteren Rezepten kommt hinter die Nummer: "Schritt 2 · Sirup".
function stepHTML(step, index, esc) {
  const title = stepTitle(step.title);
  const label = I18N.t("detail.step", { n: index + 1 }) + (title ? ` · ${title}` : "");
  return `<span class="step-label">${esc(label)}<svg class="step-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
            <span class="step-text">${esc(step.text)}</span>`;
}

// =========================================
// Schritte abhaken: Antippen markiert einen Schritt als erledigt.
// Der Fortschritt bleibt beim Neuladen erhalten (nur in diesem Browser)
// und verfällt nach 12 Stunden, damit man beim nächsten Kochen frisch startet.
// =========================================
const STEPS_TTL_MS = 12 * 60 * 60 * 1000;

function loadStepProgress(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Date.now() - saved.at < STEPS_TTL_MS && Array.isArray(saved.done)) return new Set(saved.done);
  } catch {
    /* privater Modus o. Ä. – dann eben ohne Speichern */
  }
  return new Set();
}

function saveStepProgress(key, done) {
  try {
    if (done.size) localStorage.setItem(key, JSON.stringify({ at: Date.now(), done: [...done] }));
    else localStorage.removeItem(key);
  } catch {
    /* ignorieren */
  }
}

function setupStepChecklist(recipeId, container) {
  const key = `recipe777.steps.${recipeId}`;
  const steps = [...container.querySelectorAll(".instruction-step")];
  const progress = document.getElementById("steps-progress");
  const count = document.getElementById("steps-count");
  const done = loadStepProgress(key);

  function update() {
    steps.forEach((el) => {
      const on = done.has(Number(el.dataset.step));
      el.classList.toggle("done", on);
      el.setAttribute("aria-pressed", String(on));
    });
    // Nächster offener Schritt wird hervorgehoben
    const next = steps.find((el) => !done.has(Number(el.dataset.step)));
    steps.forEach((el) => el.classList.toggle("current", done.size > 0 && el === next));

    if (progress) {
      progress.hidden = done.size === 0;
      count.textContent =
        done.size === steps.length
          ? I18N.t("detail.stepsAllDone")
          : I18N.t("detail.stepsDone", { n: done.size, total: steps.length });
      progress.classList.toggle("complete", done.size === steps.length);
    }
  }

  container.addEventListener("click", (e) => {
    const el = e.target.closest(".instruction-step");
    if (!el) return;
    const i = Number(el.dataset.step);
    if (done.has(i)) done.delete(i);
    else {
      done.add(i);
      window.PWA?.suggest("cook"); // dezenter App-Hinweis, siehe pwa.js
    }
    saveStepProgress(key, done);
    update();
  });

  document.getElementById("steps-reset")?.addEventListener("click", () => {
    done.clear();
    saveStepProgress(key, done);
    update();
  });

  update();

  // Für den Kochmodus: Schritte von außen abhaken
  return {
    isDone: (i) => done.has(i),
    setDone(i, on) {
      if (on) done.add(i);
      else done.delete(i);
      saveStepProgress(key, done);
      update();
    },
  };
}

// Zutaten abhaken ("schon bereitgelegt"): gleicher Speicher wie im Kochmodus,
// beide Ansichten bleiben über onChange im Gleichklang.
function setupIngredientChecklist(recipeId) {
  const key = `recipe777.ingr.${recipeId}`;
  const done = loadStepProgress(key);
  const listeners = new Set();
  return {
    isDone: (i) => done.has(i),
    toggle(i) {
      if (done.has(i)) done.delete(i);
      else done.add(i);
      saveStepProgress(key, done);
      listeners.forEach((fn) => fn());
    },
    onChange: (fn) => listeners.add(fn),
  };
}

// Mehrere Fotos im Kopf der Rezeptseite: wischen (scroll-snap), Pfeile, Punkte.
// Das erste Foto ersetzt das bisherige Titelbild (#detail-img), damit es gleich bleibt.
function setupGallery(imgEl, recipe) {
  const esc = RecipeUI.esc;
  const total = recipe.images.length;
  const alt = (i) => `${recipe.title} – ${I18N.t("detail.photoN", { n: i + 1, total })}`;
  const gallery = document.createElement("div");
  gallery.className = "detail-gallery";
  gallery.setAttribute("role", "region");
  gallery.setAttribute("aria-roledescription", "carousel");
  gallery.setAttribute("aria-label", I18N.t("detail.photos"));
  gallery.innerHTML = `
    <div class="gallery-track" tabindex="0">
      ${recipe.images
        .map(
          (url, i) => `<img class="header-bg-img" src="${esc(url)}" alt="${esc(alt(i))}"
            ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} />`,
        )
        .join("")}
    </div>
    <button type="button" class="gallery-nav prev" data-gal="-1" aria-label="${esc(I18N.t("detail.prevPhoto"))}">‹</button>
    <button type="button" class="gallery-nav next" data-gal="1" aria-label="${esc(I18N.t("detail.nextPhoto"))}">›</button>
    <div class="gallery-dots" aria-hidden="true">${recipe.images.map(() => "<span></span>").join("")}</div>
    <p class="visually-hidden" aria-live="polite"></p>`;
  imgEl.replaceWith(gallery);

  const track = gallery.querySelector(".gallery-track");
  const dots = [...gallery.querySelectorAll(".gallery-dots span")];
  const live = gallery.querySelector("[aria-live]");
  let current = -1;
  const index = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
  const paint = () => {
    const i = Math.min(total - 1, Math.max(0, index()));
    if (i === current) return;
    current = i;
    dots.forEach((d, n) => d.classList.toggle("on", n === i));
    gallery.querySelector(".prev").disabled = i === 0;
    gallery.querySelector(".next").disabled = i === total - 1;
    live.textContent = I18N.t("detail.photoN", { n: i + 1, total });
  };
  const go = (dir) => {
    const i = Math.min(total - 1, Math.max(0, index() + dir));
    track.scrollTo({ left: i * track.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  track.addEventListener("scroll", () => requestAnimationFrame(paint), { passive: true });
  gallery.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-gal]");
    if (btn) go(Number(btn.dataset.gal));
  });
  track.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    go(e.key === "ArrowLeft" ? -1 : 1);
  });
  paint();
}

document.addEventListener("DOMContentLoaded", async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const recipeId = urlParams.get("id");

  if (!recipeId) {
    document.getElementById("detail-title").textContent = I18N.t("detail.none");
    return;
  }

  try {
    let response = await fetch(`${API_BASE}/api/recipes/${recipeId}?lang=${I18N.lang}`);
    // Nicht öffentlich? Für den Admin kann es ein Entwurf ("nur für mich") sein
    if (response.status === 404 && window.AdminAuth?.isLoggedIn()) {
      const preview = await fetch(`${API_BASE}/api/admin/recipes/${encodeURIComponent(recipeId)}?lang=${I18N.lang}`, {
        headers: { Authorization: `Bearer ${AdminAuth.token()}` },
      }).catch(() => null);
      if (preview?.ok) response = preview;
    }
    if (!response.ok) throw new Error("Rezept konnte nicht geladen werden");

    const recipe = await response.json();
    const isDraft = recipe.status === "draft";
    if (isDraft) {
      document
        .querySelector(".detail-content")
        ?.insertAdjacentHTML("afterbegin", `<p class="draft-banner" role="status">📝 ${RecipeUI.esc(I18N.t("detail.draftBanner"))}</p>`);
      // Bewerten, Kommentare, "Gekocht"-Fotos, Teilen gehen erst nach dem Veröffentlichen
      ["rating", "cooked", "comments"].forEach((id) => document.getElementById(id)?.remove());
    }

    // 1. Titel & Meta-Werte setzen
    const titleEl = document.getElementById("detail-title");
    titleEl.textContent = recipe.title;
    document.title = I18N.t("title.recipeOf", { title: recipe.title });

    // Übersetzung fehlt? Dann kommt das Original – Sprache markieren und Hinweis zeigen
    if (!recipe.translated) {
      document.querySelector(".detail-content")?.setAttribute("lang", recipe.lang);
      const note = document.getElementById("translation-note");
      if (note) {
        note.textContent = I18N.t("detail.notTranslated", { lang: I18N.names[recipe.lang] || recipe.lang });
        note.hidden = false;
      }
    }
    // Übersetzt? Kleiner Hinweis mit Link zum Original. Und wer z. B. über "Original
    // ansehen" oder einen fremdsprachigen Link kommt, findet zurück zur eigenen Sprache.
    const translatedEl = document.getElementById("detail-translated");
    if (translatedEl) {
      const src = recipe.sourceLang;
      const linkTo = (l, text) =>
        `<a href="recipe-detail.html?id=${encodeURIComponent(recipeId)}&lang=${l}" lang="${l}" hreflang="${l}">${text}</a>`;
      const parts = [];
      const isTranslation = recipe.translated && src && src !== recipe.lang && I18N.names[src];
      if (isTranslation) parts.push(I18N.t(`detail.translatedFrom.${src}`), linkTo(src, I18N.t("detail.viewOriginal")));
      const own = I18N.savedLang;
      if (own && own !== recipe.lang && (recipe.languages || []).includes(own) && !(isTranslation && own === src)) {
        parts.push(linkTo(own, I18N.tIn(own, "detail.readIn")));
      }
      translatedEl.innerHTML = parts.length ? `🌐 ${parts.join(" · ")}` : "";
      translatedEl.hidden = !parts.length;
    }
    document.getElementById("detail-time").textContent = `${recipe.prepTime} ${I18N.t("unit.min")}`;

    // Tags (Küche, Ernährung, …) als Links zur gefilterten Rezeptliste
    RecipeUI.loadTags()
      .then(() => {
        const box = document.getElementById("detail-tags");
        const html = RecipeUI.tagLinksHTML(recipe);
        if (box && html) {
          box.innerHTML = html;
          box.hidden = false;
        }
      })
      .catch(() => {});

    // 2. Erstellungsdatum formatiert anzeigen
    const dateEl = document.getElementById("detail-date");
    if (dateEl) {
      if (recipe.createdAt) {
        const dateObj = new Date(recipe.createdAt.replace(" ", "T"));
        dateEl.textContent = !isNaN(dateObj)
          ? dateObj.toLocaleDateString(I18N.locale, {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
            })
          : recipe.createdAt;
      } else {
        dateEl.textContent = I18N.t("detail.noDate");
      }
    }

    // Aufrufe & Likes für alle. Likes zählen nur angemeldete Nutzer (Favoriten
    // im Konto) – wer angemeldet ist, sieht das eigene Herz sofort in der Zahl.
    function showStats(r) {
      if (r.views === undefined) return;
      const t = I18N.t;
      const viewsEl = document.getElementById("detail-views");
      const likesEl = document.getElementById("detail-likes");
      const label = (el, icon, n, key, aria) => {
        el.innerHTML = `<span aria-hidden="true">${icon}</span> ${RecipeUI.esc(RecipeUI.compactNum(n))}`;
        el.title = t(key, { n });
        el.setAttribute("aria-label", t(aria, { n }));
        el.hidden = false;
      };
      label(viewsEl, "👁", r.views, "stats.views", "stats.views");
      // Zahl springt beim Herz-Klick gleich mit. Ohne Konto zählt das Herz anonym
      // (backend/stats.js), mit Konto zählt der Server das eigene Rezept nicht mit.
      const counted = () => Favorites.has(r.id) && (!Auth.isLoggedIn() || Auth.user()?.id !== r.authorId);
      const base = (r.likes || 0) - (counted() ? 1 : 0);
      const renderLikes = () => label(likesEl, "❤️", Math.max(0, base + (counted() ? 1 : 0)), "stats.likes", "stats.likes");
      renderLikes();
      Favorites.onChange(renderLikes);
    }

    // Von einem Nutzer eingereicht? Dann Namen zeigen
    if (recipe.authorName) {
      const authorLink = document.getElementById("detail-author-name");
      authorLink.textContent = recipe.authorName;
      // Autorenseite mit allen Rezepten dieser Person
      if (recipe.authorId) authorLink.href = `author.html?id=${encodeURIComponent(recipe.authorId)}`;
      document.getElementById("detail-author").hidden = false;
    }

    // 3. Bild setzen
    const imgEl = document.getElementById("detail-img");
    if ((recipe.images || []).length > 1) {
      // Mehrere Fotos: zum Wischen, mit Pfeilen und Punkten
      setupGallery(imgEl, recipe);
    } else if (recipe.imageUrl) {
      imgEl.src = recipe.imageUrl;
      imgEl.alt = recipe.title;
    } else {
      // Kein Foto: Platzhalter in Kategoriefarbe statt Standardbild
      imgEl.remove();
      document
        .querySelector(".detail-header")
        .insertAdjacentHTML("afterbegin", RecipeUI.mediaHTML(recipe));
    }

    // Foto antippen (oder Knopf): ganzes Bild im Vollbild ansehen
    const photos = recipe.images?.length ? recipe.images : recipe.imageUrl ? [recipe.imageUrl] : [];
    if (photos.length) {
      const header = document.querySelector(".detail-header");
      const zoomBtn = document.getElementById("zoom-btn");
      const openAt = () => {
        const track = header.querySelector(".gallery-track");
        const i = track ? Math.round(track.scrollLeft / Math.max(1, track.clientWidth)) : 0;
        window.Lightbox?.open(photos, { index: i, title: recipe.title, returnFocus: zoomBtn });
      };
      header.classList.add("has-photo");
      header.addEventListener("click", (e) => {
        if (e.target.closest(".header-bg-img")) openAt();
      });
      if (zoomBtn) {
        zoomBtn.hidden = false;
        zoomBtn.addEventListener("click", openAt);
      }
    }

    // 4. Zutaten-Raster aufbauen
    const ingredientsContainer = document.getElementById("detail-ingredients");
    const ingrChecklist = setupIngredientChecklist(recipe.id);
    const paintIngredientChecks = () =>
      ingredientsContainer.querySelectorAll(".ingredient-item").forEach((el) => {
        const on = ingrChecklist.isDone(Number(el.dataset.ingr));
        el.classList.toggle("done", on);
        el.setAttribute("aria-pressed", String(on));
      });
    const renderIngredients = (factor) => {
      if (!Array.isArray(recipe.ingredients) || !recipe.ingredients.length) return;
      ingredientsContainer.innerHTML = recipe.ingredients
        .map(
          (ing, i) => `<button type="button" class="ingredient-item" data-ingr="${i}" aria-pressed="false">
            <span class="ingr-box" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
            <span class="ingr-text">${Portions.scaleHTML(ing, factor)}</span>
          </button>`
        )
        .join("");
      paintIngredientChecks();
    };
    ingredientsContainer.addEventListener("click", (e) => {
      const el = e.target.closest(".ingredient-item");
      if (el) ingrChecklist.toggle(Number(el.dataset.ingr));
    });
    ingrChecklist.onChange(paintIngredientChecks);

    // Einkaufsliste: alles, was nicht als "habe ich" abgehakt ist, in der gewählten Portionenzahl
    const shopBtn = document.getElementById("shop-add-btn");
    if (shopBtn && window.Shopping && recipe.ingredients?.length) {
      const updateShopLabel = () => {
        const missing = recipe.ingredients.filter((_, i) => !ingrChecklist.isDone(i)).length;
        const all = missing === 0 || missing === recipe.ingredients.length;
        document.getElementById("shop-add-label").textContent = all
          ? I18N.t("shop.addRecipe")
          : I18N.t("shop.addMissing", { n: missing });
      };
      shopBtn.hidden = false;
      updateShopLabel();
      ingrChecklist.onChange(updateShopLabel);
      shopBtn.addEventListener("click", () => {
        let idx = recipe.ingredients.map((_, i) => i).filter((i) => !ingrChecklist.isDone(i));
        if (!idx.length) idx = recipe.ingredients.map((_, i) => i);
        const added = Shopping.add(recipe, idx, Portions.state.factor, Portions.state.current);
        const toast = document.getElementById("shop-toast");
        toast.innerHTML = `<span>${RecipeUI.esc(
          added ? I18N.t("shop.added", { n: added }) : I18N.t("shop.alreadyThere")
        )}</span><a href="shopping.html">${RecipeUI.esc(I18N.t("shop.openList"))}</a>`;
        toast.hidden = false;
        clearTimeout(shopBtn.toastTimer);
        shopBtn.toastTimer = setTimeout(() => (toast.hidden = true), 4000);
      });
    }
    // Portionen +/−: Mengen in den Zutaten werden mitgerechnet
    Portions.init(recipe, document.getElementById("portions-stepper"), renderIngredients);

    // 5. Zubereitungsschritte aufbauen
    const instructionsContainer = document.getElementById("detail-instructions");
    if (Array.isArray(recipe.instructions) && recipe.instructions.length > 0) {
      const esc = RecipeUI.esc;
      instructionsContainer.innerHTML = recipe.instructions
        .map(
          (step, index) => `
          <button type="button" class="instruction-step" data-step="${index}" aria-pressed="false">
            ${stepHTML(step, index, esc)}
          </button>
        `
        )
        .join("");
      const checklist = setupStepChecklist(recipe.id, instructionsContainer);

      // Kochmodus: Vollbild, ein Schritt nach dem anderen, Timer
      window.CookMode?.init(recipe, checklist, document.getElementById("cook-start"), ingrChecklist);
    }

    // Aufruf zählen (für "Meine Rezepte" der Autorin/des Autors)
    if (!isDraft) RecipeUI.countStat(recipe.id, "view");
    showStats(recipe);

    // Persönliche Notiz (nur für mich)
    if (!isDraft) window.RecipeNotes?.init(recipe, document.getElementById("note-box"));
    // Sterne-Bewertung
    if (!isDraft) window.RecipeRating?.init(recipe);
    // Nährwerte pro Portion
    window.Nutrition?.init(recipe, document.getElementById("nutrition"));
    // Drucken / PDF mit QR-Code
    window.RecipePrint?.init(recipe, document.getElementById("print-btn"));
    // Wochenplan: "In den Wochenplan"
    window.Planner?.initRecipe(recipe, document.getElementById("plan-btn"));
    // Ähnliche Rezepte
    window.SimilarRecipes?.init(recipe, document.getElementById("similar"));
    // "Ich hab's gekocht!"-Fotos
    if (!isDraft) window.CookedPhotos?.init(recipe);

    // Teilen: Bild-Karte mit Foto, Titel und Kurzbeschreibung
    if (!isDraft) window.RecipeShare?.init(recipe, document.getElementById("share-btn"));

    // Herz: Rezept in den Favoriten merken
    const favBtn = document.getElementById("fav-btn");
    if (favBtn && !isDraft) {
      favBtn.dataset.favId = recipe.id;
      favBtn.hidden = false;
      RecipeUI.syncFavButtons();
    }

    // 6. Admin-Buttons aktivieren
    const isAdmin = window.AdminAuth?.isLoggedIn();
    const editBtn = document.getElementById("edit-btn");
    const deleteBtn = document.getElementById("delete-btn");

    if (isAdmin) {
      if (editBtn) {
        editBtn.style.display = "flex";
        editBtn.href = `admin.html?edit=${recipe.id}`;
      }

      if (deleteBtn) {
        deleteBtn.style.display = "flex";
        deleteBtn.onclick = async () => {
          if (!confirm(I18N.t("detail.confirmDelete"))) return;
          try {
            const res = await AdminAuth.fetch(`${API_BASE}/api/recipes/${recipe.id}`, { method: "DELETE" });
            if (res.ok) {
              window.location.href = "recipes.html";
            } else {
              alert(I18N.t("detail.deleteError"));
            }
          } catch (e) {
            alert(I18N.t("detail.deleteNetError"));
          }
        };
      }
    }
  } catch (error) {
    console.error("Fehler beim Laden:", error);
    document.getElementById("detail-title").textContent = I18N.t("detail.loadError");
  }
});