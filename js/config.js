// =========================================
// Recipe777 – Backend-Adresse
// =========================================
// Lokal (Live Server auf 127.0.0.1 / localhost) -> lokales Backend (node server.js)
// Online (Netlify / Domain)                     -> Backend auf dem Server
// Zum Erzwingen: in der Browser-Konsole localStorage.setItem("apiBase", "http://...")
// und mit localStorage.removeItem("apiBase") wieder zurücksetzen.
(function () {
  const LOCAL_API = "http://localhost:3000";
  const REMOTE_API = "http://92.5.12.17:3000";

  const isLocal = ["localhost", "127.0.0.1", "[::1]", ""].includes(location.hostname);

  let override = null;
  try {
    override = localStorage.getItem("apiBase");
  } catch (e) {
    /* localStorage blockiert */
  }

  window.API_BASE = override || (isLocal ? LOCAL_API : REMOTE_API);
})();
