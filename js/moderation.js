// Moderation: neue Kommentare freigeben/ablehnen, gemeldete / neueste /
// ausgeblendete prüfen, ausblenden, wieder einblenden, löschen, Nutzer sperren.
// Tab "Verlauf": alle Aktionen (backend/modlog.js), seitenweise nachladen.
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
  // Rezepte gibt nur ein Admin frei
  if (myRole === "admin") {
    document.querySelector('.auth-tab[data-filter="recipes"]').hidden = false;
    document.querySelectorAll("[data-admin-only]").forEach((el) => (el.hidden = false));
  }
  const logHead = document.getElementById("log-head");
  const moreBtn = document.getElementById("log-more");
  let logType = "all";
  let logHasMore = false;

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

  // Antwort: worauf? Auszug des obersten Kommentars; Warnung, wenn der selbst nicht sichtbar ist
  function parentHTML(c) {
    if (!c.parent) return "";
    const text = c.parent.text || "";
    const short = text.length > 140 ? `${text.slice(0, 139)}…` : text;
    const name = c.parent.author || t("log.deletedUser");
    return `
        <p class="mod-translation mod-parent">↪ ${esc(t("mod.replyTo", { name }))}${c.parent.replyTo ? ` → ${esc(c.parent.replyTo)}` : ""}: «${esc(short)}»</p>
        ${c.parent.status !== "visible" && c.status !== "hidden" ? `<p class="form-hint">⚠️ ${esc(t("mod.parentNotVisible"))}</p>` : ""}`;
  }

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
        ${parentHTML(c)}
        <p class="comment-text">${esc(c.text)}</p>
        ${c.translation ? `<p class="mod-translation"><span>${esc(t("mod.translation"))}:</span> ${esc(c.translation.text)}</p>` : ""}
        <div class="mod-actions">
          ${buttons.map(([a, key]) => `<button type="button" data-action="${a}" class="${["delete", "ban", "reject"].includes(a) ? "is-danger" : a === "approve" ? "is-primary" : ""}">${esc(t(key))}</button>`).join("")}
        </div>
      </article>`;
  }

  // Eingereichtes Rezept: prüfen/übersetzen im Admin-Formular, dort veröffentlichen
  function recipeHTML(r) {
    const thumb = r.imageUrl
      ? `<img class="mod-thumb" src="${esc(RecipeUI.thumbUrl(r.imageUrl))}" alt="" loading="lazy" />`
      : `<span class="mod-thumb" aria-hidden="true"></span>`;
    return `
      <article class="auth-box mod-item mod-recipe-item" data-id="${r.id}">
        ${thumb}
        <div>
          <strong class="mod-recipe" lang="${esc(r.lang)}">${esc(r.title)}</strong>
          <div class="mod-meta">
            <strong>${esc(r.author?.displayName || "–")}</strong>
            ${r.author?.banned ? `<span class="mod-badge is-danger">${esc(t("mod.banned"))}</span>` : ""}
            <span class="mod-badge">${esc(r.lang.toUpperCase())}</span>
            <time>${esc(formatDate(r.createdAt))}</time>
          </div>
          <p class="form-hint">${esc(t("mod.recipeStats", { i: r.ingredients, s: r.steps }))}</p>
          <div class="mod-actions">
            <a class="is-primary" href="admin.html?edit=${r.id}">${esc(t("mod.reviewRecipe"))}</a>
            <button type="button" data-action="reject-recipe" class="is-danger">${esc(t("mod.reject"))}</button>
            ${r.author && canBan(r.author) ? `<button type="button" data-action="${r.author.banned ? "unban" : "ban"}" class="${r.author.banned ? "" : "is-danger"}">${esc(t(r.author.banned ? "mod.unban" : "mod.ban"))}</button>` : ""}
          </div>
        </div>
      </article>`;
  }

  // "Ich hab's gekocht"-Foto: großes Bild, Freigabe wie bei Kommentaren
  function photoHTML(p) {
    const buttons = [];
    if (p.status === "pending") buttons.push(["approve", "mod.approve"], ["reject", "mod.reject"]);
    else if (p.status === "visible") buttons.push(["hide", "mod.hide"]);
    else buttons.push(["show", "mod.show"]);
    buttons.push(["delete-photo", "mod.delete"]);
    return `
      <article class="auth-box mod-item mod-photo-item" data-id="${p.id}">
        <a href="${esc(p.imageUrl)}" target="_blank" rel="noopener"><img class="mod-photo" src="${esc(p.thumbUrl)}" alt="" loading="lazy" /></a>
        <a class="mod-recipe" href="recipe-detail.html?id=${p.recipeId}#cooked">${esc(p.recipeTitle || `#${p.recipeId}`)}</a>
        <div class="mod-meta">
          <strong>${esc(p.author.displayName)}</strong>
          <time>${esc(formatDate(p.createdAt))}</time>
        </div>
        ${p.caption ? `<p class="comment-text">${esc(p.caption)}</p>` : ""}
        <div class="mod-actions">
          ${buttons.map(([a, key]) => `<button type="button" data-action="${a}" class="${["delete-photo", "reject"].includes(a) ? "is-danger" : a === "approve" ? "is-primary" : ""}">${esc(t(key))}</button>`).join("")}
        </div>
      </article>`;
  }

  // ---------- Verlauf ----------
  const GOOD = /_(approve|publish|show|unban|create)$/;
  const BAD = /_(reject|delete|ban|hide|report)$/;

  function personHTML(p) {
    if (!p) return `<em>${esc(t("log.deletedUser"))}</em>`;
    if (p.kind === "legacy-admin") return esc(t("log.legacyAdmin"));
    if (p.kind === "system") return esc(t("log.system"));
    return p.name ? esc(p.name) : `<em>${esc(t("log.deletedUser"))}</em>`;
  }

  // Rezept verlinken, solange es existiert: öffentlich → Detailseite, sonst (Admin) → Formular
  function recipeRef(e) {
    const r = e.recipe;
    const title = (r && r.title) || (e.type === "recipe" ? e.summary : null) || (r ? `#${r.id}` : "");
    if (!r) return esc(title);
    if (r.status === "published") {
      return `<a href="recipe-detail.html?id=${r.id}${e.type === "comment" ? "#comments" : ""}">${esc(title)}</a>`;
    }
    if (r.status && myRole === "admin") return `<a href="admin.html?edit=${r.id}">${esc(title)}</a>`;
    return `${esc(title)}${r.status ? "" : ` (${esc(t("log.gone"))})`}`;
  }

  function logHTML(e) {
    const tone = GOOD.test(e.action) ? "is-good" : BAD.test(e.action) ? "is-bad" : "";
    const lines = [`${esc(t("log.by"))}: <strong>${personHTML(e.actor)}</strong>`];
    const otherAuthor = e.targetUser && e.targetUser.id !== e.actor.id;
    let body = "";
    if (e.type === "comment" || e.type === "photo") {
      if (otherAuthor) lines.push(`${esc(t("log.author"))}: <strong>${personHTML({ kind: "user", name: e.targetUser.name })}</strong>`);
      if (e.recipe) lines.push(`🍲 ${recipeRef(e)}`);
      body = e.summary
        ? `<p class="log-quote">${esc(e.summary)}</p>`
        : `<p class="log-line"><em>${esc(t("log.textRemoved"))}</em></p>`;
    } else if (e.type === "recipe") {
      lines.push(`🍲 ${recipeRef(e)}`);
      if (otherAuthor) lines.push(`${esc(t("log.author"))}: <strong>${personHTML({ kind: "user", name: e.targetUser.name })}</strong>`);
    } else if (e.type === "user") {
      lines.push(`👤 <strong>${e.targetUser ? esc(e.targetUser.name) : `<em>${esc(t("log.deletedUser"))}</em>`}</strong>`);
    } else if (e.targetId || e.summary) {
      lines.push(`🏷️ <strong>${esc(e.summary || e.targetId)}</strong>${e.targetId ? ` · ID: ${esc(e.targetId)}` : ""}`);
    }
    if (e.note) body += `<p class="log-line">${esc(t("submit.reason"))}: <strong>${esc(e.note)}</strong></p>`;
    return `
      <article class="auth-box mod-item log-item ${tone}">
        <div class="log-title"><span>${esc(t(`log.a.${e.action}`))}</span><time>${esc(formatDate(e.createdAt))}</time></div>
        ${lines.map((l) => `<p class="log-line">${l}</p>`).join("")}
        ${body}
      </article>`;
  }

  async function loadLog(append) {
    const before = append && items.length ? `&before=${items[items.length - 1].id}` : "";
    const data = await api(`/moderation/log?type=${logType}&lang=${I18N.lang}${before}`);
    items = append ? items.concat(data.entries) : data.entries;
    logHasMore = data.hasMore;
  }

  function render() {
    const html = { recipes: recipeHTML, photos: photoHTML, log: logHTML }[filter] || itemHTML;
    moreBtn.hidden = filter !== "log" || !logHasMore;
    list.innerHTML = items.length
      ? items.map(html).join("")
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
    logHead.hidden = filter !== "log";
    moreBtn.hidden = true;
    list.innerHTML = `<p class="comments-empty">${esc(t("detail.loading"))}</p>`;
    try {
      if (filter === "log") await loadLog(false);
      else {
        items =
          filter === "recipes"
            ? (await api("/moderation/recipes")).recipes
            : filter === "photos"
              ? (await api("/moderation/photos?filter=pending")).photos
              : (await api(`/moderation/comments?filter=${filter}&lang=${I18N.lang}`)).comments;
      }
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

  logHead.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-log-type]");
    if (!chip) return;
    logType = chip.dataset.logType;
    logHead.querySelectorAll("[data-log-type]").forEach((c) => c.classList.toggle("active", c === chip));
    load();
  });

  moreBtn.addEventListener("click", async () => {
    moreBtn.disabled = true;
    try {
      await loadLog(true);
      render();
    } catch (err) {
      if (err.message !== "forbidden") alert(t("error.backend"));
    }
    moreBtn.disabled = false;
  });

  list.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.closest(".mod-item").dataset.id);
    const c = items.find((x) => x.id === id);
    const action = btn.dataset.action;

    const confirmKey = { delete: "mod.confirmDelete", ban: "mod.confirmBan" }[action];
    if (confirmKey && !confirm(t(confirmKey, { name: c.author.displayName }))) return;
    let note = "";
    if (action === "reject-recipe") {
      note = prompt(t("mod.rejectReason"), "");
      if (note === null) return; // abgebrochen
    }

    btn.disabled = true;
    try {
      if (filter === "photos") {
        if (action === "delete-photo") {
          if (!confirm(t("cooked.confirmDelete"))) {
            btn.disabled = false;
            return;
          }
          await api(`/photos/${id}`, { method: "DELETE" });
        } else await api(`/moderation/photos/${id}`, { method: "POST", body: { action } });
      } else if (action === "reject-recipe") {
        await api(`/moderation/recipes/${id}`, { method: "POST", body: { action: "reject", note } });
      } else if (action === "delete") await api(`/comments/${id}`, { method: "DELETE" });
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
