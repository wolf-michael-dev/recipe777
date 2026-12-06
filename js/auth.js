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

  // --- Sicherheitsprüfung gegen Bots (backend/botcheck.js) ---
  // Vor Formularen löst der Browser unsichtbar eine kleine Rechenaufgabe
  // (js/bot-worker.js). Ergebnis geht als Header X-Bot-Proof mit; jedes gilt einmal.
  const WORKER_URL = (() => {
    try {
      return new URL("bot-worker.js", document.currentScript.src).href;
    } catch {
      return "../js/bot-worker.js";
    }
  })();
  const PROOF_MAX_AGE = 8 * 60 * 1000; // Server akzeptiert 10 Minuten
  let nextProof = null; // { promise, at } – vorab gelöst, damit Absenden nicht wartet

  function solveProof() {
    return (async () => {
      const res = await fetch(`${window.API_BASE}/api/bot-check`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { token: challenge, salt, bits } = await res.json();
      if (!bits) return challenge; // auf dem Server ausgeschaltet
      const nonce = await new Promise((resolve, reject) => {
        const worker = new Worker(WORKER_URL);
        const timer = setTimeout(() => {
          worker.terminate();
          reject(new Error("bot-check timeout"));
        }, 60000);
        worker.onmessage = (e) => {
          clearTimeout(timer);
          worker.terminate();
          resolve(e.data.nonce);
        };
        worker.onerror = (e) => {
          clearTimeout(timer);
          worker.terminate();
          reject(e);
        };
        worker.postMessage({ salt, bits });
      });
      return `${challenge}:${nonce}`;
    })();
  }

  // Schon mal im Hintergrund rechnen (z. B. sobald eine Seite mit Formular offen ist)
  function warmBotProof() {
    if (nextProof && Date.now() - nextProof.at < PROOF_MAX_AGE) return;
    const entry = { promise: solveProof(), at: Date.now() };
    entry.promise.catch(() => {
      if (nextProof === entry) nextProof = null;
    });
    nextProof = entry;
  }

  // Einen Nachweis holen (vorab gelösten verbrauchen) und gleich den nächsten vorbereiten
  async function botProof() {
    warmBotProof();
    const entry = nextProof;
    nextProof = null;
    try {
      return await entry.promise;
    } finally {
      setTimeout(warmBotProof, 500);
    }
  }

  // fetch auf /api/auth/… ; Antwort: { ok, status, data }. Wirft nur bei Netzwerkfehler.
  // proof: true -> mit Bot-Nachweis (bei Ablehnung einmal mit frischem wiederholen)
  async function api(path, { method = "GET", body, base = "/api/auth", proof = false, _retry = false } = {}) {
    const headers = {};
    const t = token();
    if (t) headers.Authorization = `Bearer ${t}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (proof) {
      try {
        headers["X-Bot-Proof"] = await botProof();
      } catch (e) {
        console.warn("Sicherheitsprüfung:", e);
      }
    }

    const res = await fetch(`${window.API_BASE}${base}${path}`, {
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
    if (proof && !_retry && res.status === 428 && data.code === "BOT_CHECK") {
      nextProof = null;
      return api(path, { method, body, base, proof, _retry: true });
    }
    return { ok: res.ok, status: res.status, data };
  }

  // Für eigene fetch-Aufrufe (z. B. Uploads mit FormData): Header-Objekt mit Nachweis.
  // Bei 428 { code: "BOT_CHECK" } einfach noch einmal mit neuem Header schicken.
  async function botHeaders(extra = {}) {
    try {
      return { ...extra, "X-Bot-Proof": await botProof() };
    } catch (e) {
      console.warn("Sicherheitsprüfung:", e);
      return extra;
    }
  }

  // Besuch zählen (Admin-Statistik, backend/stats.js): nur eine Zahl pro Tag,
  // keine Cookies. Verwaltungsseiten und automatisierte Browser zählen nicht.
  try {
    if (!navigator.webdriver && !/admin|moderation/.test(location.pathname) && window.API_BASE) {
      fetch(`${window.API_BASE}/api/visit`, { method: "POST", keepalive: true }).catch(() => {});
    }
  } catch {
    /* Zähler darf nie etwas kaputt machen */
  }

  // Seiten mit Formularen: Aufgabe schon beim Öffnen lösen, dann wartet niemand
  document.addEventListener("DOMContentLoaded", () => {
    if (document.querySelector("form, #comments, #cooked")) {
      (window.requestIdleCallback || setTimeout)(() => warmBotProof(), { timeout: 2000 });
    }
  });

  // fetch auf /api/… (nicht nur /auth) mit Token, gleiche Antwortform wie api()
  async function request(path, options = {}) {
    return api(path, { ...options, base: "/api" });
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
    const r = await api(path, { method: "POST", body, proof: true });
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
    const r = await api("/verify/resend", { method: "POST", body: { lang: lang() }, proof: true });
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
    request,
    botHeaders,
    warmBotProof,
    pagesPrefix,
    FAV_KEY,
  };
})();
