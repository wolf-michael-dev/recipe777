// =========================================
// Meine Rezepte (pages/my-recipes.html)
// =========================================
// Alle eigenen Rezepte mit Status (wird geprüft / veröffentlicht / abgelehnt + Grund)
// und Zahlen: Aufrufe (gesamt + 7 Tage), Likes (= in Favoriten gespeichert),
// Kommentare, "Ich hab's gekocht"-Fotos, wie oft bis zum Ende gekocht.
// Oben die Summe über alle Rezepte. Wartende/abgelehnte lassen sich bearbeiten
// (submit-recipe.html?edit=<id>) und zurückziehen.
// Backend: GET /api/submissions/mine (backend/submissions.js).
(function () {
  // Zuletzt gesehener Stand der Prüfungen – für "Neu"-Hinweise (auch im Profil)
  const SEEN_KEY = "recipe777.myRecipesSeen";

  document.addEventListener("DOMContentLoaded", async () => {
    const page = document.getElementById("my-recipes-page");
    if (!page) return;
    const t = I18N.t;
    const { esc } = RecipeUI;
    const list = document.getElementById("my-list");
    const totalsEl = document.getElementById("my-totals");
    const blocked = document.getElementById("my-blocked");

    if (!Auth.isLoggedIn()) {
      blocked.hidden = false;
      document.getElementById("my-new").hidden = true;
      list.innerHTML = "";
      return;
    }

    const nf = new Intl.NumberFormat(I18N.locale, { notation: "compact", maximumFractionDigits: 1 });
    const num = (n) => nf.format(n || 0);
    const formatDate = (iso) => new Date(iso).toLocaleDateString(I18N.locale, { day: "2-digit", month: "2-digit", year: "numeric" });

    let lastSeen = "";
    try {
      lastSeen = localStorage.getItem(SEEN_KEY) || "";
    } catch {
      /* ignorieren */
    }

    const STATUS = {
      pending: ["submit.statusPending", "is-pending", "⏳"],
      published: ["submit.statusPublished", "is-published", "✓"],
      rejected: ["submit.statusRejected", "is-rejected", "✕"],
    };

    const STATS = [
      ["views", "👁", "my.views"],
      ["likes", "❤️", "my.likes"],
      ["comments", "💬", "my.comments"],
      ["cooks", "👨‍🍳", "my.cooks"],
      ["photos", "📸", "my.photos"],
    ];

    function totalsHTML(totals, count) {
      return `
        <div class="my-total-head">
          <span>${esc(t("my.totalRecipes", { n: count, p: totals.published }))}</span>
          ${totals.views7 ? `<span class="my-trend">+${esc(num(totals.views7))} ${esc(t("my.last7"))}</span>` : ""}
        </div>
        <div class="my-total-grid">
          ${STATS.map(
            ([k, icon, key]) => `
            <div class="my-total">
              <span class="my-total-num">${esc(num(totals[k]))}</span>
              <span class="my-total-label"><span aria-hidden="true">${icon}</span> ${esc(t(key))}</span>
            </div>`
          ).join("")}
        </div>
        <a class="my-author-link" href="author.html?id=${encodeURIComponent(Auth.user()?.id ?? "")}">
          <span aria-hidden="true">👤</span> <span>${esc(t("author.myPage"))}</span> <span aria-hidden="true">›</span>
        </a>`;
    }

    function cardHTML(r) {
      const [key, cls, icon] = STATUS[r.status] || STATUS.pending;
      const isNew = r.reviewedAt && r.reviewedAt > lastSeen && r.status !== "pending";
      const media = r.imageUrl
        ? `<img src="${esc(RecipeUI.thumbUrl(r.imageUrl))}" alt="" loading="lazy" decoding="async" />`
        : RecipeUI.mediaHTML({ category: r.category }, "");
      const stats =
        r.status === "published"
          ? `<ul class="my-stats" aria-label="${esc(t("my.statsLabel"))}">
              ${STATS.map(
                ([k, icon, key]) =>
                  `<li title="${esc(t(key))}"><span aria-hidden="true">${icon}</span> <strong>${esc(num(r.stats[k]))}</strong><span class="visually-hidden"> ${esc(t(key))}</span></li>`
              ).join("")}
            </ul>
            ${r.stats.views7 ? `<p class="my-week">${esc(t("my.views7", { n: num(r.stats.views7) }))}</p>` : ""}`
          : "";
      const hint =
        r.status === "pending"
          ? `<p class="my-hint">${esc(t("my.pendingHint"))}</p>`
          : r.status === "rejected"
            ? `<p class="my-hint is-rejected"><strong>${esc(t("submit.reason"))}:</strong> ${esc(r.reviewNote || t("my.noReason"))}</p>`
            : r.languages < 3
              ? `<p class="my-hint">${esc(t("my.translating"))}</p>`
              : "";
      const actions =
        r.status === "published"
          ? `<a class="my-btn" href="recipe-detail.html?id=${r.id}">${esc(t("my.open"))}</a>
             <a class="my-btn" href="recipe-detail.html?id=${r.id}#comments">💬 ${esc(t("my.toComments"))}</a>`
          : `<a class="my-btn primary" href="submit-recipe.html?edit=${r.id}">✏️ ${esc(t(r.status === "rejected" ? "my.fixResend" : "common.edit"))}</a>
             <button type="button" class="my-btn danger" data-delete="${r.id}">${esc(t("my.withdraw"))}</button>`;

      return `
        <article class="my-card" data-id="${r.id}">
          <div class="my-card-top">
            <div class="my-thumb">${media}</div>
            <div class="my-card-info">
              <h2 class="my-title" lang="${esc(r.lang)}">${esc(r.title)}</h2>
              <div class="my-meta">
                <span class="my-status ${cls}"><span aria-hidden="true">${icon}</span> ${esc(t(key))}</span>
                ${isNew ? `<span class="my-new">${esc(t("my.new"))}</span>` : ""}
                <time>${esc(formatDate(r.createdAt))}</time>
              </div>
            </div>
          </div>
          ${stats}
          ${hint}
          <div class="my-actions">${actions}</div>
        </article>`;
    }

    function emptyHTML() {
      return `
        <div class="search-empty my-empty">
          <span class="my-empty-icon" aria-hidden="true">👩‍🍳</span>
          <p class="search-empty-title">${esc(t("my.emptyTitle"))}</p>
          <p class="search-empty-hint">${esc(t("my.emptyHint"))}</p>
          <a class="fav-browse" href="submit-recipe.html">${esc(t("my.addFirst"))}</a>
        </div>`;
    }

    async function load() {
      list.innerHTML = RecipeUI.loadingHTML(2);
      try {
        const r = await Auth.request("/submissions/mine");
        if (r.status === 401 || r.status === 403) {
          blocked.hidden = false;
          list.innerHTML = "";
          return;
        }
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        await RecipeUI.loadCategories().catch(() => {});
        const { recipes, totals } = r.data;
        totalsEl.hidden = !totals.published;
        totalsEl.innerHTML = totals.published ? totalsHTML(totals, recipes.length) : "";
        list.innerHTML = recipes.length ? recipes.map(cardHTML).join("") : emptyHTML();
        // Alles gesehen: "Neu"-Hinweise beim nächsten Mal weg
        const newest = recipes.map((x) => x.reviewedAt || "").sort().pop();
        if (newest) localStorage.setItem(SEEN_KEY, newest);
      } catch (err) {
        console.error("Meine Rezepte:", err);
        list.innerHTML = RecipeUI.errorHTML();
      }
    }

    list.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-delete]");
      if (!btn || !confirm(t("submit.confirmDelete"))) return;
      btn.disabled = true;
      const r = await Auth.request(`/submissions/${btn.dataset.delete}`, { method: "DELETE" }).catch(() => ({ ok: false }));
      if (r.ok) load();
      else {
        btn.disabled = false;
        alert(t("comments.actionFailed"));
      }
    });
    RecipeUI.bindEmptyActions?.(list, { retry: load });

    load();
  });

  // Für das Profil: gibt es Prüf-Ergebnisse, die noch nicht angesehen wurden?
  window.MyRecipes = { SEEN_KEY };
})();
