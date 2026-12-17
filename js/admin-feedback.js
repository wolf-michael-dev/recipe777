// =========================================
// Feedback lesen (nur Admin) – pages/admin-feedback.html
// =========================================
// Backend: GET/PATCH/DELETE /api/admin/feedback (backend/feedback.js).
// Offene Einträge oben, erledigte darunter (ausgegraut). Einträge werden nach
// 12 Monaten automatisch gelöscht.
(function () {
  document.addEventListener("DOMContentLoaded", () => {
    const root = document.getElementById("afb");
    if (!root) return;
    const { esc } = RecipeUI;
    const t = I18N.t;

    if (!AdminAuth.isLoggedIn()) return AdminAuth.toLogin();

    const dayLabel = (iso) =>
      new Date(`${iso}T12:00:00Z`).toLocaleDateString(I18N.locale, { day: "numeric", month: "short", year: "numeric" });
    const MOOD = { 1: "👍", "-1": "👎" };

    function pageLink(page) {
      if (!page) return "";
      const m = /^([a-z0-9-]+)(?:\?id=(\d+))?$/.exec(page);
      if (!m) return esc(page);
      const href = `${m[1]}.html${m[2] ? `?id=${m[2]}` : ""}`;
      return `<a href="${esc(href)}">${esc(page)}</a>`;
    }

    function itemHTML(f) {
      const meta = [dayLabel(f.day), f.lang ? f.lang.toUpperCase() : "", pageLink(f.page)].filter(Boolean).join(" · ");
      return `
        <li class="afb-item${f.done ? " is-done" : ""}" data-id="${f.id}">
          <div class="afb-head">
            ${MOOD[f.mood] ? `<span class="afb-mood" aria-label="${esc(t(f.mood > 0 ? "feedback.good" : "feedback.bad"))}">${MOOD[f.mood]}</span>` : ""}
            <span class="afb-meta">${meta}</span>
          </div>
          <p class="afb-text">${esc(f.message)}</p>
          <div class="afb-actions">
            <button type="button" data-act="done">${esc(t(f.done ? "afb.reopen" : "afb.done"))}</button>
            <button type="button" data-act="delete" class="is-danger">${esc(t("afb.delete"))}</button>
          </div>
        </li>`;
    }

    function render(d) {
      if (!d.items.length) {
        root.innerHTML = `<section class="astats-card"><p class="astats-note">${esc(t("afb.empty"))}</p></section>`;
        return;
      }
      root.innerHTML = `
        <section class="astats-card">
          <h2>${esc(t("afb.openN", { n: d.open }))}</h2>
          <ul class="afb-list">${d.items.map(itemHTML).join("")}</ul>
          <p class="astats-note">${esc(t("afb.note", { n: d.keepDays }))}</p>
        </section>`;
    }

    async function load() {
      root.innerHTML = RecipeUI.loadingHTML(2);
      try {
        const res = await AdminAuth.fetch(`${API_BASE}/api/admin/feedback`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        render(await res.json());
      } catch (err) {
        if (err.message === "Nicht angemeldet") return;
        console.error("Feedback:", err);
        root.innerHTML = RecipeUI.errorHTML();
      }
    }

    root.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-act]");
      const item = btn?.closest(".afb-item");
      if (!item) return;
      const id = item.dataset.id;
      if (btn.dataset.act === "delete" && !confirm(t("afb.confirmDelete"))) return;
      btn.disabled = true;
      try {
        const done = !item.classList.contains("is-done");
        const res =
          btn.dataset.act === "delete"
            ? await AdminAuth.fetch(`${API_BASE}/api/admin/feedback/${id}`, { method: "DELETE" })
            : await AdminAuth.fetch(`${API_BASE}/api/admin/feedback/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ done }),
              });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        load();
      } catch (err) {
        if (err.message === "Nicht angemeldet") return;
        console.error("Feedback:", err);
        btn.disabled = false;
        alert(t("afb.error"));
      }
    });

    RecipeUI.bindEmptyActions(root, { retry: load });
    load();
  });
})();
