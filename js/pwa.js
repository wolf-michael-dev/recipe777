// =========================================
// Recipe777 – App installieren (PWA)
// =========================================
// Auf jeder Seite geladen: meldet den Service Worker (sw.js) an und merkt sich
// das Installations-Angebot des Browsers. Die Einstellungen zeigen damit den
// Punkt „App installieren“ (settings.js nutzt window.PWA).
//
// Dazu ein dezenter Hinweis (Karte über der Leiste unten) – nur auf dem Handy,
// nie beim ersten Seitenaufruf, sondern in einem Moment, in dem die App Sinn ergibt:
//   - "favorite": gerade ein Rezept mit dem Herz gespeichert
//   - "cook":     beim Kochen einen Schritt abgehakt / Kochmodus beendet
//   - "return":   an einem zweiten Tag wieder da und schon 2+ Rezepte angesehen
// Höchstens einmal pro Besuch. "Später" = 14 Tage Ruhe, nach dem 2. "Später" nie
// wieder (der Punkt in den Einstellungen bleibt).
// Zum Testen: localStorage.removeItem("recipe777.installHint"); sessionStorage.clear()
//
// Lokal (localhost, 192.168…) ist der Service Worker aus, damit beim Entwickeln
// keine alten Dateien aus dem Cache kommen. Zum Testen einschalten:
//   localStorage.setItem("pwaDev", "1")   –   wieder aus: removeItem("pwaDev")
(function () {
  const host = location.hostname;
  const isLocal = /^(localhost|127\.|10\.|192\.168\.|\[?::1\]?$)/.test(host) || host.endsWith(".local");
  let devOn = false;
  try {
    devOn = localStorage.getItem("pwaDev") === "1";
  } catch (e) {}

  // sw.js liegt im Hauptordner – von hier aus gesehen eine Ebene höher
  const script = document.currentScript;
  const swUrl = new URL("../sw.js", script ? script.src : location.href);

  if ("serviceWorker" in navigator) {
    if (!isLocal || devOn) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register(swUrl.href, { scope: new URL("./", swUrl).pathname }).catch(() => {});
      });
    } else {
      // Lokal: einen früher angemeldeten Worker wieder abmelden
      navigator.serviceWorker.getRegistrations().then((list) => list.forEach((r) => r.unregister()));
    }
  }

  let deferredPrompt = null;
  const listeners = new Set();
  const notify = () => listeners.forEach((fn) => fn());

  // Chrome/Edge/Android: der Browser bietet die Installation an
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });

  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  // Browser in einer App (Instagram, Pinterest, Facebook, TikTok, Google-App …): von dort
  // lässt sich nichts installieren – erst „Im Browser öffnen“
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|Pinterest|LinkedInApp|Snapchat|BytedanceWebview|musical_ly|Line\/|\bGSA\/|; wv\)/.test(ua);

  window.PWA = {
    // Läuft schon als installierte App?
    isInstalled() {
      return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    },
    // "prompt" = Browser-Dialog möglich, "ios" = Anleitung „Teilen → Zum Home-Bildschirm“,
    // "manual" = Anleitung über das Browser-Menü, "installed" = schon installiert
    mode() {
      if (this.isInstalled()) return "installed";
      if (deferredPrompt) return "prompt";
      if (isIOS) return "ios";
      return "manual";
    },
    async install() {
      if (!deferredPrompt) return false;
      const prompt = deferredPrompt;
      deferredPrompt = null;
      prompt.prompt();
      const { outcome } = await prompt.userChoice;
      notify();
      return outcome === "accepted";
    },
    onChange(fn) {
      listeners.add(fn);
    },
    // Installieren: Browser-Dialog, sonst Anleitung im Bottom Sheet
    async installOrGuide() {
      const mode = this.mode();
      if (mode === "prompt") return this.install();
      if (mode !== "installed") openGuide(mode);
      return false;
    },
    openGuide: (mode) => openGuide(mode || window.PWA.mode()),
    // Ein passender Moment für den Hinweis (siehe oben)
    suggest(reason) {
      setTimeout(() => maybeShowHint(reason), reason === "return" ? 12000 : 1200);
    },
  };

  // ---------------------------------------
  // Anleitung (iPhone: Teilen → Zum Home-Bildschirm, sonst Browser-Menü)
  // ---------------------------------------
  const T = (key, vars) => (window.I18N ? I18N.t(key, vars) : "");
  const SHARE_ICON =
    '<svg class="install-share-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M8 10H6.5A1.5 1.5 0 0 0 5 11.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5H16"/></svg>';
  let guide = null;

  // Anleitung passend zum Browser
  function guideKeys(mode) {
    if (inApp) return ["pwa.inapp1", "pwa.inapp2", isIOS ? "pwa.inapp3ios" : "pwa.inapp3android"];
    if (mode === "ios") {
      const first = /CriOS/.test(ua) ? "pwa.iosChrome1" : /FxiOS|EdgiOS|OPiOS|OPT\/|YaBrowser|DuckDuckGo|Brave/.test(ua) ? "pwa.iosOther1" : "pwa.ios1";
      return [first, "pwa.ios2", "pwa.ios3"];
    }
    if (/SamsungBrowser/.test(ua)) return ["pwa.samsung1", "pwa.samsung2"];
    return ["pwa.manual1", "pwa.manual2"];
  }
  let guideReturnFocus = null;

  function openGuide(mode) {
    if (!guide) {
      guide = document.createElement("div");
      guide.innerHTML = `
        <div class="sheet-backdrop" hidden></div>
        <div class="bottom-sheet" role="dialog" aria-modal="true" aria-labelledby="pwa-guide-title" hidden>
          <div class="sheet-handle" aria-hidden="true"></div>
          <h2 class="sheet-title" id="pwa-guide-title"></h2>
          <ol class="install-steps"></ol>
          <button type="button" class="install-close"></button>
        </div>`;
      document.body.appendChild(guide);
      guide.querySelector(".sheet-backdrop").addEventListener("click", closeGuide);
      guide.querySelector(".install-close").addEventListener("click", closeGuide);
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !guide.querySelector(".bottom-sheet").hidden) closeGuide();
      });
    }
    const keys = guideKeys(mode);
    guide.querySelector(".sheet-title").textContent = T("pwa.install");
    guide.querySelector(".install-close").textContent = T("pwa.close");
    guide.querySelector(".install-steps").innerHTML = keys
      .map((k) => `<li>${T(k, { share: SHARE_ICON })}</li>`)
      .join("");
    guideReturnFocus = document.activeElement;
    const parts = guide.querySelectorAll(".sheet-backdrop, .bottom-sheet");
    parts.forEach((el) => (el.hidden = false));
    requestAnimationFrame(() => parts.forEach((el) => el.classList.add("open")));
    guide.querySelector(".install-close").focus({ preventScroll: true });
  }

  function closeGuide() {
    const parts = guide.querySelectorAll(".sheet-backdrop, .bottom-sheet");
    parts.forEach((el) => el.classList.remove("open"));
    setTimeout(() => parts.forEach((el) => (el.hidden = true)), 250);
    guideReturnFocus?.focus?.({ preventScroll: true });
  }

  // ---------------------------------------
  // Dezenter Hinweis
  // ---------------------------------------
  const HINT_KEY = "recipe777.installHint";
  const SESSION_KEY = "recipe777.installHintShown";
  const DAY = 24 * 60 * 60 * 1000;
  const path = location.pathname;
  const quietPage = /(admin|login|account|forgot-password|verify-email|settings|datenschutz|impressum)/.test(path);
  const isPhone = () => window.matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 820;

  function readHint() {
    try {
      return JSON.parse(localStorage.getItem(HINT_KEY)) || {};
    } catch (e) {
      return {};
    }
  }
  function writeHint(h) {
    try {
      localStorage.setItem(HINT_KEY, JSON.stringify(h));
    } catch (e) {}
  }

  // Besuche mitzählen (nur Tage + Anzahl angesehener Rezepte, bleibt auf dem Gerät)
  const hint = readHint();
  const today = new Date().toISOString().slice(0, 10);
  hint.days = (hint.days || []).filter((d) => d !== today).concat(today).slice(-5);
  if (/recipe-detail/.test(path)) hint.recipes = (hint.recipes || 0) + 1;
  writeHint(hint);

  let card = null;
  let waitingFor = null; // Anlass, für den wir auf den Installations-Dialog warten
  let waited = false;
  const chromiumAndroid = /Android/.test(ua) && /Chrome\//.test(ua) && !/Firefox/.test(ua) && !inApp;

  function maybeShowHint(reason) {
    const h = readHint();
    if (card || quietPage || !isPhone() || window.PWA.mode() === "installed") return;
    if (h.never || Date.now() < (h.until || 0)) return;
    try {
      if (sessionStorage.getItem(SESSION_KEY)) return;
    } catch (e) {}
    if (reason === "return" && !((h.days || []).length >= 2 && (h.recipes || 0) >= 2)) return;
    if (document.querySelector(".bottom-sheet.open, html.cook-open *, [aria-modal='true']:not([hidden])")) return;
    // Android/Chrome: der Ein-Klick-Dialog kommt erst nach etwas Zeit auf der Seite.
    // Lieber kurz darauf warten als zu früh nur die Anleitung zeigen.
    if (!deferredPrompt && chromiumAndroid && !waited) {
      if (!waitingFor) {
        waitingFor = reason;
        listeners.add(() => {
          if (waitingFor && deferredPrompt) stopWaiting();
        });
        setTimeout(stopWaiting, 45000);
      }
      return;
    }
    showHint(reason);
  }

  // Warten vorbei (Dialog bereit oder Zeit um): jetzt zeigen, falls noch passend
  function stopWaiting() {
    if (!waitingFor) return;
    const reason = waitingFor;
    waitingFor = null;
    waited = true;
    maybeShowHint(reason);
  }

  function showHint(reason) {
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch (e) {}
    const mode = window.PWA.mode();
    const icon = new URL("../icons/icon-192.png", swUrl).href;
    card = document.createElement("aside");
    card.className = "install-hint";
    card.setAttribute("aria-labelledby", "install-hint-title");
    card.innerHTML = `
      <img class="install-hint-icon" src="${icon}" alt="" width="44" height="44">
      <div class="install-hint-body">
        <p class="install-hint-title" id="install-hint-title">${T(`pwa.hint.${reason}.title`)}</p>
        <p class="install-hint-text">${T(`pwa.hint.${reason}.text`)}</p>
        <p class="install-hint-meta">${T("pwa.hint.meta")}</p>
        <div class="install-hint-actions">
          <button type="button" class="install-hint-yes">${T(mode === "prompt" ? "pwa.hint.install" : "pwa.hint.how")}</button>
          <button type="button" class="install-hint-later">${T("pwa.hint.later")}</button>
        </div>
      </div>`;
    // Über der Leiste unten (falls vorhanden)
    const nav = document.querySelector(".bottom-nav");
    const navTop = nav ? nav.getBoundingClientRect().top : window.innerHeight;
    card.style.bottom = `${Math.max(12, window.innerHeight - navTop + 12)}px`;
    document.body.appendChild(card);
    requestAnimationFrame(() => card.classList.add("open"));

    card.querySelector(".install-hint-yes").addEventListener("click", async () => {
      hideHint();
      const accepted = await window.PWA.installOrGuide();
      // Browser-Dialog abgelehnt = wie "Später"
      if (mode === "prompt" && !accepted) later();
    });
    card.querySelector(".install-hint-later").addEventListener("click", () => {
      later();
      hideHint();
    });
  }

  function later() {
    const h = readHint();
    h.later = (h.later || 0) + 1;
    if (h.later >= 2) h.never = true;
    else h.until = Date.now() + 14 * DAY;
    writeHint(h);
  }

  function hideHint() {
    if (!card) return;
    const el = card;
    el.classList.remove("open");
    setTimeout(() => el.remove(), 300);
  }

  window.PWA.onChange(() => {
    if (window.PWA.mode() === "installed") hideHint();
  });

  // Wiederkehrender Besuch: nach einer Weile auf der Seite, nicht sofort
  window.addEventListener("load", () => window.PWA.suggest("return"));
})();
