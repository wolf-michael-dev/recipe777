// =========================================
// Persönliche Notiz zum Rezept (Seite recipe-detail.html)
// =========================================
// "Bei Oma war mehr Dill drin" – sieht nur man selbst.
// Angemeldet: auf dem Server (/api/recipes/:id/note), also auf allen Geräten.
// Gast: nur in diesem Browser (localStorage). Beim ersten Öffnen nach dem
// Anmelden wird eine lokale Notiz ins Konto übernommen, wenn dort noch keine ist.
(function () {
  const MAX = 2000;
  const localKey = (id) => `recipe777.note.${id}`;

  const local = {
    get(id) {
      try {
        return JSON.parse(localStorage.getItem(localKey(id)));
      } catch {
        return null;
      }
    },
    set(id, text) {
      try {
        if (text) localStorage.setItem(localKey(id), JSON.stringify({ text, updatedAt: new Date().toISOString() }));
        else localStorage.removeItem(localKey(id));
      } catch {
        /* privater Modus */
      }
    },
  };

  async function init(recipe, box) {
    if (!box) return;
    const { esc } = RecipeUI;
    const t = I18N.t;
    const loggedIn = () => Auth.isLoggedIn();
    let note = null; // { text, updatedAt }
    let editing = false;
    let busy = false;

    async function load() {
      if (!loggedIn()) return local.get(recipe.id);
      try {
        const r = await Auth.request(`/recipes/${recipe.id}/note`);
        if (!r.ok) return local.get(recipe.id);
        // Gast-Notiz ins Konto übernehmen
        const guest = local.get(recipe.id);
        if (!r.data.note && guest?.text) {
          const up = await Auth.request(`/recipes/${recipe.id}/note`, { method: "PUT", body: { text: guest.text } });
          if (up.ok) {
            local.set(recipe.id, null);
            return up.data.note;
          }
        }
        return r.data.note;
      } catch {
        return local.get(recipe.id);
      }
    }

    async function save(text) {
      if (!loggedIn()) {
        local.set(recipe.id, text);
        return text ? { text, updatedAt: new Date().toISOString() } : null;
      }
      const r = await Auth.request(`/recipes/${recipe.id}/note`, { method: "PUT", body: { text } });
      if (!r.ok) throw new Error(r.data?.error || `HTTP ${r.status}`);
      return r.data.note;
    }

    const dateText = (iso) => {
      const d = new Date(iso);
      return isNaN(d) ? "" : d.toLocaleDateString(I18N.locale, { day: "2-digit", month: "2-digit", year: "numeric" });
    };

    function render(error) {
      const hint = loggedIn() ? t("note.private") : t(window.PUBLIC_READONLY ? "note.localOnly" : "note.guestHint");
      if (editing) {
        box.innerHTML = `
          <div class="note-card editing">
            <label class="note-label" for="note-text">📝 ${esc(t("note.title"))}</label>
            <textarea id="note-text" class="note-textarea" maxlength="${MAX}" rows="4" placeholder="${esc(t("note.placeholder"))}">${esc(note?.text || "")}</textarea>
            <p class="note-hint">🔒 ${esc(hint)}</p>
            ${error ? `<p class="note-error" role="alert">${esc(error)}</p>` : ""}
            <div class="note-actions">
              ${note ? `<button type="button" class="note-btn danger" data-note="delete">${esc(t("common.delete"))}</button>` : ""}
              <button type="button" class="note-btn" data-note="cancel">${esc(t("note.cancel"))}</button>
              <button type="button" class="note-btn primary" data-note="save">${esc(t("note.save"))}</button>
            </div>
          </div>`;
        const ta = box.querySelector("textarea");
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
        return;
      }
      if (!note) {
        box.innerHTML = `<button type="button" class="note-add" data-note="edit">📝 ${esc(t("note.add"))}</button>`;
        return;
      }
      box.innerHTML = `
        <div class="note-card">
          <div class="note-head">
            <span class="note-label">📝 ${esc(t("note.title"))}</span>
            <button type="button" class="note-btn small" data-note="edit">${esc(t("common.edit"))}</button>
          </div>
          <p class="note-text">${esc(note.text)}</p>
          <p class="note-hint">🔒 ${esc(hint)}${note.updatedAt ? ` · ${esc(dateText(note.updatedAt))}` : ""}</p>
        </div>`;
    }

    box.addEventListener("click", async (e) => {
      const action = e.target.closest("[data-note]")?.dataset.note;
      if (!action || busy) return;
      if (action === "edit") {
        editing = true;
        return render();
      }
      if (action === "cancel") {
        editing = false;
        return render();
      }
      if (action === "delete" && !confirm(t("note.confirmDelete"))) return;
      const text = action === "delete" ? "" : box.querySelector("textarea").value.trim().slice(0, MAX);
      busy = true;
      box.querySelectorAll("button").forEach((b) => (b.disabled = true));
      try {
        note = await save(text);
        editing = false;
        render();
      } catch (err) {
        console.error("Notiz:", err);
        render(t("note.saveError"));
      } finally {
        busy = false;
      }
    });

    // Strg/Cmd+Enter speichert
    box.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) box.querySelector('[data-note="save"]')?.click();
      if (e.key === "Escape" && editing) box.querySelector('[data-note="cancel"]')?.click();
    });

    note = await load();
    box.hidden = false;
    render();
  }

  window.RecipeNotes = { init };
})();
