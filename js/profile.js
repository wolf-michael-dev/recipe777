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

  const section = document.getElementById("admin-section");
  if (section && AdminAuth.isLoggedIn()) section.hidden = false; // sofort zeigen (lokal gültig) …

  // … dann mit dem Server abgleichen (Name geändert, abgemeldet, Rolle geändert)
  if (Auth.isLoggedIn()) {
    const user = await Auth.refresh();
    if (user === false) location.reload(); // Token ungültig -> als Gast neu zeichnen
    else if (user) renderAccount(user);
  }
  if (section && !section.hidden) {
    if ((await AdminAuth.verify()) === false || !AdminAuth.isLoggedIn()) section.hidden = true;
  }
});
