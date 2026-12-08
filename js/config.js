// =========================================
// Recipe777 – Backend-Adresse
// =========================================
// Automatisch:
//   - lokal (localhost, 127.x, 192.168.x, 10.x, 172.16–31.x, *.local, file://):
//     Backend auf demselben Rechner, Port 3000 (node server.js im Ordner backend/)
//       auf dem Mac:             http://localhost:3000
//       vom Handy im WLAN, z. B. http://192.168.0.12:5500  ->  http://192.168.0.12:3000
//   - überall sonst (recipe777.com, Netlify-Vorschau): REMOTE_API (siehe backend/LAUNCH.md)
//
// Zum Erzwingen: in der Browser-Konsole localStorage.setItem("apiBase", "http://...")
// und mit localStorage.removeItem("apiBase") wieder zurücksetzen.
(function () {
  const REMOTE_API = "https://api.recipe777.com";

  const host = location.hostname || "localhost"; // file:// hat keinen Hostnamen
  const isLocal =
    /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$)/.test(host) || host.endsWith(".local");
  const USE_REMOTE = !isLocal;
  const LOCAL_API = `http://${host.includes(":") && !host.startsWith("[") ? `[${host}]` : host}:3000`;

  let override = null;
  try {
    override = localStorage.getItem("apiBase");
  } catch (e) {
    /* localStorage blockiert */
  }

  window.API_BASE = override || (USE_REMOTE ? REMOTE_API : LOCAL_API);
})();

// =========================================
// Öffentlicher Nur-Lesen-Modus (bis zur anwaltlichen Prüfung)
// =========================================
// true: Besucher sehen nur Rezepte. Anmelden, Registrieren, Kommentare, Fotos,
// Rezepte einreichen und Autorenseiten sind ausgeblendet. Favoriten, Notizen
// und Einkaufsliste bleiben – sie liegen nur auf dem Gerät (localStorage).
// Der Admin kommt weiter über Einstellungen -> 5x auf die Version tippen.
// Gegenstück im Backend: PUBLIC_READONLY=1 in backend/.env (siehe readonly.js).
(function () {
  const PUBLIC_READONLY = true;

  window.PUBLIC_READONLY = PUBLIC_READONLY;
  if (!PUBLIC_READONLY) return;
  document.documentElement.classList.add("readonly");

  // Gespeicherte Nutzer-Anmeldung (außer Admin-Konto) auf diesem Gerät beenden
  try {
    const user = JSON.parse(localStorage.getItem("recipe777.user") || "null");
    if (localStorage.getItem("recipe777.userToken") && user?.role !== "admin") {
      localStorage.removeItem("recipe777.userToken");
      localStorage.removeItem("recipe777.user");
    }
  } catch (e) {
    /* localStorage blockiert */
  }

  // Seiten, die es im Nur-Lesen-Modus nicht gibt -> Profil
  const closed = ["login", "account", "submit-recipe", "my-recipes", "verify-email", "forgot-password", "author", "rules"];
  const page = (location.pathname.split("/").pop() || "").replace(/\.html$/, "");
  if (closed.includes(page)) location.replace("profile.html");
})();
