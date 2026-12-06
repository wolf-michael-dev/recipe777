// =========================================
// Autorenseite (pages/author.html?id=<Nutzer-ID>)
// =========================================
// Öffentliches Profil von Leuten, die Rezepte veröffentlicht haben:
// Name, seit wann dabei, wie oft ihre Rezepte gekocht/gemocht wurden,
// alle Rezepte (neueste oder beliebteste zuerst), Link teilen.
// Schaut man die eigene Seite an, gibt es einen Hinweis + Weg zu "Meine Rezepte".
// Backend: GET /api/authors/:id (backend/authors.js).
(function () {
  document.addEventListener("DOMContentLoaded", () => {
    const page = document.getElementById("author-page");
    if (!page) return;
    const { esc } = RecipeUI;
    const t = I18N.t;
    const id = Number(new URLSearchParams(location.search).get("id"));
    let data = null;
    let sort = "new";

    const nf = new Intl.NumberFormat(I18N.locale, { notation: "compact", maximumFractionDigits: 1 });
    const num = (n) => nf.format(n || 0);
    // Gleiche Person -> gleiche Farbe
    const hue = (n) => (n * 137) % 360;

    function notFound() {
      page.innerHTML = `
        <div class="search-empty">
          <span class="search-empty-icon" aria-hidden="true">🧑‍🍳</span>
          <p class="search-empty-title">${esc(t("author.notFound"))}</p>
          <p class="search-empty-hint">${esc(t("author.notFoundHint"))}</p>
          <a class="fav-browse" href="recipes.html">${esc(t("author.browse"))}</a>
        </div>`;
    }

    function sorted() {
      const list = [...data.recipes];
      if (sort === "popular") list.sort((a, b) => b.cooks * 2 + b.likes - (a.cooks * 2 + a.likes) || b.id - a.id);
      return list;
    }

    function renderList() {
      const el = page.querySelector("#author-list");
      el.innerHTML = sorted().map((r) => RecipeUI.listCardHTML(r, "")).join("");
      RecipeUI.syncFavButtons?.(el);
    }

    function render() {
      const { author, stats } = data;
      const me = Auth.isLoggedIn() && Auth.user()?.id === author.id;
      const since = new Date(author.since).toLocaleDateString(I18N.locale, { day: "numeric", month: "long", year: "numeric" });
      const initial = [...author.displayName.trim()][0]?.toUpperCase() || "?";
      const tiles = [
        ["recipes", "📖", "author.recipes"],
        ["cooks", "👨‍🍳", "author.cooks"],
        ["likes", "❤️", "author.likes"],
      ];
      document.title = `${author.displayName} - Recipe777`;
      page.innerHTML = `
        ${me ? `<a class="author-mine" href="my-recipes.html"><span>${esc(t("author.isYou"))}</span><strong>${esc(t("my.goToList"))} ›</strong></a>` : ""}
        <section class="author-hero">
          <div class="author-avatar" style="--hue:${hue(author.id)}" aria-hidden="true">${esc(initial)}</div>
          <h2 class="author-name">${esc(author.displayName)}</h2>
          <p class="author-since">${esc(t("author.since", { date: since }))}</p>
          <ul class="author-stats">
            ${tiles
              .map(
                ([k, icon, key]) => `
              <li><strong>${esc(num(stats[k]))}</strong><span><span aria-hidden="true">${icon}</span> ${esc(t(key))}</span></li>`
              )
              .join("")}
          </ul>
          ${stats.photos ? `<p class="author-photos">📸 ${esc(t("author.photos", { n: stats.photos }))}</p>` : ""}
          <button type="button" class="author-share" id="author-share">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7M16 6l-4-4-4 4M12 2v13"/></svg>
            <span>${esc(t("author.share"))}</span>
          </button>
        </section>
        ${
          data.recipes.length > 1
            ? `<div class="spin-chips author-sort" role="group" aria-label="${esc(t("author.sortLabel"))}">
                 <button type="button" class="spin-chip" data-sort="new" aria-pressed="${sort === "new"}">${esc(t("author.sortNew"))}</button>
                 <button type="button" class="spin-chip" data-sort="popular" aria-pressed="${sort === "popular"}">🔥 ${esc(t("author.sortPopular"))}</button>
               </div>`
            : ""
        }
        <div class="recipe-list author-list" id="author-list"></div>`;
      renderList();
    }

    async function share(btn) {
      const url = location.href.split("#")[0];
      const title = t("author.shareTitle", { name: data.author.displayName });
      try {
        if (navigator.share) return await navigator.share({ title, url });
        await navigator.clipboard.writeText(url);
        btn.querySelector("span").textContent = t("author.linkCopied");
        setTimeout(() => (btn.querySelector("span").textContent = t("author.share")), 2000);
      } catch {
        /* abgebrochen */
      }
    }

    page.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-sort]");
      if (chip && chip.dataset.sort !== sort) {
        sort = chip.dataset.sort;
        page.querySelectorAll("[data-sort]").forEach((b) => b.setAttribute("aria-pressed", b === chip));
        renderList();
      }
      const btn = e.target.closest("#author-share");
      if (btn) share(btn);
    });

    async function load() {
      if (!id) return notFound();
      page.innerHTML = RecipeUI.loadingHTML(2);
      try {
        const res = await fetch(`${API_BASE}/api/authors/${id}?lang=${I18N.lang}`);
        if (res.status === 404) return notFound();
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        data = await res.json();
        await RecipeUI.loadCategories().catch(() => {});
        render();
      } catch (err) {
        console.error("Autorenseite:", err);
        page.innerHTML = RecipeUI.errorHTML();
      }
    }

    RecipeUI.bindEmptyActions(page, { retry: load });
    load();
  });
})();
