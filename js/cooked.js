// =========================================
// "Ich hab's gekocht!" – Fotos von Nutzern (Seite recipe-detail.html)
// =========================================
// Galerie der freigegebenen Fotos (+ eigene, die noch geprüft werden),
// Hochladen mit Vorschau und kurzer Bildunterschrift, Großansicht beim Antippen.
// Backend: backend/cooked.js. Neue Fotos sind erst nach Freigabe öffentlich.
(function () {
  const MAX_MB = 10;
  const TYPES = ["image/jpeg", "image/png", "image/webp"];

  function init(recipe) {
    const section = document.getElementById("cooked");
    if (window.PUBLIC_READONLY) return section?.remove(); // Nur-Lesen-Modus (config.js)
    if (!section) return;
    const grid = document.getElementById("cooked-grid");
    const compose = document.getElementById("cooked-compose");
    const countEl = document.getElementById("cooked-count");
    const { esc } = RecipeUI;
    const t = I18N.t;
    const user = () => (Auth.isLoggedIn() ? Auth.user() : null);
    const isMod = () => ["moderator", "admin"].includes(user()?.role);
    let photos = [];
    let file = null;
    let previewUrl = null;
    let status = null; // Meldung nach dem Hochladen

    const formatDate = (iso) =>
      new Date(iso).toLocaleDateString(I18N.locale, { day: "2-digit", month: "2-digit", year: "numeric" });

    async function load() {
      try {
        const headers = Auth.isLoggedIn() ? { Authorization: `Bearer ${Auth.token()}` } : {};
        const res = await fetch(`${API_BASE}/api/recipes/${recipe.id}/photos`, { headers });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        photos = data.photos;
        countEl.textContent = data.total ? `(${data.total})` : "";
        countEl.hidden = !data.total;
      } catch (err) {
        // Server ohne Foto-Funktion oder offline: Bereich still ausblenden
        console.warn("Fotos nicht verfügbar:", err.message);
        section.hidden = true;
        return;
      }
      section.hidden = false;
      renderGrid();
    }

    function renderGrid() {
      grid.hidden = !photos.length;
      grid.innerHTML = photos
        .map(
          (p, i) => `
        <button type="button" class="cooked-thumb" data-photo="${i}" aria-label="${esc(t("cooked.open", { name: p.author.displayName }))}">
          <img src="${esc(p.thumbUrl)}" alt="" loading="lazy" decoding="async" />
          ${p.status === "pending" ? `<span class="cooked-badge">${esc(t("cooked.pending"))}</span>` : ""}
        </button>`
        )
        .join("");
    }

    function renderCompose(error) {
      const u = user();
      if (!u) {
        const next = encodeURIComponent(`recipe-detail.html?id=${recipe.id}#cooked`);
        compose.innerHTML = `
          <a class="comment-login" href="login.html?next=${next}">
            <span>${esc(t("cooked.loginHint"))}</span>
            <strong>${esc(t("comments.login"))}</strong>
          </a>`;
        return;
      }
      if (u.banned) {
        compose.innerHTML = "";
        return;
      }
      if (!u.emailVerified) {
        compose.innerHTML = `<p class="comment-note">${esc(t("cooked.verifyHint"))}</p>`;
        return;
      }
      if (!file) {
        compose.innerHTML = `
          ${status ? `<p class="cooked-status" role="status">${esc(status)}</p>` : ""}
          <label class="cooked-add">
            <input type="file" accept="${TYPES.join(",")}" class="visually-hidden" id="cooked-file" />
            <span aria-hidden="true">📸</span> <span>${esc(t("cooked.add"))}</span>
          </label>
          ${error ? `<p class="note-error" role="alert">${esc(error)}</p>` : ""}`;
        return;
      }
      compose.innerHTML = `
        <div class="cooked-form">
          <img class="cooked-preview" src="${esc(previewUrl)}" alt="" />
          <div class="cooked-form-fields">
            <input type="text" id="cooked-caption" maxlength="200" placeholder="${esc(t("cooked.captionPh"))}" aria-label="${esc(t("cooked.caption"))}" />
            <p class="note-hint">${esc(t(isMod() ? "cooked.modHint" : "cooked.reviewHint"))}</p>
            ${error ? `<p class="note-error" role="alert">${esc(error)}</p>` : ""}
            <div class="note-actions">
              <button type="button" class="note-btn" data-cooked="cancel">${esc(t("note.cancel"))}</button>
              <button type="button" class="note-btn primary" data-cooked="send">${esc(t("cooked.send"))}</button>
            </div>
          </div>
        </div>`;
      compose.querySelector("#cooked-caption").focus();
    }

    function pick(f) {
      if (!f) return;
      if (!TYPES.includes(f.type)) return renderCompose(t("cooked.errType"));
      if (f.size > MAX_MB * 1024 * 1024) return renderCompose(t("cooked.errSize", { mb: MAX_MB }));
      file = f;
      status = null;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = URL.createObjectURL(f);
      renderCompose();
    }

    function reset() {
      file = null;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }

    async function send(btn) {
      btn.disabled = true;
      btn.textContent = t("cooked.sending");
      const form = new FormData();
      form.append("image", file);
      form.append("caption", compose.querySelector("#cooked-caption").value.trim());
      try {
        // Mit Bot-Nachweis; abgelehnt (abgelaufen) -> einmal mit neuem
        const upload = async () =>
          fetch(`${API_BASE}/api/recipes/${recipe.id}/photos`, {
            method: "POST",
            headers: await Auth.botHeaders({ Authorization: `Bearer ${Auth.token()}` }),
            body: form,
          });
        let res = await upload();
        let data = await res.json().catch(() => ({}));
        if (res.status === 428 && data.code === "BOT_CHECK") {
          res = await upload();
          data = await res.json().catch(() => ({}));
        }
        if (!res.ok) {
          const key =
            res.status === 429 ? "cooked.errTooMany" : res.status === 413 ? "cooked.errSize" : data.code === "IMAGE_TYPE" ? "cooked.errType" : "cooked.errUpload";
          return renderCompose(t(key, { mb: MAX_MB }));
        }
        reset();
        status = data.photo.status === "pending" ? t("cooked.thanksPending") : t("cooked.thanks");
        renderCompose();
        load();
      } catch {
        renderCompose(t("login.backend"));
      }
    }

    // --- Großansicht ---
    const viewer = document.createElement("div");
    viewer.className = "cooked-viewer";
    viewer.hidden = true;
    viewer.setAttribute("role", "dialog");
    viewer.setAttribute("aria-modal", "true");
    document.body.appendChild(viewer);
    let lastFocus = null;

    function openViewer(i) {
      const p = photos[i];
      if (!p) return;
      lastFocus = document.activeElement;
      const canDelete = p.own || isMod();
      viewer.innerHTML = `
        <div class="cooked-viewer-inner">
          <button type="button" class="cook-icon-btn cooked-close" data-viewer="close" aria-label="${esc(t("cook.close"))}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
          <img src="${esc(p.imageUrl)}" alt="${esc(p.caption || t("cooked.photoBy", { name: p.author.displayName }))}" />
          <div class="cooked-viewer-info">
            ${p.caption ? `<p class="cooked-caption">${esc(p.caption)}</p>` : ""}
            <p class="cooked-by">${esc(t("cooked.photoBy", { name: p.author.displayName }))} · ${esc(formatDate(p.createdAt))}
              ${p.status === "pending" ? ` · ${esc(t("cooked.pending"))}` : ""}</p>
            ${canDelete ? `<button type="button" class="note-btn danger" data-viewer="delete" data-id="${p.id}">${esc(t("common.delete"))}</button>` : ""}
          </div>
        </div>`;
      viewer.hidden = false;
      document.documentElement.classList.add("cook-open");
      viewer.querySelector(".cooked-close").focus();
    }

    function closeViewer() {
      viewer.hidden = true;
      document.documentElement.classList.remove("cook-open");
      lastFocus?.focus?.();
    }

    viewer.addEventListener("click", async (e) => {
      const action = e.target.closest("[data-viewer]")?.dataset.viewer;
      if (action === "close" || e.target === viewer) return closeViewer();
      if (action === "delete") {
        if (!confirm(t("cooked.confirmDelete"))) return;
        const r = await Auth.request(`/photos/${e.target.closest("[data-id]").dataset.id}`, { method: "DELETE" });
        if (r.ok) {
          closeViewer();
          load();
        } else alert(t("comments.actionFailed"));
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !viewer.hidden) closeViewer();
    });

    grid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-photo]");
      if (btn) openViewer(Number(btn.dataset.photo));
    });

    compose.addEventListener("change", (e) => {
      if (e.target.id === "cooked-file") pick(e.target.files[0]);
    });
    compose.addEventListener("click", (e) => {
      const action = e.target.closest("[data-cooked]")?.dataset.cooked;
      if (action === "cancel") {
        reset();
        renderCompose();
      } else if (action === "send") send(e.target.closest("button"));
    });
    compose.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.id === "cooked-caption") {
        e.preventDefault();
        compose.querySelector('[data-cooked="send"]')?.click();
      }
    });

    renderCompose();
    load();
  }

  window.CookedPhotos = { init };
})();
