document.addEventListener("DOMContentLoaded", async () => {
  const token = localStorage.getItem("adminToken");

  if (!token) {
    alert(I18N.t("admin.accessDenied"));
    window.location.href = "login.html";
    return;
  }

  const categorySelect = document.getElementById("category");
  const form = document.getElementById("recipe-form");
  const submitBtn = document.getElementById("submit-btn");
  const adminRecipeList = document.getElementById("admin-recipe-list");
  const headerTitle = document.querySelector("h1");

  const catForm = document.getElementById("category-form");
  const adminCatList = document.getElementById("admin-category-list");

  const urlParams = new URLSearchParams(window.location.search);
  const editId = urlParams.get("edit");
  let categoriesData = [];

  // =====================================
  // KATEGORIEN LOGIK
  // =====================================
  async function loadAdminCategories() {
    try {
      const res = await fetch(`${API_BASE}/api/categories`);
      categoriesData = await res.json();

      categorySelect.innerHTML = categoriesData
        .map((c) => `<option value="${c.id}">${c.title}</option>`)
        .join("");

      renderCategories();
    } catch (err) {
      if (adminCatList)
        adminCatList.innerHTML =
          `<p style='color: #ef4444;'>${I18N.t("admin.loadCatsError")}</p>`;
    }
  }

  function renderCategories() {
    if (!adminCatList) return;
    adminCatList.innerHTML = categoriesData
      .map(
        (cat, index) => `
      <div style="background: #17191d; border: 1px solid rgba(255,255,255,0.06); padding: 14px 16px; border-radius: 16px; display: flex; justify-content: space-between; align-items: center;">
        <div style="display: flex; align-items: center; gap: 12px;">
          <span style="background: ${cat.color}26; color: ${cat.color}; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; border-radius: 50%; font-size: 1.2rem;">${cat.icon}</span>
          <div>
            <strong style="font-size: 1rem; color: #fff; display: block;">${cat.title}</strong>
            <span style="font-size: 0.75rem; color: #9ca3af;">ID: ${cat.id}</span>
          </div>
        </div>
        <div style="display: flex; gap: 8px;">
          <button onclick="moveCategory(${index}, -1)" style="background: #2a2d33; border: none; color: #fff; padding: 8px 12px; border-radius: 10px; cursor: pointer;" ${index === 0 ? "disabled" : ""}>⬆</button>
          <button onclick="moveCategory(${index}, 1)" style="background: #2a2d33; border: none; color: #fff; padding: 8px 12px; border-radius: 10px; cursor: pointer;" ${index === categoriesData.length - 1 ? "disabled" : ""}>⬇</button>
          <button onclick="deleteCategory('${cat.id}')" style="background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.3); color: #ef4444; padding: 8px 12px; border-radius: 10px; cursor: pointer;">${I18N.t("common.delete")}</button>
        </div>
      </div>
    `
      )
      .join("");
  }

  if (catForm) {
    catForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const newCat = {
        id: document
          .getElementById("cat-id")
          .value.toLowerCase()
          .replace(/\s+/g, "-"),
        title: document.getElementById("cat-title").value,
        icon: document.getElementById("cat-icon").value,
        color: document.getElementById("cat-color").value,
      };

      await fetch(`${API_BASE}/api/categories`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newCat),
      });
      catForm.reset();
      loadAdminCategories();
    });
  }

  window.deleteCategory = async (id) => {
    if (!confirm(I18N.t("admin.confirmDeleteCat"))) return;
    const res = await fetch(`${API_BASE}/api/categories/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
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
    await fetch(`${API_BASE}/api/categories/reorder`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ orderedIds }),
    });
  };

  // =====================================
  // REZEPTE LOGIK
  // =====================================
  if (editId) {
    if (headerTitle) headerTitle.textContent = I18N.t("admin.editTitle");
    submitBtn.textContent = I18N.t("admin.saveChanges");

    try {
      const res = await fetch(`${API_BASE}/api/recipes/${editId}`);
      const recipe = await res.json();

      document.getElementById("title").value = recipe.title;
      document.getElementById("prepTime").value = recipe.prepTime;
      document.getElementById("portions").value = recipe.portions || 4;

      setTimeout(() => {
        categorySelect.value = recipe.category;
      }, 100);

      // Eine Zutat pro Zeile (Kommas innerhalb einer Zutat bleiben erhalten)
      document.getElementById("ingredients").value =
        recipe.ingredients.join("\n");
      document.getElementById("instructions").value = recipe.instructions
        .map((step) => step.text)
        .join("\n");
    } catch (e) {
      alert(I18N.t("admin.loadRecipeError"));
    }
  }

  async function loadAdminRecipes() {
    if (!adminRecipeList) return;
    try {
      const res = await fetch(`${API_BASE}/api/recipes`);
      const recipes = await res.json();

      if (recipes.length === 0) {
        adminRecipeList.innerHTML =
          `<p style='color: #9ca3af;'>${I18N.t("admin.noRecipes")}</p>`;
        return;
      }

      adminRecipeList.innerHTML = recipes
        .map(
          (r) => `
        <div style="background: #17191d; border: 1px solid rgba(255,255,255,0.06); padding: 14px 16px; border-radius: 16px; display: flex; justify-content: space-between; align-items: center;">
          <div>
            <strong style="font-size: 1rem; color: #fff; display: block;">${r.title}</strong>
            <span style="font-size: 0.8rem; color: #9ca3af;">${r.prepTime} ${I18N.t("unit.min")} • ${r.category}</span>
          </div>
          <div style="display: flex; gap: 8px;">
            <a href="admin.html?edit=${r.id}" style="background: rgba(15, 184, 204, 0.15); border: 1px solid rgba(15, 184, 204, 0.3); color: #0fb8cc; padding: 8px 12px; border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 0.85rem;">
              ${I18N.t("common.edit")}
            </a>
            <button onclick="deleteRecipe(${r.id})" style="background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.3); color: #ef4444; padding: 8px 12px; border-radius: 10px; cursor: pointer; font-weight: bold; font-size: 0.85rem;">
              ${I18N.t("common.delete")}
            </button>
          </div>
        </div>
      `
        )
        .join("");
    } catch (err) {
      adminRecipeList.innerHTML =
        `<p style='color: #ef4444;'>${I18N.t("admin.loadRecipesError")}</p>`;
    }
  }

  window.deleteRecipe = async (id) => {
    if (!confirm(I18N.t("admin.confirmDeleteRecipe")))
      return;

    try {
      const res = await fetch(`${API_BASE}/api/recipes/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        loadAdminRecipes();
      } else {
        alert(I18N.t("admin.deleteFailed"));
      }
    } catch (err) {
      alert(I18N.t("admin.deleteServerError"));
    }
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    submitBtn.disabled = true;
    submitBtn.textContent = I18N.t("admin.saving");

    const title = document.getElementById("title").value;
    const prepTime = document.getElementById("prepTime").value;
    const portions = document.getElementById("portions").value;
    const category = categorySelect.value;
    const imageFile = document.getElementById("image").files[0];

    const rawIngredients = document.getElementById("ingredients").value;
    const ingredientsArray = rawIngredients
      .split("\n")
      .map((i) => i.trim())
      .filter((i) => i.length > 0);

    const rawInstructions = document.getElementById("instructions").value;
    const instructionsArray = rawInstructions
      .split("\n")
      .map((text) => ({ text: text.trim() }))
      .filter((step) => step.text.length > 0);

    const formData = new FormData();
    formData.append("title", title);
    formData.append("prepTime", prepTime);
    formData.append("portions", portions);
    formData.append("category", category);
    formData.append("ingredients", JSON.stringify(ingredientsArray));
    formData.append("instructions", JSON.stringify(instructionsArray));

    if (imageFile) {
      formData.append("image", imageFile);
    }

    const endpoint = editId
      ? `${API_BASE}/api/recipes/${editId}`
      : `${API_BASE}/api/recipes`;

    const httpMethod = editId ? "PUT" : "POST";

    try {
      const response = await fetch(endpoint, {
        method: httpMethod,
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!response.ok) throw new Error("Fehler beim Speichern");

      alert(
        editId
          ? I18N.t("admin.updated")
          : I18N.t("admin.created")
      );
      window.location.href = `recipe-detail.html?id=${editId || (await response.json()).id}`;
    } catch (err) {
      alert(I18N.t("admin.saveError"));
      console.error(err);
      submitBtn.disabled = false;
      submitBtn.textContent = I18N.t(editId ? "admin.saveChanges" : "admin.save");
    }
  });

  loadAdminCategories();
  loadAdminRecipes();
});