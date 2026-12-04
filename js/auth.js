// =========================================
// Recipe777 – Nutzer-Konto (gemeinsam für alle Seiten)
// =========================================
// Token (JWT) in localStorage "recipe777.userToken", Nutzer-Daten als Cache in
// "recipe777.user". Echte Prüfung macht der Server (/api/auth/*).
//   Auth.isLoggedIn()          – Token vorhanden und lokal nicht abgelaufen
//   Auth.user()                – { id, email, displayName, role } aus dem Cache (oder null)
//   Auth.refresh()             – Nutzer neu vom Server holen (false = abgemeldet, null = offline)
//   Auth.login / register      – { ok, status } ; bei Erfolg: Session speichern + Favoriten zusammenführen
//   Auth.resendVerification()  – Bestätigungs-Mail erneut anfordern
//   Auth.logout()              – nur dieses Gerät
//   Auth.api(path, options)    – fetch auf /api/auth/… mit Token; 401/403 -> lokal abmelden
// Muss nach config.js und vor recipe-ui.js / admin-auth.js geladen werden.
(function () {
  const TOKEN_KEY = "recipe777.userToken";
  const USER_KEY = "recipe777.user";
  const FAV_KEY = "recipe777.favorites"; // gleiche Liste wie in recipe-ui.js

  const store = {
    get(key) {
      try {
        return localStorage.getItem(key);
      } catch (e) {
        return null;
      }
    },
    set(key, value) {
      try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      } catch (e) {
        /* privater Modus */
      }
    },
  };

  const token = () => store.get(TOKEN_KEY);

  function user() {
    try {
      return JSON.parse(store.get(USER_KEY)) || null;
    } catch (e) {
      return null;
    }
  }

  function expiresAt(t) {
    try {
      const payload = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      return payload.exp ? payload.exp * 1000 : 0;
    } catch (e) {
      return 0;
    }
  }

  // Lokal abmelden. Favoriten des Kontos bleiben nicht auf dem Gerät liegen.
  function clear() {
    const wasLoggedIn = !!token();
    store.set(TOKEN_KEY, null);
    store.set(USER_KEY, null);
    if (wasLoggedIn) store.set(FAV_KEY, null);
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

  function saveSession(data) {
    store.set(TOKEN_KEY, data.token);
    store.set(USER_KEY, JSON.stringify(data.user));
  }

  // fetch auf /api/auth/… ; Antwort: { ok, status, data }. Wirft nur bei Netzwerkfehler.
  async function api(path, { method = "GET", body } = {}) {
    const headers = {};
    const t = token();
    if (t) headers.Authorization = `Bearer ${t}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const res = await fetch(`${window.API_BASE}/api/auth${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let data = {};
    try {
      data = await res.json();
    } catch (e) {
      /* leere Antwort */
    }
    // 403 = Token ungültig (abgelaufen, Passwort woanders geändert, Konto gelöscht) -> abmelden.
    // 401 heißt hier "falsches Passwort eingegeben" und meldet nicht ab.
    if (t && res.status === 403) clear();
    return { ok: res.ok, status: res.status, data };
  }

  function readLocalFavs() {
    try {
      const ids = JSON.parse(store.get(FAV_KEY));
      return Array.isArray(ids) ? ids.map(Number).filter((n) => n > 0) : [];
    } catch (e) {
      return [];
    }
  }

  // Lokale Favoriten (als Gast gesammelt) ins Konto übernehmen, Ergebnis lokal speichern
  async function mergeFavorites() {
    try {
      const r = await api("/favorites", { method: "POST", body: { ids: readLocalFavs() } });
      if (r.ok) store.set(FAV_KEY, JSON.stringify(r.data.ids.map(String)));
    } catch (e) {
      /* offline: beim nächsten Seitenaufruf gleicht recipe-ui.js ab */
    }
  }

  async function startSession(path, body) {
    const r = await api(path, { method: "POST", body });
    if (r.ok && r.data.token) {
      saveSession(r.data);
      await mergeFavorites();
    }
    return { ok: r.ok, status: r.status };
  }

  const login = (email, password) => startSession("/login", { email, password });
  const lang = () => window.I18N?.lang;
  const register = (email, password, displayName) =>
    startSession("/register", { email, password, displayName, lang: lang() });

  // Bestätigungs-Mail erneut schicken (angemeldet). { ok, status }
  async function resendVerification() {
    const r = await api("/verify/resend", { method: "POST", body: { lang: lang() } });
    return { ok: r.ok, status: r.status };
  }

  // true/Nutzer = gültig, false = abgemeldet, null = Server nicht erreichbar
  async function refresh() {
    if (!isLoggedIn()) return false;
    try {
      const r = await api("/me");
      if (r.ok) {
        store.set(USER_KEY, JSON.stringify(r.data.user));
        return r.data.user;
      }
      return r.status === 403 ? false : null;
    } catch (e) {
      return null;
    }
  }

  function logout() {
    clear();
  }

  const pagesPrefix = location.pathname.includes("/pages/") ? "" : "pages/";

  window.Auth = {
    token,
    user,
    isLoggedIn,
    refresh,
    login,
    register,
    resendVerification,
    logout,
    clear,
    saveSession,
    api,
    pagesPrefix,
    FAV_KEY,
  };
})();
