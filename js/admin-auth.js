// =========================================
// Recipe777 – Admin-Anmeldung (gemeinsam für alle Seiten)
// =========================================
// Der Token (JWT) liegt in localStorage "adminToken". Echte Sicherheit kommt
// vom Server: jede Änderung prüft den Token dort. Hier nur Komfort:
//   AdminAuth.isLoggedIn()  – Token vorhanden und lokal noch nicht abgelaufen
//   AdminAuth.verify()      – fragt den Server, ob der Token noch gilt
//   AdminAuth.fetch(url, o) – fetch mit Token; bei 401/403 -> abmelden + Login
//   AdminAuth.logout()      – Token löschen und zum Profil
(function () {
  const KEY = "adminToken";

  function token() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  }

  function clear() {
    try {
      localStorage.removeItem(KEY);
    } catch (e) {
      /* ignorieren */
    }
  }

  // Ablaufzeit aus dem JWT lesen (ohne Prüfung der Signatur – das macht der Server)
  function expiresAt(t) {
    try {
      const payload = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      return payload.exp ? payload.exp * 1000 : 0;
    } catch (e) {
      return 0;
    }
  }

  function isLoggedIn() {
    const t = token();
    if (!t) return false;
    if (expiresAt(t) <= Date.now()) {
      clear();
      return false;
    }
    return true;
  }

  // true = gültig, false = ungültig (abgemeldet), null = Server nicht erreichbar
  async function verify() {
    if (!isLoggedIn()) return false;
    try {
      const res = await fetch(`${window.API_BASE}/api/admin/check`, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      if (res.ok) return true;
      if (res.status === 401 || res.status === 403) {
        clear();
        return false;
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  // Seiten liegen alle in /pages/ – von der Startseite aus mit Präfix
  const pagesPrefix = location.pathname.includes("/pages/") ? "" : "pages/";

  function toLogin() {
    location.href = `${pagesPrefix}login.html`;
  }

  async function authFetch(url, options = {}) {
    const headers = { ...(options.headers || {}), Authorization: `Bearer ${token()}` };
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401 || res.status === 403) {
      clear();
      alert(window.I18N ? I18N.t("admin.sessionExpired") : "Session expired");
      toLogin();
      throw new Error("Nicht angemeldet");
    }
    return res;
  }

  function logout() {
    clear();
    location.href = `${pagesPrefix}profile.html`;
  }

  window.AdminAuth = { token, isLoggedIn, verify, fetch: authFetch, logout, toLogin };
})();
