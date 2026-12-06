// =========================================
// Recipe777 – Rezept einreichen (submit-recipe.html)
// =========================================
// Angemeldete Nutzer mit bestätigter E-Mail schicken ein Rezept in EINER Sprache.
// Es erscheint erst, wenn ein Admin es geprüft (und übersetzt) hat – siehe
// backend/submissions.js. Mit ?edit=<id>: eigenes wartendes/abgelehntes Rezept
// ändern und erneut zur Prüfung schicken. Übersicht + Zahlen: my-recipes.html.
document.addEventListener("DOMContentLoaded", async () => {
  const t = I18N.t;
  const esc = RecipeUI.esc;
  const form = document.getElementById("submit-form");
  const blocked = document.getElementById("submit-blocked");
  const editId = Number(new URLSearchParams(location.search).get("edit")) || null;
  const msg = form.querySelector(".form-msg");
  const $ = (id) => document.getElementById(id);

  // Absenden/Ändern braucht den Bot-Nachweis (js/auth.js, backend/botcheck.js)
  async function api(path, { method = "GET", body } = {}, retry = true) {
    let headers = { Authorization: `Bearer ${Auth.token()}` };
    if (method !== "GET") headers = await Auth.botHeaders(headers);
    const res = await fetch(`${API_BASE}/api${path}`, { method, headers, body });
    const data = await res.json().catch(() => ({}));
    if (res.status === 428 && data.code === "BOT_CHECK" && retry) return api(path, { method, body }, false);
    return { ok: res.ok, status: res.status, data };
  }

  function message(text, ok) {
    msg.textContent = text;
    msg.className = `form-msg ${ok ? "is-ok" : "is-error"}`;
    msg.hidden = !text;
  }

  // ---------- Zugang ----------
  function showBlocked(textKey, { login = false, resend = false } = {}) {
    form.hidden = true;
    blocked.hidden = false;
    $("submit-blocked-text").textContent = t(textKey);
    $("submit-login").hidden = !login;
    $("submit-resend").hidden = !resend;
  }

  if (!Auth.isLoggedIn()) {
    showBlocked("submit.loginHint", { login: true });
    return;
  }
  const user = (await Auth.refresh()) || Auth.user();
  if (!user) {
    showBlocked("submit.loginHint", { login: true });
    return;
  }
  if (user.banned) return showBlocked("submit.banned");
  if (!user.emailVerified) {
    showBlocked("submit.verifyFirst", { resend: true });
    $("submit-resend").addEventListener("click", async (e) => {
      e.target.disabled = true;
      const r = await Auth.resendVerification().catch(() => ({ ok: false }));
      $("submit-blocked-text").textContent = t(r.ok ? "verify.resent" : r.status === 429 ? "login.tooMany" : "auth.errServer");
      if (!r.ok) e.target.disabled = false;
    });
    return;
  }

  // ---------- Formular ----------
  form.hidden = false;
  $("s-lang").innerHTML = I18N.supported
    .map((l) => `<option value="${l}" ${l === I18N.lang ? "selected" : ""}>${esc(I18N.names[l])}</option>`)
    .join("");
  try {
    const cats = await (await fetch(`${API_BASE}/api/categories`)).json();
    $("s-category").innerHTML = cats.map((c) => `<option value="${esc(c.id)}">${esc(I18N.catTitle(c))}</option>`).join("");
  } catch {
    message(t("error.backend"), false);
  }
  // Eingaben in der gewählten Sprache (Rechtschreibprüfung, Tastatur)
  const syncLang = () => ["s-title", "s-ingredients", "s-steps"].forEach((id) => $(id).setAttribute("lang", $("s-lang").value));
  $("s-lang").addEventListener("change", syncLang);
  syncLang();

  // ---------- Bearbeiten (?edit=<id>) ----------
  let editing = null;
  if (editId) {
    try {
      const r = await api(`/submissions/${editId}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      editing = r.data.recipe;
    } catch {
      message(t("my.loadError"), false);
    }
  }
  if (editing && editing.status === "published") {
    form.hidden = true;
    showBlocked("my.publishedNoEdit");
    return;
  }
  if (editing) {
    document.querySelector("h1[data-i18n]").textContent = t("my.editTitle");
    document.title = `${t("my.editTitle")} - Recipe777`;
    $("s-lang").value = editing.lang;
    $("s-lang").disabled = true; // Sprache bleibt, andere Sprachen ergänzt die Prüfung
    syncLang();
    $("s-title").value = editing.title;
    $("s-category").value = editing.category;
    $("s-time").value = editing.prepTime;
    $("s-portions").value = editing.portions;
    $("s-ingredients").value = editing.ingredients.join("\n");
    $("s-steps").value = editing.instructions.join("\n");
    form.querySelector("button[type=submit]").textContent = t("my.saveResend");
    if (editing.imageUrl) form.querySelector("[data-i18n='submit.imageHint']").textContent = t("my.keepImage");
    if (editing.status === "rejected") {
      const note = document.createElement("p");
      note.className = "edit-reason";
      const label = document.createElement("strong");
      label.textContent = `${t("submit.reason")}: `;
      note.append(label, editing.reviewNote || t("my.noReason"));
      form.prepend(note);
    }
  }

  const lines = (text) => text.split("\n").map((l) => l.trim()).filter(Boolean);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    message("", true);
    const title = $("s-title").value.trim();
    const ingredients = lines($("s-ingredients").value);
    const steps = lines($("s-steps").value);
    const image = $("s-image").files[0];

    const problem = !title ? "submit.errTitle"
      : !ingredients.length ? "submit.errIngredients"
      : !steps.length ? "submit.errSteps"
      : image && !["image/jpeg", "image/png", "image/webp"].includes(image.type) ? "admin.imageType"
      : image && image.size > 10 * 1024 * 1024 ? "admin.imageTooBig"
      : !$("s-rules").checked ? "submit.errRules"
      : null;
    if (problem) return message(t(problem), false);

    const body = new FormData();
    body.append("sourceLang", $("s-lang").value);
    body.append("title", title);
    body.append("category", $("s-category").value);
    body.append("prepTime", $("s-time").value);
    body.append("portions", $("s-portions").value);
    body.append("ingredients", JSON.stringify(ingredients));
    body.append("instructions", JSON.stringify(steps));
    body.append("acceptRules", "1");
    if (image) body.append("image", image);

    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const r = editing
        ? await api(`/submissions/${editing.id}`, { method: "PUT", body })
        : await api("/submissions", { method: "POST", body });
      if (r.ok) {
        message(t("submit.sent"), true);
        // Zur Übersicht mit Status und Zahlen
        location.href = "my-recipes.html";
        return;
      } else {
        const key =
          { IMAGE_TYPE: "admin.imageType", IMAGE_TOO_BIG: "admin.imageTooBig", RATE_LIMIT: "submit.tooMany",
            BANNED: "submit.banned", EMAIL_UNVERIFIED: "submit.verifyFirst" }[r.data.code] ||
          (r.status === 400 ? null : r.status === 403 ? "admin.sessionExpired" : "auth.errServer");
        message(key ? t(key) : r.data.error, false);
      }
    } catch {
      message(t("login.backend"), false);
    }
    btn.disabled = false;
  });

});
