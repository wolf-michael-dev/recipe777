// Profil: Konto-Karte (angemeldet / abgemeldet), Anzahl Favoriten,
// Admin-Bereich nur zeigen, wenn auf diesem Gerät ein Admin angemeldet ist.
document.addEventListener("DOMContentLoaded", async () => {
  function renderFavCount() {
    try {
      const n = (JSON.parse(localStorage.getItem("recipe777.favorites")) || []).length;
      const sub = document.getElementById("fav-sub");
      if (!sub) return;
      sub.textContent =
        n === 0 ? I18N.t("profile.favoritesSub") : n === 1 ? I18N.t("fav.countOne") : I18N.t("fav.count", { n });
    } catch {
      /* ignorieren */
    }
  }

  // Konto-Karte: angemeldet -> Name + E-Mail und Link zur Konto-Seite
  function renderAccount(user) {
    const card = document.getElementById("account-card");
    if (!card) return;
    const title = document.getElementById("account-title");
    const sub = document.getElementById("account-sub");
    const icon = document.getElementById("account-icon");
    if (user) {
      card.href = "account.html";
      title.removeAttribute("data-i18n");
      sub.removeAttribute("data-i18n");
      title.textContent = user.displayName;
      sub.textContent = user.email;
      icon.className = "account-avatar";
      icon.textContent = (user.displayName || "?").trim().charAt(0).toUpperCase();
    }
  }

  renderFavCount();

  // Meine Rezepte: Kurzstatistik + Hinweis auf neue Prüf-Ergebnisse
  async function renderCreator() {
    const statsEl = document.getElementById("creator-stats");
    if (!statsEl || !Auth.isLoggedIn()) return;
    try {
      const r = await Auth.request("/submissions/mine");
      if (!r.ok) return;
      const { recipes, totals } = r.data;
      const sub = document.getElementById("creator-sub");
      if (!recipes.length) return; // Werbetext bleibt stehen
      const nf = new Intl.NumberFormat(I18N.locale, { notation: "compact", maximumFractionDigits: 1 });
      sub.removeAttribute("data-i18n");
      const pending = recipes.filter((x) => x.status === "pending").length;
      sub.textContent = [
        I18N.t("my.totalRecipes", { n: recipes.length, p: totals.published }),
        pending ? I18N.t("my.inReview", { n: pending }) : "",
      ].filter(Boolean).join(" · ");
      if (totals.published) {
        statsEl.hidden = false;
        statsEl.innerHTML = [
          ["views", "👁", "my.views"],
          ["likes", "❤️", "my.likes"],
          ["comments", "💬", "my.comments"],
          ["cooks", "👨‍🍳", "my.cooks"],
        ]
          .map(
            ([k, icon, key]) =>
              `<div><strong>${RecipeUI.esc(nf.format(totals[k] || 0))}</strong><span><span aria-hidden="true">${icon}</span> ${RecipeUI.esc(I18N.t(key))}</span></div>`
          )
          .join("");
      }
      let seen = "";
      try {
        seen = localStorage.getItem(window.MyRecipes?.SEEN_KEY || "") || "";
      } catch {}
      const fresh = recipes.filter((x) => x.reviewedAt && x.status !== "pending" && x.reviewedAt > seen).length;
      const badge = document.getElementById("creator-new");
      badge.hidden = !fresh;
      badge.textContent = I18N.t("my.updates", { n: fresh });
    } catch {
      /* offline: Karte bleibt ohne Zahlen */
    }
  }
  renderCreator();

  // Einkaufsliste: offene Einträge zählen
  const shopSub = document.getElementById("shop-sub");
  if (shopSub && window.Shopping) {
    const n = Shopping.count();
    if (n) shopSub.textContent = I18N.t("profile.shoppingCount", { n });
  }
  renderAccount(Auth.isLoggedIn() ? Auth.user() : null);

  // Verwaltung: Admin sieht Admin-Bereich + Moderation, Moderator nur Moderation
  const section = document.getElementById("admin-section");
  function renderStaff() {
    if (!section) return;
    const admin = AdminAuth.isLoggedIn();
    const moderator = Auth.isLoggedIn() && Auth.user()?.role === "moderator";
    document.getElementById("admin-panel-card").hidden = !admin;
    document.getElementById("admin-stats-card").hidden = !admin;
    document.getElementById("admin-feedback-card").hidden = !admin;
    document.getElementById("admin-system-card").hidden = !admin;
    document.getElementById("admin-leitstand-card").hidden = !admin;
    section.hidden = !admin && !moderator;
  }

  // Wie viele Kommentare warten auf Freigabe?
  async function loadPendingCount() {
    const badge = document.getElementById("moderation-badge");
    if (!badge || section?.hidden) return;
    const role = Auth.isLoggedIn() ? Auth.user()?.role : null;
    const token = ["moderator", "admin"].includes(role) ? Auth.token() : AdminAuth.isLoggedIn() ? AdminAuth.token() : null;
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/api/moderation/counts`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return;
      const counts = await res.json();
      const n = counts.pending + (counts.recipes || 0);
      badge.textContent = n;
      badge.title = I18N.t("profile.moderationPending", { n });
      badge.hidden = !n;
    } catch {}
  }
  renderStaff(); // sofort (lokal gültig) …

  // … dann mit dem Server abgleichen (Name geändert, abgemeldet, Rolle geändert)
  if (Auth.isLoggedIn()) {
    const user = await Auth.refresh();
    if (user === false) location.reload(); // Token ungültig -> als Gast neu zeichnen
    else if (user) renderAccount(user);
  }
  if (AdminAuth.isLoggedIn()) await AdminAuth.verify(); // meldet ab, wenn ungültig
  renderStaff();
  loadPendingCount();
  loadFeedbackCount();

  // Wie viel Feedback ist noch nicht erledigt? (nur Admin)
  async function loadFeedbackCount() {
    const badge = document.getElementById("feedback-badge");
    if (!badge || !AdminAuth.isLoggedIn()) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/feedback`, { headers: { Authorization: `Bearer ${AdminAuth.token()}` } });
      if (!res.ok) return;
      const { open } = await res.json();
      badge.textContent = open;
      badge.hidden = !open;
    } catch {}
  }
});
