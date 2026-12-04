// =========================================
// Recipe777 – Rezept einreichen (submit-recipe.html)
// =========================================
// Angemeldete Nutzer mit bestätigter E-Mail schicken ein Rezept in EINER Sprache.
// Es erscheint erst, wenn ein Admin es geprüft (und übersetzt) hat – siehe
// backend/submissions.js. Darunter: eigene Einreichungen mit Status.
document.addEventListener("DOMContentLoaded", async () => {
  const t = I18N.t;
  const esc = RecipeUI.esc;
  const form = document.getElementById("submit-form");
  const blocked = document.getElementById("submit-blocked");
  const mineSection = document.getElementById("mine-section");
  const mineList = document.getElementById("mine-list");
  const msg = form.querySelector(".form-msg");
  const $ = (id) => document.getElementById(id);

  async function api(path, { method = "GET", body } = {}) {
    const res = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers: { Authorization: `Bearer ${Auth.token()}` },
      body,
    });
    return { ok: res.ok, status: res.status, data: await res.json().catch(() => ({})) };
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
    loadMine();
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
      const r = await api("/submissions", { method: "POST", body });
      if (r.ok) {
        form.reset();
        $("s-lang").value = I18N.lang;
        syncLang();
        message(t("submit.sent"), true);
        loadMine();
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

  // ---------- Meine Rezepte ----------
  const STATUS = {
    pending: ["submit.statusPending", "is-accent"],
    published: ["submit.statusPublished", ""],
    rejected: ["submit.statusRejected", "is-danger"],
  };

  const formatDate = (iso) => new Date(iso).toLocaleDateString(I18N.locale, { day: "2-digit", month: "2-digit", year: "numeric" });

  function itemHTML(r) {
    const [key, cls] = STATUS[r.status] || STATUS.pending;
    const title = r.status === "published"
      ? `<a class="mod-recipe" href="recipe-detail.html?id=${r.id}">${esc(r.title)}</a>`
      : `<strong class="mod-recipe" lang="${esc(r.lang)}">${esc(r.title)}</strong>`;
    return `
      <article class="auth-box mod-item" data-id="${r.id}">
        ${title}
        <div class="mod-meta">
          <span class="mod-badge ${cls}">${esc(t(key))}</span>
          <time>${esc(formatDate(r.createdAt))}</time>
        </div>
        ${r.status === "rejected" && r.reviewNote ? `<p class="mod-translation"><span>${esc(t("submit.reason"))}:</span> ${esc(r.reviewNote)}</p>` : ""}
        ${r.status !== "published" ? `<div class="mod-actions"><button type="button" class="is-danger" data-action="delete">${esc(t("mod.delete"))}</button></div>` : ""}
      </article>`;
  }

  async function loadMine() {
    try {
      const r = await api("/submissions/mine");
      if (!r.ok) return;
      mineSection.hidden = !r.data.recipes.length;
      mineList.innerHTML = r.data.recipes.map(itemHTML).join("");
    } catch {}
  }

  mineList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action=delete]");
    if (!btn || !confirm(t("submit.confirmDelete"))) return;
    btn.disabled = true;
    const id = btn.closest(".mod-item").dataset.id;
    const r = await api(`/submissions/${id}`, { method: "DELETE" }).catch(() => ({ ok: false }));
    if (r.ok) loadMine();
    else {
      btn.disabled = false;
      alert(t("comments.actionFailed"));
    }
  });

  loadMine();
});
