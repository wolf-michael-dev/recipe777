// =========================================
// Recipe777 – Backend-Adresse
// =========================================
// Entwicklungsphase: ALLES läuft lokal auf dem Mac, der Server wird nicht benutzt.
// Das Frontend spricht immer mit dem Backend auf demselben Rechner, Port 3000
// (node server.js im Ordner backend/):
//   - auf dem Mac (Live Server):        http://localhost:3000
//   - vom Handy im selben WLAN, z. B. http://192.168.0.12:5500  ->  http://192.168.0.12:3000
//
// Später für den Server: REMOTE_API eintragen und USE_REMOTE = true setzen
// (siehe backend/SERVER-HTTPS.md).
//
// Zum Erzwingen: in der Browser-Konsole localStorage.setItem("apiBase", "http://...")
// und mit localStorage.removeItem("apiBase") wieder zurücksetzen.
(function () {
  const USE_REMOTE = false;
  const REMOTE_API = "http://92.5.12.17:3000"; // zurzeit nicht benutzt

  const host = location.hostname || "localhost"; // file:// hat keinen Hostnamen
  const LOCAL_API = `http://${host.includes(":") && !host.startsWith("[") ? `[${host}]` : host}:3000`;

  let override = null;
  try {
    override = localStorage.getItem("apiBase");
  } catch (e) {
    /* localStorage blockiert */
  }

  window.API_BASE = override || (USE_REMOTE ? REMOTE_API : LOCAL_API);
})();
