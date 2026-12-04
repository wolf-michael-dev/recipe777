// =========================================
// Recipe777 – Kommentare unter einem Rezept (recipe-detail.html)
// =========================================
// Lesen darf jeder; schreiben, melden und eigene löschen nur mit Konto (auth.js).
// Moderatoren/Admins können hier direkt ausblenden oder löschen; die
// vollständige Übersicht ist moderation.html.
document.addEventListener("DOMContentLoaded", () => {
  const recipeId = new URLSearchParams(location.search).get("id");
  const section = document.getElementById("comments");
  if (!recipeId || !section) return;

  const t = I18N.t;
  const esc = RecipeUI.esc;
  const MAX = 1000;
  const list = document.getElementById("comment-list");
  const compose = document.getElementById("comment-compose");
  const countEl = document.getElementById("comments-count");
  const moreBtn = document.getElementById("comments-more");

  const user = () => (Auth.isLoggedIn() ? Auth.user() : null);
  const isMod = () => ["moderator", "admin"].includes(user()?.role) || !!window.AdminAuth?.isLoggedIn();
  // Für Moderations-Aktionen auch der alte Admin-Token (ohne Konto)
  const token = () => (Auth.isLoggedIn() ? Auth.token() : window.AdminAuth?.token());

  let comments = [];
  let total = 0;
  let hasMore = false;

  async function api(path, { method = "GET", body } = {}) {
    const headers = {};
    const tk = token();
    if (tk) headers.Authorization = `Bearer ${tk}`;
    if (body) headers["Content-Type"] = "application/json";
    const res = await fetch(`${API_BASE}/api${path}`, { method, headers, body: body && JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  function formatDate(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleString(I18N.locale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  const initial = (name) => esc((name || "?").trim().charAt(0).toUpperCase());

  function commentHTML(c) {
    const actions = [];
    if (c.own || isMod()) actions.push(`<button type="button" data-action="delete">${esc(t("comments.delete"))}</button>`);
    if (isMod() && !c.own) actions.push(`<button type="button" data-action="hide">${esc(t("comments.hide"))}</button>`);
    if (user() && !c.own && c.status === "visible") {
      actions.push(
        c.reported
          ? `<span class="comment-reported">${esc(t("comments.reported"))}</span>`
          : `<button type="button" data-action="report">${esc(t("comments.report"))}</button>`,
      );
    }
    return `
      <article class="comment${c.status === "pending" ? " is-pending" : ""}" data-id="${c.id}">
        <span class="comment-avatar" aria-hidden="true">${initial(c.author.displayName)}</span>
        <div class="comment-body">
          <header class="comment-head">
            <strong class="comment-author">${esc(c.author.displayName)}</strong>
            <time class="comment-date" datetime="${esc(c.createdAt)}">${esc(formatDate(c.createdAt))}</time>
            ${c.status === "pending" ? `<span class="comment-pending">${esc(t("comments.pending"))}</span>` : ""}
          </header>
          <p class="comment-text">${esc(c.text)}</p>
          ${actions.length ? `<div class="comment-actions">${actions.join("")}</div>` : ""}
        </div>
      </article>`;
  }

  function render() {
    countEl.textContent = total ? `(${total})` : "";
    countEl.hidden = !total;
    list.innerHTML = comments.length
      ? comments.map(commentHTML).join("")
      : `<p class="comments-empty">${esc(t("comments.empty"))}</p>`;
    moreBtn.hidden = !hasMore;
  }

  // ---------- Eingabe ----------
  function renderCompose() {
    const u = user();
    if (!u) {
      const next = encodeURIComponent(`recipe-detail.html?id=${recipeId}`);
      compose.innerHTML = `
        <a class="comment-login" href="login.html?next=${next}">
          <span>${esc(t("comments.loginHint"))}</span>
          <strong>${esc(t("comments.login"))}</strong>
        </a>`;
      return;
    }
    if (u.banned) {
      compose.innerHTML = `<p class="comment-note">${esc(t("comments.banned"))}</p>`;
      return;
    }
    if (!u.emailVerified) {
      compose.innerHTML = `
        <div class="verify-note">
          <span>${esc(t("comments.verifyFirst"))}</span>
          <button type="button">${esc(t("verify.resend"))}</button>
        </div>`;
      const btn = compose.querySelector("button");
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
          const r = await Auth.resendVerification();
          compose.querySelector("span").textContent = t(r.ok ? "verify.resent" : r.status === 429 ? "login.tooMany" : "auth.errServer");
          if (!r.ok) btn.disabled = false;
        } catch {
          btn.disabled = false;
        }
      });
      return;
    }
    compose.innerHTML = `
      <form class="comment-form" novalidate>
        <span class="comment-avatar" aria-hidden="true">${initial(u.displayName)}</span>
        <div class="comment-form-body">
          <label class="visually-hidden" for="comment-input">${esc(t("comments.placeholder"))}</label>
          <textarea id="comment-input" rows="3" maxlength="${MAX}" placeholder="${esc(t("comments.placeholder"))}"></textarea>
          <div class="comment-form-foot">
            <span class="comment-counter" aria-live="polite"></span>
            <button type="submit" class="comment-submit" disabled>${esc(t("comments.send"))}</button>
          </div>
          <p class="comment-error" role="alert" hidden></p>
        </div>
      </form>`;

    const form = compose.querySelector("form");
    const input = form.querySelector("textarea");
    const counter = form.querySelector(".comment-counter");
    const submit = form.querySelector(".comment-submit");
    const error = form.querySelector(".comment-error");

    const update = () => {
      const len = input.value.trim().length;
      submit.disabled = len === 0;
      counter.textContent = input.value.length > MAX - 200 ? `${input.value.length}/${MAX}` : "";
    };
    input.addEventListener("input", update);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!input.value.trim()) return;
      submit.disabled = true;
      error.hidden = true;
      error.classList.remove("is-ok");
      try {
        const r = await api(`/recipes/${recipeId}/comments`, { method: "POST", body: { text: input.value } });
        if (r.ok) {
          const c = r.data.comment;
          comments.unshift(c);
          if (c.status !== "pending") total++; // wartende zählen erst nach Freigabe
          input.value = "";
          update();
          render();
          if (c.status === "pending") {
            error.textContent = t("comments.sentForReview");
            error.classList.add("is-ok");
            error.hidden = false;
          }
        } else if (r.status === 403 && ["BANNED", "EMAIL_UNVERIFIED"].includes(r.data.code)) {
          // Gesperrt worden / E-Mail nicht bestätigt: Nutzer neu laden, Eingabe durch Hinweis ersetzen
          await Auth.refresh();
          renderCompose();
          return;
        } else if (r.status === 403) {
          Auth.clear(); // Anmeldung ungültig
          renderCompose();
          return;
        } else {
          error.textContent = t(r.status === 429 ? "comments.tooFast" : r.status === 400 ? "comments.invalid" : "auth.errServer");
          error.hidden = false;
        }
      } catch {
        error.textContent = t("login.backend");
        error.hidden = false;
      }
      update();
    });
  }

  // ---------- Aktionen ----------
  list.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const el = btn.closest(".comment");
    const id = Number(el.dataset.id);
    const action = btn.dataset.action;

    const confirmKey = { delete: "comments.confirmDelete", hide: "comments.confirmHide", report: "comments.confirmReport" }[action];
    if (!confirm(t(confirmKey))) return;

    btn.disabled = true;
    try {
      const r =
        action === "delete" ? await api(`/comments/${id}`, { method: "DELETE" })
        : action === "hide" ? await api(`/moderation/comments/${id}`, { method: "POST", body: { action: "hide" } })
        : await api(`/comments/${id}/report`, { method: "POST" });

      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      if (action === "report") {
        comments.find((c) => c.id === id).reported = true;
      } else {
        comments = comments.filter((c) => c.id !== id);
        total = Math.max(0, total - 1);
      }
      render();
      if (action === "report") alert(t("comments.reportThanks"));
    } catch {
      btn.disabled = false;
      alert(t("comments.actionFailed"));
    }
  });

  // ---------- Laden ----------
  async function load(more = false) {
    const before = more && comments.length ? `?before=${comments[comments.length - 1].id}` : "";
    moreBtn.disabled = true;
    try {
      const r = await api(`/recipes/${recipeId}/comments${before}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      comments = more ? comments.concat(r.data.comments) : r.data.comments;
      total = r.data.total;
      hasMore = r.data.hasMore;
      render();
    } catch {
      if (!more) list.innerHTML = `<p class="comments-empty">${esc(t("comments.loadError"))}</p>`;
    }
    moreBtn.disabled = false;
  }

  moreBtn.addEventListener("click", () => load(true));

  renderCompose();
  load();
  // Gesperrt/entsperrt oder Name geändert? Eingabe nach dem Abgleich neu zeichnen
  if (Auth.isLoggedIn()) {
    const before = Auth.user();
    Auth.refresh().then((u) => {
      if (u === null) return; // offline
      const changed =
        !u || u.banned !== before?.banned || u.emailVerified !== before?.emailVerified || u.displayName !== before?.displayName;
      if (changed) {
        renderCompose();
        render(); // Aktionen (melden/löschen) hängen an der Anmeldung
      }
    });
  }
});
