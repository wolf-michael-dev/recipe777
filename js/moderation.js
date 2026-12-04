// Moderation: neue Kommentare freigeben/ablehnen, gemeldete / neueste /
// ausgeblendete prüfen, ausblenden, wieder einblenden, löschen, Nutzer sperren.
// Zugang: Konto mit Rolle moderator oder admin – oder der alte Admin-Login.
document.addEventListener("DOMContentLoaded", () => {
  const t = I18N.t;
  const esc = RecipeUI.esc;
  const list = document.getElementById("mod-list");
  const tabs = document.querySelectorAll(".mod-tabs .auth-tab");

  const role = Auth.isLoggedIn() ? Auth.user()?.role : null;
  const token = ["moderator", "admin"].includes(role) ? Auth.token() : AdminAuth.isLoggedIn() ? AdminAuth.token() : null;
  const myRole = token === Auth.token() ? role : "admin";

  if (!token) {
    location.replace("login.html?next=moderation.html");
    return;
  }

  let filter = "pending";
  let items = [];

  async function api(path, { method = "GET", body } = {}) {
    const headers = { Authorization: `Bearer ${token}` };
    if (body) headers["Content-Type"] = "application/json";
    const res = await fetch(`${API_BASE}/api${path}`, { method, headers, body: body && JSON.stringify(body) });
    if (res.status === 401 || res.status === 403) {
      // Rechte weg oder Anmeldung abgelaufen
      alert(t("admin.sessionExpired"));
      location.replace("profile.html");
      throw new Error("forbidden");
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  const formatDate = (iso) =>
    new Date(iso).toLocaleString(I18N.locale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

  // Sperren dürfen Moderatoren nur normale Nutzer, Admins auch Moderatoren
  const canBan = (author) => author.role === "user" || (author.role === "moderator" && myRole === "admin");

  function itemHTML(c) {
    const buttons = [];
    if (c.status === "pending") buttons.push(["approve", "mod.approve"], ["reject", "mod.reject"]);
    else if (c.status === "visible") buttons.push(["hide", "mod.hide"]);
    else buttons.push(["show", "mod.show"]);
    if (c.reports > 0) buttons.push(["dismiss", "mod.dismiss"]);
    buttons.push(["delete", "mod.delete"]);
    if (canBan(c.author)) buttons.push([c.author.banned ? "unban" : "ban", c.author.banned ? "mod.unban" : "mod.ban"]);

    return `
      <article class="auth-box mod-item" data-id="${c.id}">
        <a class="mod-recipe" href="recipe-detail.html?id=${c.recipeId}#comments">${esc(c.recipeTitle || `#${c.recipeId}`)}</a>
        <div class="mod-meta">
          <strong>${esc(c.author.displayName)}</strong>
          ${c.author.banned ? `<span class="mod-badge is-danger">${esc(t("mod.banned"))}</span>` : ""}
          ${c.status === "hidden" ? `<span class="mod-badge">${esc(t("mod.hidden"))}</span>` : ""}
          ${c.status === "pending" && filter !== "pending" ? `<span class="mod-badge is-accent">${esc(t("mod.pending"))}</span>` : ""}
          ${c.reports ? `<span class="mod-badge is-danger">${esc(t("mod.reports", { n: c.reports }))}</span>` : ""}
          <time>${esc(formatDate(c.createdAt))}</time>
        </div>
        <p class="comment-text">${esc(c.text)}</p>
        <div class="mod-actions">
          ${buttons.map(([a, key]) => `<button type="button" data-action="${a}" class="${["delete", "ban", "reject"].includes(a) ? "is-danger" : a === "approve" ? "is-primary" : ""}">${esc(t(key))}</button>`).join("")}
        </div>
      </article>`;
  }

  function render() {
    list.innerHTML = items.length
      ? items.map(itemHTML).join("")
      : `<p class="comments-empty">${esc(t(`mod.empty.${filter}`))}</p>`;
  }

  // Zahlen an den Tabs "Zu prüfen" / "Gemeldet"
  async function loadCounts() {
    try {
      const counts = await api("/moderation/counts");
      document.querySelectorAll(".mod-count").forEach((el) => {
        const n = counts[el.dataset.count] || 0;
        el.textContent = n;
        el.hidden = !n;
      });
    } catch {}
  }

  async function load() {
    loadCounts();
    list.innerHTML = `<p class="comments-empty">${esc(t("detail.loading"))}</p>`;
    try {
      items = (await api(`/moderation/comments?filter=${filter}&lang=${I18N.lang}`)).comments;
      render();
    } catch (err) {
      if (err.message !== "forbidden") list.innerHTML = `<p class="comments-empty">${esc(t("error.backend"))}</p>`;
    }
  }

  tabs.forEach((tab) =>
    tab.addEventListener("click", () => {
      filter = tab.dataset.filter;
      tabs.forEach((x) => x.setAttribute("aria-selected", String(x === tab)));
      load();
    }),
  );

  list.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.closest(".mod-item").dataset.id);
    const c = items.find((x) => x.id === id);
    const action = btn.dataset.action;

    const confirmKey = { delete: "mod.confirmDelete", ban: "mod.confirmBan" }[action];
    if (confirmKey && !confirm(t(confirmKey, { name: c.author.displayName }))) return;

    btn.disabled = true;
    try {
      if (action === "delete") await api(`/comments/${id}`, { method: "DELETE" });
      else if (action === "ban" || action === "unban") {
        await api(`/moderation/users/${c.author.id}/ban`, { method: "POST", body: { banned: action === "ban" } });
      } else await api(`/moderation/comments/${id}`, { method: "POST", body: { action } });
      await load(); // Listen ändern sich (z. B. aus "Gemeldet" verschwunden)
    } catch (err) {
      if (err.message !== "forbidden") {
        btn.disabled = false;
        alert(t("comments.actionFailed"));
      }
    }
  });

  load();
});
