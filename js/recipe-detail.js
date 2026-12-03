// Automatische Schritt-Titel ("Schritt 1", "Step 1", "Шаг 1") in der
// aktuellen Sprache anzeigen; eigene Titel bleiben unverändert.
function stepTitle(title, index) {
  if (!title || /^(Schritt|Step|Шаг)\s*\d+$/i.test(title.trim())) {
    return I18N.t("detail.step", { n: index + 1 });
  }
  return title;
}

document.addEventListener("DOMContentLoaded", async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const recipeId = urlParams.get("id");

  if (!recipeId) {
    document.getElementById("detail-title").textContent = I18N.t("detail.none");
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/api/recipes/${recipeId}?lang=${I18N.lang}`);
    if (!response.ok) throw new Error("Rezept konnte nicht geladen werden");

    const recipe = await response.json();

    // 1. Titel & Meta-Werte setzen
    const titleEl = document.getElementById("detail-title");
    titleEl.textContent = recipe.title;
    document.title = `${recipe.title} - Recipe777`;

    // Übersetzung fehlt? Dann kommt das Original – Sprache markieren und Hinweis zeigen
    if (!recipe.translated) {
      document.querySelector(".detail-content")?.setAttribute("lang", recipe.lang);
      const note = document.getElementById("translation-note");
      if (note) {
        note.textContent = I18N.t("detail.notTranslated", { lang: I18N.names[recipe.lang] || recipe.lang });
        note.hidden = false;
      }
    }
    document.getElementById("detail-time").textContent = `${recipe.prepTime} ${I18N.t("unit.min")}`;
    document.getElementById("detail-portions").textContent = `${recipe.portions || 4} ${I18N.t("unit.persons")}`;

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

    // 3. Bild setzen
    const imgEl = document.getElementById("detail-img");
    if (recipe.imageUrl) {
      imgEl.src = recipe.imageUrl;
    } else {
      // Kein Foto: Platzhalter in Kategoriefarbe statt Standardbild
      imgEl.remove();
      document
        .querySelector(".detail-header")
        .insertAdjacentHTML("afterbegin", RecipeUI.mediaHTML(recipe));
    }

    // 4. Zutaten-Raster aufbauen
    const ingredientsContainer = document.getElementById("detail-ingredients");
    if (Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0) {
      ingredientsContainer.innerHTML = recipe.ingredients
        .map((ing) => `<div class="ingredient-item">${ing}</div>`)
        .join("");
    }

    // 5. Zubereitungsschritte aufbauen
    const instructionsContainer = document.getElementById("detail-instructions");
    if (Array.isArray(recipe.instructions) && recipe.instructions.length > 0) {
      instructionsContainer.innerHTML = recipe.instructions
        .map(
          (step, index) => `
          <div class="instruction-step">
            <div class="step-number">${index + 1}</div>
            <div class="step-text">
              <strong>${stepTitle(step.title, index)}</strong>
              ${step.text}
            </div>
          </div>
        `
        )
        .join("");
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