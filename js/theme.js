// =========================================
// Recipe777 – Design (Hell / Dunkel / Auto)
// =========================================
// Wird im <head> geladen (vor dem ersten Zeichnen), damit die Seite nicht kurz
// im falschen Design aufblitzt. Setzt <html data-theme="light|dark">.
// Gespeicherte Wahl: localStorage "appTheme" = "auto" | "light" | "dark".
(function () {
  const KEY = "appTheme";
  const MODES = ["auto", "light", "dark"];
  const media = window.matchMedia("(prefers-color-scheme: dark)");

  function readPref() {
    try {
      const v = localStorage.getItem(KEY);
      return MODES.includes(v) ? v : "auto";
    } catch (e) {
      return "auto";
    }
  }

  let pref = readPref();

  function apply() {
    const resolved = pref === "auto" ? (media.matches ? "dark" : "light") : pref;
    const root = document.documentElement;
    root.dataset.theme = resolved;
    root.style.colorScheme = resolved;
    // Farbe der Statusleiste (installierte App, Android-Browser) passend zum Design
    const bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.setAttribute("content", resolved === "dark" ? "#000000" : "#f2f2f7");
  }

  // Bei "Auto" dem System live folgen
  media.addEventListener("change", () => {
    if (pref === "auto") apply();
  });

  // Wahl in einem anderen Tab übernehmen
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      pref = readPref();
      apply();
    }
  });

  apply();

  window.Theme = {
    modes: MODES,
    get pref() {
      return pref;
    },
    set(mode) {
      if (!MODES.includes(mode)) return;
      pref = mode;
      try {
        localStorage.setItem(KEY, mode);
      } catch (e) {
        /* localStorage blockiert – gilt dann nur für diese Seite */
      }
      apply();
    },
  };
})();
