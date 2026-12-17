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

  // Eigene Geräte nicht mitzählen: Wer hier als Admin/Moderator angemeldet ist
  // (oder war), wird auf diesem Gerät dauerhaft nicht mehr gezählt – auch nicht
  // nach dem Abmelden. Umschalten in der Admin-Statistik (admin-stats.js).
  const NO_COUNT_KEY = "recipe777.noCount";
  function isStaffDevice() {
    const role = user()?.role;
    return role === "admin" || role === "moderator" || !!store.get("adminToken");
  }
  if (isStaffDevice() && store.get(NO_COUNT_KEY) === null) store.set(NO_COUNT_KEY, "1");
  const countsVisits = () => store.get(NO_COUNT_KEY) !== "1";
  function setCountsVisits(on) {
    store.set(NO_COUNT_KEY, on ? "0" : "1");
  }

  // Herkunft beim Einstieg: eine grobe Kategorie, nie die Adresse selbst. Speichert nichts auf
  // dem Gerät – ein Einstieg ist ein Aufruf, dessen Verweis nicht von recipe777.com selbst kommt.
  // Telegrams eigener Browser (in der App) zählt als "telegram", auch ohne Verweis.
  function visitSource() {
    let host = "";
    try {
      host = new URL(document.referrer).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      /* kein Verweis */
    }
    if (host && (host === location.hostname.replace(/^www\./, "") || host.endsWith("recipe777.com"))) return ""; // innerhalb der Seite
    const ua = navigator.userAgent || "";
    // eingebaute Browser der Apps (dort fehlt der Verweis oft)
    if (window.TelegramWebviewProxy || window.TelegramWebview || /Telegram/i.test(ua)) return "telegram";
    if (/Pinterest/i.test(ua)) return "pinterest";
    if (/Instagram/i.test(ua)) return "instagram";
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "facebook";
    if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "tiktok";
    if (/VKAndroidApp|VKClient|com\.vk\./i.test(ua)) return "vk";
    if (/OKApp|OdnoklassnikiApp/i.test(ua)) return "ok";
    // KI-Assistenten hängen oft ?utm_source=chatgpt.com o. Ä. an, ohne Verweis
    let utm = "";
    try {
      utm = (new URLSearchParams(location.search).get("utm_source") || "").toLowerCase();
    } catch {
      /* egal */
    }
    const AI = /(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|claude\.ai|alice\.yandex\.[a-z]+|deepseek\.com|you\.com|phind\.com|mistral\.ai)$/;
    if (utm && (AI.test(utm) || /^(chatgpt|openai|perplexity|gemini|copilot|claude)$/.test(utm))) return "ai";
    if (!host) return "direct";
    const is = (re) => re.test(host);
    if (is(AI)) return "ai";
    if (is(/(^|\.)(t\.me|telegram\.org|telegram\.me)$/)) return "telegram";
    if (is(/(^|\.)(pinterest\.[a-z.]+|pin\.it)$/)) return "pinterest";
    if (is(/(^|\.)google\.[a-z.]+$|^com\.google\.android\./)) return "google";
    if (is(/(^|\.)(yandex\.[a-z.]+|ya\.ru)$|^ru\.yandex\./)) return "yandex";
    if (is(/(^|\.)bing\.com$/)) return "bing";
    if (is(/(^|\.)duckduckgo\.com$/)) return "duckduckgo";
    if (is(/(^|\.)ecosia\.org$/)) return "ecosia";
    if (is(/(^|\.)(yahoo\.[a-z.]+|qwant\.com|startpage\.com|search\.brave\.com|mail\.ru|rambler\.ru|baidu\.com|seznam\.cz|naver\.com)$/)) return "search";
    if (is(/(^|\.)instagram\.com$/)) return "instagram";
    if (is(/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/)) return "facebook";
    if (is(/(^|\.)(vk\.com|vk\.ru|vk\.me)$/)) return "vk";
    if (is(/(^|\.)ok\.ru$/)) return "ok";
    if (is(/(^|\.)(whatsapp\.com|wa\.me)$/)) return "whatsapp";
    if (is(/(^|\.)(youtube\.com|youtu\.be)$/)) return "youtube";
    if (is(/(^|\.)tiktok\.com$/)) return "tiktok";
    if (is(/(^|\.)(x\.com|twitter\.com|t\.co|reddit\.com|threads\.net|threads\.com|linkedin\.com|lnkd\.in|bsky\.app|mastodon\.social|tumblr\.com|flipboard\.com|dzen\.ru|viber\.com)$/)) return "social";
    return "other";
  }

  // Besuch zählen (Admin-Statistik, backend/stats.js): nur eine Zahl pro Tag,
  // keine Cookies. Verwaltungsseiten, automatisierte Browser und eigene Geräte zählen nicht.
  try {
    if (countsVisits() && !navigator.webdriver && !/admin|moderation/.test(location.pathname) && window.API_BASE) {
      const src = visitSource();
      // Beim Einstieg zusätzlich: angezeigte Sprache und grobe Browsersprache (nur das Kürzel).
      // Erst nach dem Laden senden – i18n.js kommt nach dieser Datei.
      const send = () => {
        let q = "";
        if (src) {
          const ui = window.I18N?.lang || document.documentElement.lang || "";
          const bl = String(navigator.language || "").slice(0, 2).toLowerCase();
          q = `?src=${src}&ui=${encodeURIComponent(ui)}&bl=${encodeURIComponent(bl)}`;
        }
        fetch(`${window.API_BASE}/api/visit${q}`, { method: "POST", keepalive: true }).catch(() => {});
      };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", send, { once: true });
      else send();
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
    countsVisits,
    setCountsVisits,
    isStaffDevice,
  };
})();
