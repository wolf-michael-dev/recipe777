// Profil: Admin-Bereich nur zeigen, wenn auf diesem Gerät ein Admin angemeldet ist.
document.addEventListener("DOMContentLoaded", async () => {
  // Anzahl gespeicherter Rezepte unter "Meine Favoriten"
  try {
    const n = (JSON.parse(localStorage.getItem("recipe777.favorites")) || []).length;
    const sub = document.getElementById("fav-sub");
    if (sub && n > 0) sub.textContent = n === 1 ? I18N.t("fav.countOne") : I18N.t("fav.count", { n });
  } catch {
    /* ignorieren */
  }

  const section = document.getElementById("admin-section");
  if (!section || !AdminAuth.isLoggedIn()) return;

  section.hidden = false; // sofort zeigen (lokal gültig) …
  if ((await AdminAuth.verify()) === false) section.hidden = true; // … Server sagt: abgelaufen
});
