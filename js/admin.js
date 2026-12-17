document.addEventListener("DOMContentLoaded", async () => {
  // Ohne gültige Anmeldung direkt zum Login (Server prüft trotzdem jede Änderung)
  if ((await AdminAuth.verify()) === false) {
    AdminAuth.toLogin();
    return;
  }

  document.getElementById("logout-btn")?.addEventListener("click", () => {
    if (confirm(I18N.t("admin.confirmLogout"))) AdminAuth.logout();
  });

  const categorySelect = document.getElementById("category");
  const form = document.getElementById("recipe-form");
  const submitBtn = document.getElementById("submit-btn");
  const adminRecipeList = document.getElementById("admin-recipe-list");
  const headerTitle = document.querySelector("h1");

  const catForm = document.getElementById("category-form");
  const adminCatList = document.getElementById("admin-category-list");

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const urlParams = new URLSearchParams(window.location.search);
  const editId = urlParams.get("edit");
  let reviewStatus = null; // pending/rejected = eingereichtes Nutzer-Rezept
  let categoriesData = [];

  // Fotos (js/admin-images.js) und Entwurf-Schalter
  const images = AdminImages.init({
    list: document.getElementById("image-list"),
    input: document.getElementById("image"),
  });
  const draftBox = document.getElementById("draft");
  let wasDraft = false; // beim Laden ein Entwurf?
  function submitLabel() {
    if (reviewStatus === "pending" || reviewStatus === "rejected") return "admin.saveAndPublish";
    if (draftBox?.checked) return "admin.saveDraft";
    if (wasDraft) return "admin.publishNow";
    return editId ? "admin.saveChanges" : "admin.save";
  }
  draftBox?.addEventListener("change", () => {
    if (!submitBtn.disabled) submitBtn.textContent = I18N.t(submitLabel());
  });

  // =====================================
  // TABS (Adresse: #recipes, #new, #categories, #tags)
  // =====================================
  const TABS = ["recipes", "new", "categories", "tags"];
  const TAB_TITLES = {
    recipes: "admin.tabRecipesTitle",
    new: editId ? "admin.editTitle" : "admin.addTitle",
    categories: "admin.manageCats",
    tags: "admin.manageTags",
  };
  if (editId) {
    const newLink = document.getElementById("tab-new-link");
    if (newLink) newLink.textContent = I18N.t("admin.tabEdit");
  }
  function showTab(name) {
    if (!TABS.includes(name)) name = editId ? "new" : "recipes";
    TABS.forEach((t) => {
      const panel = document.getElementById(`tab-${t}`);
      if (panel) panel.hidden = t !== name;
      const link = document.querySelector(`.admin-tab[data-tab="${t}"]`);
      link?.classList.toggle("active", t === name);
      link?.setAttribute("aria-selected", String(t === name));
    });
    if (headerTitle) headerTitle.textContent = I18N.t(TAB_TITLES[name]);
    if (name === "recipes" && matchMedia("(hover: hover)").matches) document.getElementById("recipe-search")?.focus({ preventScroll: true });
  }
  // "+ Neu" während der Bearbeitung: leeres Formular statt des bearbeiteten Rezepts
  document.getElementById("tab-new-link")?.addEventListener("click", (e) => {
    if (editId && location.hash === "#new") {
      e.preventDefault();
      location.href = "admin.html#new";
    }
  });
  window.addEventListener("hashchange", () => showTab(location.hash.slice(1)));
  showTab(location.hash.slice(1));

  // =====================================
  // KATEGORIEN LOGIK
  // =====================================
  async function loadAdminCategories() {
    try {
      const res = await fetch(`${API_BASE}/api/categories`);
      categoriesData = await res.json();

      categorySelect.innerHTML = categoriesData
        .map((c) => `<option value="${esc(c.id)}">${esc(I18N.catTitle(c))}</option>`)
        .join("");

      renderCategories();
    } catch (err) {
      if (adminCatList)
        adminCatList.innerHTML =
          `<p style='color: var(--danger);'>${I18N.t("admin.loadCatsError")}</p>`;
    }
  }

  function renderCategories() {
    if (!adminCatList) return;
    adminCatList.innerHTML = categoriesData
      .map(
        (cat, index) => `
      <div class="admin-cat-row" style="background: var(--card-bg); border: 1px solid var(--border-color); padding: 14px 16px; border-radius: 16px; display: flex; justify-content: space-between; align-items: center;">
        <div style="display: flex; align-items: center; gap: 12px;">
          <span style="background: ${esc(cat.color)}26; color: ${esc(cat.color)}; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; border-radius: 50%; font-size: 1.2rem;">${esc(cat.icon)}</span>
          <div>
            <strong style="font-size: 1rem; color: var(--text-main); display: block;">${esc(I18N.catTitle(cat))}</strong>
            <span style="font-size: 0.75rem; color: var(--text-muted);">ID: ${esc(cat.id)}</span>
            <span class="lang-badges">${I18N.supported
              .map((l) => `<span class="lang-badge${cat.translated.includes(l) ? "" : " missing"}">${l.toUpperCase()}</span>`)
              .join("")}</span>
          </div>
        </div>
        <div class="admin-cat-actions" style="display: flex; gap: 8px;">
          <button onclick="editCategory('${esc(cat.id)}')" style="background: var(--accent-soft); border: none; color: var(--accent); padding: 8px 12px; border-radius: 10px; cursor: pointer; font-weight: bold;">${I18N.t("common.edit")}</button>
          <button onclick="moveCategory(${index}, -1)" style="background: var(--surface-2); border: none; color: var(--text-main); padding: 8px 12px; border-radius: 10px; cursor: pointer;" ${index === 0 ? "disabled" : ""}>⬆</button>
          <button onclick="moveCategory(${index}, 1)" style="background: var(--surface-2); border: none; color: var(--text-main); padding: 8px 12px; border-radius: 10px; cursor: pointer;" ${index === categoriesData.length - 1 ? "disabled" : ""}>⬇</button>
          <button onclick="deleteCategory('${esc(cat.id)}')" style="background: var(--danger-soft); border: 1px solid var(--danger-soft); color: var(--danger); padding: 8px 12px; border-radius: 10px; cursor: pointer;">${I18N.t("common.delete")}</button>
        </div>
      </div>
    `
      )
      .join("");
  }

  // Kategorie anlegen oder (nach Klick auf "Bearbeiten") ändern
  const catIdInput = document.getElementById("cat-id");
  const catSubmit = document.getElementById("cat-submit");
  const catCancel = document.getElementById("cat-cancel");
  let editingCatId = null;

  function resetCatForm() {
    editingCatId = null;
    catForm.reset();
    catIdInput.readOnly = false;
    catCancel.hidden = true;
    catSubmit.textContent = I18N.t("admin.add");
  }

  window.editCategory = (id) => {
    const cat = categoriesData.find((c) => c.id === id);
    if (!cat) return;
    editingCatId = id;
    catIdInput.value = cat.id;
    catIdInput.readOnly = true; // ID steht in URLs und bleibt fest
    // Nur echte Übersetzungen eintragen, keine Ersatz-Titel
    for (const l of I18N.supported) {
      document.getElementById(`cat-title-${l}`).value = cat.translated.includes(l) ? cat.titles[l] : "";
    }
    document.getElementById("cat-icon").value = cat.icon || "";
    document.getElementById("cat-color").value = cat.color || "#0a84ff";
    catSubmit.textContent = I18N.t("admin.save");
    catCancel.hidden = false;
    catForm.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  if (catForm) {
    catCancel.addEventListener("click", resetCatForm);

    catForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const titles = Object.fromEntries(
        I18N.supported.map((l) => [l, document.getElementById(`cat-title-${l}`).value.trim()]),
      );
      const body = {
        titles,
        icon: document.getElementById("cat-icon").value.trim(),
        color: document.getElementById("cat-color").value,
      };
      if (!editingCatId) body.id = catIdInput.value.trim().toLowerCase().replace(/\s+/g, "-");

      try {
        const res = await AdminAuth.fetch(
          editingCatId ? `${API_BASE}/api/categories/${encodeURIComponent(editingCatId)}` : `${API_BASE}/api/categories`,
          {
            method: editingCatId ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          },
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          alert(data.error || I18N.t("admin.saveError"));
          return;
        }
        resetCatForm();
        loadAdminCategories();
      } catch (err) {
        if (err.message !== "Nicht angemeldet") alert(I18N.t("admin.saveError"));
      }
    });
  }

  window.deleteCategory = async (id) => {
    if (!confirm(I18N.t("admin.confirmDeleteCat"))) return;
    const res = await AdminAuth.fetch(`${API_BASE}/api/categories/${id}`, { method: "DELETE" });
    // 409 = Kategorie enthält noch Rezepte (Fremdschlüssel in der DB)
    if (res.status === 409) alert(I18N.t("admin.catHasRecipes"));
    loadAdminCategories();
  };

  window.moveCategory = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= categoriesData.length) return;

    const temp = categoriesData[index];
    categoriesData[index] = categoriesData[targetIndex];
    categoriesData[targetIndex] = temp;
    renderCategories();

    const orderedIds = categoriesData.map((c) => c.id);
    await AdminAuth.fetch(`${API_BASE}/api/categories/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds }),
    });
  };

  // =====================================
  // TAGS: Auswahl im Rezeptformular + Verwaltung
  // =====================================
  const TAG_KINDS = ["diet", "cuisine", "ingredient", "occasion"];
  const tagPicker = document.getElementById("tag-picker");
  const tagForm = document.getElementById("tag-form");
  const tagIdInput = document.getElementById("tag-id");
  const tagKindSelect = document.getElementById("tag-kind");
  const tagSubmit = document.getElementById("tag-submit");
  const tagCancel = document.getElementById("tag-cancel");
  const adminTagList = document.getElementById("admin-tag-list");
  let tagsData = [];
  let editingTagId = null;
  const selectedTags = new Set(); // Tags des Rezepts im Formular

  const tagLabel = (tag) => tag.titles[I18N.lang] || tag.id;
  const byKind = (kind) => tagsData.filter((t) => t.kind === kind);

  tagKindSelect.innerHTML = TAG_KINDS.map((k) => `<option value="${k}">${esc(I18N.t(`tagKind.${k}`))}</option>`).join("");

  async function loadAdminTags() {
    try {
      const res = await fetch(`${API_BASE}/api/tags`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      tagsData = await res.json();
    } catch {
      tagsData = [];
      adminTagList.innerHTML = `<p style="color: var(--danger);">${I18N.t("admin.loadTagsError")}</p>`;
    }
    renderTagPicker();
    renderTagList();
  }

  // Checkbox-Chips, gruppiert nach Art
  function renderTagPicker() {
    tagPicker.innerHTML = TAG_KINDS.filter((k) => byKind(k).length)
      .map(
        (kind) => `
        <div class="tag-group">
          <span class="tag-group-title">${esc(I18N.t(`tagKind.${kind}`))}</span>
          <div class="tag-options">
            ${byKind(kind)
              .map(
                (tag) => `
              <label class="tag-option">
                <input type="checkbox" value="${esc(tag.id)}" ${selectedTags.has(tag.id) ? "checked" : ""} />
                <span>${esc(tagLabel(tag))}</span>
              </label>`,
              )
              .join("")}
          </div>
        </div>`,
      )
      .join("");
  }

  tagPicker.addEventListener("change", (e) => {
    if (e.target.type !== "checkbox") return;
    if (e.target.checked) selectedTags.add(e.target.value);
    else selectedTags.delete(e.target.value);
  });

  function renderTagList() {
    adminTagList.innerHTML = TAG_KINDS.filter((k) => byKind(k).length)
      .map(
        (kind) => `
        <h3 class="tag-kind-title">${esc(I18N.t(`tagKind.${kind}`))}</h3>
        ${byKind(kind)
          .map(
            (tag) => `
          <div class="admin-tag-row">
            <div>
              <strong>${esc(tagLabel(tag))}</strong>
              <span class="admin-tag-meta">ID: ${esc(tag.id)} • ${esc(I18N.t("admin.tagCount", { n: tag.count }))}</span>
              <span class="lang-badges">${I18N.supported
                .map((l) => `<span class="lang-badge${tag.translated.includes(l) ? "" : " missing"}">${l.toUpperCase()}</span>`)
                .join("")}</span>
            </div>
            <div class="admin-tag-actions">
              <button type="button" class="tag-btn soft" data-edit-tag="${esc(tag.id)}">${I18N.t("common.edit")}</button>
              <button type="button" class="tag-btn danger" data-delete-tag="${esc(tag.id)}">${I18N.t("common.delete")}</button>
            </div>
          </div>`,
          )
          .join("")}`,
      )
      .join("");
  }

  function resetTagForm() {
    editingTagId = null;
    tagForm.reset();
    tagIdInput.readOnly = false;
    tagCancel.hidden = true;
    tagSubmit.textContent = I18N.t("admin.add");
  }

  adminTagList.addEventListener("click", async (e) => {
    const editBtn = e.target.closest("[data-edit-tag]");
    const delBtn = e.target.closest("[data-delete-tag]");
    if (editBtn) {
      const tag = tagsData.find((t) => t.id === editBtn.dataset.editTag);
      if (!tag) return;
      editingTagId = tag.id;
      tagIdInput.value = tag.id;
      tagIdInput.readOnly = true; // ID steht in Links (?tag=…) und bleibt fest
      tagKindSelect.value = tag.kind;
      for (const l of I18N.supported) {
        document.getElementById(`tag-title-${l}`).value = tag.translated.includes(l) ? tag.titles[l] : "";
      }
      tagSubmit.textContent = I18N.t("admin.save");
      tagCancel.hidden = false;
      tagForm.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (delBtn) {
      const tag = tagsData.find((t) => t.id === delBtn.dataset.deleteTag);
      if (!tag || !confirm(I18N.t("admin.confirmDeleteTag", { name: tagLabel(tag), n: tag.count }))) return;
      try {
        const res = await AdminAuth.fetch(`${API_BASE}/api/tags/${encodeURIComponent(tag.id)}`, { method: "DELETE" });
        if (!res.ok) alert(I18N.t("admin.deleteFailed"));
        selectedTags.delete(tag.id);
        loadAdminTags();
      } catch (err) {
        if (err.message !== "Nicht angemeldet") alert(I18N.t("admin.deleteServerError"));
      }
    }
  });

  tagCancel.addEventListener("click", resetTagForm);

  tagForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const body = {
      kind: tagKindSelect.value,
      titles: Object.fromEntries(I18N.supported.map((l) => [l, document.getElementById(`tag-title-${l}`).value.trim()])),
    };
    if (!Object.values(body.titles).some(Boolean)) {
      alert(I18N.t("admin.noLanguage"));
      return;
    }
    if (!editingTagId) body.id = tagIdInput.value.trim().toLowerCase().replace(/\s+/g, "-");
    try {
      const res = await AdminAuth.fetch(
        editingTagId ? `${API_BASE}/api/tags/${encodeURIComponent(editingTagId)}` : `${API_BASE}/api/tags`,
        { method: editingTagId ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || I18N.t("admin.saveError"));
        return;
      }
      resetTagForm();
      loadAdminTags();
    } catch (err) {
      if (err.message !== "Nicht angemeldet") alert(I18N.t("admin.saveError"));
    }
  });

  // =====================================
  // REZEPTE LOGIK
  // =====================================
  // =====================================
  // Texte pro Sprache (Tabs DE / RU / EN)
  // =====================================
  const LANGS = I18N.supported;
  const titleInput = document.getElementById("title");
  const ingredientsInput = document.getElementById("ingredients");
  const instructionsInput = document.getElementById("instructions");
  const tabs = document.querySelectorAll("#lang-tabs .lang-tab");
  const drafts = Object.fromEntries(LANGS.map((l) => [l, { title: "", ingredients: "", instructions: "" }]));
  let activeLang = I18N.lang;
  // Sprache, in der das Rezept geschrieben wurde (für den Hinweis "Übersetzt aus …").
  // Nicht einfach der beim Speichern offene Tab: Wer die russische Übersetzung
  // korrigiert, hat das Rezept trotzdem auf Deutsch geschrieben.
  let sourceLang = null;

  const isFilled = (d) => d.title.trim() || d.ingredients.trim() || d.instructions.trim();

  // Ein Schritt pro Zeile, ohne Titel (angezeigt wird "Schritt 1", "Schritt 2" …).
  // Hat ein älterer Schritt noch einen eigenen Titel, kommt er beim Bearbeiten
  // vor den Text ("Vorbereiten: Wasche …"), damit nichts verloren geht.
  const isAutoTitle = (title) => !title || /^(Schritt|Step|Шаг)\s*\d+$/i.test(title.trim());
  const stepLine = (step) => (isAutoTitle(step.title) ? step.text : `${step.title}: ${step.text}`);

  function saveActive() {
    drafts[activeLang] = {
      title: titleInput.value,
      ingredients: ingredientsInput.value,
      instructions: instructionsInput.value,
    };
  }

  function showLang(lang) {
    activeLang = lang;
    titleInput.value = drafts[lang].title;
    ingredientsInput.value = drafts[lang].ingredients;
    instructionsInput.value = drafts[lang].instructions;
    [titleInput, ingredientsInput, instructionsInput].forEach((el) => el.setAttribute("lang", lang));
    tabs.forEach((tab) => {
      const on = tab.dataset.lang === lang;
      tab.classList.toggle("active", on);
      tab.setAttribute("aria-selected", String(on));
    });
    updateDots();
  }

  function updateDots() {
    tabs.forEach((tab) => {
      const l = tab.dataset.lang;
      const d = l === activeLang
        ? { title: titleInput.value, ingredients: ingredientsInput.value, instructions: instructionsInput.value }
        : drafts[l];
      tab.classList.toggle("filled", Boolean(d.title.trim()));
    });
  }

  tabs.forEach((tab) =>
    tab.addEventListener("click", () => {
      saveActive();
      showLang(tab.dataset.lang);
    }),
  );
  titleInput.addEventListener("input", updateDots);

  // ---------- Automatische Übersetzung (DeepL über den Server) ----------
  // Übersetzt die gerade offene Sprache in alle leeren Sprachen. Ergebnis steht
  // nur im Formular – erst "Speichern" schreibt es in die Datenbank.
  const translateBtn = document.getElementById("auto-translate");
  const translateMsg = document.getElementById("auto-translate-msg");
  const splitLines = (text) => text.split("\n").map((l) => l.trim()).filter(Boolean);

  // Stand nach dem Laden bzw. nach der letzten Übersetzung. Daran sieht man, ob
  // der Ausgangstext seitdem geändert wurde und welche Sprachen noch unberührt sind.
  const keyOf = (d) => [d.title, d.ingredients, d.instructions].map((v) => v.trim()).join("\u0000");
  let synced = {};
  const markSynced = () => (synced = Object.fromEntries(LANGS.map((l) => [l, keyOf(drafts[l])])));
  markSynced();
  const editedSinceSync = (l) => isFilled(drafts[l]) && keyOf(drafts[l]) !== synced[l];

  async function autoTranslate({ quiet = false } = {}) {
    saveActive();
    // Ausgangssprache: die offene – außer man hat eine andere geändert und die offene nicht
    const changedLangs = LANGS.filter(editedSinceSync);
    let from = drafts[activeLang].title.trim() ? activeLang : LANGS.find((l) => drafts[l].title.trim());
    if (from && !changedLangs.includes(from) && changedLangs.length === 1) from = changedLangs[0];
    const changed = Boolean(from) && changedLangs.includes(from);
    const others = LANGS.filter((l) => l !== from);
    // Leere Sprachen immer; nach einer Änderung auch alle, die seitdem keiner angefasst hat
    let targets = others.filter((l) => !isFilled(drafts[l]) || (changed && !editedSinceSync(l)));
    if (from && !quiet) {
      // Von Hand geänderte Übersetzungen nur nach Rückfrage überschreiben
      const handEdited = changed ? others.filter((l) => !targets.includes(l)) : [];
      const list = (ls) => ls.map((l) => l.toUpperCase()).join(", ");
      if (handEdited.length && confirm(I18N.t("admin.overwriteEdited", { langs: list(handEdited) }))) {
        targets.push(...handEdited);
      }
      if (!targets.length && confirm(I18N.t("admin.retranslateAll", { from: from.toUpperCase() }))) targets = others;
    }
    if (!from || !targets.length) {
      if (!quiet) translateMsg.textContent = I18N.t(from ? "admin.translateNothing" : "admin.noLanguage");
      return;
    }
    const src = drafts[from];
    const ings = splitLines(src.ingredients);
    const steps = splitLines(src.instructions);
    const texts = [src.title.trim(), ...ings, ...steps];
    // Hintergrund für DeepL (Parameter "context"): wird nur mitgelesen, nicht übersetzt
    // und nicht berechnet. Das ganze Rezept hilft bei kurzen Zeilen (Titel, Zutaten).
    // Englisch zuerst übersetzen und als Kontext für die anderen Sprachen mitgeben –
    // daran erkennt DeepL z. B., dass "Limonade" das Getränk "лимонад" ist.
    const category = categorySelect?.selectedOptions?.[0]?.textContent?.trim();
    const recipeText = (d) =>
      [d.title.trim(), splitLines(d.ingredients).join("; "), splitLines(d.instructions).join(" ")].filter(Boolean).join(". ");
    let english = from === "en" || (isFilled(drafts.en) && !targets.includes("en")) ? drafts.en : null;
    const contextFor = () =>
      [
        "Cooking recipe on a recipe website.",
        category ? `Category: ${category}.` : "",
        english ? `English version: ${recipeText(english)}.` : "",
        `Original: ${recipeText(src)}.`,
      ].filter(Boolean).join(" ").slice(0, 4000);
    targets.sort((a, b) => (b === "en") - (a === "en"));

    translateBtn.disabled = true;
    translateMsg.textContent = I18N.t("admin.translating");
    try {
      for (const target of targets) {
        const res = await AdminAuth.fetch(`${API_BASE}/api/translate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ texts, target, context: contextFor() }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw Object.assign(new Error(data.error), { code: data.code });
        const out = data.texts;
        drafts[target] = {
          title: out[0],
          ingredients: out.slice(1, 1 + ings.length).join("\n"),
          instructions: out.slice(1 + ings.length).join("\n"),
        };
        if (target === "en") english = drafts.en;
      }
      sourceLang = from; // aus dieser Sprache wurde übersetzt = Original
      translateMsg.textContent = I18N.t("admin.translated", { langs: targets.map((l) => l.toUpperCase()).join(", ") });
      markSynced();
      showLang(activeLang); // falls die offene Sprache gerade gefüllt wurde
    } catch (err) {
      if (err.message === "Nicht angemeldet") return;
      translateMsg.textContent = I18N.t(err.code === "NO_TRANSLATOR" ? "admin.noTranslator" : "admin.translateFailed");
    } finally {
      translateBtn.disabled = false;
    }
  }
  translateBtn?.addEventListener("click", () => autoTranslate());

  if (editId) {
    if (headerTitle) headerTitle.textContent = I18N.t("admin.editTitle");
    submitBtn.textContent = I18N.t("admin.saveChanges");

    try {
      const res = await AdminAuth.fetch(`${API_BASE}/api/recipes/${editId}/translations`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const recipe = await res.json();

      document.getElementById("prepTime").value = recipe.prepTime;
      document.getElementById("portions").value = recipe.portions || 4;
      for (const key of ["kcal", "protein", "fat", "carbs"]) {
        document.getElementById(`nut-${key}`).value = recipe.nutrition?.[key] ?? "";
      }
      setTimeout(() => {
        categorySelect.value = recipe.category;
      }, 100);

      for (const [lang, t] of Object.entries(recipe.translations)) {
        if (!drafts[lang]) continue;
        drafts[lang] = {
          title: t.title,
          // Eine Zutat / ein Schritt pro Zeile
          ingredients: t.ingredients.join("\n"),
          instructions: t.instructions.map(stepLine).join("\n"),
        };
      }
      markSynced(); // gespeicherter Stand = Ausgangspunkt für "geändert?"
      // Mit der Seitensprache starten, wenn es sie gibt – sonst mit dem Original
      sourceLang = recipe.sourceLang || null;
      if (!recipe.translations[activeLang]) activeLang = recipe.sourceLang;
      (recipe.tags || []).forEach((id) => selectedTags.add(id));
      renderTagPicker();
      reviewStatus = recipe.status;
      images.set(recipe.images || []);
      wasDraft = recipe.status === "draft";
      if (draftBox) draftBox.checked = wasDraft;
      // Eingereichte Rezepte laufen über Freigabe/Ablehnen, nicht über Entwurf
      document.getElementById("draft-row").hidden = reviewStatus === "pending" || reviewStatus === "rejected";
      submitBtn.textContent = I18N.t(submitLabel());
      if (reviewStatus === "pending" || reviewStatus === "rejected") {
        document.getElementById("review-text").textContent = I18N.t(
          reviewStatus === "pending" ? "admin.reviewPending" : "admin.reviewRejected",
          { name: recipe.authorName || "–" },
        );
        document.getElementById("review-reject").hidden = reviewStatus !== "pending";
        document.getElementById("review-banner").hidden = false;
        submitBtn.textContent = I18N.t("admin.saveAndPublish");
      }
    } catch (e) {
      if (e.message !== "Nicht angemeldet") alert(I18N.t("admin.loadRecipeError"));
    }
  }
  showLang(activeLang);
  // Eingereicht und noch nicht übersetzt: gleich vorschlagen, Admin prüft
  if (reviewStatus === "pending") autoTranslate({ quiet: true });

  document.getElementById("review-reject")?.addEventListener("click", async () => {
    const note = prompt(I18N.t("mod.rejectReason"), "");
    if (note === null) return;
    try {
      const res = await AdminAuth.fetch(`${API_BASE}/api/moderation/recipes/${editId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject", note }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      location.href = "moderation.html";
    } catch (err) {
      if (err.message !== "Nicht angemeldet") alert(I18N.t("comments.actionFailed"));
    }
  });

  // =====================================
  // REZEPT-ÜBERSICHT (Tab "Rezepte")
  // =====================================
  const searchInput = document.getElementById("recipe-search");
  const filterCat = document.getElementById("recipe-filter-cat");
  const filterLang = document.getElementById("recipe-filter-lang");
  const sortSelect = document.getElementById("recipe-sort");
  const summaryEl = document.getElementById("recipe-summary");
  const countEl = document.getElementById("recipe-count");
  let allRecipes = [];

  const catById = (id) => categoriesData.find((c) => c.id === id);
  const missingLangs = (r) => I18N.supported.filter((l) => !(r.languages || []).includes(l));
  const fmtNum = (n) => Number(n || 0).toLocaleString(I18N.lang);

  function fillCategoryFilter() {
    if (!filterCat) return;
    const current = filterCat.value;
    filterCat.innerHTML =
      `<option value="">${esc(I18N.t("admin.filterCatAll"))}</option>` +
      categoriesData
        .map((c) => {
          const n = allRecipes.filter((r) => r.category === c.id).length;
          return `<option value="${esc(c.id)}">${esc(c.icon || "")} ${esc(I18N.catTitle(c))} (${n})</option>`;
        })
        .join("");
    filterCat.value = current;
  }

  function filteredRecipes() {
    const q = (searchInput?.value || "").trim().toLowerCase();
    const cat = filterCat?.value || "";
    const extra = filterLang?.value || "";
    const list = allRecipes.filter((r) => {
      if (cat && r.category !== cat) return false;
      if (extra === "missing" && missingLangs(r).length === 0) return false;
      if (extra === "noimage" && r.imageUrl) return false;
      if (extra === "drafts" && r.status !== "draft") return false;
      if (!q) return true;
      const hay = [r.title, ...(r.otherTitles || []), String(r.id)].join(" ").toLowerCase();
      return hay.includes(q);
    });
    const by = {
      new: (a, b) => b.id - a.id,
      old: (a, b) => a.id - b.id,
      az: (a, b) => String(a.title).localeCompare(String(b.title), I18N.lang),
      views: (a, b) => (b.views || 0) - (a.views || 0),
      likes: (a, b) => (b.likes || 0) - (a.likes || 0),
    };
    return list.sort(by[sortSelect?.value] || by.new);
  }

  function renderRecipeList() {
    if (!adminRecipeList) return;
    const list = filteredRecipes();
    const missing = allRecipes.filter((r) => missingLangs(r).length).length;
    const noImage = allRecipes.filter((r) => !r.imageUrl).length;
    const drafts = allRecipes.filter((r) => r.status === "draft").length;
    if (countEl) countEl.textContent = allRecipes.length ? String(allRecipes.length) : "";
    if (summaryEl) {
      summaryEl.textContent = I18N.t("admin.recipeSummary", {
        shown: list.length,
        total: allRecipes.length,
        missing,
        noImage,
      }) + (drafts ? ` · ${I18N.t("admin.draftCount", { n: drafts })}` : "");
    }

    if (allRecipes.length === 0) {
      adminRecipeList.innerHTML = `<p class="empty-note">${esc(I18N.t("admin.noRecipes"))}</p>`;
      return;
    }
    if (list.length === 0) {
      adminRecipeList.innerHTML = `<p class="empty-note">${esc(I18N.t("admin.noMatches"))}</p>`;
      return;
    }

    adminRecipeList.innerHTML = list
      .map((r) => {
        const cat = catById(r.category);
        const thumb = r.imageUrl
          ? `<img src="${esc(r.imageUrl)}" alt="" loading="lazy" />`
          : `<span aria-hidden="true">${esc(cat?.icon || "🍽")}</span>`;
        const badges = I18N.supported
          .map((l) => `<span class="lang-badge${(r.languages || []).includes(l) ? "" : " missing"}">${l.toUpperCase()}</span>`)
          .join("");
        return `
        <article class="admin-recipe-row${r.status === "draft" ? " is-draft" : ""}">
          <a class="admin-recipe-thumb" href="recipe-detail.html?id=${r.id}&lang=${I18N.lang}" tabindex="-1">${thumb}</a>
          <div class="admin-recipe-info">
            <a class="admin-recipe-title" href="recipe-detail.html?id=${r.id}&lang=${I18N.lang}" lang="${esc(r.lang)}">${esc(r.title)}</a>
            ${r.status === "draft" ? `<span class="draft-badge">${esc(I18N.t("admin.draftBadge"))}</span>` : ""}
            <span class="admin-recipe-meta">
              #${r.id} · ${esc(cat ? I18N.catTitle(cat) : r.category)} · ${r.prepTime} ${esc(I18N.t("unit.min"))}
              · <span title="${esc(I18N.t("admin.statViews"))}">👁 ${fmtNum(r.views)}</span>
              · <span title="${esc(I18N.t("admin.statLikes"))}">♥ ${fmtNum(r.likes)}</span>
              ${r.imageUrl ? "" : `· <span class="warn">${esc(I18N.t("admin.noImage"))}</span>`}
              ${(r.images || []).length > 1 ? `· <span title="${esc(I18N.t("admin.fImages"))}">📷 ${r.images.length}</span>` : ""}
            </span>
            <span class="lang-badges">${badges}</span>
          </div>
          <div class="admin-recipe-actions">
            <a class="tag-btn soft" href="admin.html?edit=${r.id}#new">${esc(I18N.t("common.edit"))}</a>
            <button type="button" class="tag-btn danger" data-delete="${r.id}" data-title="${esc(r.title)}">${esc(I18N.t("common.delete"))}</button>
          </div>
        </article>`;
      })
      .join("");
  }

  async function loadAdminRecipes() {
    if (!adminRecipeList) return;
    try {
      const [res, draftRes] = await Promise.all([
        fetch(`${API_BASE}/api/recipes?lang=${I18N.lang}`),
        AdminAuth.fetch(`${API_BASE}/api/admin/recipes/drafts?lang=${I18N.lang}`).catch(() => null),
      ]);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const drafts = draftRes?.ok ? await draftRes.json() : [];
      allRecipes = [...drafts, ...(await res.json())];
      fillCategoryFilter();
      renderRecipeList();
    } catch (err) {
      adminRecipeList.innerHTML = `<p style="color: var(--danger);">${esc(I18N.t("admin.loadRecipesError"))}</p>`;
    }
  }

  [searchInput, filterCat, filterLang, sortSelect].forEach((el) =>
    el?.addEventListener(el === searchInput ? "input" : "change", renderRecipeList),
  );

  adminRecipeList?.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-delete]");
    if (!btn) return;
    const id = Number(btn.dataset.delete);
    if (!confirm(`${btn.dataset.title}\n\n${I18N.t("admin.confirmDeleteRecipe")}`)) return;
    btn.disabled = true;
    try {
      const res = await AdminAuth.fetch(`${API_BASE}/api/recipes/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      allRecipes = allRecipes.filter((r) => r.id !== id);
      fillCategoryFilter();
      renderRecipeList();
    } catch (err) {
      btn.disabled = false;
      if (err.message !== "Nicht angemeldet") alert(I18N.t("admin.deleteFailed"));
    }
  });

  function resetButton() {
    submitBtn.disabled = false;
    submitBtn.textContent = I18N.t(submitLabel());
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    submitBtn.disabled = true;
    submitBtn.textContent = I18N.t("admin.saving");

    saveActive();
    const prepTime = document.getElementById("prepTime").value;
    const portions = document.getElementById("portions").value;
    const category = categorySelect.value;
    // Fotos werden schon beim Auswählen geprüft (admin-images.js)

    // Pro Sprache: eine Zutat / ein Schritt pro Zeile
    const lines = (text) => text.split("\n").map((l) => l.trim()).filter(Boolean);
    const translations = {};
    for (const lang of LANGS) {
      const d = drafts[lang];
      if (!d.title.trim() && isFilled(d)) {
        // Zutaten/Schritte ohne Titel -> nachfragen statt still verwerfen
        showLang(lang);
        alert(I18N.t("admin.titleMissing", { lang: lang.toUpperCase() }));
        resetButton();
        return;
      }
      // Beim Bearbeiten alle Sprachen senden: leerer Titel = Sprache entfernen
      if (d.title.trim() || editId) {
        translations[lang] = {
          title: d.title.trim(),
          ingredients: lines(d.ingredients),
          instructions: lines(d.instructions),
        };
      }
    }
    if (!LANGS.some((l) => drafts[l].title.trim())) {
      alert(I18N.t("admin.noLanguage"));
      resetButton();
      return;
    }

    const formData = new FormData();
    formData.append("prepTime", prepTime);
    formData.append("portions", portions);
    formData.append("category", category);
    // Original: gemerkte Sprache, solange es sie noch gibt – sonst die einzige
    // ausgefüllte oder die gerade offene Sprache
    const filledLangs = LANGS.filter((l) => drafts[l].title.trim());
    const original =
      sourceLang && filledLangs.includes(sourceLang)
        ? sourceLang
        : filledLangs.length === 1
          ? filledLangs[0]
          : filledLangs.includes(activeLang)
            ? activeLang
            : filledLangs[0];
    formData.append("sourceLang", original);
    formData.append("translations", JSON.stringify(translations));
    formData.append("tags", JSON.stringify([...selectedTags]));
    // Nährwerte pro Portion; ohne Kalorien = keine Angabe (Server: db.js cleanNutrition)
    const nutrition = {};
    for (const key of ["kcal", "protein", "fat", "carbs"]) {
      const v = document.getElementById(`nut-${key}`).value.trim();
      if (v !== "") nutrition[key] = Number(v);
    }
    formData.append("nutrition", nutrition.kcal != null ? JSON.stringify(nutrition) : "");

    // Fotos: Reihenfolge + neue Dateien (beim Bearbeiten nur, wenn geändert)
    if (!editId || images.changed()) images.appendTo(formData);
    // Entwurf nur für eigene Rezepte (Einreichungen gehen über die Freigabe)
    const isSubmission = reviewStatus === "pending" || reviewStatus === "rejected";
    const draft = !isSubmission && !!draftBox?.checked;
    if (!isSubmission) formData.append("draft", draft ? "1" : "0");

    const endpoint = editId
      ? `${API_BASE}/api/recipes/${editId}`
      : `${API_BASE}/api/recipes`;

    const httpMethod = editId ? "PUT" : "POST";

    try {
      const response = await AdminAuth.fetch(endpoint, { method: httpMethod, body: formData });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const key = { IMAGE_TYPE: "admin.imageType", IMAGE_TOO_BIG: "admin.imageTooBig", IMAGE_COUNT: "admin.imgTooMany" }[data.code];
        alert(key ? I18N.t(key, { n: 12 }) : data.error || I18N.t("admin.saveError"));
        resetButton();
        return;
      }

      // Eingereichtes Rezept: nach dem Speichern veröffentlichen
      if (reviewStatus === "pending" || reviewStatus === "rejected") {
        const pub = await AdminAuth.fetch(`${API_BASE}/api/moderation/recipes/${editId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "publish" }),
        });
        if (!pub.ok) {
          alert(I18N.t("admin.publishFailed"));
          resetButton();
          return;
        }
        alert(I18N.t("admin.published"));
        window.location.href = `recipe-detail.html?id=${editId}`;
        return;
      }

      alert(
        draft
          ? I18N.t("admin.draftSaved")
          : wasDraft
            ? I18N.t("admin.draftPublished")
            : editId
              ? I18N.t("admin.updated")
              : I18N.t("admin.created")
      );
      window.location.href = `recipe-detail.html?id=${editId || (await response.json()).id}`;
    } catch (err) {
      if (err.message !== "Nicht angemeldet") alert(I18N.t("admin.saveError"));
      console.error(err);
      resetButton();
    }
  });

  await loadAdminCategories();
  loadAdminTags();
  loadAdminRecipes();
});