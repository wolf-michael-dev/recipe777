// Profil: Admin-Bereich nur zeigen, wenn auf diesem Gerät ein Admin angemeldet ist.
document.addEventListener("DOMContentLoaded", async () => {
  const section = document.getElementById("admin-section");
  if (!section || !AdminAuth.isLoggedIn()) return;

  section.hidden = false; // sofort zeigen (lokal gültig) …
  if ((await AdminAuth.verify()) === false) section.hidden = true; // … Server sagt: abgelaufen
});
