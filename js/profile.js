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
  renderAccount(Auth.isLoggedIn() ? Auth.user() : null);

  // Verwaltung: Admin sieht Admin-Bereich + Moderation, Moderator nur Moderation
  const section = document.getElementById("admin-section");
  function renderStaff() {
    if (!section) return;
    const admin = AdminAuth.isLoggedIn();
    const moderator = Auth.isLoggedIn() && Auth.user()?.role === "moderator";
    document.getElementById("admin-panel-card").hidden = !admin;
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
});
