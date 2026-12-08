// =========================================
// Recipe777 – Kommentare unter einem Rezept (recipe-detail.html)
// =========================================
// Lesen darf jeder; schreiben, melden und eigene löschen nur mit Konto (auth.js).
// Moderatoren/Admins können hier direkt ausblenden oder löschen; die
// vollständige Übersicht ist moderation.html.
// Antworten: eine Ebene tief unter dem obersten Kommentar (c.replies); wer auf
// eine Antwort antwortet, bleibt im selben Thread ("→ Name").
document.addEventListener("DOMContentLoaded", () => {
  const recipeId = new URLSearchParams(location.search).get("id");
  const section = document.getElementById("comments");
  if (!recipeId || !section) return;
  if (window.PUBLIC_READONLY) return section.remove(); // Nur-Lesen-Modus (config.js)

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

  let comments = []; // oberste Kommentare, jeder mit .replies
  let total = 0;
  let hasMore = false;
  let replyingTo = null; // ID des Kommentars, unter dem das Antwortfeld offen ist
  let noticeId = null; // gerade gesendete Antwort, die noch geprüft wird

  const canWrite = () => {
    const u = user();
    return !!u && !u.banned && !!u.emailVerified;
  };

  // Kommentar oder Antwort finden; top = oberster Kommentar des Threads
  function find(id) {
    for (const top of comments) {
      if (top.id === id) return { c: top, top };
      const r = (top.replies || []).find((x) => x.id === id);
      if (r) return { c: r, top };
    }
    return {};
  }

  // Neue Kommentare & Meldungen brauchen den Bot-Nachweis (js/auth.js, backend/botcheck.js)
  async function api(path, { method = "GET", body } = {}, retry = true) {
    let headers = {};
    const tk = token();
    if (tk) headers.Authorization = `Bearer ${tk}`;
    if (body) headers["Content-Type"] = "application/json";
    if (method === "POST" && /\/(comments|report)$/.test(path)) headers = await Auth.botHeaders(headers);
    const res = await fetch(`${API_BASE}/api${path}`, { method, headers, body: body && JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (res.status === 428 && data.code === "BOT_CHECK" && retry) return api(path, { method, body }, false);
    return { ok: res.ok, status: res.status, data };
  }

  function formatDate(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleString(I18N.locale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  // Name der Originalsprache in der Sprache des Lesers ("русский", "Russisch", …)
  function langName(code) {
    try {
      return new Intl.DisplayNames([I18N.locale], { type: "language" }).of(code);
    } catch {
      return code;
    }
  }

  // Übersetzt anzeigen, mit Umschalter aufs Original
  function textHTML(c) {
    if (!c.translation) return `<p class="comment-text">${esc(c.text)}</p>`;
    const showOriginal = c.showOriginal;
    return `
          <p class="comment-text" ${showOriginal ? `lang="${esc(c.lang || "")}"` : ""}>${esc(showOriginal ? c.text : c.translation.text)}</p>
          <p class="comment-translated">
            ${esc(showOriginal ? t("comments.original") : t("comments.translatedFrom", { lang: langName(c.lang) }))}
            · <button type="button" data-action="toggle-original">${esc(t(showOriginal ? "comments.showTranslation" : "comments.showOriginal"))}</button>
          </p>`;
  }

  const initial = (name) => esc((name || "?").trim().charAt(0).toUpperCase());

  function replyFormHTML(target) {
    const u = user();
    return `
      <form class="comment-form reply-form" data-reply-to="${target.id}" novalidate>
        <span class="comment-avatar" aria-hidden="true">${initial(u.displayName)}</span>
        <div class="comment-form-body">
          <p class="reply-form-head">${esc(t("comments.replyTo", { name: target.author.displayName }))}</p>
          <label class="visually-hidden" for="reply-input">${esc(t("comments.replyPlaceholder"))}</label>
          <textarea id="reply-input" rows="2" maxlength="${MAX}" placeholder="${esc(t("comments.replyPlaceholder"))}"></textarea>
          <div class="comment-form-foot">
            <span class="comment-counter" aria-live="polite"></span>
            <button type="button" class="reply-cancel" data-action="cancel-reply">${esc(t("comments.cancel"))}</button>
            <button type="submit" class="comment-submit" disabled>${esc(t("comments.send"))}</button>
          </div>
          <p class="comment-error" role="alert" hidden></p>
        </div>
      </form>`;
  }

  function commentHTML(c, top = null) {
    const isReply = !!top;
    const thread = top || c;
    const actions = [];
    // Antworten nur auf sichtbare Kommentare in sichtbaren Threads
    if (canWrite() && c.status === "visible" && thread.status === "visible") {
      actions.push(`<button type="button" data-action="reply">${esc(t("comments.reply"))}</button>`);
    }
    if (c.own || isMod()) actions.push(`<button type="button" data-action="delete">${esc(t("comments.delete"))}</button>`);
    if (isMod() && !c.own) actions.push(`<button type="button" data-action="hide">${esc(t("comments.hide"))}</button>`);
    if (user() && !c.own && c.status === "visible") {
      actions.push(
        c.reported
          ? `<span class="comment-reported">${esc(t("comments.reported"))}</span>`
          : `<button type="button" data-action="report">${esc(t("comments.report"))}</button>`,
      );
    }
    const replies = isReply ? [] : c.replies || [];
    const formTarget = !isReply && replyingTo != null ? find(replyingTo) : {};
    const showForm = !isReply && formTarget.top === c;
    return `
      <article class="comment${isReply ? " is-reply" : ""}${c.status === "pending" ? " is-pending" : ""}" data-id="${c.id}">
        <span class="comment-avatar" aria-hidden="true">${initial(c.author.displayName)}</span>
        <div class="comment-body">
          <header class="comment-head">
            <strong class="comment-author">${esc(c.author.displayName)}</strong>
            ${c.replyTo ? `<span class="comment-replyto">→ ${esc(c.replyTo.displayName || t("log.deletedUser"))}</span>` : ""}
            <time class="comment-date" datetime="${esc(c.createdAt)}">${esc(formatDate(c.createdAt))}</time>
            ${c.status === "pending" ? `<span class="comment-pending">${esc(t("comments.pending"))}</span>` : ""}
          </header>
          ${textHTML(c)}
          ${actions.length ? `<div class="comment-actions">${actions.join("")}</div>` : ""}
          ${c.id === noticeId && c.status === "pending" ? `<p class="comment-error is-ok">${esc(t("comments.replySentForReview"))}</p>` : ""}
          ${replies.length || showForm
            ? `<div class="comment-replies">${replies.map((r) => commentHTML(r, c)).join("")}${showForm ? replyFormHTML(formTarget.c) : ""}</div>`
            : ""}
        </div>
      </article>`;
  }

  function render() {
    // Angefangene Antwort über das Neuzeichnen retten
    const draft = list.querySelector(".reply-form textarea")?.value;
    countEl.textContent = total ? `(${total})` : "";
    countEl.hidden = !total;
    list.innerHTML = comments.length
      ? comments.map((c) => commentHTML(c)).join("")
      : `<p class="comments-empty">${esc(t("comments.empty"))}</p>`;
    moreBtn.hidden = !hasMore;
    const input = list.querySelector(".reply-form textarea");
    if (input && draft) {
      input.value = draft;
      updateReplyForm(input.form);
    }
  }

  function updateReplyForm(form) {
    const input = form.querySelector("textarea");
    form.querySelector(".comment-submit").disabled = !input.value.trim();
    form.querySelector(".comment-counter").textContent = input.value.length > MAX - 200 ? `${input.value.length}/${MAX}` : "";
  }

  // ---------- Antworten ----------
  list.addEventListener("input", (e) => {
    const form = e.target.closest(".reply-form");
    if (form) updateReplyForm(form);
  });

  list.addEventListener("submit", async (e) => {
    const form = e.target.closest(".reply-form");
    if (!form) return;
    e.preventDefault();
    const input = form.querySelector("textarea");
    const submit = form.querySelector(".comment-submit");
    const error = form.querySelector(".comment-error");
    if (!input.value.trim()) return;
    submit.disabled = true;
    error.hidden = true;
    const showError = (key) => {
      error.textContent = t(key);
      error.hidden = false;
      updateReplyForm(form);
    };
    try {
      const targetId = Number(form.dataset.replyTo);
      const r = await api(`/recipes/${recipeId}/comments`, { method: "POST", body: { text: input.value, replyTo: targetId, lang: I18N.lang } });
      if (r.ok) {
        const c = r.data.comment;
        const { top } = find(targetId);
        if (top) (top.replies = top.replies || []).push(c);
        if (c.status === "visible") total++;
        noticeId = c.id;
        replyingTo = null;
        input.value = "";
        render();
        list.querySelector(`.comment[data-id="${c.id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      } else if (r.status === 404 && r.data.code === "REPLY_TARGET_GONE") {
        showError("comments.replyGone");
      } else if (r.status === 403 && ["BANNED", "EMAIL_UNVERIFIED"].includes(r.data.code)) {
        await Auth.refresh();
        replyingTo = null;
        renderCompose();
        render();
      } else if (r.status === 403) {
        Auth.clear();
        replyingTo = null;
        renderCompose();
        render();
      } else {
        showError(r.status === 429 ? "comments.tooFast" : r.status === 400 ? "comments.invalid" : "auth.errServer");
      }
    } catch {
      showError("login.backend");
    }
  });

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
          <p class="comment-rules">${esc(t("rules.commentNote"))} <a href="rules.html">${esc(t("rules.link"))}</a></p>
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
        const r = await api(`/recipes/${recipeId}/comments`, { method: "POST", body: { text: input.value, lang: I18N.lang } });
        if (r.ok) {
          const c = r.data.comment;
          c.replies = [];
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

    if (action === "toggle-original") {
      const { c } = find(id);
      c.showOriginal = !c.showOriginal;
      render();
      return;
    }
    if (action === "reply") {
      replyingTo = id;
      noticeId = null;
      render();
      const input = list.querySelector(".reply-form textarea");
      // "@Name" nicht nötig: der Kopf des Felds zeigt, wem geantwortet wird
      input?.focus();
      return;
    }
    if (action === "cancel-reply") {
      const input = list.querySelector(".reply-form textarea");
      if (input?.value.trim() && !confirm(t("comments.discardReply"))) return;
      if (input) input.value = "";
      replyingTo = null;
      render();
      return;
    }

    const hasReplies = !!find(id).c?.replies?.length;
    const confirmKey = {
      delete: hasReplies ? "comments.confirmDeleteThread" : "comments.confirmDelete",
      hide: hasReplies ? "comments.confirmHideThread" : "comments.confirmHide",
      report: "comments.confirmReport",
    }[action];
    if (!confirm(t(confirmKey))) return;

    btn.disabled = true;
    try {
      const r =
        action === "delete" ? await api(`/comments/${id}`, { method: "DELETE" })
        : action === "hide" ? await api(`/moderation/comments/${id}`, { method: "POST", body: { action: "hide" } })
        : await api(`/comments/${id}/report`, { method: "POST" });

      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const { c, top } = find(id);
      if (action === "report") {
        c.reported = true;
      } else if (c === top) {
        // Oberster Kommentar weg -> seine Antworten verschwinden mit
        const gone = (c.status === "visible" ? 1 : 0) + (c.status === "visible" ? (c.replies || []).filter((r) => r.status === "visible").length : 0);
        comments = comments.filter((x) => x.id !== id);
        total = Math.max(0, total - gone);
        if (find(replyingTo).top === undefined) replyingTo = null;
      } else {
        top.replies = top.replies.filter((x) => x.id !== id);
        if (c.status === "visible") total = Math.max(0, total - 1);
        if (replyingTo === id) replyingTo = null;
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
    const before = more && comments.length ? `&before=${comments[comments.length - 1].id}` : "";
    moreBtn.disabled = true;
    try {
      const r = await api(`/recipes/${recipeId}/comments?lang=${I18N.lang}${before}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      comments = more ? comments.concat(r.data.comments) : r.data.comments;
      total = r.data.total;
      hasMore = r.data.hasMore;
      render();
      if (!more) focusLinkedComment();
    } catch {
      if (!more) list.innerHTML = `<p class="comments-empty">${esc(t("comments.loadError"))}</p>`;
    }
    moreBtn.disabled = false;
  }

  // Link aus der Benachrichtigung: …recipe-detail.html?id=6#comment-42 -> hinscrollen und kurz markieren
  let linkedDone = false;
  function focusLinkedComment() {
    const m = /^#comment-(\d+)$/.exec(location.hash);
    if (!m || linkedDone) return;
    linkedDone = true;
    const el = list.querySelector(`.comment[data-id="${m[1]}"]`);
    if (!el) return;
    el.classList.add("is-linked");
    el.scrollIntoView({ block: "center" });
    setTimeout(() => el.classList.remove("is-linked"), 4000);
  }

  moreBtn.addEventListener("click", () => load(true));
  // Sprache gewechselt (z. B. im Begrüßungsdialog): Texte und Übersetzungen neu holen
  document.addEventListener("languagechange", () => {
    renderCompose();
    load();
  });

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
