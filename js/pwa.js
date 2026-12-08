// =========================================
// Recipe777 – App installieren (PWA)
// =========================================
// Auf jeder Seite geladen: meldet den Service Worker (sw.js) an und merkt sich
// das Installations-Angebot des Browsers. Die Einstellungen zeigen damit den
// Punkt „App installieren“ (settings.js nutzt window.PWA).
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
  };
})();
